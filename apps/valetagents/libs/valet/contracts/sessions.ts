import { z } from "zod";

const BOOTH_VALET_SESSION_STATUSES = [
  "ARRIVING",
  "PARKED",
  "PICKUP_REQUESTED",
  "PICKUP_PREPARING",
] as const;

const boothValetSessionSchema = z.object({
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

const boothValetSessionListResponseSchema = z.object({
  items: z.array(boothValetSessionSchema),
  completedCount: z.number().int().nonnegative(),
  notificationsEnabled: z.boolean(),
});

export {
  BOOTH_VALET_SESSION_STATUSES,
  boothValetSessionListResponseSchema,
  boothValetSessionSchema,
};
export type BoothValetSession = z.infer<typeof boothValetSessionSchema>;
export type BoothValetSessionListResponse = z.infer<typeof boothValetSessionListResponseSchema>;
