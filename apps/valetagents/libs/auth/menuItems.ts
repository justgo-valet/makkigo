import type { StaffRole } from "@/libs/onboarding/contracts/status";

interface MenuAccess {
  staffId?: number;
  role: StaffRole | null;
  onboarding?: boolean;
}

interface MenuItem {
  label: string;
  href: string;
}

const SETTINGS_ITEM: MenuItem = { label: "설정", href: "/settings" };

const getOnboardingMenu = (staffId: number, role: StaffRole | null): MenuAccess => ({
  staffId,
  role,
  onboarding: true,
});

const getMenuItems = ({ role, onboarding }: MenuAccess): MenuItem[] => {
  if (onboarding || role !== "VALET_AGENT") return [SETTINGS_ITEM];
  return [
    { label: "집계", href: "/history" },
    { label: "발렛 티켓", href: "/valet-tickets" },
    { label: "행운 스크래치", href: "/lucky-scratch" },
    { label: "스토어 QR", href: "/merchant-qr" },
    { label: "내 스토어", href: "/merchants" },
    SETTINGS_ITEM,
  ];
};

export { getMenuItems, getOnboardingMenu };
export type { MenuAccess, MenuItem };
