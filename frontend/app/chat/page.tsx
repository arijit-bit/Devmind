"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { fetchWithAuth } from "@/lib/api";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Send, Sparkles, MousePointerClick } from "lucide-react";
import { useBuilder } from "./builder-context";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export default function ChatIndexPage() {
  const [inputVal, setInputVal] = useState("");
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [selectedModel, setSelectedModel] = useState("auto");
  const router = useRouter();
  const { isBuilderMode, addProjectChatId, setCurrentProjectId } = useBuilder();
  const models = [
    { id: "auto", name: "Auto (Recommended)" },
    { id: "raiden", name: "Raiden API" },
    { id: "gemini", name: "Gemini" },
    { id: "groq", name: "Groq" },
    { id: "openrouter", name: "OpenRouter" },
    { id: "huggingface", name: "Hugging Face" },
    { id: "bedrock", name: "Bedrock" },
  ];

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputVal.trim()) return;
    setLoading(true);
    setStatusMessage("Analyzing request...");

    const statusInterval: NodeJS.Timeout = setInterval(() => {
      step++;
      if (step === 1) setStatusMessage("Selecting model...");
      else if (step === 2) setStatusMessage("Creating chat...");
      else if (step === 3) setStatusMessage("Fetching answer...");
      else clearInterval(statusInterval);
    }, 900);
    let step = 0;

    try {
      const chat = await fetchWithAuth("/chats", {
        method: "POST",
        body: JSON.stringify({
          title: inputVal.substring(0, 40) + "...",
          chat_type: "chatbot",
        }),
      });

      await fetchWithAuth(`/chats/${chat.id}/messages`, {
        method: "POST",
        body: JSON.stringify({ content: inputVal, selectedModel }),
      });

      if (isBuilderMode) {
        addProjectChatId(chat.id);
        setCurrentProjectId(chat.id);
      }

      router.push(`/chat/${chat.id}`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to create chat";
      toast.error(message);
      setLoading(false);
      setStatusMessage("");
    } finally {
      clearInterval(statusInterval);
    }
  };

  return (
    <div className="flex h-full w-full flex-col items-center justify-center text-muted-foreground p-4 bg-background relative font-sans">
      {loading && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-background/92 backdrop-blur-sm">
          <div className="mb-5 flex space-x-2">
            <div className="h-2.5 w-2.5 rounded-full bg-primary/80 animate-bounce [animation-delay:-0.3s]" />
            <div className="h-2.5 w-2.5 rounded-full bg-primary/80 animate-bounce [animation-delay:-0.15s]" />
            <div className="h-2.5 w-2.5 rounded-full bg-primary/80 animate-bounce" />
          </div>
          <p className="text-sm font-medium text-foreground animate-pulse">{statusMessage}</p>
        </div>
      )}

      <div className="text-center space-y-4 sm:space-y-6 w-full max-w-xl absolute bottom-[45%] translate-y-[50%] transition-all duration-700 ease-in-out px-3 sm:px-4">
        <div className="flex flex-col items-center mb-6 sm:mb-8">
          <div className="w-12 h-12 sm:w-16 sm:h-16 bg-primary/10 rounded-xl flex items-center justify-center mb-4 sm:mb-6 ring-1 ring-primary/20">
            <Sparkles className="w-6 h-6 sm:w-8 sm:h-8 text-primary" strokeWidth={1.5} />
          </div>
          <h2 className="text-lg sm:text-2xl font-semibold text-foreground tracking-tight text-center px-2">
            What do you want to build today?
          </h2>
          <p className="mt-2 text-xs sm:text-sm max-w-xs sm:max-w-sm text-center px-4">
            I&apos;m DevMind, your AI engineering assistant. Let&apos;s create something amazing.
          </p>
        </div>

        <form
          onSubmit={handleSend}
          className="relative mx-auto grid w-full grid-cols-[auto,minmax(0,1fr),auto] items-center overflow-hidden rounded-xl border border-border bg-card ring-1 ring-primary/5 transition-all duration-300 focus-within:ring-primary/40"
        >
          <DropdownMenu>
            <DropdownMenuTrigger className="flex h-full items-center justify-center border-0 bg-inherit px-4 text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-1 focus-visible:ring-primary/50 cursor-pointer">
              <MousePointerClick className="h-5 w-5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-48">
              {models.map((model) => (
                <DropdownMenuItem
                  key={model.id}
                  onClick={() => setSelectedModel(model.id)}
                  className={selectedModel === model.id ? "bg-primary/10 text-primary font-medium" : "cursor-pointer"}
                >
                  {model.name}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <Input
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            placeholder={`Build me a modern dashboard... (Model: ${models.find((m) => m.id === selectedModel)?.name})`}
            className="border-0 bg-transparent focus-visible:ring-0 shadow-none px-0 py-4 h-auto text-foreground resize-none text-base sm:text-sm text-center"
            autoFocus
          />
          <Button
            type="submit"
            size="icon"
            disabled={!inputVal.trim() || loading}
            className="mx-2 h-10 w-10 rounded-lg text-primary-foreground bg-primary transition-all duration-200 flex-shrink-0 cursor-pointer"
          >
            <Send size={18} strokeWidth={1.5} />
          </Button>
        </form>

        <div className="flex gap-2 justify-center mt-4 sm:mt-6 flex-wrap px-2">
          <span className="px-3 py-1.5 rounded-full border border-border bg-card text-xs text-muted-foreground cursor-pointer hover:bg-accent transition-colors" onClick={() => setInputVal("Build a landing page for my SAAS with dark mode")}>Build a Landing Page</span>
          <span className="px-3 py-1.5 rounded-full border border-border bg-card text-xs text-muted-foreground cursor-pointer hover:bg-accent transition-colors" onClick={() => setInputVal("Create an authentication flow template")}>Auth Flow</span>
        </div>
      </div>
    </div>
  );
}
