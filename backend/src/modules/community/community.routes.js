import { Router } from 'express';
import prisma from '../../config/db.js';
import { ok, fail } from '../../utils/ApiResponse.js';
import { validate } from '../../middleware/validate.js';
import { requireAuth, optionalAuth } from '../../middleware/auth.js';
import { strictLimiter } from '../../middleware/rateLimiter.js';
import { communityPostSchema } from '../../validators/social.validators.js';

const router = Router();
const DB_DOWN = 'Database unavailable — check DATABASE_URL and that start-mongo.cmd is running';

function dbFail(res, err) {
  console.error(err);
  return fail(res, DB_DOWN, 503);
}

// GET /api/v1/community/posts — list community feed posts.
router.get('/community/posts', optionalAuth, async (req, res) => {
  try {
    const { type = '', tag = '', search = '', page = 1, limit = 15 } = req.query;
    const take = Math.min(Math.max(parseInt(limit, 10) || 15, 1), 50);
    const pageNum = Math.max(parseInt(page, 10) || 1, 1);

    const where = {
      ...(type && { type }),
      ...(search && {
        OR: [
          { title: { contains: search, mode: 'insensitive' } },
          { body: { contains: search, mode: 'insensitive' } },
        ],
      }),
    };

    const all = await prisma.communityPost.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        author: {
          select: {
            id: true, name: true, username: true, avatarUrl: true,
            college: true, department: true, year: true,
          },
        },
        _count: { select: { comments: true } },
      },
    });

    const tagNeedle = tag.trim().toLowerCase();
    const filtered = tagNeedle
      ? all.filter((p) => (p.tags ?? []).some((t) => String(t).toLowerCase().includes(tagNeedle)))
      : all;

    const total = filtered.length;
    let items = filtered.slice((pageNum - 1) * take, pageNum * take);

    if (req.user && items.length) {
      const ids = items.map((p) => p.id);
      const reactions = await prisma.reaction.findMany({
        where: { userId: req.user.id, targetType: 'POST', targetId: { in: ids } },
        select: { targetId: true, kind: true },
      });
      const likedSet = new Set(reactions.filter((r) => r.kind === 'LIKE').map((r) => r.targetId));
      const bookmarkedSet = new Set(reactions.filter((r) => r.kind === 'BOOKMARK').map((r) => r.targetId));
      items = items.map((p) => ({
        ...p,
        myLike: likedSet.has(p.id),
        myBookmark: bookmarkedSet.has(p.id),
      }));
    }

    return ok(res, { items, total, page: pageNum, limit: take });
  } catch (err) {
    return dbFail(res, err);
  }
});

// POST /api/v1/community/posts — create a community post.
router.post('/community/posts', requireAuth, strictLimiter, validate(communityPostSchema), async (req, res) => {
  try {
    const { imageUrl, projectId, ideaId, ...rest } = req.body;
    const post = await prisma.communityPost.create({
      data: {
        ...rest,
        imageUrl: imageUrl || null,
        projectId: projectId || null,
        ideaId: ideaId || null,
        authorId: req.user.id,
      },
      include: {
        author: {
          select: {
            id: true, name: true, username: true, avatarUrl: true,
            college: true, department: true, year: true,
          },
        },
        _count: { select: { comments: true } },
      },
    });
    return ok(res, { ...post, myLike: false, myBookmark: false }, 'Post published to community!', 201);
  } catch (err) {
    return dbFail(res, err);
  }
});

// DELETE /api/v1/community/posts/:id — author or admin deletes a post.
router.delete('/community/posts/:id', requireAuth, async (req, res) => {
  try {
    const post = await prisma.communityPost.findUnique({ where: { id: req.params.id }, select: { id: true, authorId: true } });
    if (!post) return fail(res, 'Post not found', 404);
    if (post.authorId !== req.user.id && req.user.role !== 'ADMIN') {
      return fail(res, 'Only the author or an admin can delete this post', 403);
    }
    await prisma.comment.deleteMany({ where: { postId: post.id, parentId: { not: null } } });
    await prisma.comment.deleteMany({ where: { postId: post.id } });
    await prisma.reaction.deleteMany({ where: { targetType: 'POST', targetId: post.id } });
    await prisma.communityPost.delete({ where: { id: post.id } });
    return ok(res, null, 'Post deleted');
  } catch (err) {
    return dbFail(res, err);
  }
});

export default router;
