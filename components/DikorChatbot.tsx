"use client";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/client";
import { whatsappOrderLink } from "@/lib/catalog";

interface SuggestedAction {
  label: string;
  href: string;
  external?: boolean;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  actions?: SuggestedAction[];
  sources?: string[];
  provider?: string;
}

const GUEST_PROMPTS = [
  "What are dog & cat prices?",
  "Check delivery for PIN 110001",
  "Which 4 photos do I need?",
  "How do I pay?",
];

const CUSTOMER_PROMPTS = [
  "Where is my order?",
  "Check delivery for PIN 400001",
  "What are dog & cat prices?",
  "Which 4 photos do I need?",
];

const ADMIN_PROMPTS = [
  "Summarize today's queue",
  "Which orders need action?",
  "Any proof videos or photos to clean up?",
];

function sanitizeHref(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  if (trimmed.startsWith("https://wa.me/") || trimmed.startsWith("https://dikor.in")) return trimmed;
  return "#";
}

function renderInlineMarkdown(line: string, onNavigate: () => void): ReactNode[] {
  const parts: ReactNode[] = [];
  const tokenRe = /(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRe.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(line.slice(lastIndex, match.index));
    }

    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      parts.push(
        <strong key={`b-${keyIdx++}`} className="font-semibold text-[#1C1917]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("[")) {
      const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (linkMatch) {
        const label = linkMatch[1];
        const href = sanitizeHref(linkMatch[2]);
        if (href.startsWith("/")) {
          parts.push(
            <Link
              key={`l-${keyIdx++}`}
              href={href}
              onClick={onNavigate}
              className="font-semibold text-[#9E7B34] underline underline-offset-2 hover:text-[#1C1917]"
            >
              {label}
            </Link>
          );
        } else if (href !== "#") {
          parts.push(
            <a
              key={`a-${keyIdx++}`}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#9E7B34] underline underline-offset-2 hover:text-[#1C1917]"
            >
              {label}
            </a>
          );
        } else {
          parts.push(label);
        }
      } else {
        parts.push(token);
      }
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < line.length) {
    parts.push(line.slice(lastIndex));
  }

  return parts;
}

function MarkdownMessage({ content, onNavigate }: { content: string; onNavigate: () => void }) {
  const clean = content.replace(/\u2014/g, "-");
  const lines = clean.split(/\r?\n/);

  return (
    <div className="space-y-1.5 text-[13px] leading-relaxed text-[#1C1917]">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <div key={idx} className="h-1" aria-hidden="true" />;
        }
        if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
          return (
            <div key={idx} className="flex gap-2 pl-1">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#9E7B34]" aria-hidden="true" />
              <span className="min-w-0 break-words">{renderInlineMarkdown(trimmed.slice(2), onNavigate)}</span>
            </div>
          );
        }
        return (
          <p key={idx} className="min-w-0 break-words">
            {renderInlineMarkdown(trimmed, onNavigate)}
          </p>
        );
      })}
    </div>
  );
}

export default function DikorChatbot() {
  const pathname=usePathname();
  const { me } = useAuth();
  const isAdmin = me?.role === "admin";

  const [open, setOpen] = useState(false);
  const [chatMode, setChatMode] = useState<"customer" | "admin">("customer");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const launcherRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (isAdmin) {
      setChatMode("admin");
    } else {
      setChatMode("customer");
    }
  }, [isAdmin]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        launcherRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [open]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, busy, open]);

  const activePrompts = useMemo(() => {
    if (isAdmin && chatMode === "admin") return ADMIN_PROMPTS;
    if (me) return CUSTOMER_PROMPTS;
    return GUEST_PROMPTS;
  }, [isAdmin, chatMode, me]);

  const lastUserQuestion = useMemo(() => {
    const found = [...messages].reverse().find((m) => m.role === "user");
    return found?.content || "Hi DIKOR, I have a question about a custom 3D keepsake.";
  }, [messages]);

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || busy) return;

    setError("");
    if (!textOverride) setInput("");

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: text,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setBusy(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: isAdmin ? chatMode : "customer",
          messages: nextHistory.map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Unable to reach DIKOR assistant.");
      }

      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: "assistant",
        content: String(data.reply || "How can I help you with your DIKOR keepsake?"),
        actions: Array.isArray(data.suggestedActions) ? data.suggestedActions : undefined,
        sources: Array.isArray(data.sources) ? data.sources : undefined,
        provider: typeof data.provider === "string" ? data.provider : undefined,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Connection error. Please try WhatsApp below.");
    } finally {
      setBusy(false);
    }
  };
  if(pathname==="/order" || pathname.startsWith("/dashboard/orders/")) return null;
  return (
    <div className="pointer-events-none fixed bottom-20 right-4 z-40 print:hidden md:bottom-6 md:right-6">
      {open ? (
        <section
          role="dialog"
          aria-modal="false"
          aria-label="DIKOR Studio Assistant"
          className="pointer-events-auto flex h-[min(560px,80vh)] w-[calc(100vw-2rem)] max-w-[390px] flex-col overflow-hidden border border-[#1C1917]/20 bg-[#FAF7F2] shadow-card"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-[#9E7B34]/40 bg-[#1C1917] px-4 py-3 text-[#FAF7F2]">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#E9CE7A]">
                {isAdmin && chatMode === "admin" ? "Studio Ops Mode" : "DIKOR Concierge"}
              </p>
              <p className="truncate text-sm font-semibold text-[#FAF7F2]">
                {isAdmin && chatMode === "admin" ? "Admin Queue Assistant" : "Pricing, PIN & Order Help"}
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setChatMode((m) => (m === "admin" ? "customer" : "admin"));
                    setMessages([]);
                    setError("");
                  }}
                  className="min-h-[44px] cursor-pointer rounded-sm border border-white/20 px-2.5 text-[11px] font-semibold text-[#FAF7F2] transition-colors hover:border-[#E9CE7A] hover:text-[#E9CE7A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E9CE7A]"
                >
                  {chatMode === "admin" ? "Customer View" : "Admin Mode"}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  launcherRef.current?.focus();
                }}
                aria-label="Close DIKOR Studio Assistant"
                className="grid h-11 w-11 cursor-pointer place-items-center rounded-sm text-[#FAF7F2] transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E9CE7A]"
              >
                <svg
                  className="h-5 w-5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </svg>
              </button>
            </div>
          </div>

          {/* Messages */}
          <div
            ref={scrollRef}
            data-lenis-prevent
            className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4"
          >
            {messages.length === 0 ? (
              <div className="space-y-3">
                <div className="border border-[#1C1917]/10 bg-white p-3.5 text-[13px] leading-relaxed text-[#1C1917]">
                  <p className="font-semibold text-[#1C1917]">
                    {isAdmin && chatMode === "admin"
                      ? "Studio Ops Assistant ready."
                      : "Welcome to DIKOR Studio."}
                  </p>
                  <p className="mt-1 text-[#57534E]">
                    {isAdmin && chatMode === "admin"
                      ? "Ask for today's queue summary, action-needed orders, cleanup candidates, or a WhatsApp follow-up draft."
                      : "Ask about pricing, photos or delivery."}
                  </p>
                </div>

                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#57534E]">
                    Quick questions
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {activePrompts.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => sendMessage(prompt)}
                        className="min-h-[44px] cursor-pointer rounded-sm border border-[#1C1917]/15 bg-white px-3 py-2 text-left text-xs font-medium text-[#1C1917] transition-colors hover:border-[#9E7B34] hover:bg-[#F4EFEA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34]"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={msg.role === "user" ? "flex justify-end" : "flex justify-start"}
                >
                  <div
                    className={`max-w-[88%] px-3.5 py-2.5 ${
                      msg.role === "user"
                        ? "bg-[#1C1917] text-[13px] text-[#FAF7F2]"
                        : "border border-[#1C1917]/12 bg-white text-[#1C1917]"
                    }`}
                  >
                    {msg.role === "user" ? (
                      <p className="whitespace-pre-wrap break-words leading-relaxed">{msg.content}</p>
                    ) : (
                      <>
                        <MarkdownMessage content={msg.content} onNavigate={() => setOpen(false)} />
                        {msg.sources && msg.sources.length > 0 && (
                          <p className="mt-2 text-[10px] font-medium text-[#57534E]">
                            Context: {msg.sources.slice(0, 2).join(" · ")}
                          </p>
                        )}
                        {msg.actions && msg.actions.length > 0 && (
                          <div className="mt-2.5 flex flex-wrap gap-2 border-t border-[#1C1917]/10 pt-2.5">
                            {msg.actions.map((act) =>
                              act.external ? (
                                <a
                                  key={act.label}
                                  href={act.href}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex min-h-[44px] items-center rounded-sm border border-[#1C1917]/20 bg-[#FAF7F2] px-3 py-1.5 text-xs font-semibold text-[#1C1917] transition-colors hover:border-[#1C1917]"
                                >
                                  {act.label}
                                </a>
                              ) : (
                                <Link
                                  key={act.label}
                                  href={act.href}
                                  onClick={() => setOpen(false)}
                                  className="inline-flex min-h-[44px] items-center rounded-sm border border-[#1C1917]/20 bg-[#FAF7F2] px-3 py-1.5 text-xs font-semibold text-[#1C1917] transition-colors hover:border-[#1C1917]"
                                >
                                  {act.label}
                                </Link>
                              )
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              ))
            )}

            {busy && (
              <div className="flex justify-start">
                <div className="border border-[#1C1917]/12 bg-white px-3.5 py-2.5 text-xs text-[#57534E]">
                  Retrieving studio guide &amp; thinking...
                </div>
              </div>
            )}

            {error && (
              <div role="alert" className="border border-[#1C1917]/25 bg-[#F4EFEA] px-3.5 py-2.5 text-xs text-[#1C1917]">
                {error}
              </div>
            )}
          </div>

          {/* Input + 1-click WhatsApp fallback */}
          <div className="border-t border-[#1C1917]/12 bg-white p-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage();
              }}
              className="flex items-center gap-2"
            >
              <label htmlFor="dikor-chat-input" className="sr-only">
                Ask DIKOR Studio Assistant
              </label>
              <input
                ref={inputRef}
                id="dikor-chat-input"
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  isAdmin && chatMode === "admin"
                    ? "Ask about orders, queue, or drafts..."
                    : "Ask price, 4 photos, or 6-digit PIN..."
                }
                className="min-h-[44px] min-w-0 flex-1 rounded-sm border border-[#1C1917]/20 bg-[#FAF7F2] px-3 py-2 text-sm text-[#1C1917] placeholder:text-[#57534E]/75 focus:border-[#9E7B34] focus:outline-none focus:ring-2 focus:ring-[#9E7B34]/30"
              />
              <button
                type="submit"
                disabled={busy || !input.trim()}
                className="min-h-[44px] shrink-0 cursor-pointer rounded-sm bg-[#1C1917] px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#FAF7F2] transition-colors hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Send
              </button>
            </form>

            <div className="mt-2 flex items-center justify-between gap-2">
              <a
                href={whatsappOrderLink(lastUserQuestion)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-sm border border-[#1C1917]/15 bg-[#FAF7F2] px-3 py-2 text-xs font-semibold text-[#1C1917] transition-colors hover:border-[#9E7B34] hover:bg-[#F4EFEA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34]"
              >
                Continue on WhatsApp (+91 98780 70123)
              </a>
            </div>
          </div>
        </section>
      ) : (
        <button
          ref={launcherRef}
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Studio Help — open DIKOR Studio Assistant"
          className="pointer-events-auto inline-flex min-h-[48px] min-w-[48px] cursor-pointer items-center gap-2.5 rounded-full border border-[#9E7B34]/60 bg-[#1C1917] px-4 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#FAF7F2] shadow-card transition-colors hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34] focus-visible:ring-offset-2"
        >
          <svg
            className="h-5 w-5 shrink-0 text-[#E9CE7A]"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
          <span className="hidden sm:inline">Studio Help</span>
        </button>
      )}
    </div>
  );
}
