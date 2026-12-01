import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Copy, Crown, UserMinus, UsersRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useFamily, useInvalidateFamilyData } from "@/lib/family";
import { Card, PageHeader, inputCls } from "@/components/ui-bits";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/family")({
  head: () => ({
    meta: [
      { title: "Invite & manage family — FamilyPurse" },
      { name: "description", content: "Invite family members, update names, and manage your shared family group." },
      { property: "og:title", content: "Invite & manage family — FamilyPurse" },
      { property: "og:description", content: "Invite family members, update names, and manage your shared family group." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: FamilyPage,
});

function FamilyPage() {
  const { family, members, isOwner, userId } = useFamily();
  const invalidate = useInvalidateFamilyData();
  const me = members.find((m) => m.user_id === userId);
  const familyId = family?.id;
  const [name, setName] = useState(me?.display_name ?? "");

  useEffect(() => {
    setName(me?.display_name ?? "");
  }, [me?.display_name]);

  if (!family) return null;

  async function rename() {
    if (!familyId || !userId || !name.trim()) return toast.error("Enter your name in the family");
    const { error } = await supabase.from("family_members").update({ display_name: name.trim() }).eq("family_id", familyId).eq("user_id", userId);
    if (error) return toast.error(error.message);
    invalidate();
    toast.success("Name updated");
  }
  async function removeMember(uid: string, self: boolean) {
    if (!confirm(self ? "Leave this family?" : "Remove this member?")) return;
    if (!familyId) return;
    const { error } = await supabase.from("family_members").delete().eq("family_id", familyId).eq("user_id", uid);
    if (error) return toast.error(error.message);
    invalidate();
  }

  return (
    <div className="px-5 pt-12 pb-6 space-y-5 max-w-2xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <PageHeader eyebrow={`${members.length} member${members.length === 1 ? "" : "s"}`} title="Invite & manage family" />
        <Button asChild variant="outline" className="mb-1">
          <Link to="/members"><UsersRound /> Family dashboard</Link>
        </Button>
      </div>
      <Card className="bg-primary/10 ring-primary/40">
        <p className="text-sm font-semibold">Invite family members</p>
        <p className="text-xs text-muted-foreground mt-1">Share this code with a family member. They can create an account and enter it to join your shared expenses and dashboard.</p>
        <div className="mt-3 flex items-center gap-3">
          <span className="text-2xl font-mono font-bold tracking-[0.3em]">{family.invite_code}</span>
          <Button
            type="button"
            variant="secondary"
            onClick={() => { navigator.clipboard.writeText(family.invite_code); toast.success("Code copied"); }}
            className="rounded-full"
          ><Copy /> Copy code</Button>
        </div>
      </Card>
      <Card>
        <p className="text-sm font-semibold">Members</p>
        <ul className="mt-2 divide-y divide-border">
          {members.map((m) => (
            <li key={m.user_id} className="flex items-center gap-3 py-2.5">
              <span className="size-9 rounded-full bg-primary/20 text-primary grid place-items-center text-sm font-semibold">{m.display_name[0]?.toUpperCase()}</span>
              <span className="flex-1 text-sm">{m.display_name}{m.user_id === userId && <span className="text-muted-foreground"> (you)</span>}</span>
              {m.role === "owner" && <Crown className="size-4 text-warning" aria-label="Owner" />}
              {((isOwner && m.user_id !== userId) || (m.user_id === userId && m.role !== "owner")) && (
                <Button type="button" variant="ghost" size="icon" onClick={() => removeMember(m.user_id, m.user_id === userId)} aria-label={m.user_id === userId ? "Leave family" : `Remove ${m.display_name}`} title={m.user_id === userId ? "Leave family" : "Remove member"}>
                  <UserMinus />
                </Button>
              )}
            </li>
          ))}
        </ul>
      </Card>
      <Card>
        <p className="text-sm font-semibold">Your name in the family</p>
        <div className="mt-2 flex gap-2">
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} />
          <Button type="button" onClick={rename}>Save</Button>
        </div>
      </Card>
    </div>
  );
}
