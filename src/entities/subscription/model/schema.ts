import { z } from 'zod';

const timestamp = z.iso.datetime({ offset: true });
const count = z.number().int().nonnegative();

export const subscriptionSchema = z.object({
  plan: z.string().nullable(),
  status: z.enum(['none', 'trialing', 'active', 'expired', 'canceled']),
  source: z.enum(['trial', 'promo', 'manual', 'payment']).nullable(),
  isActive: z.boolean(),
  isTrial: z.boolean(),
  trialUsed: z.boolean(),
  trialEndsAt: timestamp.nullable(),
  periodStart: timestamp.nullable(),
  periodEnd: timestamp.nullable(),
  periodEndsOn: z.iso.date().nullable(),
  daysLeft: count,
  secondsLeft: count,
  enforced: z.boolean(),
  actions: z.array(
    z.object({
      code: z.enum(['subscribe', 'renew']),
      available: z.boolean(),
      reason: z.literal('payments_unavailable').nullable(),
    }),
  ),
  serverNow: timestamp,
});

const decimal = z
  .union([
    z.number(),
    z
      .string()
      .regex(/^\d+(?:\.\d+)?$/)
      .transform(Number),
  ])
  .pipe(z.number().nonnegative());

export const tariffSchema = z.object({
  code: z.string().min(1),
  title: z.string().min(1),
  duration_days: z.number().int().positive(),
  price_kgs: decimal,
  version: z.number().int().positive(),
  effective_from: timestamp,
});

export const tariffsSchema = z.object({
  items: z.array(tariffSchema),
  promo_enabled: z.boolean().optional().default(false),
});
export const quoteSchema = z.object({
  base_price: decimal,
  final_price: decimal,
  discount_amount: decimal,
  applied_pct: decimal,
  cap_pct: decimal,
  capped: z.boolean(),
  applied: z.array(z.object({ code: z.string(), discount_pct: decimal })),
});

export const orderSchema = z.object({
  orderId: z.uuid(),
  status: z.enum(['created', 'paid', 'canceled', 'expired']),
  tariff: z.string().min(1),
  tariffTitle: z.string(),
  durationDays: z.number().int().positive(),
  baseAmountKgs: decimal,
  amountKgs: decimal,
  promoCodes: z.array(z.string()),
  paymentUrl: z.url({ protocol: /^https$/ }).nullable(),
  expiresAt: timestamp,
  paidAt: timestamp.nullable(),
  serverNow: timestamp,
});

export type Order = z.infer<typeof orderSchema>;
export type Subscription = z.infer<typeof subscriptionSchema>;
export type Tariff = z.infer<typeof tariffSchema>;
