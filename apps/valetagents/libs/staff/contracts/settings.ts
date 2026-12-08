import { z } from "zod";

import { WORK_TIME_PATTERN } from "../workTime";

const workTimeSchema = z.string().regex(WORK_TIME_PATTERN);

const workTimeBodySchema = z
  .object({ workStartTime: workTimeSchema, workEndTime: workTimeSchema })
  .strict()
  .refine(({ workStartTime, workEndTime }) => workStartTime !== workEndTime);

const notificationSettingBodySchema = z.object({ enabled: z.boolean() }).strict();

const bankAccountSchema = z
  .object({
    bankName: z.string().trim().min(1).max(20),
    accountNumber: z.string().trim().max(30).regex(/^\d+(?:-\d+)*$/),
    accountHolder: z.string().trim().min(1).max(30),
  })
  .strict();

const MAX_FEE = 1_000_000;

const feePolicySchema = z
  .object({
    baseMinutes: z.number().int().min(60).max(1440).multipleOf(60),
    baseFee: z.number().int().min(0).max(MAX_FEE),
    extraUnitMinutes: z.number().int().min(1).max(180),
    extraUnitFee: z.number().int().min(0).max(MAX_FEE),
  })
  .strict();

export { bankAccountSchema, feePolicySchema, notificationSettingBodySchema, workTimeBodySchema, workTimeSchema };
export type BankAccount = z.infer<typeof bankAccountSchema>;
export type FeePolicy = z.infer<typeof feePolicySchema>;
export type WorkTimeBody = z.infer<typeof workTimeBodySchema>;
