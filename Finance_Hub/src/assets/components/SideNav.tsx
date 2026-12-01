import { Link, useRouterState } from "@tanstack/react-router";
import { motion } from "framer-motion";
import {
  LayoutGrid, Receipt, PiggyBank, CalendarClock, BarChart3, Users, User, Plus,
  ChevronLeft, ChevronRight, HandCoins, UsersRound, FileSpreadsheet, Landmark, Zap,
  MessageCircle, ArrowLeftRight, type LucideIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useFamily } from "@/lib/family";

type Item = { to: string; label: string; icon: LucideIcon };

const ITEMS: Item[] = [
  { to: "/dashboard", label: "Home", icon: LayoutGrid },
  { to: "/expenses", label: "Expenses", icon: Receipt },
  { to: "/budgets", label: "Budgets", icon: PiggyBank },
  { to: "/bills", label: "Recurring bills", icon: CalendarClock },
  { to: "/templates", label: "Bill templates", icon: Zap },
  { to: "/loans", label: "Loans & EMIs", icon: Landmark },
  { to: "/members", label: "Family dashboard", icon: UsersRound },
  { to: "/settle", label: "Settle up", icon: HandCoins },
  { to: "/chat", label: "Chat", icon: MessageCircle },
  { to: "/sheet", label: "Spreadsheet", icon: FileSpreadsheet },
  { to: "/cash-flow", label: "Cash flow", icon: ArrowLeftRight },
  { to: "/reports", label: "Reports", icon: BarChart3 },
  { to: "/family", label: "Invite & manage", icon: Users },
  { to: "/profile", label: "Profile", icon: User },
];

const STORAGE_KEY = "sidenav-collapsed";

export function SideNav({ onAddClick }: { onAddClick: () => void }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [collapsed, setCollapsed] = useState(false);
  const { family } = useFamily();

  useEffect(() => {
    try { if (localStorage.getItem(STORAGE_KEY) === "1") setCollapsed(true); } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.style.setProperty("--sidenav-width", collapsed ? "5rem" : "15rem");
  }, [collapsed]);

  const toggle = () => {
    setCollapsed((c) => {
      const next = !c;
      try { localStorage.setItem(STORAGE_KEY, next ? "1" : "0"); } catch { /* ignore */ }
      return next;
    });
  };

  return (
    <motion.aside
      initial={false}
      animate={{ width: collapsed ? "5rem" : "15rem" }}
      transition={{ type: "spring", stiffness: 260, damping: 30 }}
      className="hidden md:flex fixed left-3 top-3 bottom-3 z-30 flex-col rounded-3xl bg-card/70 backdrop-blur-2xl ring-1 ring-border shadow-2xl"
    >
      <div className="flex items-center justify-between px-4 pt-5 pb-4">
        {!collapsed && (
          <div className="min-w-0">
            <span className="block text-sm font-bold uppercase tracking-wide">FamilyPurse</span>
            {family && <span className="block text-[11px] text-muted-foreground truncate">{family.name}</span>}
          </div>
        )}
        <button
          type="button"
          onClick={toggle}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className={`grid place-items-center size-8 rounded-full text-muted-foreground hover:text-foreground hover:bg-accent ${collapsed ? "mx-auto" : ""}`}
        >
          {collapsed ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />}
        </button>
      </div>

      <div className="px-2 pb-3">
        <button
          type="button"
          onClick={onAddClick}
          className={`flex items-center gap-3 w-full rounded-2xl bg-primary text-primary-foreground font-semibold shadow-lg ring-1 ring-primary/40 active:scale-[0.98] justify-center h-11 ${collapsed ? "" : "px-4 text-sm"}`}
        >
          <Plus className="size-5" strokeWidth={2.6} />
          {!collapsed && <span>Add expense</span>}
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-2 pt-2 pb-3 space-y-1">
        {ITEMS.map((it) => {
          const active = path === it.to || path.startsWith(it.to + "/");
          const Icon = it.icon;
          return (
            <Link
              key={it.to}
              to={it.to}
              preload="intent"
              className={`relative flex items-center gap-3 rounded-2xl h-11 px-3 text-sm font-medium ${collapsed ? "justify-center" : ""}`}
            >
              {active && (
                <motion.span layoutId="sidenav-active-bg" className="absolute inset-0 rounded-2xl bg-primary" transition={{ type: "spring", stiffness: 380, damping: 30 }} />
              )}
              <Icon className={`relative z-10 size-[18px] shrink-0 ${active ? "text-primary-foreground" : "text-muted-foreground"}`} />
              {!collapsed && (
                <span className={`relative z-10 truncate ${active ? "text-primary-foreground" : "text-foreground/80"}`}>{it.label}</span>
              )}
            </Link>
          );
        })}
      </nav>
    </motion.aside>
  );
}
