import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type ChatMessage = Database["public"]["Tables"]["family_messages"]["Row"];

const MAX = 300;

/** Live family chat messages: initial fetch + realtime INSERT updates. */
export function useFamilyChat(familyId: string | undefined) {
  const qc = useQueryClient();

  const q = useQuery({
    queryKey: ["chat", familyId],
    enabled: !!familyId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("family_messages")
        .select("*")
        .eq("family_id", familyId!)
        .order("created_at", { ascending: true })
        .limit(MAX);
      if (error) throw error;
      return (data ?? []) as ChatMessage[];
    },
  });

  useEffect(() => {
    if (!familyId) return;
    const key = ["chat", familyId] as const;
    const channel = supabase
      .channel(`family-chat-${familyId}-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "family_messages", filter: `family_id=eq.${familyId}` },
        (payload) => {
          const row = payload.new as ChatMessage;
          qc.setQueryData<ChatMessage[]>(key, (old) => {
            if (!old) return [row];
            if (old.some((m) => m.id === row.id)) return old;
            const next = [...old, row];
            if (next.length > MAX) next.splice(0, next.length - MAX);
            return next;
          });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [familyId, qc]);

  return q;
}

/** Send a chat message to the family. Returns the error, if any. */
export async function sendChatMessage(familyId: string, senderId: string, content: string): Promise<string | null> {
  const body = content.trim().slice(0, 2000);
  if (!body) return "Message is empty";
  const { error } = await supabase
    .from("family_messages")
    .insert({ family_id: familyId, sender_id: senderId, content: body });
  return error ? error.message : null;
}

export function chatTime(iso: string) {
  return new Date(iso).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}
