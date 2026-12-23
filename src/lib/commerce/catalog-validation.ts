import { z } from 'zod';

export const argumentFlavorSkus = ['ARG-CUMIN-01', 'ARG-CUMIN-CLOVE-01', 'ARG-CLOVE-01', 'ARG-MINT-01'] as const;
export type BundleSelection = { sku: typeof argumentFlavorSkus[number]; quantity: number }[];

const selectionSchema = z.array(z.object({
  sku: z.enum(argumentFlavorSkus),
  quantity: z.number().int().positive(),
}).strict()).min(1).refine(items => new Set(items.map(item => item.sku)).size === items.length)
  .refine(items => items.reduce((sum, item) => sum + item.quantity, 0) === 4);

export function validateArgumentBundle(value: unknown): value is BundleSelection {
  return selectionSchema.safeParse(value).success;
}