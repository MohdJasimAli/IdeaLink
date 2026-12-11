import prisma from '../config/db.js';

/**
 * Safely persist an in-app notification without breaking the primary request
 * if notification creation fails. Skips self-notifications.
 */
export async function notify({ userId, actorId = null, type, title, message, link = null }) {
  if (!userId || (actorId && userId === actorId)) return null;
  try {
    return await prisma.notification.create({
      data: {
        userId,
        actorId,
        type,
        title,
        message,
        link,
      },
    });
  } catch (err) {
    console.error('[notify] failed:', err?.message);
    return null;
  }
}
