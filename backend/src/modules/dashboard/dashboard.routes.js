import { Router } from 'express';
import prisma from '../../config/db.js';
import { ok, fail } from '../../utils/ApiResponse.js';
import { requireAuth } from '../../middleware/auth.js';
import { directoryUserSelect } from '../../utils/publicUser.js';

const router = Router();
const DB_DOWN = 'Database unavailable — check DATABASE_URL and that start-mongo.cmd is running';

const PUBLIC_STATUSES = [
  'APPROVED', 'TEAM_FORMATION', 'DEVELOPMENT', 'TESTING',
  'PROTOTYPE_READY', 'SHOWCASE', 'CONNECTED_WITH_ISDT', 'COMPLETED',
];

function scoreSkillOverlap(userSkills, itemSkills) {
  if (!userSkills.length || !itemSkills.length) return 0;
  const set = new Set(userSkills.map((s) => String(s).toLowerCase()));
  return itemSkills.reduce((acc, s) => acc + (set.has(String(s).toLowerCase()) ? 1 : 0), 0);
}

// GET /api/v1/dashboard — personalized workspace overview for the signed-in user.
router.get('/dashboard', requireAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const mySkills = Array.isArray(req.user.skills) ? req.user.skills : [];
    const myInterests = Array.isArray(req.user.interests) ? req.user.interests : [];
    const myTopics = [...mySkills, ...myInterests];

    const [
      myIdeasCount,
      myProjects,
      invitations,
      trendingIdeas,
      allOpenProjects,
      recentProjects,
      collaboratorsPool,
      recentNotifications,
      unreadNotifications,
      announcements,
    ] = await Promise.all([
      prisma.idea.count({ where: { submitterId: userId } }),
      prisma.project.findMany({
        where: { OR: [{ leadId: userId }, { members: { some: { userId } } }] },
        orderBy: { updatedAt: 'desc' },
        take: 6,
        select: {
          id: true, name: true, category: true, status: true, progress: true,
          leadId: true, openToCollaboration: true, updatedAt: true,
          lead: { select: { id: true, name: true, username: true } },
          _count: { select: { members: true, updates: true, joinRequests: true } },
        },
      }),
      prisma.joinRequest.findMany({
        where: { applicantId: userId, type: 'INVITE', status: 'PENDING' },
        orderBy: { createdAt: 'desc' },
        include: {
          project: { select: { id: true, name: true, category: true, status: true } },
          idea: { select: { id: true, title: true, category: true } },
          invitedBy: { select: { id: true, name: true, username: true, avatarUrl: true } },
        },
      }),
      prisma.idea.findMany({
        where: { isPublic: true, status: 'APPROVED' },
        orderBy: [{ likeCount: 'desc' }, { viewCount: 'desc' }, { createdAt: 'desc' }],
        take: 6,
        select: {
          id: true, title: true, category: true, currentStage: true, problemStatement: true,
          requiredSkills: true, likeCount: true, viewCount: true, openToCollaboration: true,
          submitter: { select: { id: true, name: true, username: true, avatarUrl: true } },
          _count: { select: { comments: true } },
        },
      }),
      prisma.project.findMany({
        where: { status: { in: PUBLIC_STATUSES }, NOT: { openToCollaboration: false } },
        orderBy: [{ likeCount: 'desc' }, { createdAt: 'desc' }],
        take: 20,
        select: {
          id: true, name: true, description: true, category: true, status: true, progress: true,
          technologies: true, requiredSkills: true, leadId: true, likeCount: true,
          lead: { select: { id: true, name: true, username: true } },
          members: { select: { userId: true } },
          _count: { select: { members: true } },
        },
      }),
      prisma.project.findMany({
        where: { status: { in: PUBLIC_STATUSES } },
        orderBy: { createdAt: 'desc' },
        take: 4,
        select: {
          id: true, name: true, description: true, category: true, status: true, progress: true,
          technologies: true, createdAt: true,
          lead: { select: { id: true, name: true, username: true } },
          _count: { select: { members: true } },
        },
      }),
      prisma.user.findMany({
        where: { isActive: true, NOT: { id: userId } },
        orderBy: { createdAt: 'desc' },
        take: 24,
        select: directoryUserSelect,
      }),
      prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 6,
        include: { actor: { select: { id: true, name: true, username: true, avatarUrl: true } } },
      }),
      prisma.notification.count({ where: { userId, isRead: false } }),
      prisma.announcement.findMany({
        where: { isPublished: true },
        orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
        take: 5,
        select: { id: true, title: true, body: true, isPinned: true, publishedAt: true, createdAt: true },
      }),
    ]);

    // Incoming requests for projects/ideas owned or led by user
    const [ledProjects, ownedIdeaIds] = await Promise.all([
      prisma.project.findMany({
        where: {
          OR: [
            { leadId: userId },
            { members: { some: { userId, role: 'LEAD' } } },
          ],
        },
        select: { id: true, sourceIdeaId: true },
      }),
      prisma.idea.findMany({ where: { submitterId: userId }, select: { id: true } }),
    ]);
    const pIds = ledProjects.map((p) => p.id);
    const iIds = [...new Set([...ownedIdeaIds.map((i) => i.id), ...ledProjects.map((p) => p.sourceIdeaId).filter(Boolean)])];

    const incomingRequestsRaw = pIds.length || iIds.length
      ? await prisma.joinRequest.findMany({
          where: {
            status: 'PENDING',
            OR: [
              ...(pIds.length ? [{ projectId: { in: pIds } }] : []),
              ...(iIds.length ? [{ ideaId: { in: iIds } }] : []),
            ],
          },
          orderBy: { createdAt: 'desc' },
          take: 12,
          include: {
            applicant: { select: { id: true, name: true, username: true, avatarUrl: true, skills: true } },
            project: { select: { id: true, name: true } },
            idea: { select: { id: true, title: true } },
          },
        })
      : [];
    const incomingRequests = incomingRequestsRaw.filter((r) => r.type !== 'INVITE').slice(0, 6);

    const recommendedProjects = allOpenProjects
      .filter((p) => p.leadId !== userId && !p.members.some((m) => m.userId === userId))
      .map((p) => ({
        ...p,
        matchScore: scoreSkillOverlap(myTopics, [...(p.requiredSkills ?? []), ...(p.technologies ?? [])]),
      }))
      .sort((a, b) => b.matchScore - a.matchScore || b.likeCount - a.likeCount)
      .slice(0, 4)
      .map(({ members, ...rest }) => rest);

    const suggestedCollaborators = collaboratorsPool
      .filter((u) => u.openToCollaborate !== false)
      .map((u) => ({
        ...u,
        matchScore: scoreSkillOverlap(myTopics, [...(u.skills ?? []), ...(u.interests ?? [])]),
      }))
      .sort((a, b) => b.matchScore - a.matchScore)
      .slice(0, 4);

    return ok(res, {
      stats: {
        myIdeasCount,
        myProjectsCount: myProjects.length,
        pendingInvitationsCount: invitations.length,
        incomingRequestsCount: incomingRequests.length,
        unreadNotifications,
      },
      myProjects,
      invitations,
      incomingRequests,
      recommendedProjects,
      trendingIdeas,
      recentProjects,
      suggestedCollaborators,
      recentNotifications,
      announcements,
    });
  } catch (err) {
    console.error(err);
    return fail(res, DB_DOWN, 503);
  }
});

export default router;
