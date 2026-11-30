type StaffRole = "VALET_AGENT";

type OnboardingStatusResponse = {
  role: StaffRole | null;
  state: "ROLE_REQUIRED" | "MERCHANT_REQUIRED" | "COMPLETE";
  nextPath: "/onboarding" | "/";
  name: string | null;
};

export type { OnboardingStatusResponse, StaffRole };
