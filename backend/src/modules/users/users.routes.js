import { Router } from 'express';
import prisma from '../../config/db.js';
import { ok, fail } from '../../utils/ApiResponse.js';
import { validate } from '../../middleware/validate.js';
import { requireAuth, optionalAuth } from '../../middleware/auth.js';
import { updateProfileSchema } from '../../validators/auth.validators.js';
import { publicUserSelect, directoryUserSelect } from '../../utils/publicUser.js';

const router = Router();
const DB_DOWN = 'Database unavailable — run migration and check DATABASE_URL';

router.get('/users/me', requireAuth, (req, res) => ok(res, req.user));

router.patch('/users/me', requireAuth, validate(updateProfileSchema), async (req, res) => {
  try {
    const data = { ...req.body };
    if (data.githubUrl === '') data.githubUrl = null;
    if (data.linkedinUrl === '') data.linkedinUrl = null;
    if (data.portfolioUrl === '') data.portfolioUrl = null;
    if (data.avatarUrl === '') data.avatarUrl = null;

    if (data.username) {
      const taken = await prisma.user.findFirst({
        where: { username: data.username, NOT: { id: req.user.id } },
        select: { id: true },
      });
      if (taken) return fail(res, 'That username is already taken', 409);
    }

    const user = await prisma.user.update({
      where: { id: req.user.id },
      data,
      select: publicUserSelect,
    });
    return ok(res, user, 'Profile updated');
  } catch (err) {
    console.error(err);
    return fail(res, DB_DOWN, 503);
  }
});

// GET /api/v1/users/collaborators — discover students by skill, interest, college, availability.
router.get('/users/collaborators', optionalAuth, async (req, res) => {
  try {
    const {
      search = '',
      skill = '',
      college = '',
      department = '',
      openToCollaborate,
      hackathonReady,
      page = 1,
      limit = 18,
    } = req.query;
    const take = Math.min(Math.max(parseInt(limit, 10) || 18, 1), 50);
    const pageNum = Math.max(parseInt(page, 10) || 1, 1);

    const where = {
      isActive: true,
      ...(openToCollaborate === 'true' && { NOT: { openToCollaborate: false } }),
      ...(hackathonReady === 'true' && { hackathonReady: true }),
      ...(college && { college: { contains: college, mode: 'insensitive' } }),
      ...(department && { department: { contains: department, mode: 'insensitive' } }),
      ...(search && {
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { username: { contains: search, mode: 'insensitive' } },
          { bio: { contains: search, mode: 'insensitive' } },
          { department: { contains: search, mode: 'insensitive' } },
          { college: { contains: search, mode: 'insensitive' } },
        ],
      }),
    };

    const all = await prisma.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      select: {
        ...directoryUserSelect,
        _count: { select: { ideas: true, memberships: true, ledProjects: true } },
      },
    });

    const skillNeedle = skill.trim().toLowerCase();
    const searchNeedle = search.trim().toLowerCase();
    const filtered = all.filter((u) => {
      const skills = (u.skills ?? []).map((s) => String(s).toLowerCase());
      const interests = (u.interests ?? []).map((s) => String(s).toLowerCase());
      if (skillNeedle && !skills.some((s) => s.includes(skillNeedle)) && !interests.some((i) => i.includes(skillNeedle))) {
        return false;
      }
      if (searchNeedle && !skillNeedle) {
        // already matched via DB OR, or could match skills/interests too; DB filter ran first.
        return true;
      }
      return true;
    });

    const total = filtered.length;
    const items = filtered.slice((pageNum - 1) * take, pageNum * take);
    return ok(res, { items, total, page: pageNum, limit: take });
  } catch (err) {
    console.error(err);
    return fail(res, DB_DOWN, 503);
  }
});

// GET /api/v1/users/:idOrUsername — full public student portfolio profile.
router.get('/users/:idOrUsername', optionalAuth, async (req, res) => {
  try {
    const key = req.params.idOrUsername;
    const user = await prisma.user.findFirst({
      where: {
        isActive: true,
        OR: [{ id: key }, { username: key.toLowerCase() }],
      },
      select: directoryUserSelect,
    });
    if (!user) return fail(res, 'User profile not found', 404);

    const [ideas, memberships, ledProjects] = await Promise.all([
      prisma.idea.findMany({
        where: { submitterId: user.id, isPublic: true, status: 'APPROVED' },
        orderBy: { createdAt: 'desc' },
        take: 12,
        select: {
          id: true, title: true, category: true, currentStage: true,
          problemStatement: true, likeCount: true, viewCount: true, createdAt: true,
        },
      }),
      prisma.projectMember.findMany({
        where: { userId: user.id },
        orderBy: { joinedAt: 'desc' },
        include: {
          project: {
            select: {
              id: true, name: true, description: true, category: true, status: true,
              progress: true, technologies: true, coverImage: true, githubUrl: true, demoUrl: true,
            },
          },
        },
      }),
      prisma.project.findMany({
        where: { leadId: user.id },
        orderBy: { updatedAt: 'desc' },
        select: {
          id: true, name: true, description: true, category: true, status: true,
          progress: true, technologies: true, coverImage: true, githubUrl: true, demoUrl: true,
        },
      }),
    ]);

    // Merge ledProjects and memberships into unique project list with user's role/responsibility.
    const projectMap = new Map();
    for (const p of ledProjects) {
      projectMap.set(p.id, { ...p, memberRole: 'LEAD', responsibility: 'Project Lead' });
    }
    for (const m of memberships) {
      if (m.project && !projectMap.has(m.project.id)) {
        projectMap.set(m.project.id, {
          ...m.project,
          memberRole: m.role,
          responsibility: m.responsibility || (m.role === 'LEAD' ? 'Project Lead' : 'Contributor'),
        });
      } else if (m.project && m.responsibility) {
        projectMap.get(m.project.id).responsibility = m.responsibility;
      }
    }

    return ok(res, {
      ...user,
      ideas,
      projects: [...projectMap.values()],
      stats: {
        ideasCount: ideas.length,
        projectsCount: projectMap.size,
      },
    });
  } catch (err) {
    console.error(err);
    return fail(res, DB_DOWN, 503);
  }
});

export default router;
