import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Check, Laptop, LogOut, Moon, Palette, Sun } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Card, PageHeader, inputCls } from "@/components/ui-bits";
import { Button } from "@/components/ui/button";
import { useAppearance, type AppearanceMode, type AppearancePalette } from "@/components/appearance-provider";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({
    meta: [
      { title: "Profile — FamilyPurse" },
      { name: "description", content: "Your account settings." },
      { property: "og:title", content: "Profile — FamilyPurse" },
      { property: "og:description", content: "Your account settings." },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const { user } = useAuth();
  const nav = useNavigate();
  const qc = useQueryClient();
  const [pwd, setPwd] = useState("");
  const { mode, palette, setMode, setPalette } = useAppearance();

  async function changePwd() {
    if (pwd.length < 6) return toast.error("Password must be at least 6 characters");
    const { error } = await supabase.auth.updateUser({ password: pwd });
    if (error) return toast.error(error.message);
    setPwd("");
    toast.success("Password updated");
  }
  async function signOut() {
    await supabase.auth.signOut();
    qc.clear();
    nav({ to: "/login", replace: true });
  }

  return (
    <div className="px-5 pt-12 pb-6 space-y-5 max-w-xl">
      <PageHeader eyebrow="Account" title="Profile" />
      <Card>
        <p className="text-xs text-muted-foreground">Signed in as</p>
        <p className="text-sm font-semibold mt-1">{user?.email}</p>
      </Card>
      <Card className="space-y-5">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-2xl bg-primary/15 text-primary">
            <Palette className="size-5" />
          </span>
          <div>
            <h2 className="text-sm font-semibold">Appearance</h2>
            <p className="text-xs text-muted-foreground">Make FamilyPurse feel like yours.</p>
          </div>
        </div>

        <div>
          <p className="text-xs font-medium text-muted-foreground">Mode</p>
          <div className="mt-2 grid grid-cols-3 gap-2 rounded-2xl bg-muted/70 p-1.5">
            {MODE_OPTIONS.map((option) => {
              const Icon = option.icon;
              const selected = mode === option.value;
              return (
                <Button
                  key={option.value}
                  type="button"
                  variant={selected ? "default" : "ghost"}
                  onClick={() => setMode(option.value)}
                  aria-pressed={selected}
                  className="h-11 rounded-xl px-2 shadow-none"
                >
                  <Icon className="size-4" />
                  <span>{option.label}</span>
                </Button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="text-xs font-medium text-muted-foreground">Colour theme</p>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
            {PALETTE_OPTIONS.map((option) => {
              const selected = palette === option.value;
              return (
                <Button
                  key={option.value}
                  type="button"
                  variant="outline"
                  onClick={() => setPalette(option.value)}
                  aria-pressed={selected}
                  className={`group relative h-auto min-h-20 flex-col rounded-2xl px-2 py-3 shadow-none ${selected ? "ring-2 ring-primary ring-offset-2 ring-offset-background" : ""}`}
                >
                  <span className={`palette-swatch palette-swatch-${option.value}`} aria-hidden>
                    <span /><span /><span />
                  </span>
                  <span className="text-xs">{option.label}</span>
                  {selected && <Check className="absolute right-2 top-2 size-3.5 text-primary" />}
                </Button>
              );
            })}
          </div>
        </div>
      </Card>
      <Card>
        <p className="text-sm font-semibold">Change password</p>
        <div className="mt-2 flex gap-2">
          <input type="password" className={inputCls} value={pwd} onChange={(e) => setPwd(e.target.value)} placeholder="New password" />
          <Button onClick={changePwd} className="h-auto rounded-xl px-4 text-sm font-semibold">Update</Button>
        </div>
      </Card>
      <Button onClick={signOut} variant="ghost" className="w-full h-auto rounded-2xl bg-destructive/15 text-destructive ring-1 ring-destructive/40 py-3 text-sm font-semibold hover:bg-destructive/20 hover:text-destructive">
        <LogOut className="size-4" /> Sign out
      </Button>
    </div>
  );
}

const MODE_OPTIONS: { value: AppearanceMode; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Day", icon: Sun },
  { value: "dark", label: "Night", icon: Moon },
  { value: "system", label: "Auto", icon: Laptop },
];

const PALETTE_OPTIONS: { value: AppearancePalette; label: string }[] = [
  { value: "emerald", label: "Emerald" },
  { value: "ocean", label: "Ocean" },
  { value: "berry", label: "Berry" },
  { value: "amber", label: "Amber" },
  { value: "rose", label: "Rose" },
];
