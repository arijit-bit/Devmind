"use client";

import { useEffect, useState, useRef } from "react";
import { useParams } from "next/navigation";
import { fetchWithAuth } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Send, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { MarkdownRenderer } from "@/components/markdown-renderer";

// ── Model / Agent definitions ────────────────────────────────────
const MODELS = [
  {
    id: "auto",
    name: "Auto",
    label: "Recommended",
    desc: "Best model chosen automatically",
    color: "from-violet-500 to-indigo-500",
    icon: (
      <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
      </svg>
    ),
  },
  {
    id: "gemini",
    name: "Gemini",
    label: "Google",
    desc: "Multimodal reasoning & code",
    color: "from-blue-500 to-cyan-400",
    icon: (
      <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v1m0 16v1m8.66-9h-1M4.34 12h-1m15.07-6.07-.7.7M6.34 17.66l-.7.7m12.73 0-.7-.7M6.34 6.34l-.7-.7" />
      </svg>
    ),
  },
  {
    id: "groq",
    name: "Groq",
    label: "LPU Fast",
    desc: "Ultra-fast inference",
    color: "from-orange-500 to-rose-500",
    icon: (
      <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" />
      </svg>
    ),
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    label: "Multi-model",
    desc: "Access dozens of LLMs",
    color: "from-emerald-500 to-teal-400",
    icon: (
      <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 21L3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5" />
      </svg>
    ),
  },
  {
    id: "huggingface",
    name: "Hugging Face",
    label: "Open source",
    desc: "Community & research models",
    color: "from-yellow-500 to-amber-400",
    icon: (
      <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z" />
      </svg>
    ),
  },
  {
    id: "raiden",
    name: "Raiden",
    label: "Custom",
    desc: "DevMind proprietary API",
    color: "from-pink-500 to-violet-500",
    icon: (
      <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
      </svg>
    ),
  },
];

// ── Agent Selector Popup ─────────────────────────────────────────
function AgentSelector({
  selected,
  onSelect,
  open,
  onClose,
}: {
  selected: string;
  onSelect: (id: string) => void;
  open: boolean;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      ref={ref}
      className="absolute bottom-full left-0 mb-2 z-50 w-72 rounded-2xl border border-border/60 bg-card/95 p-2 shadow-2xl backdrop-blur-xl"
      style={{ boxShadow: "0 -8px 40px rgba(0,0,0,0.18), 0 4px 20px rgba(0,0,0,0.1)" }}
    >
      <p className="px-3 pb-1.5 pt-1 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
        Select AI Model
      </p>
      <div className="space-y-0.5">
        {MODELS.map((m) => {
          const active = selected === m.id;
          return (
            <button
              key={m.id}
              onClick={() => { onSelect(m.id); onClose(); }}
              className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-all duration-150 ${
                active ? "bg-primary/10 ring-1 ring-primary/20" : "hover:bg-muted/60"
              }`}
            >
              <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${m.color} text-white shadow-sm`}>
                {m.icon}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className={`text-[13px] font-semibold ${active ? "text-primary" : "text-foreground"}`}>
                    {m.name}
                  </span>
                  <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
                    active ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"
                  }`}>
                    {m.label}
                  </span>
                </div>
                <p className="truncate text-[11px] text-muted-foreground">{m.desc}</p>
              </div>
              {active && (
                <svg className="h-4 w-4 shrink-0 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                </svg>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ── Main Chat Page ───────────────────────────────────────────────
export default function ChatSessionPage() {
  const { id } = useParams();
  const [messages, setMessages] = useState<any[]>([]);
  const [inputVal, setInputVal] = useState("");
  const [loading, setLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [selectedModel, setSelectedModel] = useState("auto");
  const [selectorOpen, setSelectorOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const chatId = Array.isArray(id) ? id[0] : id;
  const activeModel = MODELS.find((m) => m.id === selectedModel) ?? MODELS[0];

  useEffect(() => {
    if (!chatId) return;
    setLoading(true);
    fetchWithAuth(`/chats/${chatId}/messages`)
      .then((data) => setMessages(data))
      .catch((err) => toast.error("Error loading messages: " + err.message))
      .finally(() => setLoading(false));
  }, [chatId]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages]);

  const sendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputVal.trim() || loading || isSending) return;

    const userMessage = inputVal;
    setInputVal("");
    setIsSending(true);
    setMessages((prev) => [...prev, { id: Date.now(), role: "user", content: userMessage }]);

    let statusInterval: NodeJS.Timeout | undefined;
    if (messages.length === 0) {
      setStatusMessage("Analyzing request...");
      let step = 0;
      statusInterval = setInterval(() => {
        step++;
        if (step === 1) setStatusMessage("Selecting model...");
        else if (step === 2) setStatusMessage("Fetching answer...");
        else if (statusInterval) clearInterval(statusInterval);
      }, 1000);
    } else {
      setStatusMessage("");
    }

    if (messages.length === 0) {
      try {
        const title = userMessage.slice(0, 30) + (userMessage.length > 30 ? "..." : "");
        await fetchWithAuth(`/chats/${chatId}`, {
          method: "PATCH",
          body: JSON.stringify({ title }),
        });
        window.dispatchEvent(new CustomEvent("devmind-chats-refresh"));
      } catch {}
    }

    try {
      const newDocs = await fetchWithAuth(`/chats/${chatId}/messages`, {
        method: "POST",
        body: JSON.stringify({ content: userMessage, selectedModel }),
      });
      const aiResponse = newDocs.find((m: any) => m.role === "ai");
      if (aiResponse) setMessages((prev) => [...prev, aiResponse]);
    } catch (err: any) {
      toast.error("Error sending message: " + err.message);
      setMessages((prev) => prev.filter((m) => m.content !== userMessage));
    } finally {
      setIsSending(false);
      setStatusMessage("");
      if (statusInterval) clearInterval(statusInterval);
    }
  };

  const isEmpty = messages.length === 0 && !loading;

  return (
    <div className="flex flex-col h-full w-full bg-background relative selection:bg-primary/30 font-sans">

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-6 font-mono text-sm pt-16 pb-32">
        {loading && (
          <div className="flex items-center justify-center text-muted-foreground animate-pulse h-full">Loading...</div>
        )}
        {messages.map((msg, i) => (
          <div key={msg.id || i} className={`flex flex-col max-w-3xl mx-auto w-full space-y-1 ${msg.role === "user" ? "items-end" : "items-start"}`}>
            <span className="text-xs pl-2 font-bold text-muted-foreground uppercase opacity-70 tracking-widest flex items-center gap-2">
              {msg.role === "user" ? "You" : "DevMind"}
              {msg.role === "ai" && msg.usedModel && msg.usedModel !== "none" && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-primary/10 text-primary lowercase tracking-normal">
                  via {msg.usedModel}
                </span>
              )}
            </span>
            <div className={`rounded-xl max-w-[85%] ${
              msg.role === "user"
                ? "bg-primary text-primary-foreground rounded-tr-sm p-4 whitespace-pre-wrap font-mono text-sm"
                : "bg-muted/40 text-foreground border border-border/50 dark:bg-card/30 rounded-tl-sm px-5 py-4 text-sm"
            }`}>
              {msg.role === "user" ? msg.content : <MarkdownRenderer content={msg.content} />}
            </div>
          </div>
        ))}

        {isSending && (
          <div className="flex flex-col max-w-3xl mx-auto w-full space-y-1 items-start">
            <div className="px-2 py-4 text-sm flex items-center gap-3 max-w-[85%] text-muted-foreground">
              <div className="flex space-x-1.5">
                <div className="h-2 w-2 bg-primary/70 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                <div className="h-2 w-2 bg-primary/70 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                <div className="h-2 w-2 bg-primary/70 rounded-full animate-bounce"></div>
              </div>
              {statusMessage && <span className="text-xs font-medium animate-pulse">{statusMessage}</span>}
            </div>
          </div>
        )}
      </div>

      {/* Input area */}
      <div
        className={`transition-all duration-[800ms] ease-[cubic-bezier(0.23,1,0.32,1)] p-4 z-20
          ${isEmpty
            ? "absolute bottom-[45%] left-0 right-0 translate-y-[50%] bg-transparent pt-0"
            : "absolute bottom-0 left-0 right-0 bg-gradient-to-t from-background via-background/95 to-transparent pt-10"
          }`}
      >
        {isEmpty && (
          <div className="flex flex-col items-center mb-8">
            <div className="w-14 h-14 bg-primary/10 rounded-2xl flex items-center justify-center mb-5 ring-1 ring-primary/20">
              <Sparkles className="w-7 h-7 text-primary" />
            </div>
            <h2 className="text-xl font-semibold text-foreground tracking-tight">What&apos;s on your mind?</h2>
          </div>
        )}

        <div className={`relative mx-auto ${isEmpty ? "max-w-2xl" : "max-w-3xl"}`}>
          {/* Agent selector popup — positioned above the input */}
          <AgentSelector
            selected={selectedModel}
            onSelect={setSelectedModel}
            open={selectorOpen}
            onClose={() => setSelectorOpen(false)}
          />

          <form
            onSubmit={sendMessage}
            className={`relative flex items-center overflow-visible focus-within:ring-1 focus-within:ring-primary/50 transition-all duration-500 ${
              isEmpty
                ? "bg-card border border-border rounded-xl shadow-2xl"
                : "bg-card border border-border rounded-xl shadow-sm"
            }`}
          >
            {/* Model selector trigger pill */}
            <button
              type="button"
              onClick={() => setSelectorOpen((v) => !v)}
              className={`flex items-center gap-1.5 ml-2 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all border shrink-0 ${
                selectorOpen
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : "border-border/60 bg-muted/50 text-muted-foreground hover:border-primary/30 hover:text-foreground hover:bg-muted"
              }`}
              title="Select AI model"
            >
              <div className={`h-4 w-4 rounded bg-gradient-to-br ${activeModel.color} flex items-center justify-center text-white shrink-0`}>
                <span className="scale-[0.7] block">{activeModel.icon}</span>
              </div>
              <span className="hidden sm:inline max-w-[80px] truncate">{activeModel.name}</span>
              <svg
                className={`h-3 w-3 transition-transform shrink-0 ${selectorOpen ? "rotate-180" : ""}`}
                fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
              </svg>
            </button>

            {/* Divider */}
            <div className="mx-2 h-5 w-px bg-border/60 shrink-0" />

            <Input
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              placeholder={`Ask anything... (${activeModel.name})`}
              className="flex-1 border-0 bg-transparent focus-visible:ring-0 shadow-none text-foreground px-2 py-4 h-auto text-sm"
              autoFocus
            />
            <Button
              type="submit"
              size="icon"
              disabled={!inputVal.trim() || loading || isSending}
              className="mx-2 h-9 w-9 rounded-xl bg-primary text-primary-foreground cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
