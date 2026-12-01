import { createFileRoute, Link, Outlet, useLocation, useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import {
  LayoutGrid, Receipt, Plus, PencilLine, ScanLine, Loader2, BarChart3, MoreHorizontal,
  PiggyBank, CalendarClock, Users, User, HandCoins, UsersRound, FileSpreadsheet, Landmark, Zap,
  MessageCircle, ArrowLeftRight, type LucideIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import DarkVeil from "@/components/DarkVeil";
import InstallHint from "@/components/InstallHint";
import { SideNav } from "@/components/SideNav";
import { FamilySetup } from "@/components/FamilySetup";
import { usePullToRefresh } from "@/hooks/use-pull-to-refresh";
import { useFamily } from "@/lib/family";

export const Route = createFileRoute("/_authenticated")({
  component: AuthedLayout,
});

type Tab = { to: string; label: string; icon: LucideIcon };

const MORE: Tab[] = [
  { to: "/budgets", label: "Budgets", icon: PiggyBank },
  { to: "/bills", label: "Bills", icon: CalendarClock },
  { to: "/templates", label: "Templates", icon: Zap },
  { to: "/loans", label: "Loans", icon: Landmark },
  { to: "/members", label: "Members", icon: UsersRound },
  { to: "/settle", label: "Settle", icon: HandCoins },
  { to: "/chat", label: "Chat", icon: MessageCircle },
  { to: "/sheet", label: "Sheet", icon: FileSpreadsheet },
  { to: "/cash-flow", label: "Cash flow", icon: ArrowLeftRight },
  { to: "/family", label: "Invite & manage", icon: Users },
  { to: "/profile", label: "Profile", icon: User },
];

function AuthedLayout() {
  const loc = useLocation();
  const { user, ready } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [addOpen, setAddOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const { family, loading: familyLoading } = useFamily();

  const { pull, refreshing, threshold } = usePullToRefresh(async () => {
    await qc.invalidateQueries();
  });

  useEffect(() => {
    if (ready && !user) navigate({ to: "/login", replace: true });
  }, [navigate, ready, user]);

  // Auto-save due bill templates as expenses (once per family per session).
  useEffect(() => {
    if (!family) return;
    const key = `templates-posted-${family.id}`;
    try { if (sessionStorage.getItem(key)) return; } catch { /* ignore */ }
    supabase.rpc("post_due_bill_templates", { _family_id: family.id }).then(({ data, error }) => {
      try { sessionStorage.setItem(key, "1"); } catch { /* ignore */ }
      if (!error && typeof data === "number" && data > 0) qc.invalidateQueries();
    });
  }, [family, qc]);

  useEffect(() => { setMoreOpen(false); setAddOpen(false); }, [loc.pathname]);

  const go = (mode: "scan" | "manual") => {
    setAddOpen(false);
    navigate({ to: "/expenses/new", search: { mode } });
  };

  const background = (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-background">
      <div className="appearance-veil absolute inset-0">
        <DarkVeil hueShift={140} noiseIntensity={0} scanlineIntensity={0} speed={0.45} scanlineFrequency={0} warpAmount={0} resolutionScale={1} />
      </div>
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, color-mix(in oklab, var(--background) 55%, transparent) 0%, color-mix(in oklab, var(--background) 70%, transparent) 50%, color-mix(in oklab, var(--background) 85%, transparent) 100%)",
        }}
      />
    </div>
  );

  if (!ready || !user || familyLoading) {
    return (
      <div className="relative min-h-app bg-background text-foreground">
        <div className="relative z-10 flex min-h-app items-center justify-center px-6">
          <div className="text-center">
            <Loader2 className="mx-auto size-5 animate-spin text-primary" />
            <p className="mt-3 text-sm text-muted-foreground">Loading your family…</p>
          </div>
        </div>
      </div>
    );
  }

  if (!family) {
    return (
      <div className="relative isolate min-h-app text-foreground">
        {background}
        <div className="relative z-10"><FamilySetup /></div>
      </div>
    );
  }

  const moreActive = MORE.some((t) => loc.pathname.startsWith(t.to));

  return (
    <div className="relative isolate min-h-app pb-28 md:pb-8 text-foreground">
      {(pull > 0 || refreshing) && (
        <div
          aria-hidden
          className="md:hidden fixed left-1/2 -translate-x-1/2 z-40 pointer-events-none"
          style={{ top: `calc(env(safe-area-inset-top) + ${Math.max(8, pull - 28)}px)`, opacity: Math.min(1, pull / threshold) }}
        >
          <div className="size-9 rounded-full bg-card/85 backdrop-blur-xl ring-1 ring-border grid place-items-center">
            <Loader2 className={`size-4 text-primary ${refreshing ? "animate-spin" : ""}`} />
          </div>
        </div>
      )}

      {background}

      <SideNav onAddClick={() => setAddOpen((v) => !v)} />

      <div className="relative z-10 transition-[padding] duration-300 md:pl-[calc(var(--sidenav-width,15rem)+1.5rem)] md:[--safe-top:0px] [--safe-top:env(safe-area-inset-top)] [padding-top:var(--safe-top)]">
        <div className="mx-auto max-w-5xl">
          <Outlet />
        </div>
      </div>

      <InstallHint />

      <AnimatePresence>
        {addOpen && (
          <motion.button
            type="button"
            aria-label="Close"
            onClick={() => setAddOpen(false)}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-20 bg-background/80"
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {addOpen && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 380, damping: 30 }}
            className="fixed left-1/2 -translate-x-1/2 md:left-[calc(var(--sidenav-width,15rem)+50%)] bottom-[calc(env(safe-area-inset-bottom)+5.25rem)] md:bottom-auto md:top-24 z-30 w-[min(22rem,calc(100vw-1.5rem))]"
          >
            <div className="rounded-3xl bg-card ring-1 ring-border shadow-2xl overflow-hidden">
              <SheetAction icon={ScanLine} title="Scan or upload a bill" subtitle="We'll read the details for you" onClick={() => go("scan")} />
              <div className="h-px bg-border mx-4" />
              <SheetAction icon={PencilLine} title="Enter manually" subtitle="Type the details yourself" onClick={() => go("manual")} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile bottom nav */}
      <nav className="md:hidden fixed left-0 right-0 z-20 flex flex-col items-center gap-1.5 px-3" style={{ bottom: "max(0.75rem, env(safe-area-inset-bottom))" }}>
        <AnimatePresence>
          {moreOpen && (
            <motion.div
              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}
              className="rounded-full bg-card/90 backdrop-blur-xl ring-1 ring-border shadow-2xl"
            >
              <div className="flex items-center gap-0.5 p-1.5 max-w-[calc(100vw-1.5rem)] overflow-x-auto">
                {MORE.map((s) => {
                  const active = loc.pathname.startsWith(s.to);
                  const Icon = s.icon;
                  return (
                    <Link key={s.to} to={s.to} className={`flex flex-col items-center justify-center min-w-[66px] py-1.5 px-2 rounded-full ${active ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
                      <Icon className="size-4" />
                      <span className="text-[10px] mt-0.5 font-medium">{s.label}</span>
                    </Link>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <div className="relative flex items-center gap-1 px-2 py-2 rounded-full bg-card/80 backdrop-blur-xl ring-1 ring-border shadow-2xl">
          <PillTab to="/dashboard" label="Home" icon={LayoutGrid} active={loc.pathname.startsWith("/dashboard")} />
          <PillTab to="/expenses" label="Expenses" icon={Receipt} active={loc.pathname.startsWith("/expenses")} />
          <motion.button
            type="button"
            aria-label={addOpen ? "Close add menu" : "Add expense"}
            onClick={() => setAddOpen((v) => !v)}
            whileTap={{ scale: 0.9 }}
            animate={{ rotate: addOpen ? 45 : 0 }}
            className="size-12 mx-1 rounded-full bg-primary text-primary-foreground grid place-items-center shadow-lg ring-1 ring-primary/40"
          >
            <Plus className="size-5" strokeWidth={2.6} />
          </motion.button>
          <PillTab to="/reports" label="Reports" icon={BarChart3} active={loc.pathname.startsWith("/reports")} />
          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            className={`flex flex-col items-center justify-center min-w-[64px] h-12 px-2 rounded-full ${moreActive || moreOpen ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
          >
            <MoreHorizontal className="size-[18px]" />
            <span className="text-[10px] mt-0.5 font-medium">More</span>
          </button>
        </div>
      </nav>
    </div>
  );
}

function PillTab({ to, label, icon: Icon, active }: { to: string; label: string; icon: LucideIcon; active: boolean }) {
  return (
    <Link to={to} className={`flex flex-col items-center justify-center min-w-[64px] h-12 px-2 rounded-full ${active ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
      <Icon className="size-[18px]" strokeWidth={active ? 2.4 : 2} />
      <span className="text-[10px] mt-0.5 font-medium">{label}</span>
    </Link>
  );
}

function SheetAction({ icon: Icon, title, subtitle, onClick }: { icon: LucideIcon; title: string; subtitle: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="w-full flex items-center gap-4 px-4 py-3.5 text-left hover:bg-accent transition-colors">
      <span className="size-11 rounded-2xl bg-primary/20 ring-1 ring-primary/40 grid place-items-center text-primary">
        <Icon className="size-5" strokeWidth={2.4} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold">{title}</span>
        <span className="block text-xs text-muted-foreground mt-0.5">{subtitle}</span>
      </span>
    </button>
  );
}
