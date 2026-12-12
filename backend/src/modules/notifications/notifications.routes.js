import { Router } from 'express';
import prisma from '../../config/db.js';
import { ok, fail } from '../../utils/ApiResponse.js';
import { requireAuth } from '../../middleware/auth.js';

const router = Router();
const DB_DOWN = 'Database unavailable — check DATABASE_URL and that start-mongo.cmd is running';

function dbFail(res, err) {
  console.error(err);
  return fail(res, DB_DOWN, 503);
}

// GET /api/v1/notifications — list current user's notifications & unread count.
router.get('/notifications', requireAuth, async (req, res) => {
  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 30, 1), 100);
    const [items, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: { userId: req.user.id },
        orderBy: { createdAt: 'desc' },
        take: limit,
        include: {
          actor: { select: { id: true, name: true, username: true, avatarUrl: true } },
        },
      }),
      prisma.notification.count({ where: { userId: req.user.id, isRead: false } }),
    ]);
    return ok(res, { items, unreadCount });
  } catch (err) {
    return dbFail(res, err);
  }
});

// PATCH /api/v1/notifications/:id/read — mark single notification read.
router.patch('/notifications/:id/read', requireAuth, async (req, res) => {
  try {
    const item = await prisma.notification.findUnique({ where: { id: req.params.id }, select: { id: true, userId: true } });
    if (!item || item.userId !== req.user.id) return fail(res, 'Notification not found', 404);
    const updated = await prisma.notification.update({ where: { id: item.id }, data: { isRead: true } });
    return ok(res, updated);
  } catch (err) {
    return dbFail(res, err);
  }
});

// POST /api/v1/notifications/read-all — mark all as read by removing all notifications for the user.
router.post('/notifications/read-all', requireAuth, async (req, res) => {
  try {
    const result = await prisma.notification.deleteMany({
      where: { userId: req.user.id },
    });
    return ok(res, { deleted: result.count }, 'All notifications marked as read and cleared.');
  } catch (err) {
    return dbFail(res, err);
  }
});

export default router;
