import { z } from 'zod';
import { IDEA_CATEGORIES, PROJECT_STATUSES } from '../config/constants.js';

const inList = (list, message) => z.string().refine((v) => list.includes(v), { message });

const normalizeUrl = (val) => {
  if (val === null || val === undefined) return val;
  const s = String(val).trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  return `https://${s}`;
};

const urlOrEmpty = z.preprocess(
  normalizeUrl,
  z.union([z.string().url('Must be a valid URL'), z.literal('')])
);

export const convertIdeaSchema = z.object({
  name: z.string().trim().min(4).max(150).optional(),
  leadId: z.string().trim().min(1).optional(),
  status: inList(PROJECT_STATUSES, 'Unknown status').optional(),
});

export const createStudentProjectSchema = z.object({
  name: z.string().trim().min(4, 'Project title must be at least 4 characters').max(150),
  description: z.string().trim().min(15, 'Description must be at least 15 characters').max(5000),
  problem: z.string().trim().min(10, 'Describe the problem (min 10 characters)').max(5000).optional(),
  solution: z.string().trim().min(10, 'Describe the solution (min 10 characters)').max(5000).optional(),
  category: inList(IDEA_CATEGORIES, 'Unknown category'),
  technologies: z.array(z.string().trim().max(50)).max(30).default([]),
  requiredSkills: z.array(z.string().trim().max(50)).max(20).default([]),
  status: inList(PROJECT_STATUSES, 'Unknown status').default('TEAM_FORMATION'),
  progress: z.number().int().min(0).max(100).default(15),
  coverImage: urlOrEmpty.nullable().optional(),
  images: z.array(z.preprocess(normalizeUrl, z.string().url('Must be a valid URL'))).max(10).default([]),
  githubUrl: urlOrEmpty.nullable().optional(),
  demoUrl: urlOrEmpty.nullable().optional(),
  openToCollaboration: z.boolean().default(true),
  hackathonTag: z.string().trim().max(80).nullable().optional(),
  leadId: z.string().trim().min(1).optional(),
});

export const updateProjectSchema = z
  .object({
    name: z.string().trim().min(4).max(150).optional(),
    description: z.string().trim().min(10).max(5000).optional(),
    problem: z.string().trim().min(10).max(5000).optional(),
    solution: z.string().trim().min(10).max(5000).optional(),
    category: inList(IDEA_CATEGORIES, 'Unknown category').optional(),
    technologies: z.array(z.string().trim().max(50)).max(30).optional(),
    requiredSkills: z.array(z.string().trim().max(50)).max(20).optional(),
    status: inList(PROJECT_STATUSES, 'Unknown status').optional(),
    progress: z.number().int().min(0).max(100).optional(),
    githubUrl: urlOrEmpty.nullable().optional(),
    demoUrl: urlOrEmpty.nullable().optional(),
    coverImage: urlOrEmpty.nullable().optional(),
    images: z.array(z.preprocess(normalizeUrl, z.string().url())).max(10).optional(),
    openToCollaboration: z.boolean().optional(),
    hackathonTag: z.string().trim().max(80).nullable().optional(),
    isFeatured: z.boolean().optional(),
    leadId: z.union([z.string().trim().min(1), z.literal(''), z.null()]).optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, { message: 'Nothing to update' });

export const projectStatusSchema = z.object({ status: inList(PROJECT_STATUSES, 'Unknown status') });

export const memberSchema = z
  .object({
    userId: z.string().trim().min(1).optional(),
    email: z.string().trim().email('Invalid email').optional(),
    role: z.enum(['LEAD', 'MEMBER']).default('MEMBER'),
    responsibility: z.string().trim().max(80).optional(),
  })
  .refine((d) => d.userId || d.email, { message: 'Provide a userId or email', path: ['userId'] });

export const memberRoleSchema = z
  .object({
    role: z.enum(['LEAD', 'MEMBER']).optional(),
    responsibility: z.string().trim().max(80).nullable().optional(),
  })
  .refine((d) => d.role !== undefined || d.responsibility !== undefined, { message: 'Nothing to update' });

export const projectInterestSchema = z.object({
  message: z.string().trim().min(3, 'Say a little more').max(1000).optional(),
  skillsOffered: z.array(z.string().trim().max(50)).max(15).optional(),
  proposedRole: z.string().trim().max(80).optional(),
});

export const inviteCollaboratorSchema = z
  .object({
    userId: z.string().trim().min(1).optional(),
    username: z.string().trim().min(2).max(40).optional(),
    email: z.string().trim().email('Invalid email').optional(),
    proposedRole: z.string().trim().max(80).optional(),
    message: z.string().trim().max(1000).optional(),
  })
  .refine((d) => d.userId || d.username || d.email, {
    message: 'Select a user or enter an email / @username',
    path: ['email'],
  });

export const requestReviewSchema = z.object({
  action: z.enum(['APPROVE', 'REJECT']),
  responsibility: z.string().trim().max(80).optional(),
});

export const respondInviteSchema = z.object({
  action: z.enum(['ACCEPT', 'DECLINE']),
});

export const projectUpdateSchema = z.object({
  title: z.string().trim().min(3).max(150),
  body: z.string().trim().min(10).max(5000),
  images: z.array(z.preprocess(normalizeUrl, z.string().url())).max(6).optional(),
});
