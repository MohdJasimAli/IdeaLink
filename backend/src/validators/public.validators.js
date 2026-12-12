import { z } from 'zod';

const normalizeOptionalUrl = (v) => {
  if (typeof v !== 'string') return v;
  const s = v.trim();
  if (!s) return '';
  return /^https?:\/\//i.test(s) ? s : `https://${s}`;
};

const optionalUrl = z.preprocess(normalizeOptionalUrl, z.union([z.string().url(), z.literal('')])).optional();

export const contactSchema = z.object({
  name: z.string().trim().min(2, 'Name is too short').max(100),
  email: z.string().trim().email('Invalid email').max(150),
  subject: z.string().trim().max(150).optional(),
  message: z.string().trim().min(10, 'Message must be at least 10 characters').max(3000),
});

export const eventRegisterSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email('Invalid email').max(150),
  phone: z.string().trim().max(20).optional(),
});

export const hostEventSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(150),
  description: z.string().trim().min(10, 'Description must be at least 10 characters').max(5000),
  venue: z.string().trim().max(200).optional(),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date().optional(),
  imageUrl: optionalUrl,
  maxSeats: z.coerce.number().int().min(1).max(5000).optional(),
});
