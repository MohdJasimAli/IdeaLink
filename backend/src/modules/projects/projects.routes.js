import { Router } from 'express';
import prisma from '../../config/db.js';
import { ok, fail } from '../../utils/ApiResponse.js';
import { optionalAuth } from '../../middleware/auth.js';

const router = Router();

// Statuses visible to the public — IDEA_SUBMITTED / UNDER_REVIEW stay private until approved.
const PUBLIC_STATUSES = [
  'APPROVED', 'TEAM_FORMATION', 'DEVELOPMENT', 'TESTING',
  'PROTOTYPE_READY', 'SHOWCASE', 'CONNECTED_WITH_ISDT', 'COMPLETED',
];

function dbFail(res, err) {
  console.error(err);
  return fail(res, 'Database unavailable — run migration and check DATABASE_URL', 503);
}

export async function listPublicProjects(req, res) {
  try {
    const {
      search = '',
      category,
      status,
      tech = '',
      skill = '',
      openToCollaboration,
      hackathon = '',
      sort = 'newest',
      page = 1,
      limit = 12,
    } = req.query;
    const take = Math.min(Math.max(parseInt(limit, 10) || 12, 1), 50);
    const pageNum = Math.max(parseInt(page, 10) || 1, 1);

    const where = {
      status: status && PUBLIC_STATUSES.includes(status) ? status : { in: PUBLIC_STATUSES },
      ...(category && { category }),
      ...(openToCollaboration === 'true' && { NOT: { openToCollaboration: false } }),
      ...(hackathon && { hackathonTag: { contains: hackathon, mode: 'insensitive' } }),
      ...(search && {
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
          { hackathonTag: { contains: search, mode: 'insensitive' } },
        ],
      }),
    };

    const select = {
      id: true, name: true, description: true, category: true, technologies: true,
      requiredSkills: true, status: true, progress: true, demoUrl: true, githubUrl: true,
      coverImage: true, openToCollaboration: true, hackathonTag: true, isFeatured: true,
      likeCount: true, leadId: true, createdAt: true, updatedAt: true,
      lead: { select: { id: true, name: true, username: true, avatarUrl: true, college: true } },
      _count: { select: { members: true, updates: true, comments: true } },
    };

    const orderBy =
      sort === 'trending'
        ? [{ likeCount: 'desc' }, { isFeatured: 'desc' }, { createdAt: 'desc' }]
        : [{ createdAt: 'desc' }];

    let items;
    let total;
    if (tech || skill) {
      const all = await prisma.project.findMany({ where, select, orderBy });
      const techNeedle = tech.trim().toLowerCase();
      const skillNeedle = skill.trim().toLowerCase();
      const filtered = all.filter((p) => {
        if (techNeedle && !(p.technologies ?? []).some((t) => String(t).toLowerCase().includes(techNeedle))) {
          return false;
        }
        if (skillNeedle && !(p.requiredSkills ?? []).some((s) => String(s).toLowerCase().includes(skillNeedle))) {
          return false;
        }
        return true;
      });
      total = filtered.length;
      items = filtered.slice((pageNum - 1) * take, pageNum * take);
    } else {
      [total, items] = await prisma.$transaction([
        prisma.project.count({ where }),
        prisma.project.findMany({
          where,
          orderBy,
          skip: (pageNum - 1) * take,
          take,
          select,
        }),
      ]);
    }

    let annotated = items;
    if (req.user && items.length) {
      const ids = items.map((p) => p.id);
      const [requests, memberships, reactions] = await Promise.all([
        prisma.joinRequest.findMany({
          where: { projectId: { in: ids }, applicantId: req.user.id },
          select: { projectId: true, status: true },
        }),
        prisma.projectMember.findMany({
          where: { projectId: { in: ids }, userId: req.user.id },
          select: { projectId: true },
        }),
        prisma.reaction.findMany({
          where: { userId: req.user.id, targetType: 'PROJECT', targetId: { in: ids } },
          select: { targetId: true, kind: true },
        }),
      ]);
      const requestMap = Object.fromEntries(requests.map((r) => [r.projectId, r.status]));
      const memberSet = new Set(memberships.map((m) => m.projectId));
      const likedSet = new Set(reactions.filter((r) => r.kind === 'LIKE').map((r) => r.targetId));
      const bookmarkedSet = new Set(reactions.filter((r) => r.kind === 'BOOKMARK').map((r) => r.targetId));
      annotated = items.map((p) => ({
        ...p,
        myInterest: requestMap[p.id] ?? null,
        viewerIsMember: memberSet.has(p.id),
        viewerIsLead: p.leadId === req.user.id,
        myLike: likedSet.has(p.id),
        myBookmark: bookmarkedSet.has(p.id),
      }));
    }

    return ok(res, { items: annotated, total, page: pageNum, limit: take });
  } catch (err) {
    return dbFail(res, err);
  }
}

export async function getPublicProject(req, res) {
  try {
    const project = await prisma.project.findFirst({
      where: { id: req.params.id },
      include: {
        lead: {
          select: {
            id: true, name: true, username: true, avatarUrl: true,
            college: true, department: true, year: true,
          },
        },
        members: {
          include: {
            user: {
              select: {
                id: true, name: true, username: true, avatarUrl: true,
                college: true, department: true, year: true, skills: true,
              },
            },
          },
          orderBy: { joinedAt: 'asc' },
        },
        updates: {
          orderBy: { createdAt: 'desc' },
          include: { author: { select: { id: true, name: true, username: true, avatarUrl: true } } },
        },
        sourceIdea: { select: { id: true, title: true, category: true } },
        _count: { select: { comments: true } },
      },
    });
    if (!project) return fail(res, 'Project not found', 404);

    const isLead = req.user
      ? project.leadId === req.user.id || project.members.some((m) => m.userId === req.user.id && m.role === 'LEAD')
      : false;
    const isAdmin = req.user?.role === 'ADMIN';
    const isMember = req.user ? project.members.some((m) => m.userId === req.user.id) : false;

    if (!PUBLIC_STATUSES.includes(project.status) && !isLead && !isAdmin && !isMember) {
      return fail(res, 'Project not found', 404);
    }

    let myInterest = null;
    let myLike = false;
    let myBookmark = false;
    let joinRequests = undefined;

    if (req.user) {
      const [request, reactions] = await Promise.all([
        prisma.joinRequest.findFirst({
          where: {
            applicantId: req.user.id,
            status: { in: ['PENDING', 'APPROVED'] },
            OR: [
              { projectId: project.id },
              ...(project.sourceIdeaId ? [{ ideaId: project.sourceIdeaId }] : []),
            ],
          },
          select: { id: true, status: true, type: true, createdAt: true },
        }),
        prisma.reaction.findMany({
          where: { userId: req.user.id, targetType: 'PROJECT', targetId: project.id },
          select: { kind: true },
        }),
      ]);
      myInterest = request;
      myLike = reactions.some((r) => r.kind === 'LIKE');
      myBookmark = reactions.some((r) => r.kind === 'BOOKMARK');

      if (isLead || isAdmin) {
        joinRequests = await prisma.joinRequest.findMany({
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
                college: true, department: true, year: true, skills: true, githubUrl: true,
              },
            },
          },
        });
      }
    }

    return ok(res, {
      ...project,
      viewerIsLead: isLead,
      viewerIsMember: isMember,
      myInterest,
      myLike,
      myBookmark,
      ...(joinRequests !== undefined ? { joinRequests } : {}),
    });
  } catch (err) {
    return dbFail(res, err);
  }
}

router.get('/projects', optionalAuth, listPublicProjects);
router.get('/projects/:id', optionalAuth, getPublicProject);

export default router;
