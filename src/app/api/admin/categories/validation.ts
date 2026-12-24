import { z } from 'zod';

export const categorySchema = z.object({
    name: z.string().trim().min(1).max(200),
    slug: z.string().trim().max(200).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    description: z.string().trim().max(10000).nullable().optional(),
    isActive: z.boolean().optional(),
    sortOrder: z.number().int().min(-2147483648).max(2147483647).optional(),
}).strict();

export const categoryUpdateSchema = categorySchema.partial().refine(value => Object.keys(value).length > 0);