"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  RiBuilding2Line,
  RiCalendarCheckLine,
  RiCloseLine,
  RiContactsLine,
  RiDashboardLine,
  RiFileCopy2Line,
  RiFileTextLine,
  RiMailSendLine,
  RiMenuLine,
  RiSendPlane2Line,
  RiSettings3Line,
  type RemixiconComponentType,
} from "@remixicon/react";
import { Avatar, IconButton, Logo } from "@/components/ui";
import { api } from "@/lib/api";
import type { Profile } from "@/lib/types";
import { cn } from "@/lib/cn";
import { ThemeToggle } from "./theme-toggle";

interface NavItem {
  href: string;
  label: string;
  icon: RemixiconComponentType;
  exact?: boolean;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: "工作区",
    items: [{ href: "/", label: "工作台", icon: RiDashboardLine, exact: true }],
  },
  {
    label: "求职",
    items: [
      { href: "/resumes", label: "简历库", icon: RiFileTextLine },
      { href: "/contacts", label: "联系人", icon: RiContactsLine },
      { href: "/companies", label: "公司库", icon: RiBuilding2Line },
      { href: "/emails", label: "写邮件", icon: RiMailSendLine },
      { href: "/templates", label: "模板库", icon: RiFileCopy2Line },
      { href: "/campaigns", label: "发信活动", icon: RiSendPlane2Line },
      { href: "/tracking", label: "跟进", icon: RiCalendarCheckLine },
    ],
  },
  {
    label: "系统",
    items: [{ href: "/settings", label: "设置", icon: RiSettings3Line }],
  },
];

const FALLBACK_NAME = "求职者";
const FALLBACK_HEADLINE = "本地求职工作台";

const PAGE_TITLES: Array<{ href: string; label: string }> = [
  { href: "/resumes", label: "简历库" },
  { href: "/contacts", label: "联系人" },
  { href: "/companies", label: "公司库" },
  { href: "/emails", label: "写邮件" },
  { href: "/templates", label: "模板库" },
  { href: "/campaigns", label: "发信活动" },
  { href: "/tracking", label: "跟进" },
  { href: "/settings", label: "设置" },
];

function pageTitle(pathname: string) {
  if (pathname === "/") return "工作台";
  return (
    PAGE_TITLES.find(
      (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
    )?.label ?? "工作台"
  );
}

function isActive(pathname: string, item: NavItem): boolean {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function SidebarContent({
  pathname,
  displayName,
  headline,
  onNavigate,
  showLogo = true,
}: {
  pathname: string;
  displayName: string;
  headline: string;
  onNavigate?: () => void;
  showLogo?: boolean;
}) {
  return (
    <div className="flex h-full flex-col">
      {showLogo ? (
        <div className="px-5 pb-5 pt-6">
          <Link
            href="/"
            onClick={onNavigate}
            className="inline-flex rounded-[10px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
          >
            <Logo />
          </Link>
        </div>
      ) : null}

      <nav
        aria-label="主导航"
        className="min-h-0 flex-1 overflow-y-auto px-3 pb-4"
      >
        <div className="space-y-6">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <p className="mb-1.5 px-3 text-[11px] font-medium tracking-wide text-ink-3">
                {group.label}
              </p>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const active = isActive(pathname, item);
                  const Icon = item.icon;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={onNavigate}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "group relative flex h-10 items-center gap-2.5 rounded-[10px] px-3 text-[13px] font-medium transition-[background-color,color,box-shadow] duration-150",
                          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
                          active
                            ? "bg-linear-to-b from-accent-500 to-accent-600 text-white shadow-nav-selected"
                            : "text-ink-3 hover:bg-surface-hover hover:text-ink",
                        )}
                      >
                        <Icon
                          size={18}
                          aria-hidden
                          className={cn(
                            "shrink-0",
                            active
                              ? "text-white"
                              : "text-ink-3 group-hover:text-ink",
                          )}
                        />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </nav>

      <div className="p-3">
        <div className="flex items-center gap-2.5 rounded-[12px] border border-line bg-surface-raised p-2 shadow-card">
          <Avatar name={displayName} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium leading-tight text-ink">
              {displayName}
            </p>
            <p className="mt-0.5 truncate text-[11px] leading-tight text-ink-3">
              {headline}
            </p>
          </div>
          <ThemeToggle />
        </div>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const [profile, setProfile] = React.useState<Profile | null>(null);
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const drawerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    let alive = true;
    api
      .profile
      .get()
      .then((data) => {
        if (alive) setProfile(data);
      })
      .catch(() => {
        // Profile is decorative here; fall back to the seeded identity.
      });

    const handleProfileUpdate = (event: Event) => {
      const updated = (event as CustomEvent<Profile>).detail;
      if (updated) setProfile(updated);
    };
    window.addEventListener("outreach:profile-updated", handleProfileUpdate);

    return () => {
      alive = false;
      window.removeEventListener(
        "outreach:profile-updated",
        handleProfileUpdate,
      );
    };
  }, []);

  React.useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  React.useEffect(() => {
    if (!drawerOpen) return;
    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const getFocusable = () =>
      Array.from(
        drawerRef.current?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      );
    const frame = window.requestAnimationFrame(() => {
      getFocusable()[0]?.focus();
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setDrawerOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = getFocusable();
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || !drawerRef.current?.contains(active as Node)) {
          event.preventDefault();
          last.focus();
        }
      } else if (
        active === last ||
        !drawerRef.current?.contains(active as Node)
      ) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus?.();
    };
  }, [drawerOpen]);

  const displayName = profile?.full_name?.trim() || FALLBACK_NAME;
  const headline = profile?.headline?.trim() || FALLBACK_HEADLINE;

  return (
    <>
      <a
        href="#main-content"
        className="sr-only rounded-[8px] border border-line bg-surface-raised px-3 py-2 text-sm text-ink shadow-float focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60]"
      >
        跳到主要内容
      </a>

      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] border-r border-line bg-surface shadow-sidebar lg:block">
        <SidebarContent
          pathname={pathname}
          displayName={displayName}
          headline={headline}
        />
      </aside>

      <div
        className="min-h-screen bg-canvas lg:pl-[248px]"
        inert={drawerOpen ? true : undefined}
      >
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-line bg-surface-raised px-3 lg:hidden">
          <IconButton
            icon={RiMenuLine}
            label="打开导航"
            variant="ghost"
            size="md"
            onClick={() => setDrawerOpen(true)}
          />
          <Link
            href="/"
            className="inline-flex rounded-[10px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
          >
            <Logo size="sm" />
          </Link>
          <span className="ml-auto pr-1 text-[11px] font-medium tracking-wide text-ink-3">
            {pageTitle(pathname)}
          </span>
        </header>

        <main
          id="main-content"
          className="mx-auto w-full max-w-[1280px] px-5 py-6 sm:px-8 sm:py-8"
        >
          {children}
        </main>
      </div>

      {drawerOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-scrim animate-fade-in"
            onClick={() => setDrawerOpen(false)}
          />
          <div
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="导航菜单"
            className="absolute inset-y-0 left-0 flex w-[280px] max-w-[85vw] flex-col border-r border-line bg-surface shadow-sidebar animate-drawer-in"
          >
            <div className="flex items-center justify-between pb-1 pl-5 pr-3 pt-4">
              <Logo size="sm" />
              <IconButton
                icon={RiCloseLine}
                label="关闭导航"
                variant="ghost"
                size="sm"
                onClick={() => setDrawerOpen(false)}
              />
            </div>
            <div className="min-h-0 flex-1">
              <SidebarContent
                pathname={pathname}
                displayName={displayName}
                headline={headline}
                onNavigate={() => setDrawerOpen(false)}
                showLogo={false}
              />
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
