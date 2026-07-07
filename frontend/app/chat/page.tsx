"use client";

import { useState, useEffect } from "react";
import { useTheme } from "next-themes";
import { useRouter } from "next/navigation";
import { fetchWithAuth } from "@/lib/api";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ChatInput } from "@/components/chat-input";
import { useBuilder } from "./builder-context";
import { GlowingOrb } from "@/components/glowing-orb";

const models = [
  { id: "auto", name: "Auto (Recommended)", icon: "⚡" },
  { id: "github", name: "Copilot", icon: "🤖" },
  { id: "gemini", name: "Gemini", icon: "✨" },
  { id: "groq", name: "Groq", icon: "🚀" },
  { id: "openrouter", name: "OpenRouter", icon: "🔀" },
  { id: "bedrock", name: "Bedrock", icon: "🪨" },
];

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good Morning";
  if (hour < 17) return "Good Afternoon";
  return "Good Evening";
}

export default function ChatIndexPage() {
  const [inputVal, setInputVal] = useState("");
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [selectedModel, setSelectedModel] = useState("auto");
  const [userName, setUserName] = useState("there");

  useEffect(() => {
    const storedModel = localStorage.getItem("devmind_selected_model");
    if (storedModel) setSelectedModel(storedModel);

    const handleModelChanged = (e: Event) => {
      const customEvent = e as CustomEvent<string>;
      setSelectedModel(customEvent.detail);
    };

    window.addEventListener("devmind_model_changed", handleModelChanged);
    return () => window.removeEventListener("devmind_model_changed", handleModelChanged);
  }, []);
  const router = useRouter();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const { isBuilderMode, addProjectChatId, setCurrentProjectId } = useBuilder();

  useEffect(() => {
    try {
      const stored = localStorage.getItem("user");
      if (stored) {
        const user = JSON.parse(stored);
        if (user?.name) setUserName(user.name.split(" ")[0]);
      }
    } catch {}
  }, []);

  const selectedModelObj = models.find((m) => m.id === selectedModel) ?? models[0];

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!inputVal.trim()) return;
    setLoading(true);
    setStatusMessage("Analyzing request...");

    let step = 0;
    const statusInterval: NodeJS.Timeout = setInterval(() => {
      step++;
      if (step === 1) setStatusMessage("Selecting model...");
      else if (step === 2) setStatusMessage("Creating chat...");
      else if (step === 3) setStatusMessage("Fetching answer...");
      else clearInterval(statusInterval);
    }, 900);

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
    <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-background p-4">
      {/* Background blobs — light only, zero in dark */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div style={{
          position: "absolute",
          width: "500px", height: "500px",
          top: "-10%", left: "10%",
          borderRadius: "50%",
          background: "radial-gradient(circle, #818cf8, transparent 70%)",
          filter: "blur(90px)",
          opacity: isDark ? 0 : 0.3,
          pointerEvents: "none",
          transition: "opacity 0.3s",
        }} />
        <div style={{
          position: "absolute",
          width: "420px", height: "420px",
          bottom: "-5%", right: "5%",
          borderRadius: "50%",
          background: "radial-gradient(circle, #38bdf8, transparent 70%)",
          filter: "blur(90px)",
          opacity: isDark ? 0 : 0.22,
          pointerEvents: "none",
          transition: "opacity 0.3s",
        }} />
        <div style={{
          position: "absolute",
          width: "320px", height: "320px",
          bottom: "20%", left: "0%",
          borderRadius: "50%",
          background: "radial-gradient(circle, #a78bfa, transparent 70%)",
          filter: "blur(80px)",
          opacity: isDark ? 0 : 0.18,
          pointerEvents: "none",
          transition: "opacity 0.3s",
        }} />
      </div>

      {/* Loading overlay */}
      {loading && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-background/80 backdrop-blur-md">
          <div className="mb-4 flex items-center justify-center gap-2">
            <div className="h-2.5 w-2.5 rounded-full bg-primary animate-thinking [animation-delay:-0.3s]"></div>
            <div className="h-2.5 w-2.5 rounded-full bg-primary animate-thinking [animation-delay:-0.15s]"></div>
            <div className="h-2.5 w-2.5 rounded-full bg-primary animate-thinking"></div>
          </div>
          <p className="text-sm font-medium text-foreground animate-pulse">{statusMessage}</p>
        </div>
      )}

      {/* Main content */}
      <div className="relative z-10 flex w-full max-w-2xl flex-col items-center gap-8">
        {/* AI Orb */}
        <GlowingOrb size={50} className="mb-6" />

        {/* Greeting */}
        <div className="text-center space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">
            {getGreeting()}, {userName}
          </h1>
          <p className="text-xl sm:text-2xl font-semibold">
            How Can I{" "}
            <span className="gradient-text">Assist You Today?</span>
          </p>
        </div>

        {/* Input Component */}
        <ChatInput
          inputVal={inputVal}
          setInputVal={setInputVal}
          handleSend={handleSend}
          loading={loading}
          className="w-full"
        />

        {/* Quick suggestion pills */}
        <div className="flex gap-2 flex-wrap justify-center">
          {[
            "Build a landing page",
            "Auth flow template",
            "API integration",
            "Dark mode dashboard",
          ].map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => setInputVal(suggestion)}
              className="suggestion-pill"
            >
              {suggestion}
            </button>
          ))}
        </div>
      </div>
      <style jsx>{`
        /* Suggestion pills */
        .suggestion-pill {
          padding: 6px 14px;
          border-radius: 20px;
          border: 1px solid var(--border);
          background: var(--card);
          color: var(--muted-foreground);
          font-size: 0.75rem;
          cursor: pointer;
          transition: all 0.15s;
        }
        .suggestion-pill:hover {
          border-color: oklch(0.55 0.18 280 / 50%);
          color: var(--foreground);
          background: var(--accent);
        }
      `}</style>
    </div>
  );
}
