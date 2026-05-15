"use client";

import { useEffect, useState, useRef } from "react";
import { useParams } from "next/navigation";
import { fetchWithAuth } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Send, Sparkles, MousePointerClick } from "lucide-react";
import { toast } from "sonner";
import { MarkdownRenderer } from "@/components/markdown-renderer";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

type ChatMessage = {
  id: number;
  role: "user" | "ai";
  content: string;
  usedModel?: string;
};

type ChatSummary = {
  id: number;
  title: string;
};

export default function ChatSessionPage() {
  const { id } = useParams();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputVal, setInputVal] = useState("");
  const [loading, setLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [chatTitle, setChatTitle] = useState("New Chat");
  const scrollRef = useRef<HTMLDivElement>(null);
  const prevMessagesLengthRef = useRef(0);
  const [selectedModel, setSelectedModel] = useState("auto");

  const chatId = Array.isArray(id) ? id[0] : id;

  const models = [
    { id: "auto", name: "Auto (Recommended)" },
    { id: "raiden", name: "Raiden API" },
    { id: "gemini", name: "Gemini" },
    { id: "groq", name: "Groq" },
    { id: "openrouter", name: "OpenRouter" },
    { id: "huggingface", name: "Hugging Face" },
    { id: "bedrock", name: "Bedrock" }
  ];

  useEffect(() => {
    if (!chatId) return;
    // Reset immediately so stale messages from the previous chat
    // never bleed into this chat's state or context.
    setMessages([]);
    setIsSending(false);
    setStatusMessage("");
    setLoading(true);
    fetchWithAuth(`/chats/${chatId}/messages`)
      .then((data) => setMessages(data))
      .catch((err) => toast.error("Error loading messages: " + err.message))
      .finally(() => setLoading(false));

    fetchWithAuth("/chats")
      .then((data: ChatSummary[]) => {
        const currentChat = data.find((chat) => String(chat.id) === String(chatId));
        setChatTitle(currentChat?.title || "New Chat");
      })
      .catch(() => setChatTitle("New Chat"));
  }, [chatId]);

  useEffect(() => {
    document.title = chatTitle ? `${chatTitle} | DevMind` : "DevMind";
    return () => {
      document.title = "DevMind";
    };
  }, [chatTitle]);

  useEffect(() => {
    if (scrollRef.current) {
      const isInitialLoad = prevMessagesLengthRef.current === 0 && messages.length > 0;
      const isUserMessage = messages.length > 0 && messages[messages.length - 1].role === "user";
      
      if (isInitialLoad || isUserMessage) {
        scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
      }
      prevMessagesLengthRef.current = messages.length;
    }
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

    // Auto-rename if this is the first message
    if (messages.length === 0) {
      try {
        const title = userMessage.slice(0, 30) + (userMessage.length > 30 ? "..." : "");
        await fetchWithAuth(`/chats/${chatId}`, {
          method: "PATCH",
          body: JSON.stringify({ title }),
        });
        setChatTitle(title);
        window.dispatchEvent(new CustomEvent("devmind-chats-refresh"));
      } catch {}
    }

    try {
      const newDocs = await fetchWithAuth(`/chats/${chatId}/messages`, {
        method: "POST",
        body: JSON.stringify({ content: userMessage, selectedModel }),
      });
      const aiResponse = newDocs.find((m: ChatMessage) => m.role === "ai");
      if (aiResponse) setMessages((prev) => [...prev, aiResponse]);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Unknown error";
      toast.error("Error sending message: " + message);
      setMessages((prev) => prev.filter((m) => m.content !== userMessage));
    } finally {
      setIsSending(false);
      setStatusMessage("");
      if (statusInterval) clearInterval(statusInterval);
    }
  };

  const isEmpty = messages.length === 0 && !loading;

  return (
    <div className="flex flex-col h-full w-full bg-background relative selection:bg-primary/30 font-sans overflow-hidden">

      {/* Messages */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-4 sm:space-y-6 font-mono text-sm pt-16 pb-32 lg:pb-40"
      >
        {loading && (
          <div className="flex items-center justify-center text-muted-foreground animate-pulse h-full">Loading...</div>
        )}
        {messages.map((msg, i) => (
          <div key={msg.id || i} className={`mx-auto flex w-full max-w-4xl flex-col space-y-1 ${msg.role === "user" ? "items-end" : "items-start"}`}>
            <span className="text-xs pl-2 font-bold text-muted-foreground uppercase opacity-70 tracking-widest flex items-center gap-2">
              {msg.role === "user" ? "You" : "DevMind"}
              {msg.role === "ai" && msg.usedModel && msg.usedModel !== "none" && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-primary/10 text-primary lowercase tracking-normal">
                  via {msg.usedModel}
                </span>
              )}
            </span>
            <div className={`rounded-xl ${
              msg.role === "user"
                ? "max-w-[92%] sm:max-w-[85%] bg-primary text-primary-foreground rounded-tr-sm p-4 whitespace-pre-wrap font-mono text-sm"
                : "w-full max-w-full bg-muted/40 text-foreground border border-border/50 dark:bg-card/30 rounded-tl-sm px-4 sm:px-5 lg:px-6 py-4 text-sm"
            }`}>
              {msg.role === "user" ? (
                msg.content
              ) : (
                <MarkdownRenderer content={msg.content} />
              )}
            </div>
          </div>
        ))}

        {isSending && (
          <div className="mx-auto flex w-full max-w-4xl flex-col space-y-1 items-start">
            <div className="flex w-full max-w-full items-center gap-3 px-2 py-4 text-sm text-muted-foreground">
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

      {/* Input — center when empty, docked at bottom otherwise */}
      <div
        className={`transition-all duration-[800ms] ease-[cubic-bezier(0.23,1,0.32,1)] p-4 z-20
          ${isEmpty
            ? "absolute bottom-[45%] left-0 right-0 translate-y-[50%] bg-transparent pt-0 px-3 sm:px-4"
            : "absolute bottom-0 left-0 right-0 bg-gradient-to-t from-background via-background/80 to-transparent pt-8 sm:pt-10 px-3 sm:px-4 pb-2 lg:pb-4 dark:via-background/95"
          }`}
      >
        {isEmpty && (
          <div className="flex flex-col items-center mb-6 sm:mb-8">
            <div className="w-12 h-12 sm:w-14 sm:h-14 bg-primary/10 rounded-2xl flex items-center justify-center mb-4 sm:mb-5 ring-1 ring-primary/20">
              <Sparkles className="w-6 h-6 sm:w-7 sm:h-7 text-primary" />
            </div>
            <h2 className="text-lg sm:text-xl font-semibold text-foreground tracking-tight">What&apos;s on your mind?</h2>
          </div>
        )}
        <form
          onSubmit={sendMessage}
          className={`relative flex items-center overflow-hidden border border-border rounded-xl transition-all duration-500 pl-3 shadow-[0_8px_24px_rgba(15,23,42,0.06)] focus-within:ring-1 focus-within:ring-primary/50 sm:pl-4 dark:shadow-sm ${
            isEmpty ? "max-w-xl mx-auto bg-card dark:shadow-2xl" : "max-w-4xl mx-auto bg-card"
          }`}
        >
          <DropdownMenu>
            <DropdownMenuTrigger className="h-auto py-3 pr-3 text-muted-foreground hover:text-foreground bg-inherit border-0 cursor-pointer flex items-center justify-center transition-colors outline-none focus-visible:ring-1 focus-visible:ring-primary/50">
              <MousePointerClick className="w-5 h-5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-48">
              {models.map(m => (
                <DropdownMenuItem
                  key={m.id}
                  onClick={() => setSelectedModel(m.id)}
                  className={selectedModel === m.id ? "bg-primary/10 text-primary font-medium" : "cursor-pointer"}
                >
                  {m.name}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <Input
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            placeholder={`Ask a question... (Model: ${models.find(m => m.id === selectedModel)?.name})`}
            className={`flex-1 border-0 bg-transparent focus-visible:ring-0 shadow-none text-foreground px-2 py-3 sm:py-4 h-auto text-base sm:text-sm ${!isEmpty && "pl-[12px] sm:pl-[15px]"}`}
            autoFocus
          />
          <Button type="submit" size="icon" disabled={!inputVal.trim() || loading || isSending} className="mx-2 h-8 w-8 sm:h-10 sm:w-10 rounded-lg bg-primary text-primary-foreground cursor-pointer shrink-0">
            <Send className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </Button>
        </form>
      </div>
    </div>
  );
}
