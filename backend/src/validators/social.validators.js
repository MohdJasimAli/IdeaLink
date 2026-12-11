import { z } from 'zod';
import { COMMUNITY_POST_TYPES } from '../config/constants.js';

const urlOrEmpty = z.union([z.string().trim().url('Must be a valid URL'), z.literal('')]);

export const reactionSchema = z.object({
  targetType: z.enum(['IDEA', 'PROJECT', 'POST']),
  targetId: z.string().trim().min(1, 'Target ID is required'),
  kind: z.enum(['LIKE', 'BOOKMARK']),
});

export const commentSchema = z
  .object({
    body: z.string().trim().min(2, 'Comment cannot be empty').max(2000),
    ideaId: z.string().trim().min(1).optional(),
    projectId: z.string().trim().min(1).optional(),
    postId: z.string().trim().min(1).optional(),
    parentId: z.string().trim().min(1).optional(),
  })
  .refine((d) => [d.ideaId, d.projectId, d.postId].filter(Boolean).length === 1, {
    message: 'Provide exactly one of ideaId, projectId, or postId',
  });

export const communityPostSchema = z.object({
  type: z.string().refine((v) => COMMUNITY_POST_TYPES.includes(v), { message: 'Unknown post type' }).default('DISCUSSION'),
  title: z.string().trim().min(4, 'Title must be at least 4 characters').max(160),
  body: z.string().trim().min(10, 'Share a bit more detail (min 10 characters)').max(6000),
  tags: z.array(z.string().trim().max(40)).max(12).default([]),
  imageUrl: urlOrEmpty.nullable().optional(),
  projectId: z.string().trim().min(1).nullable().optional(),
  ideaId: z.string().trim().min(1).nullable().optional(),
});
