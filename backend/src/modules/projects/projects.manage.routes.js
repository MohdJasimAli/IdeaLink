import { Router } from 'express';
import prisma from '../../config/db.js';
import { ok, fail } from '../../utils/ApiResponse.js';
import { validate } from '../../middleware/validate.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { strictLimiter } from '../../middleware/rateLimiter.js';
import {
  convertIdeaSchema, createStudentProjectSchema, updateProjectSchema, projectStatusSchema,
  memberSchema, memberRoleSchema, projectUpdateSchema, inviteCollaboratorSchema,
} from '../../validators/project.validators.js';
import { PROJECT_STATUS_TRANSITIONS } from '../../config/constants.js';
import { notify } from '../../utils/notifications.js';

const router = Router();
const DB_DOWN = 'Database unavailable — check DATABASE_URL and that start-mongo.cmd is running';
const ADMIN = requireRole('ADMIN');

function dbFail(res, err) {
  console.error(err);
  return fail(res, DB_DOWN, 503);
}

/** Admin, or the project's lead (or LEAD member), or any member (when allowMember). */
async function canManage(projectId, user, allowMember = false) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, name: true, leadId: true, status: true },
  });
  if (!project) return { project: null, allowed: false };
  if (user.role === 'ADMIN' || project.leadId === user.id) return { project, allowed: true };

  const member = await prisma.projectMember.findFirst({ where: { projectId, userId: user.id } });
  if (member && (member.role === 'LEAD' || allowMember)) return { project, allowed: true };
  return { project, allowed: false };
}

/** Keep the denormalized Project.leadId and ProjectMember.role in sync. */
async function setLead(projectId, userId, responsibility = null) {
  const existing = await prisma.projectMember.findFirst({ where: { projectId, userId } });
  if (existing) {
    await prisma.projectMember.update({
      where: { id: existing.id },
      data: { role: 'LEAD', ...(responsibility !== null ? { responsibility } : {}) },
    });
  } else {
    await prisma.projectMember.create({
      data: { projectId, userId, role: 'LEAD', responsibility: responsibility || 'Project Lead' },
    });
  }
  await prisma.project.update({ where: { id: projectId }, data: { leadId: userId } });
}

// POST /api/v1/projects/from-idea/:ideaId — convert an idea into a project (idea owner or admin).
router.post('/projects/from-idea/:ideaId', requireAuth, validate(convertIdeaSchema), async (req, res) => {
  try {
    const idea = await prisma.idea.findUnique({ where: { id: req.params.ideaId } });
    if (!idea) return fail(res, 'Idea not found', 404);
    const isAdmin = req.user.role === 'ADMIN';
    const isOwner = idea.submitterId === req.user.id;
    if (!isAdmin && !isOwner) return fail(res, 'Only the idea creator or an admin can launch a project from this idea', 403);
    if (idea.status === 'REJECTED') return fail(res, 'Rejected ideas cannot become projects', 400);

    const existingProject = await prisma.project.findFirst({
      where: { sourceIdeaId: idea.id },
      select: { id: true },
    });
    if (existingProject) return fail(res, 'This idea has already been converted into a project', 409);

    const leadId = isAdmin && req.body.leadId ? req.body.leadId : idea.submitterId;
    const lead = await prisma.user.findUnique({ where: { id: leadId }, select: { id: true, name: true } });
    if (!lead) return fail(res, 'Lead user not found', 404);

    const project = await prisma.project.create({
      data: {
        name: req.body.name || idea.title,
        description: idea.proposedSolution,
        problem: idea.problemStatement,
        solution: idea.proposedSolution,
        category: idea.category,
        technologies: idea.techStack ?? [],
        requiredSkills: idea.requiredSkills ?? [],
        openToCollaboration: idea.openToCollaboration ?? true,
        status: req.body.status || 'TEAM_FORMATION',
        progress: 10,
        leadId: lead.id,
        sourceIdeaId: idea.id,
        members: { create: [{ userId: lead.id, role: 'LEAD', responsibility: 'Project Lead' }] },
      },
      include: { members: true },
    });
    return ok(res, project, `Project created — ${lead.name} is the project lead.`, 201);
  } catch (err) {
    if (err.code === 'P2002') {
      return fail(res, 'This idea has already been converted into a project', 409);
    }
    return dbFail(res, err);
  }
});

// GET /api/v1/projects/mine — projects I lead or belong to.
router.get('/projects/mine', requireAuth, async (req, res) => {
  try {
    const items = await prisma.project.findMany({
      where: { OR: [{ leadId: req.user.id }, { members: { some: { userId: req.user.id } } }] },
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true, name: true, description: true, category: true, status: true, progress: true,
        technologies: true, requiredSkills: true, openToCollaboration: true, coverImage: true,
        githubUrl: true, demoUrl: true, hackathonTag: true, isFeatured: true, likeCount: true,
        leadId: true, createdAt: true, updatedAt: true,
        lead: { select: { id: true, name: true, username: true, avatarUrl: true } },
        members: {
          select: {
            id: true, role: true, responsibility: true, userId: true,
            user: { select: { id: true, name: true, username: true, avatarUrl: true, skills: true } },
          },
        },
        _count: { select: { members: true, updates: true, joinRequests: true } },
      },
    });
    return ok(res, items);
  } catch (err) {
    return dbFail(res, err);
  }
});

// POST /api/v1/projects — create a project directly (any authenticated student or admin).
router.post('/projects', requireAuth, validate(createStudentProjectSchema), async (req, res) => {
  try {
    const isAdmin = req.user.role === 'ADMIN';
    const {
      leadId: requestedLeadId,
      technologies,
      requiredSkills,
      status,
      problem,
      solution,
      coverImage,
      githubUrl,
      demoUrl,
      hackathonTag,
      ...rest
    } = req.body;

    const targetLeadId = isAdmin && requestedLeadId ? requestedLeadId : req.user.id;
    const lead = await prisma.user.findUnique({ where: { id: targetLeadId }, select: { id: true, name: true } });
    if (!lead) return fail(res, 'Lead user not found', 404);

    const project = await prisma.project.create({
      data: {
        ...rest,
        problem: problem || rest.description,
        solution: solution || rest.description,
        technologies: technologies ?? [],
        requiredSkills: requiredSkills ?? [],
        status: status || 'TEAM_FORMATION',
        coverImage: coverImage || null,
        githubUrl: githubUrl || null,
        demoUrl: demoUrl || null,
        hackathonTag: hackathonTag || null,
        leadId: lead.id,
        members: { create: [{ userId: lead.id, role: 'LEAD', responsibility: 'Project Lead' }] },
      },
      include: { members: true },
    });
    return ok(res, project, 'Project published!', 201);
  } catch (err) {
    return dbFail(res, err);
  }
});

// PATCH /api/v1/projects/:id — lead/admin edit; admins only for featured & lead changes.
router.patch('/projects/:id', requireAuth, validate(updateProjectSchema), async (req, res) => {
  try {
    const { project, allowed } = await canManage(req.params.id, req.user);
    if (!project) return fail(res, 'Project not found', 404);
    if (!allowed) return fail(res, 'Only the project lead or an admin can edit this project', 403);

    const data = { ...req.body };
    if (data.githubUrl === '') data.githubUrl = null;
    if (data.demoUrl === '') data.demoUrl = null;
    if (data.coverImage === '') data.coverImage = null;
    if (data.hackathonTag === '') data.hackathonTag = null;

    if (req.user.role !== 'ADMIN') {
      delete data.isFeatured;
      delete data.leadId;
    }
    if (data.leadId === '') data.leadId = null;
    if (data.leadId) {
      const leadUser = await prisma.user.findUnique({ where: { id: data.leadId }, select: { id: true } });
      if (!leadUser) return fail(res, 'Lead user not found', 404);
      delete data.leadId;
      await setLead(project.id, leadUser.id);
    }

    if (data.status === 'COMPLETED' && data.progress === undefined) {
      data.progress = 100;
    }

    const updated = await prisma.project.update({ where: { id: project.id }, data });
    return ok(res, updated, 'Project updated');
  } catch (err) {
    return dbFail(res, err);
  }
});

// DELETE /api/v1/projects/:id — project lead or admin can delete project.
router.delete('/projects/:id', requireAuth, async (req, res) => {
  try {
    const { project, allowed } = await canManage(req.params.id, req.user);
    if (!project) return fail(res, 'Project not found', 404);
    if (!allowed) return fail(res, 'Only the project lead or an admin can delete this project', 403);

    await prisma.project.delete({ where: { id: project.id } });
    return ok(res, null, 'Project deleted');
  } catch (err) {
    return dbFail(res, err);
  }
});

// POST /api/v1/projects/:id/status — validated status-machine transition (admin).
router.post('/projects/:id/status', requireAuth, ADMIN, validate(projectStatusSchema), async (req, res) => {
  try {
    const project = await prisma.project.findUnique({ where: { id: req.params.id }, select: { id: true, status: true } });
    if (!project) return fail(res, 'Project not found', 404);

    const next = req.body.status;
    const allowedNext = PROJECT_STATUS_TRANSITIONS[project.status] ?? [];
    if (next !== project.status && !allowedNext.includes(next)) {
      return fail(
        res,
        `Cannot move from ${project.status} to ${next}. Allowed: ${allowedNext.join(', ') || 'none (terminal status)'}`,
        409
      );
    }

    const updated = await prisma.project.update({
      where: { id: project.id },
      data: { status: next, ...(next === 'COMPLETED' ? { progress: 100 } : {}) },
    });
    return ok(res, updated, `Status updated to ${next}.`);
  } catch (err) {
    return dbFail(res, err);
  }
});

// POST /api/v1/projects/:id/members — add member by userId or email (project lead or admin).
router.post('/projects/:id/members', requireAuth, validate(memberSchema), async (req, res) => {
  try {
    const { project, allowed } = await canManage(req.params.id, req.user);
    if (!project) return fail(res, 'Project not found', 404);
    if (!allowed) return fail(res, 'Only the project lead or an admin can add team members', 403);

    const user = req.body.userId
      ? await prisma.user.findUnique({ where: { id: req.body.userId }, select: { id: true, name: true } })
      : await prisma.user.findUnique({ where: { email: req.body.email.toLowerCase() }, select: { id: true, name: true } });
    if (!user) return fail(res, 'No user found with that id/email', 404);

    const existing = await prisma.projectMember.findFirst({ where: { projectId: project.id, userId: user.id } });
    if (existing) return fail(res, `${user.name} is already on this team`, 409);

    if (req.body.role === 'LEAD') {
      await setLead(project.id, user.id, req.body.responsibility || 'Project Lead');
    } else {
      await prisma.projectMember.create({
        data: {
          projectId: project.id,
          userId: user.id,
          role: 'MEMBER',
          responsibility: req.body.responsibility || 'Contributor',
        },
      });
    }

    await notify({
      userId: user.id,
      actorId: req.user.id,
      type: 'TEAM_UPDATE',
      title: 'Added to project team',
      message: `You were added to "${project.name}"${req.body.responsibility ? ` as ${req.body.responsibility}` : ''}.`,
      link: `/projects/${project.id}`,
    });

    return ok(res, null, `${user.name} added to the team.`, 201);
  } catch (err) {
    return dbFail(res, err);
  }
});

// POST /api/v1/projects/:id/invite — invite a student to collaborate (project lead or admin).
router.post('/projects/:id/invite', requireAuth, strictLimiter, validate(inviteCollaboratorSchema), async (req, res) => {
  try {
    const { project, allowed } = await canManage(req.params.id, req.user);
    if (!project) return fail(res, 'Project not found', 404);
    if (!allowed) return fail(res, 'Only the project lead or an admin can invite collaborators', 403);

    const invitee = req.body.userId
      ? await prisma.user.findUnique({ where: { id: req.body.userId }, select: { id: true, name: true } })
      : await prisma.user.findUnique({ where: { email: req.body.email.toLowerCase() }, select: { id: true, name: true } });
    if (!invitee) return fail(res, 'User not found', 404);

    const alreadyMember = await prisma.projectMember.findFirst({ where: { projectId: project.id, userId: invitee.id } });
    if (alreadyMember) return fail(res, `${invitee.name} is already on this team`, 409);

    const existing = await prisma.joinRequest.findFirst({
      where: { projectId: project.id, applicantId: invitee.id, status: 'PENDING' },
    });
    if (existing) return fail(res, `${invitee.name} already has a pending request or invitation`, 409);

    const invite = await prisma.joinRequest.create({
      data: {
        type: 'INVITE',
        projectId: project.id,
        applicantId: invitee.id,
        invitedById: req.user.id,
        proposedRole: req.body.proposedRole || 'Contributor',
        message: req.body.message || `You were invited to join "${project.name}".`,
        status: 'PENDING',
      },
    });

    await notify({
      userId: invitee.id,
      actorId: req.user.id,
      type: 'INVITATION',
      title: 'Project team invitation',
      message: `${req.user.name} invited you to join "${project.name}"${req.body.proposedRole ? ` as ${req.body.proposedRole}` : ''}.`,
      link: '/workspace',
    });

    return ok(res, invite, `Invitation sent to ${invitee.name}.`, 201);
  } catch (err) {
    return dbFail(res, err);
  }
});

// PATCH /api/v1/projects/:id/members/:userId/role — update role and/or responsibility (lead or admin).
router.patch('/projects/:id/members/:userId/role', requireAuth, validate(memberRoleSchema), async (req, res) => {
  try {
    const { id: projectId, userId } = req.params;
    const { project, allowed } = await canManage(projectId, req.user);
    if (!project) return fail(res, 'Project not found', 404);
    if (!allowed) return fail(res, 'Only the project lead or an admin can update member roles', 403);

    const member = await prisma.projectMember.findFirst({ where: { projectId, userId } });
    if (!member) return fail(res, 'That user is not on this team', 404);

    if (req.body.role === 'LEAD') {
      await setLead(projectId, userId, req.body.responsibility ?? null);
    } else {
      const updateData = {};
      if (req.body.role) updateData.role = req.body.role;
      if (req.body.responsibility !== undefined) updateData.responsibility = req.body.responsibility || null;

      await prisma.projectMember.update({ where: { id: member.id }, data: updateData });
      if (req.body.role === 'MEMBER' && project.leadId === userId) {
        await prisma.project.update({ where: { id: projectId }, data: { leadId: null } });
      }
    }
    return ok(res, null, 'Team member updated.');
  } catch (err) {
    return dbFail(res, err);
  }
});

// DELETE /api/v1/projects/:id/members/:userId — remove member (lead/admin or self-leave).
router.delete('/projects/:id/members/:userId', requireAuth, async (req, res) => {
  try {
    const { id: projectId, userId } = req.params;
    const isSelf = req.user.id === userId;
    const { project, allowed } = await canManage(projectId, req.user);
    if (!project) return fail(res, 'Project not found', 404);
    if (!allowed && !isSelf) return fail(res, 'Only the project lead or an admin can remove members', 403);

    const member = await prisma.projectMember.findFirst({ where: { projectId, userId } });
    if (!member) return fail(res, 'That user is not on this team', 404);

    await prisma.projectMember.delete({ where: { id: member.id } });
    if (project.leadId === userId) {
      await prisma.project.update({ where: { id: projectId }, data: { leadId: null } });
    }
    return ok(res, null, isSelf ? 'You left the project team.' : 'Member removed from the team.');
  } catch (err) {
    return dbFail(res, err);
  }
});

// POST /api/v1/projects/:id/updates — lead/member/admin posts progress.
router.post('/projects/:id/updates', requireAuth, validate(projectUpdateSchema), async (req, res) => {
  try {
    const { project, allowed } = await canManage(req.params.id, req.user, true);
    if (!project) return fail(res, 'Project not found', 404);
    if (!allowed) return fail(res, 'Only team members or admins can post updates', 403);

    const update = await prisma.projectUpdate.create({
      data: { projectId: project.id, authorId: req.user.id, ...req.body },
      include: { author: { select: { id: true, name: true, username: true, avatarUrl: true } } },
    });
    return ok(res, update, 'Update posted.', 201);
  } catch (err) {
    return dbFail(res, err);
  }
});

// GET /api/v1/projects/:id/updates — public when the project is publicly visible.
router.get('/projects/:id/updates', async (req, res) => {
  try {
    const project = await prisma.project.findUnique({ where: { id: req.params.id }, select: { id: true, status: true } });
    if (!project) return fail(res, 'Project not found', 404);
    const isPublic = ['APPROVED', 'TEAM_FORMATION', 'DEVELOPMENT', 'TESTING', 'PROTOTYPE_READY', 'SHOWCASE', 'CONNECTED_WITH_ISDT', 'COMPLETED'].includes(project.status);
    if (!isPublic) return fail(res, 'Project not found', 404);

    const items = await prisma.projectUpdate.findMany({
      where: { projectId: project.id },
      orderBy: { createdAt: 'desc' },
      include: { author: { select: { id: true, name: true, username: true, avatarUrl: true } } },
    });
    return ok(res, items);
  } catch (err) {
    return dbFail(res, err);
  }
});

export default router;
