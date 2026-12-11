import { Router } from 'express';
import prisma from '../../config/db.js';
import { ok, fail } from '../../utils/ApiResponse.js';
import { validate } from '../../middleware/validate.js';
import { requireAuth, optionalAuth } from '../../middleware/auth.js';
import { strictLimiter } from '../../middleware/rateLimiter.js';
import { reactionSchema, commentSchema } from '../../validators/social.validators.js';
import { notify } from '../../utils/notifications.js';

const router = Router();
const DB_DOWN = 'Database unavailable — check DATABASE_URL and that start-mongo.cmd is running';

function dbFail(res, err) {
  console.error(err);
  return fail(res, DB_DOWN, 503);
}

const authorSelect = {
  select: {
    id: true, name: true, username: true, avatarUrl: true,
    college: true, department: true, year: true,
  },
};

async function resolveTarget(targetType, targetId) {
  if (targetType === 'IDEA') {
    const row = await prisma.idea.findUnique({
      where: { id: targetId },
      select: { id: true, title: true, submitterId: true, likeCount: true },
    });
    return row ? { model: 'idea', ownerId: row.submitterId, label: row.title, link: `/ideas/${row.id}`, likeCount: row.likeCount } : null;
  }
  if (targetType === 'PROJECT') {
    const row = await prisma.project.findUnique({
      where: { id: targetId },
      select: { id: true, name: true, leadId: true, likeCount: true },
    });
    return row ? { model: 'project', ownerId: row.leadId, label: row.name, link: `/projects/${row.id}`, likeCount: row.likeCount } : null;
  }
  if (targetType === 'POST') {
    const row = await prisma.communityPost.findUnique({
      where: { id: targetId },
      select: { id: true, title: true, authorId: true, likeCount: true },
    });
    return row ? { model: 'communityPost', ownerId: row.authorId, label: row.title, link: '/community', likeCount: row.likeCount } : null;
  }
  return null;
}

// POST /api/v1/reactions/toggle — toggle LIKE or BOOKMARK on IDEA, PROJECT, or POST.
router.post('/reactions/toggle', requireAuth, validate(reactionSchema), async (req, res) => {
  try {
    const { targetType, targetId, kind } = req.body;
    const target = await resolveTarget(targetType, targetId);
    if (!target) return fail(res, 'Target item not found', 404);

    const existing = await prisma.reaction.findFirst({
      where: { userId: req.user.id, targetType, targetId, kind },
    });

    let active;
    let likeCount = target.likeCount;

    if (existing) {
      await prisma.reaction.delete({ where: { id: existing.id } });
      active = false;
      if (kind === 'LIKE') {
        likeCount = Math.max(0, target.likeCount - 1);
        await prisma[target.model].update({ where: { id: targetId }, data: { likeCount } });
      }
    } else {
      await prisma.reaction.create({
        data: { userId: req.user.id, targetType, targetId, kind },
      });
      active = true;
      if (kind === 'LIKE') {
        likeCount = target.likeCount + 1;
        await prisma[target.model].update({ where: { id: targetId }, data: { likeCount } });
        if (target.ownerId) {
          await notify({
            userId: target.ownerId,
            actorId: req.user.id,
            type: 'LIKE',
            title: 'Someone liked your work',
            message: `${req.user.name} liked "${target.label}".`,
            link: target.link,
          });
        }
      }
    }

    return ok(res, { active, likeCount });
  } catch (err) {
    return dbFail(res, err);
  }
});

// GET /api/v1/bookmarks — authenticated user's bookmarked ideas, projects, and posts.
router.get('/bookmarks', requireAuth, async (req, res) => {
  try {
    const rows = await prisma.reaction.findMany({
      where: { userId: req.user.id, kind: 'BOOKMARK' },
      orderBy: { createdAt: 'desc' },
    });

    const ideaIds = rows.filter((r) => r.targetType === 'IDEA').map((r) => r.targetId);
    const projectIds = rows.filter((r) => r.targetType === 'PROJECT').map((r) => r.targetId);
    const postIds = rows.filter((r) => r.targetType === 'POST').map((r) => r.targetId);

    const [ideas, projects, posts] = await Promise.all([
      ideaIds.length
        ? prisma.idea.findMany({
            where: { id: { in: ideaIds }, isPublic: true },
            select: { id: true, title: true, category: true, currentStage: true, problemStatement: true, likeCount: true },
          })
        : [],
      projectIds.length
        ? prisma.project.findMany({
            where: { id: { in: projectIds } },
            select: { id: true, name: true, category: true, status: true, description: true, likeCount: true },
          })
        : [],
      postIds.length
        ? prisma.communityPost.findMany({
            where: { id: { in: postIds } },
            include: { author: authorSelect },
          })
        : [],
    ]);

    return ok(res, { ideas, projects, posts });
  } catch (err) {
    return dbFail(res, err);
  }
});

// GET /api/v1/comments?ideaId=... | projectId=... | postId=...
router.get('/comments', optionalAuth, async (req, res) => {
  try {
    const { ideaId, projectId, postId } = req.query;
    if (!ideaId && !projectId && !postId) {
      return fail(res, 'Specify ideaId, projectId, or postId', 400);
    }
    const where = ideaId ? { ideaId } : projectId ? { projectId } : { postId };
    const all = await prisma.comment.findMany({
      where,
      orderBy: { createdAt: 'asc' },
      include: { author: authorSelect },
    });

    const byParent = new Map();
    const roots = [];
    for (const c of all) {
      if (c.parentId) {
        const list = byParent.get(c.parentId) ?? [];
        list.push(c);
        byParent.set(c.parentId, list);
      } else {
        roots.push({ ...c, replies: [] });
      }
    }
    for (const root of roots) {
      root.replies = byParent.get(root.id) ?? [];
    }

    return ok(res, roots);
  } catch (err) {
    return dbFail(res, err);
  }
});

// POST /api/v1/comments — post a comment or reply.
router.post('/comments', requireAuth, strictLimiter, validate(commentSchema), async (req, res) => {
  try {
    const { body, ideaId, projectId, postId, parentId } = req.body;

    let targetOwnerId = null;
    let targetTitle = '';
    let link = '/';

    if (ideaId) {
      const idea = await prisma.idea.findUnique({ where: { id: ideaId }, select: { id: true, title: true, submitterId: true } });
      if (!idea) return fail(res, 'Idea not found', 404);
      targetOwnerId = idea.submitterId;
      targetTitle = idea.title;
      link = `/ideas/${idea.id}`;
    } else if (projectId) {
      const project = await prisma.project.findUnique({ where: { id: projectId }, select: { id: true, name: true, leadId: true } });
      if (!project) return fail(res, 'Project not found', 404);
      targetOwnerId = project.leadId;
      targetTitle = project.name;
      link = `/projects/${project.id}`;
    } else if (postId) {
      const post = await prisma.communityPost.findUnique({ where: { id: postId }, select: { id: true, title: true, authorId: true } });
      if (!post) return fail(res, 'Post not found', 404);
      targetOwnerId = post.authorId;
      targetTitle = post.title;
      link = '/community';
    }

    let parentAuthorId = null;
    if (parentId) {
      const parent = await prisma.comment.findUnique({ where: { id: parentId }, select: { id: true, authorId: true } });
      if (!parent) return fail(res, 'Parent comment not found', 404);
      parentAuthorId = parent.authorId;
    }

    const comment = await prisma.comment.create({
      data: {
        body,
        authorId: req.user.id,
        ideaId: ideaId || null,
        projectId: projectId || null,
        postId: postId || null,
        parentId: parentId || null,
      },
      include: { author: authorSelect },
    });

    if (parentAuthorId) {
      await notify({
        userId: parentAuthorId,
        actorId: req.user.id,
        type: 'REPLY',
        title: 'New reply to your comment',
        message: `${req.user.name} replied on "${targetTitle}".`,
        link,
      });
    }
    if (targetOwnerId && targetOwnerId !== parentAuthorId) {
      await notify({
        userId: targetOwnerId,
        actorId: req.user.id,
        type: 'COMMENT',
        title: 'New comment',
        message: `${req.user.name} commented on "${targetTitle}".`,
        link,
      });
    }

    return ok(res, { ...comment, replies: [] }, 'Comment posted', 201);
  } catch (err) {
    return dbFail(res, err);
  }
});

// DELETE /api/v1/comments/:id — author or admin deletes comment and child replies.
router.delete('/comments/:id', requireAuth, async (req, res) => {
  try {
    const comment = await prisma.comment.findUnique({ where: { id: req.params.id }, select: { id: true, authorId: true } });
    if (!comment) return fail(res, 'Comment not found', 404);
    if (comment.authorId !== req.user.id && req.user.role !== 'ADMIN') {
      return fail(res, 'You can only delete your own comments', 403);
    }
    await prisma.comment.deleteMany({ where: { parentId: comment.id } });
    await prisma.comment.delete({ where: { id: comment.id } });
    return ok(res, null, 'Comment deleted');
  } catch (err) {
    return dbFail(res, err);
  }
});

export default router;
