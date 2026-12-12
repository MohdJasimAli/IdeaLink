import { Router } from 'express';
import prisma from '../../config/db.js';
import { ok, fail } from '../../utils/ApiResponse.js';
import { validate } from '../../middleware/validate.js';
import { requireAuth } from '../../middleware/auth.js';
import { projectInterestSchema, requestReviewSchema, respondInviteSchema } from '../../validators/project.validators.js';
import { notify } from '../../utils/notifications.js';

const router = Router();
const DB_DOWN = 'Database unavailable — check DATABASE_URL and that start-mongo.cmd is running';

const PUBLIC_STATUSES = [
  'APPROVED', 'TEAM_FORMATION', 'DEVELOPMENT', 'TESTING',
  'PROTOTYPE_READY', 'SHOWCASE', 'CONNECTED_WITH_ISDT', 'COMPLETED',
];

function dbFail(res, err) {
  console.error(err);
  return fail(res, DB_DOWN, 503);
}

/** Ensure an idea has a backing Project (auto-creating one if approved by idea owner). */
async function ensureProjectForIdea(idea) {
  if (idea.project?.id) return idea.project.id;
  const existing = await prisma.project.findFirst({ where: { sourceIdeaId: idea.id }, select: { id: true } });
  if (existing) return existing.id;

  const created = await prisma.project.create({
    data: {
      name: idea.title,
      description: idea.proposedSolution,
      problem: idea.problemStatement,
      solution: idea.proposedSolution,
      category: idea.category,
      technologies: idea.techStack ?? [],
      requiredSkills: idea.requiredSkills ?? [],
      openToCollaboration: idea.openToCollaboration ?? true,
      status: 'TEAM_FORMATION',
      progress: 10,
      leadId: idea.submitterId,
      sourceIdeaId: idea.id,
      members: { create: [{ userId: idea.submitterId, role: 'LEAD', responsibility: 'Project Lead' }] },
    },
    select: { id: true },
  });
  return created.id;
}

/** Return all lead user IDs (primary leadId + any ProjectMember with role LEAD). */
async function getProjectLeadIds(projectId, primaryLeadId) {
  const leadMembers = await prisma.projectMember.findMany({
    where: { projectId, role: 'LEAD' },
    select: { userId: true },
  });
  const ids = new Set(leadMembers.map((m) => m.userId));
  if (primaryLeadId) ids.add(primaryLeadId);
  return [...ids];
}

// POST /api/v1/projects/:id/interest — request to join a project.
router.post('/projects/:id/interest', requireAuth, validate(projectInterestSchema), async (req, res) => {
  try {
    const project = await prisma.project.findUnique({
      where: { id: req.params.id },
      select: { id: true, name: true, leadId: true, status: true },
    });
    if (!project || !PUBLIC_STATUSES.includes(project.status)) return fail(res, 'Project not found', 404);

    const leadIds = await getProjectLeadIds(project.id, project.leadId);
    if (leadIds.includes(req.user.id)) return fail(res, 'You already lead this project!', 400);

    const member = await prisma.projectMember.findFirst({ where: { projectId: project.id, userId: req.user.id } });
    if (member) return fail(res, 'You are already on this team', 409);

    const existing = await prisma.joinRequest.findFirst({
      where: { projectId: project.id, applicantId: req.user.id, status: 'PENDING' },
    });
    if (existing) return fail(res, 'You already have a pending request or invitation for this project', 409);

    const reqRow = await prisma.joinRequest.create({
      data: {
        type: 'REQUEST',
        projectId: project.id,
        applicantId: req.user.id,
        proposedRole: req.body.proposedRole || null,
        message: req.body.message || "I'd love to contribute to this project.",
        skillsOffered: req.body.skillsOffered || [],
        status: 'PENDING',
      },
    });

    await Promise.all(
      leadIds.map((leadUserId) =>
        notify({
          userId: leadUserId,
          actorId: req.user.id,
          type: 'JOIN_REQUEST',
          title: 'New project join request',
          message: `${req.user.name} requested to join "${project.name}".`,
          link: `/projects/${project.id}`,
        })
      )
    );

    return ok(res, reqRow, 'Join request sent to the project lead!', 201);
  } catch (err) {
    return dbFail(res, err);
  }
});

// GET /api/v1/requests/mine — my outgoing requests (and invitations for me).
router.get('/requests/mine', requireAuth, async (req, res) => {
  try {
    const items = await prisma.joinRequest.findMany({
      where: { applicantId: req.user.id },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true, type: true, status: true, message: true, proposedRole: true,
        skillsOffered: true, createdAt: true, updatedAt: true,
        idea: { select: { id: true, title: true, category: true } },
        project: { select: { id: true, name: true, status: true } },
        invitedBy: { select: { id: true, name: true, username: true } },
        reviewedBy: { select: { name: true } },
      },
    });
    return ok(res, items);
  } catch (err) {
    return dbFail(res, err);
  }
});

// GET /api/v1/requests/incoming — requests for projects I lead (primary or co-lead) or ideas I own.
router.get('/requests/incoming', requireAuth, async (req, res) => {
  try {
    const [myProjects, myIdeas] = await Promise.all([
      prisma.project.findMany({
        where: {
          OR: [
            { leadId: req.user.id },
            { members: { some: { userId: req.user.id, role: 'LEAD' } } },
          ],
        },
        select: { id: true, sourceIdeaId: true },
      }),
      prisma.idea.findMany({ where: { submitterId: req.user.id }, select: { id: true } }),
    ]);

    const projectIds = myProjects.map((p) => p.id);
    const ideaIds = [...new Set([...myIdeas.map((i) => i.id), ...myProjects.map((p) => p.sourceIdeaId).filter(Boolean)])];

    if (!projectIds.length && !ideaIds.length) return ok(res, []);

    const raw = await prisma.joinRequest.findMany({
      where: {
        OR: [
          ...(projectIds.length ? [{ projectId: { in: projectIds } }] : []),
          ...(ideaIds.length ? [{ ideaId: { in: ideaIds } }] : []),
        ],
      },
      orderBy: { createdAt: 'desc' },
      include: {
        applicant: {
          select: {
            id: true, name: true, username: true, avatarUrl: true,
            college: true, department: true, year: true, skills: true, githubUrl: true,
          },
        },
        idea: { select: { id: true, title: true } },
        project: { select: { id: true, name: true, status: true } },
      },
    });

    // Filter out invitations in JS so legacy docs without `type` are always included.
    const items = raw.filter((r) => r.type !== 'INVITE');
    return ok(res, items);
  } catch (err) {
    return dbFail(res, err);
  }
});

// GET /api/v1/projects/:id/requests — project lead(s) or admin.
router.get('/projects/:id/requests', requireAuth, async (req, res) => {
  try {
    const project = await prisma.project.findUnique({
      where: { id: req.params.id },
      select: { id: true, leadId: true, sourceIdeaId: true },
    });
    if (!project) return fail(res, 'Project not found', 404);
    const leadIds = await getProjectLeadIds(project.id, project.leadId);
    if (req.user.role !== 'ADMIN' && !leadIds.includes(req.user.id)) {
      return fail(res, 'Only the project lead or an admin can view team requests', 403);
    }

    const items = await prisma.joinRequest.findMany({
      where: {
        OR: [
          { projectId: project.id },
          ...(project.sourceIdeaId ? [{ ideaId: project.sourceIdeaId }] : []),
        ],
      },
      orderBy: { createdAt: 'desc' },
      include: {
        applicant: {
          select: {
            id: true, name: true, username: true, avatarUrl: true,
            college: true, department: true, year: true, skills: true, bio: true,
            githubUrl: true, linkedinUrl: true,
          },
        },
      },
    });
    return ok(res, items);
  } catch (err) {
    return dbFail(res, err);
  }
});

// POST /api/v1/requests/:id/review — project lead (primary or co-lead), idea owner, or admin approves/rejects a request.
router.post('/requests/:id/review', requireAuth, validate(requestReviewSchema), async (req, res) => {
  try {
    const request = await prisma.joinRequest.findUnique({
      where: { id: req.params.id },
      include: {
        idea: { include: { project: { select: { id: true, leadId: true } } } },
        project: { select: { id: true, name: true, leadId: true } },
      },
    });
    if (!request) return fail(res, 'Request not found', 404);

    const isAdmin = req.user.role === 'ADMIN';
    const relatedProjectId = request.projectId || request.idea?.project?.id || null;
    const relatedLeadId = request.project?.leadId || request.idea?.project?.leadId || null;
    const leadIds = relatedProjectId ? await getProjectLeadIds(relatedProjectId, relatedLeadId) : [];

    const isProjectLead = leadIds.includes(req.user.id);
    const isIdeaOwner = request.idea?.submitterId === req.user.id;
    if (!isAdmin && !isProjectLead && !isIdeaOwner) {
      return fail(res, 'Only the project lead, idea owner, or an admin can review this request', 403);
    }
    if (request.status !== 'PENDING') {
      return fail(res, `This request was already ${request.status.toLowerCase()}`, 409);
    }

    const { action, responsibility } = req.body;
    const label = request.project?.name || request.idea?.title || 'the project';
    let targetProjectId = relatedProjectId;

    if (action === 'APPROVE') {
      if (!targetProjectId && request.idea) {
        targetProjectId = await ensureProjectForIdea(request.idea);
      }
      if (!targetProjectId) {
        return fail(res, 'Target project no longer exists', 409);
      }
      const member = await prisma.projectMember.findFirst({
        where: { projectId: targetProjectId, userId: request.applicantId },
      });
      if (!member) {
        await prisma.projectMember.create({
          data: {
            projectId: targetProjectId,
            userId: request.applicantId,
            role: 'MEMBER',
            responsibility: responsibility || request.proposedRole || 'Contributor',
          },
        });
      }
    }

    const updated = await prisma.joinRequest.update({
      where: { id: request.id },
      data: { status: action === 'APPROVE' ? 'APPROVED' : 'REJECTED', reviewedById: req.user.id },
    });

    await notify({
      userId: request.applicantId,
      actorId: req.user.id,
      type: action === 'APPROVE' ? 'REQUEST_APPROVED' : 'REQUEST_REJECTED',
      title: action === 'APPROVE' ? 'Collaboration request approved' : 'Collaboration request declined',
      message:
        action === 'APPROVE'
          ? `You were approved to join "${label}"!`
          : `Your request to join "${label}" was not accepted this time.`,
      link: targetProjectId ? `/projects/${targetProjectId}` : '/workspace',
    });

    return ok(
      res,
      updated,
      action === 'APPROVE'
        ? `Approved — collaborator added to ${label}.`
        : `Request for ${label} declined.`
    );
  } catch (err) {
    return dbFail(res, err);
  }
});

// POST /api/v1/requests/:id/respond — invitee accepts or declines an invitation.
router.post('/requests/:id/respond', requireAuth, validate(respondInviteSchema), async (req, res) => {
  try {
    const invite = await prisma.joinRequest.findUnique({
      where: { id: req.params.id },
      include: {
        idea: { include: { project: { select: { id: true } } } },
        project: { select: { id: true, name: true, leadId: true } },
      },
    });
    if (!invite || invite.type !== 'INVITE') return fail(res, 'Invitation not found', 404);
    if (invite.applicantId !== req.user.id) return fail(res, 'This invitation is for someone else', 403);
    if (invite.status !== 'PENDING') return fail(res, `Invitation already ${invite.status.toLowerCase()}`, 409);

    const { action } = req.body;
    const label = invite.project?.name || invite.idea?.title || 'the project';
    let targetProjectId = invite.projectId || invite.idea?.project?.id || null;

    if (action === 'ACCEPT') {
      if (!targetProjectId && invite.idea) {
        targetProjectId = await ensureProjectForIdea(invite.idea);
      }
      if (!targetProjectId) return fail(res, 'Target project no longer exists', 409);

      const member = await prisma.projectMember.findFirst({
        where: { projectId: targetProjectId, userId: req.user.id },
      });
      if (!member) {
        await prisma.projectMember.create({
          data: {
            projectId: targetProjectId,
            userId: req.user.id,
            role: 'MEMBER',
            responsibility: invite.proposedRole || 'Contributor',
          },
        });
      }
    }

    const updated = await prisma.joinRequest.update({
      where: { id: invite.id },
      data: { status: action === 'ACCEPT' ? 'APPROVED' : 'REJECTED', reviewedById: req.user.id },
    });

    const recipientId = invite.invitedById || invite.project?.leadId || invite.idea?.submitterId;
    if (recipientId) {
      await notify({
        userId: recipientId,
        actorId: req.user.id,
        type: action === 'ACCEPT' ? 'INVITE_ACCEPTED' : 'INVITE_DECLINED',
        title: action === 'ACCEPT' ? 'Invitation accepted' : 'Invitation declined',
        message:
          action === 'ACCEPT'
            ? `${req.user.name} accepted your invitation to join "${label}".`
            : `${req.user.name} declined your invitation to join "${label}".`,
        link: targetProjectId ? `/projects/${targetProjectId}` : '/workspace',
      });
    }

    return ok(
      res,
      updated,
      action === 'ACCEPT' ? `You joined "${label}"!` : `Invitation to "${label}" declined.`
    );
  } catch (err) {
    return dbFail(res, err);
  }
});

export default router;
