import { useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { PageShell } from "@/components/layout/page-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { ROUTES } from "@/routes/route-constants";
import { inAppChatService } from "@/services/in-app-chat-service";

interface Message {
  id: number;
  isMine: boolean;
  text: string;
}

export function ChatAssistantPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isReplying, setIsReplying] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (messages.length > 0) endRef.current?.scrollIntoView({ block: "end" });
  }, [messages]);

  function add(isMine: boolean, text: string) {
    setMessages((current) => [...current, { id: current.length, isMine, text }]);
  }

  async function send(text: string) {
    if (!text.trim() || isReplying) return;
    add(true, text.trim());
    setInput("");
    setIsReplying(true);
    try {
      add(false, await inAppChatService.reply(text));
    } catch {
      add(false, t("saveFailed"));
    } finally {
      setIsReplying(false);
    }
  }

  const shortcuts = [
    { label: t("balance"), command: "balance" },
    { label: t("recent"), command: "recent" },
    { label: t("periodMonth"), command: "summary" }
  ];

  return (
    <PageShell title={t("assistant")} onBack={() => navigate(ROUTES.dashboard)} className="lg:mx-auto lg:w-full lg:max-w-3xl">
      <div role="log" className="grid min-h-[45vh] content-start gap-2.5">
        <Bubble>{t("chatHelp")}</Bubble>
        {messages.map((message) => (
          <Bubble key={message.id} isMine={message.isMine}>
            {message.text}
          </Bubble>
        ))}
        {isReplying ? <Bubble>…</Bubble> : null}
        <div ref={endRef} className="scroll-mb-48" />
      </div>

      <div className="sticky bottom-24 grid gap-2 bg-background py-2 lg:bottom-0">
        <div className="flex flex-wrap gap-2">
          {shortcuts.map((shortcut) => (
            <button
              key={shortcut.command}
              type="button"
              disabled={isReplying}
              onClick={() => void send(shortcut.command)}
              className="min-h-9 rounded-full border border-border bg-card px-3.5 text-sm hover:border-primary/50"
            >
              {shortcut.label}
            </button>
          ))}
        </div>
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void send(input);
          }}
        >
          <Input
            aria-label={t("chatPlaceholder")}
            placeholder={t("chatPlaceholder")}
            autoComplete="off"
            value={input}
            onChange={(event) => setInput(event.target.value)}
          />
          <Button type="submit" className="h-11 w-11 shrink-0 px-0" aria-label={t("send")} disabled={!input.trim()}>
            <Send className="size-4" />
          </Button>
        </form>
      </div>
    </PageShell>
  );
}

function Bubble({ isMine = false, children }: { isMine?: boolean; children: string }) {
  return (
    <p
      className={cn(
        "max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-sm",
        isMine ? "justify-self-end bg-primary text-primary-foreground" : "border border-border/70 bg-card"
      )}
    >
      {children}
    </p>
  );
}
