import { z } from "zod";

const staffRoleSchema = z.enum(["VALET_AGENT"]);
const onboardingStateSchema = z.enum(["ROLE_REQUIRED", "MERCHANT_REQUIRED", "COMPLETE"]);

const onboardingStatusResponseSchema = z.object({
  role: staffRoleSchema.nullable(),
  state: onboardingStateSchema,
  nextPath: z.enum(["/onboarding", "/"]),
  name: z.string().nullable(),
});

export { onboardingStateSchema, onboardingStatusResponseSchema, staffRoleSchema };
export type OnboardingState = z.infer<typeof onboardingStateSchema>;
export type OnboardingStatusResponse = z.infer<typeof onboardingStatusResponseSchema>;
export type StaffRole = z.infer<typeof staffRoleSchema>;
