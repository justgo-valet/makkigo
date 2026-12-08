"use client";

import { cn } from "@makkigo/ui";
import { Car, ChevronDown, CloudDownload, Gift, Inbox, LayoutDashboard, Sparkles, Store, UserCog } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useId, useState } from "react";

import type { LucideIcon } from "lucide-react";

type NavChild = { href: string; label: string; isActive: (pathname: string) => boolean };
type NavItem = { href: string; label: string; icon: LucideIcon; children?: readonly NavChild[] };

const isLuckyWinnersPath = (pathname: string) =>
  pathname.startsWith("/lucky-winners") || /^\/lucky-events\/\d+\/winners/.test(pathname);

const ITEMS: readonly NavItem[] = [
  { href: "/", label: "대시보드", icon: LayoutDashboard },
  { href: "/merchants", label: "스토어", icon: Store },
  { href: "/merchant-import", label: "스토어 수집", icon: CloudDownload },
  { href: "/merchant-admins", label: "스토어 관리자", icon: UserCog },
  { href: "/merchant-account-requests", label: "계정 요청", icon: Inbox },
  { href: "/valet-sessions", label: "발렛 세션", icon: Car },
  { href: "/car-praises", label: "차종 칭찬 문구", icon: Sparkles },
  {
    href: "/lucky-events",
    label: "행운 스크래치",
    icon: Gift,
    children: [
      {
        href: "/lucky-events",
        label: "이벤트 목록",
        isActive: (pathname) =>
          pathname.startsWith("/lucky-events") && pathname !== "/lucky-events/new" && !isLuckyWinnersPath(pathname),
      },
      { href: "/lucky-events/new", label: "이벤트 만들기", isActive: (pathname) => pathname === "/lucky-events/new" },
      { href: "/lucky-winners", label: "당첨자 · 지급", isActive: isLuckyWinnersPath },
    ],
  },
];

const linkClass = (active: boolean) =>
  cn(
    "flex h-9 items-center gap-2 rounded-md px-3 text-sm font-medium transition-colors",
    active ? "bg-primary/10 text-primary" : "text-(--tertiary-color) hover:bg-black/5 hover:text-(--base-color)",
  );

// 소메뉴는 늘 펼쳐 두지 않는다: 그 메뉴 안의 화면에 있을 때만 펼치고, 위 항목을 눌러 직접 접고 펼 수도 있다
function NavGroup({
  label,
  icon: Icon,
  items,
  pathname,
}: Readonly<{ label: string; icon: LucideIcon; items: readonly NavChild[]; pathname: string }>) {
  const inside = items.some((child) => child.isActive(pathname));
  // 사용자가 직접 접거나 편 상태. 다른 화면으로 옮기면 다시 화면 기준으로 돌아간다
  const [toggled, setToggled] = useState<{ pathname: string; open: boolean } | null>(null);
  const open = toggled?.pathname === pathname ? toggled.open : inside;
  const listId = useId();

  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setToggled({ pathname, open: !open })}
        className={cn(linkClass(false), "w-full text-left", inside && "text-(--base-color)")}
      >
        <Icon className="size-4" aria-hidden />
        <span className="flex-1">{label}</span>
        <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <ul id={listId} className="ml-5 flex flex-col gap-0.5 border-l pl-2" aria-label={`${label} 메뉴`}>
          {items.map((child) => {
            const active = child.isActive(pathname);
            return (
              <li key={child.href}>
                <Link
                  href={child.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(linkClass(active), "h-8 px-2.5 text-[13px]")}
                >
                  {child.label}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function SidebarNav() {
  const pathname = usePathname();

  return (
    <nav className="flex flex-col gap-1">
      {ITEMS.map(({ href, label, icon: Icon, children }) => {
        if (children) return <NavGroup key={href} label={label} icon={Icon} items={children} pathname={pathname} />;
        const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined} className={linkClass(active)}>
            <Icon className="size-4" aria-hidden />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
