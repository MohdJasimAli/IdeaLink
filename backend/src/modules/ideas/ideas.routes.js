import { Router } from 'express';
import prisma from '../../config/db.js';
import { ok, fail } from '../../utils/ApiResponse.js';
import { validate } from '../../middleware/validate.js';
import { requireAuth, requireRole, optionalAuth } from '../../middleware/auth.js';
import { ideaLimiter } from '../../middleware/rateLimiter.js';
import { createIdeaSchema, updateIdeaSchema, reviewIdeaSchema, interestSchema } from '../../validators/idea.validators.js';
import { inviteCollaboratorSchema } from '../../validators/project.validators.js';
import { notify } from '../../utils/notifications.js';

const router = Router();
const DB_DOWN = 'Database unavailable — check DATABASE_URL and that start-mongo.cmd is running';

const submitterPublic = {
  select: {
    id: true, name: true, username: true, avatarUrl: true,
    college: true, department: true, year: true,
  },
};

function dbFail(res, err) {
  console.error(err);
  return fail(res, DB_DOWN, 503);
}

function cleanInput(body) {
  const out = { ...body };
  if ('demoLink' in out) out.demoLink = out.demoLink || null;
  if ('existingTeamMembers' in out) out.existingTeamMembers = out.existingTeamMembers || null;
  return out;
}

// POST /api/v1/ideas — authenticated submission, published immediately for community collaboration.
router.post('/ideas', requireAuth, ideaLimiter, validate(createIdeaSchema), async (req, res) => {
  try {
    const idea = await prisma.idea.create({
      data: {
        ...cleanInput(req.body),
        submitterId: req.user.id,
        status: 'APPROVED',
        isPublic: true,
      },
    });
    return ok(res, idea, 'Idea published to IdeaLink!', 201);
  } catch (err) {
    return dbFail(res, err);
  }
});

// GET /api/v1/ideas — public discovery: approved + public ideas with rich filtering & sorting.
router.get('/ideas', optionalAuth, async (req, res) => {
  try {
    const {
      search = '',
      category,
      currentStage,
      tech = '',
      skill = '',
      openToCollaboration,
      sort = 'newest',
      page = 1,
      limit = 12,
    } = req.query;
    const take = Math.min(Math.max(parseInt(limit, 10) || 12, 1), 50);
    const pageNum = Math.max(parseInt(page, 10) || 1, 1);

    const where = {
      isPublic: true,
      status: 'APPROVED',
      ...(category && { category }),
      ...(currentStage && { currentStage }),
      ...(openToCollaboration === 'true' && { NOT: { openToCollaboration: false } }),
      ...(search && {
        OR: [
          { title: { contains: search, mode: 'insensitive' } },
          { problemStatement: { contains: search, mode: 'insensitive' } },
          { proposedSolution: { contains: search, mode: 'insensitive' } },
        ],
      }),
    };

    const select = {
      id: true, title: true, problemStatement: true, proposedSolution: true,
      category: true, techStack: true, requiredSkills: true, tags: true, images: true,
      currentStage: true, hasExistingTeam: true, openToCollaboration: true,
      viewCount: true, likeCount: true, createdAt: true, submitterId: true,
      submitter: submitterPublic,
      project: { select: { id: true, name: true } },
      _count: { select: { comments: true, joinRequests: true } },
    };

    const orderBy =
      sort === 'trending'
        ? [{ likeCount: 'desc' }, { viewCount: 'desc' }, { createdAt: 'desc' }]
        : sort === 'views'
          ? [{ viewCount: 'desc' }, { createdAt: 'desc' }]
          : [{ createdAt: 'desc' }];

    let items;
    let total;
    if (tech || skill) {
      const all = await prisma.idea.findMany({ where, select, orderBy });
      const techNeedle = tech.trim().toLowerCase();
      const skillNeedle = skill.trim().toLowerCase();
      const filtered = all.filter((i) => {
        if (techNeedle) {
          const matchesTech = (i.techStack ?? []).some((t) => String(t).toLowerCase().includes(techNeedle))
            || (i.tags ?? []).some((t) => String(t).toLowerCase().includes(techNeedle));
          if (!matchesTech) return false;
        }
        if (skillNeedle) {
          const matchesSkill = (i.requiredSkills ?? []).some((s) => String(s).toLowerCase().includes(skillNeedle));
          if (!matchesSkill) return false;
        }
        return true;
      });
      total = filtered.length;
      items = filtered.slice((pageNum - 1) * take, pageNum * take);
    } else {
      [total, items] = await prisma.$transaction([
        prisma.idea.count({ where }),
        prisma.idea.findMany({
          where, select, orderBy,
          skip: (pageNum - 1) * take, take,
        }),
      ]);
    }

    let interests = {};
    const likedSet = new Set();
    const bookmarkedSet = new Set();
    if (req.user && items.length) {
      const ids = items.map((i) => i.id);
      const [mine, reactions] = await Promise.all([
        prisma.joinRequest.findMany({
          where: { applicantId: req.user.id, ideaId: { in: ids } },
          select: { ideaId: true, status: true, type: true },
        }),
        prisma.reaction.findMany({
          where: { userId: req.user.id, targetType: 'IDEA', targetId: { in: ids } },
          select: { targetId: true, kind: true },
        }),
      ]);
      interests = Object.fromEntries(mine.map((r) => [r.ideaId, r.status]));
      for (const r of reactions) {
        if (r.kind === 'LIKE') likedSet.add(r.targetId);
        if (r.kind === 'BOOKMARK') bookmarkedSet.add(r.targetId);
      }
    }

    items = items.map((i) => ({
      ...i,
      viewerIsOwner: req.user?.id === i.submitterId,
      myInterest: interests[i.id] ?? null,
      myLike: likedSet.has(i.id),
      myBookmark: bookmarkedSet.has(i.id),
    }));

    return ok(res, { items, total, page: pageNum, limit: take });
  } catch (err) {
    return dbFail(res, err);
  }
});

// GET /api/v1/ideas/mine — the submitter's own ideas, any status.
router.get('/ideas/mine', requireAuth, async (req, res) => {
  try {
    const items = await prisma.idea.findMany({
      where: { submitterId: req.user.id },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true, title: true, category: true, currentStage: true, status: true,
        reviewerNote: true, isPublic: true, viewCount: true, likeCount: true,
        requiredSkills: true, tags: true, openToCollaboration: true,
        createdAt: true, updatedAt: true,
        project: { select: { id: true, name: true } },
        _count: { select: { comments: true, joinRequests: true } },
      },
    });
    return ok(res, items);
  } catch (err) {
    return dbFail(res, err);
  }
});

// GET /api/v1/ideas/:id — public when approved+public; otherwise owner/admin only.
router.get('/ideas/:id', optionalAuth, async (req, res) => {
  try {
    const idea = await prisma.idea.findUnique({
      where: { id: req.params.id },
      include: {
        submitter: submitterPublic,
        project: { select: { id: true, name: true, status: true } },
        _count: { select: { comments: true, joinRequests: true } },
      },
    });
    if (!idea) return fail(res, 'Idea not found', 404);

    const isOwner = req.user?.id === idea.submitterId;
    const isAdmin = req.user?.role === 'ADMIN';
    if (!idea.isPublic && !isOwner && !isAdmin) return fail(res, 'Idea not found', 404);

    if (idea.isPublic && !isOwner && !isAdmin) {
      idea.viewCount += 1;
      await prisma.idea.update({ where: { id: idea.id }, data: { viewCount: { increment: 1 } } });
      delete idea.reviewerNote;
    }

    let myInterest = null;
    let myLike = false;
    let myBookmark = false;
    let joinRequests = undefined;

    if (req.user) {
      const [interestRow, reactions] = await Promise.all([
        prisma.joinRequest.findFirst({
          where: { ideaId: idea.id, applicantId: req.user.id },
          select: { id: true, status: true, type: true, createdAt: true },
        }),
        prisma.reaction.findMany({
          where: { userId: req.user.id, targetType: 'IDEA', targetId: idea.id },
          select: { kind: true },
        }),
      ]);
      myInterest = interestRow;
      myLike = reactions.some((r) => r.kind === 'LIKE');
      myBookmark = reactions.some((r) => r.kind === 'BOOKMARK');

      if (isOwner || isAdmin) {
        joinRequests = await prisma.joinRequest.findMany({
          where: { ideaId: idea.id },
          orderBy: { createdAt: 'desc' },
          include: {
            applicant: {
              select: {
                id: true, name: true, username: true, avatarUrl: true,
                college: true, department: true, year: true, skills: true, githubUrl: true,
              },
            },
          },
        });
      }
    }

    return ok(res, {
      ...idea,
      viewerIsOwner: isOwner,
      canEdit: isAdmin || (isOwner && idea.status !== 'REJECTED'),
      myInterest,
      myLike,
      myBookmark,
      ...(joinRequests !== undefined ? { joinRequests } : {}),
    });
  } catch (err) {
    return dbFail(res, err);
  }
});

// PATCH /api/v1/ideas/:id — owner edits their idea; admins can edit anytime.
router.patch('/ideas/:id', requireAuth, validate(updateIdeaSchema), async (req, res) => {
  try {
    const idea = await prisma.idea.findUnique({ where: { id: req.params.id } });
    if (!idea) return fail(res, 'Idea not found', 404);

    const isAdmin = req.user.role === 'ADMIN';
    const isOwner = idea.submitterId === req.user.id;
    if (!isOwner && !isAdmin) return fail(res, 'This idea belongs to someone else', 403);
    if (isOwner && !isAdmin && idea.status === 'REJECTED') {
      return fail(res, 'Rejected ideas can no longer be edited.', 409);
    }

    const data = cleanInput(req.body);
    if (isOwner && !isAdmin && idea.status === 'CHANGES_REQUESTED') {
      data.status = 'APPROVED';
      data.reviewerNote = null;
      data.isPublic = true;
    }

    const updated = await prisma.idea.update({ where: { id: idea.id }, data });
    return ok(res, updated, 'Idea updated');
  } catch (err) {
    return dbFail(res, err);
  }
});

// DELETE /api/v1/ideas/:id — owner or admin can delete an idea.
router.delete('/ideas/:id', requireAuth, async (req, res) => {
  try {
    const idea = await prisma.idea.findUnique({ where: { id: req.params.id }, select: { id: true, submitterId: true } });
    if (!idea) return fail(res, 'Idea not found', 404);
    if (idea.submitterId !== req.user.id && req.user.role !== 'ADMIN') {
      return fail(res, 'Only the idea creator or an admin can delete this idea', 403);
    }
    await prisma.comment.deleteMany({ where: { ideaId: idea.id, parentId: { not: null } } });
    await prisma.comment.deleteMany({ where: { ideaId: idea.id } });
    await prisma.reaction.deleteMany({ where: { targetType: 'IDEA', targetId: idea.id } });
    await prisma.idea.delete({ where: { id: idea.id } });
    return ok(res, null, 'Idea deleted');
  } catch (err) {
    return dbFail(res, err);
  }
});

// POST /api/v1/ideas/:id/interest — request to collaborate on an idea.
router.post('/ideas/:id/interest', requireAuth, validate(interestSchema), async (req, res) => {
  try {
    const idea = await prisma.idea.findUnique({
      where: { id: req.params.id },
      select: { id: true, title: true, submitterId: true, isPublic: true, status: true },
    });
    if (!idea || !idea.isPublic || idea.status !== 'APPROVED') return fail(res, 'Idea not found', 404);
    if (idea.submitterId === req.user.id) {
      return fail(res, 'This is your own idea — collaborators can request to join you!', 400);
    }
    const existing = await prisma.joinRequest.findFirst({
      where: { ideaId: idea.id, applicantId: req.user.id, status: 'PENDING' },
    });
    if (existing) return fail(res, 'You already have a pending request or invitation for this idea', 409);

    const reqRow = await prisma.joinRequest.create({
      data: {
        type: 'REQUEST',
        ideaId: idea.id,
        applicantId: req.user.id,
        message: req.body.message || "I'd love to collaborate on developing this idea.",
        skillsOffered: req.body.skillsOffered || [],
        status: 'PENDING',
      },
    });

    await notify({
      userId: idea.submitterId,
      actorId: req.user.id,
      type: 'JOIN_REQUEST',
      title: 'New collaboration request',
      message: `${req.user.name} wants to collaborate on "${idea.title}".`,
      link: `/ideas/${idea.id}`,
    });

    return ok(res, reqRow, 'Collaboration request sent to the idea owner!', 201);
  } catch (err) {
    return dbFail(res, err);
  }
});

// POST /api/v1/ideas/:id/invite — idea owner or admin invites a collaborator.
router.post('/ideas/:id/invite', requireAuth, validate(inviteCollaboratorSchema), async (req, res) => {
  try {
    const idea = await prisma.idea.findUnique({
      where: { id: req.params.id },
      select: { id: true, title: true, submitterId: true },
    });
    if (!idea) return fail(res, 'Idea not found', 404);
    if (idea.submitterId !== req.user.id && req.user.role !== 'ADMIN') {
      return fail(res, 'Only the idea owner or an admin can invite collaborators', 403);
    }

    const invitee = req.body.userId
      ? await prisma.user.findUnique({ where: { id: req.body.userId }, select: { id: true, name: true, isActive: true } })
      : req.body.email
        ? await prisma.user.findUnique({ where: { email: req.body.email.toLowerCase() }, select: { id: true, name: true, isActive: true } })
        : await prisma.user.findFirst({ where: { username: req.body.username.replace(/^@/, '').toLowerCase() }, select: { id: true, name: true, isActive: true } });
    if (!invitee || !invitee.isActive) return fail(res, 'User not found with that email or @username', 404);
    if (invitee.id === idea.submitterId) return fail(res, 'You cannot invite the idea owner', 400);

    const existing = await prisma.joinRequest.findFirst({
      where: { ideaId: idea.id, applicantId: invitee.id, status: 'PENDING' },
    });
    if (existing) return fail(res, `${invitee.name} already has a pending request or invitation for this idea`, 409);

    const invite = await prisma.joinRequest.create({
      data: {
        type: 'INVITE',
        ideaId: idea.id,
        applicantId: invitee.id,
        invitedById: req.user.id,
        proposedRole: req.body.proposedRole || 'Collaborator',
        message: req.body.message || `You were invited to collaborate on "${idea.title}".`,
        status: 'PENDING',
      },
    });

    await notify({
      userId: invitee.id,
      actorId: req.user.id,
      type: 'INVITATION',
      title: 'Idea collaboration invitation',
      message: `${req.user.name} invited you to join "${idea.title}"${req.body.proposedRole ? ` as ${req.body.proposedRole}` : ''}.`,
      link: '/workspace',
    });

    return ok(res, invite, `Invitation sent to ${invitee.name}.`, 201);
  } catch (err) {
    return dbFail(res, err);
  }
});

// GET /api/v1/ideas/:id/requests — idea owner or admin views requests.
router.get('/ideas/:id/requests', requireAuth, async (req, res) => {
  try {
    const idea = await prisma.idea.findUnique({
      where: { id: req.params.id },
      select: { id: true, submitterId: true },
    });
    if (!idea) return fail(res, 'Idea not found', 404);
    if (req.user.role !== 'ADMIN' && idea.submitterId !== req.user.id) {
      return fail(res, 'Only the idea owner or an admin can view requests', 403);
    }

    const items = await prisma.joinRequest.findMany({
      where: { ideaId: idea.id },
      orderBy: { createdAt: 'desc' },
      include: {
        applicant: {
          select: {
            id: true, name: true, username: true, avatarUrl: true,
            college: true, department: true, year: true, skills: true, githubUrl: true,
          },
        },
      },
    });
    return ok(res, items);
  } catch (err) {
    return dbFail(res, err);
  }
});

// POST /api/v1/ideas/:id/review — admin moderation workflow.
router.post('/ideas/:id/review', requireAuth, requireRole('ADMIN'), validate(reviewIdeaSchema), async (req, res) => {
  try {
    const idea = await prisma.idea.findUnique({ where: { id: req.params.id } });
    if (!idea) return fail(res, 'Idea not found', 404);

    const { action, note } = req.body;
    const next = {
      APPROVE: { status: 'APPROVED', isPublic: true, reviewerNote: note || null },
      REJECT: { status: 'REJECTED', isPublic: false, reviewerNote: note || null },
      REQUEST_CHANGES: { status: 'CHANGES_REQUESTED', isPublic: false, reviewerNote: note },
    }[action];

    const updated = await prisma.idea.update({ where: { id: idea.id }, data: next });
    const messages = {
      APPROVE: 'Idea approved — visible in Explore Ideas.',
      REJECT: 'Idea rejected.',
      REQUEST_CHANGES: 'Changes requested — the creator has been notified.',
    };

    await notify({
      userId: idea.submitterId,
      actorId: req.user.id,
      type: 'IDEA_REVIEW',
      title: `Idea review: ${action.replace(/_/g, ' ').toLowerCase()}`,
      message: `${idea.title}: ${messages[action]}${note ? ` Note: ${note}` : ''}`,
      link: `/ideas/${idea.id}`,
    });

    return ok(res, updated, messages[action]);
  } catch (err) {
    return dbFail(res, err);
  }
});

export default router;
