import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { ChevronDown, ChevronRight, ChevronsUpDown, LogOut, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { queryClient, useFirm, useLogout } from "@/shared/api";
import { useSession } from "@/shared/session/store";
import { cn } from "@/shared/ui";
import { activeChild, activeItem, NAV, ownsPath, type NavItem } from "@/shared/nav/nav";

/** The submenu that should be open for a path, keeping the currently open one when it also owns the page. */
const groupFor = (path: string, openId: string | null): string | null => {
  const item = activeItem(path, openId);
  return item?.children ? item.id : null;
};

const rowBase = "flex w-full shrink-0 cursor-pointer items-center gap-2.5 rounded-md px-3 py-2 text-left text-[14px]/[normal]";
const rowIdle = "font-normal text-text hover:bg-bg";
const rowActive = "bg-primary-soft font-semibold text-primary";

export function Sidebar() {
  const path = useLocation({ select: (l) => l.pathname });
  const navigate = useNavigate();
  const firm = useFirm();
  const signOut = useSession((s) => s.logout);
  const serverLogout = useLogout();
  const [openId, setOpenId] = useState<string | null>(() => groupFor(path, null));

  // Follow the route: open the group that owns the page, close all on direct links.
  useEffect(() => {
    setOpenId((id) => groupFor(path, id));
  }, [path]);

  const current = activeItem(path, openId);

  // Expanding a group that has a hub page (Reports, Analytics, Masters & Settings) also opens that page.
  const toggle = (item: NavItem) => {
    const opening = openId !== item.id;
    setOpenId(opening ? item.id : null);
    if (opening && item.to && !ownsPath(item, path)) void navigate({ to: item.to });
  };

  return (
    <aside className="flex h-full w-60 shrink-0 flex-col gap-0.5 overflow-y-auto border-r border-border bg-surface px-3 py-5">
      <Link to="/firms" className="flex w-full shrink-0 items-center gap-2.5 rounded-lg px-3 py-2.5 outline outline-1 -outline-offset-1 outline-border hover:bg-bg">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-sm font-semibold text-white">{firm?.name[0] ?? "?"}</span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-[13px]/[normal] font-semibold whitespace-nowrap text-text">{firm?.name}</span>
          <span className="overflow-hidden text-[12px]/[normal] whitespace-nowrap text-muted">{firm?.fyLabel} · Switch firm</span>
        </span>
        <ChevronsUpDown className="size-4 shrink-0 text-muted" />
      </Link>
      <div className="h-2.5 shrink-0" />

      <nav className="flex flex-col gap-0.5" aria-label="Main">
        {NAV.map((section, i) => (
          <div key={section.title ?? i} className="flex flex-col gap-0.5">
            {section.title && <div className="px-3 pt-4 pb-1.5 text-[11px]/[normal] font-semibold tracking-[0.6px] text-muted">{section.title}</div>}
            {section.items.map((item) => (
              <SidebarItem
                key={item.id}
                item={item}
                path={path}
                open={openId === item.id}
                highlighted={item.children ? openId === item.id : openId === null && current?.id === item.id}
                onToggle={() => toggle(item)}
              />
            ))}
          </div>
        ))}
      </nav>

      <div className="min-h-4 flex-1" />
      {/* The backup card hides while Settings is open to make room for its 16 items. */}
      {openId !== "settings" && (
        <div className="mb-1.5 flex w-full shrink-0 flex-col gap-1 rounded-lg bg-debit-soft px-3 py-2.5">
          <span className="flex items-center gap-1.5 text-[12px]/[normal] font-semibold text-debit">
            <TriangleAlert className="size-3.5" />
            Last backup: Never
          </span>
          <span className="text-[12px]/[normal] text-text">Back up to Google Drive</span>
        </div>
      )}
      <button
        type="button"
        className={cn(rowBase, rowIdle)}
        disabled={serverLogout.isPending}
        onClick={() => {
          // End the server session, then leave: the cached books of the firm go with the user.
          void serverLogout
            .mutateAsync()
            .catch(() => undefined)
            .then(() => {
              signOut();
              return navigate({ to: "/login" });
            })
            .then(() => queryClient.clear());
        }}
      >
        <LogOut className="size-[18px] shrink-0 text-muted" />
        Log out
      </button>
    </aside>
  );
}

function SidebarItem({ item, path, open, highlighted, onToggle }: { item: NavItem; path: string; open: boolean; highlighted: boolean; onToggle: () => void }) {
  const Icon = item.icon;
  const icon = <Icon className={cn("size-[18px] shrink-0", highlighted ? "text-primary" : "text-muted")} />;

  if (!item.children) {
    return (
      <Link to={item.to ?? "/"} className={cn(rowBase, highlighted ? rowActive : rowIdle)} aria-current={highlighted ? "page" : undefined}>
        {icon}
        {item.label}
      </Link>
    );
  }

  const Chevron = open ? ChevronDown : ChevronRight;
  const active = activeChild(item, path);
  return (
    <>
      <button type="button" className={cn(rowBase, highlighted ? rowActive : rowIdle)} aria-expanded={open} onClick={onToggle}>
        {icon}
        {item.label}
        <span className="flex-1" />
        <Chevron className={cn("size-3.5 shrink-0", highlighted ? "text-primary" : "text-muted")} />
      </button>
      {open && (
        <div className="pb-1 pl-5">
          <div className="flex flex-col border-l border-border pl-2">
            {item.children.map((child) => (
              <Link
                key={child.to}
                to={child.to}
                className={cn(
                  "rounded-md px-2.5 py-1 text-[13px]/[normal]",
                  child === active ? "bg-primary-soft font-semibold text-primary" : "text-muted hover:bg-bg hover:text-text",
                )}
                aria-current={child === active ? "page" : undefined}
              >
                {child.label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
