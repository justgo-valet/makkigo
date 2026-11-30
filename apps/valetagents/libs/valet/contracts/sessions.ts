import { z } from "zod";

const BOOTH_VALET_SESSION_STATUSES = [
  "ARRIVING",
  "PARKED",
  "PICKUP_REQUESTED",
  "PICKUP_PREPARING",
] as const;

const valetSessionSchema = z.object({
  id: z.number().int().positive(),
  status: z.enum(BOOTH_VALET_SESSION_STATUSES),
  plateNumber: z.string(),
  ticketNumber: z.number().int().positive().nullable(),
  merchantName: z.string().nullable(),
  carImageUrl: z.string().url(),
  expectedArrivalAt: z.string().datetime().nullable(),
  arrivalDelayMinutes: z.number().int().positive().nullable(),
  parkedAt: z.string().datetime().nullable(),
  pickupRequestedAt: z.string().datetime().nullable(),
  fee: z.number().int().nullable(),
});

const valetSessionListResponseSchema = z.object({
  items: z.array(valetSessionSchema),
  completedCount: z.number().int().nonnegative(),
  notificationsEnabled: z.boolean(),
});

export {
  BOOTH_VALET_SESSION_STATUSES,
  valetSessionListResponseSchema,
  valetSessionSchema,
};
export type ValetSession = z.infer<typeof valetSessionSchema>;
export type ValetSessionListResponse = z.infer<typeof valetSessionListResponseSchema>;
