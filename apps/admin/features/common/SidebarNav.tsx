"use client";

import { cn } from "@makkigo/ui";
import { Car, CloudDownload, Gift, Inbox, LayoutDashboard, Sparkles, Store, UserCog } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import type { LucideIcon } from "lucide-react";

type NavChild = { href: string; label: string; isActive: (pathname: string) => boolean };
type NavItem = { href: string; label: string; icon: LucideIcon; children?: readonly NavChild[] };

const isLuckyWinnersPath = (pathname: string) =>
  pathname.startsWith("/lucky-winners") || /^\/lucky-events\/\d+\/winners/.test(pathname);

const ITEMS: readonly NavItem[] = [
  { href: "/", label: "대시보드", icon: LayoutDashboard },
  { href: "/merchants", label: "업체", icon: Store },
  { href: "/merchant-import", label: "업체 수집", icon: CloudDownload },
  { href: "/merchant-admins", label: "업체 관리자", icon: UserCog },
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

export default function SidebarNav() {
  const pathname = usePathname();

  return (
    <nav className="flex flex-col gap-1">
      {ITEMS.map(({ href, label, icon: Icon, children }) => {
        if (children) {
          const open = children.some((child) => child.isActive(pathname));
          return (
            <div key={href} className="flex flex-col gap-1">
              <Link href={href} className={cn(linkClass(false), open && "text-(--base-color)")}>
                <Icon className="size-4" aria-hidden />
                {label}
              </Link>
              <ul className="ml-5 flex flex-col gap-0.5 border-l pl-2" aria-label={`${label} 메뉴`}>
                {children.map((child) => {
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
            </div>
          );
        }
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
