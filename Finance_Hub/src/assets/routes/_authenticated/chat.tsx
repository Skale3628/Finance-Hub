import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { HandCoins, MessageCircle, SendHorizonal } from "lucide-react";
import { useFamily } from "@/lib/family";
import { useFamilyChat, sendChatMessage, chatTime, type ChatMessage } from "@/lib/chat";
import { PageHeader, Empty, inputCls } from "@/components/ui-bits";

export const Route = createFileRoute("/_authenticated/chat")({
  head: () => ({
    meta: [
      { title: "Family chat — FamilyPurse" },
      { name: "description", content: "Talk with your family about bills, payments and settle-ups." },
      { property: "og:title", content: "Family chat — FamilyPurse" },
      { property: "og:description", content: "Talk with your family about bills, payments and settle-ups." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ChatPage,
});

function ChatPage() {
  const { family, userId, nameOf } = useFamily();
  const familyId = family?.id;
  const { data: messages = [], refetch } = useFamilyChat(familyId);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  if (!family || !familyId) return null;

  const send = async () => {
    if (!userId || !text.trim() || sending) return;
    setSending(true);
    const err = await sendChatMessage(familyId, userId, text);
    setSending(false);
    if (err) {
      toast.error(err);
      return;
    }
    setText("");
    // Realtime usually delivers instantly; refetch as a fallback.
    void refetch();
  };

  // Group consecutive messages from the same sender so bubbles feel natural.
  const rendered: { msg: ChatMessage; grouped: boolean }[] = messages.map((msg, i) => ({
    msg,
    grouped: i > 0 && messages[i - 1].sender_id === msg.sender_id &&
      new Date(msg.created_at).getTime() - new Date(messages[i - 1].created_at).getTime() < 5 * 60_000,
  }));

  return (
    <div className="px-4 md:px-6 pt-6 pb-4 space-y-4">
      <PageHeader eyebrow="Family chat" title={family.name} />

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <Link
          to="/settle"
          className="inline-flex items-center gap-1.5 rounded-full bg-card/80 ring-1 ring-border px-3 py-1.5 font-medium hover:ring-primary/50"
        >
          <HandCoins className="size-3.5 text-primary" /> Settle up balances
        </Link>
        <Link
          to="/members"
          className="inline-flex items-center gap-1.5 rounded-full bg-card/80 ring-1 ring-border px-3 py-1.5 font-medium hover:ring-primary/50"
        >
          <MessageCircle className="size-3.5 text-primary" /> Family dashboard
        </Link>
      </div>

      <div className="min-h-[40vh]">
        {messages.length === 0 ? (
          <Empty
            icon={<MessageCircle className="size-7" />}
            title="No messages yet"
            sub="Say hello, or talk about a bill or a payment. Everyone in the family sees this chat."
          />
        ) : (
          <ul className="space-y-1.5">
            {rendered.map(({ msg, grouped }) => {
              const mine = msg.sender_id === userId;
              return (
                <li key={msg.id} className={`flex ${mine ? "justify-end" : "justify-start"} px-1`}>
                  <div className="max-w-[80%]">
                    {!grouped && (
                      <p className={`mb-0.5 text-[11px] font-medium ${mine ? "text-right" : ""} text-muted-foreground`}>
                        {mine ? "You" : nameOf(msg.sender_id)} · {chatTime(msg.created_at)}
                      </p>
                    )}
                    <div
                      className={`rounded-2xl px-3.5 py-2.5 text-sm whitespace-pre-wrap break-words ring-1 ${
                        mine
                          ? "bg-primary text-primary-foreground ring-primary/40 rounded-br-md"
                          : "bg-card/85 ring-border rounded-bl-md"
                      }`}
                    >
                      {msg.content}
                    </div>
                  </div>
                </li>
              );
            })}
            <div ref={endRef} />
          </ul>
        )}
      </div>

      <div className="sticky bottom-[calc(env(safe-area-inset-bottom)+5.75rem)] md:bottom-4 z-10">
        <div className="flex items-end gap-2 rounded-3xl bg-card/90 backdrop-blur-xl ring-1 ring-border shadow-2xl p-2 pl-3">
          <textarea
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
            maxLength={2000}
            placeholder="Message your family…"
            className={`${inputCls} flex-1 resize-none max-h-32`}
          />
          <button
            type="button"
            aria-label="Send message"
            disabled={sending || !text.trim()}
            onClick={() => void send()}
            className="grid size-11 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg ring-1 ring-primary/40 disabled:opacity-50 active:scale-95"
          >
            <SendHorizonal className="size-5" strokeWidth={2.4} />
          </button>
        </div>
      </div>
    </div>
  );
}
