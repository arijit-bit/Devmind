"use client";

import { useState, useEffect, useRef } from "react";
import { useTheme } from "next-themes";
import { useRouter } from "next/navigation";
import { fetchWithAuth } from "@/lib/api";
import { toast } from "sonner";
import { ChatInput } from "@/components/chat-input";
import { useBuilder } from "./builder-context";
import { GlowingOrb } from "@/components/glowing-orb";
import { supabase } from "@/lib/supabase";
import { normalizeLLMModel } from "@/lib/llm-models";
import { ImageGenerationSkeleton } from "@/components/image-generation-skeleton";
import { Button } from "@/components/ui/button";
import { Check, Copy } from "lucide-react";

export default function ChatIndexPage() {
  const [inputVal, setInputVal] = useState("");
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [selectedModel, setSelectedModel] = useState("auto");
  const [userName, setUserName] = useState("there");
  const [greeting, setGreeting] = useState("Hello");
  const [selectedChip, setSelectedChip] = useState<string | null>(null);
  const [pendingMessage, setPendingMessage] = useState("");
  const [pendingIsImage, setPendingIsImage] = useState(false);
  const [pendingRequestCopied, setPendingRequestCopied] = useState(false);
  const copyResetTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const copyPendingMessage = async () => {
    try {
      await navigator.clipboard.writeText(pendingMessage);
      setPendingRequestCopied(true);
      if (copyResetTimeoutRef.current) clearTimeout(copyResetTimeoutRef.current);
      copyResetTimeoutRef.current = setTimeout(() => {
        setPendingRequestCopied(false);
        copyResetTimeoutRef.current = null;
      }, 3000);
    } catch {
      toast.error("Unable to copy to clipboard");
    }
  };

  useEffect(() => () => {
    if (copyResetTimeoutRef.current) clearTimeout(copyResetTimeoutRef.current);
  }, []);

  useEffect(() => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) setGreeting("Good Morning");
    else if (hour >= 12 && hour < 17) setGreeting("Good Afternoon");
    else setGreeting("Good Evening");
  }, []);

  useEffect(() => {
    const normalizedModel = normalizeLLMModel(localStorage.getItem("devmind_selected_model"));
    setSelectedModel(normalizedModel);
    if (localStorage.getItem("devmind_selected_model") !== normalizedModel) {
      localStorage.setItem("devmind_selected_model", normalizedModel);
    }

    const handleModelChanged = (e: Event) => {
      const customEvent = e as CustomEvent<string>;
      setSelectedModel(normalizeLLMModel(customEvent.detail));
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

  const handleSend = async (e?: React.FormEvent, files?: File[]) => {
    if (e) e.preventDefault();
    if (!inputVal.trim() && !(files && files.length > 0)) return;
    
    if (loading) return;

    const userMessage = inputVal.trim() || (files && files.length > 0 ? "Attached files for analysis." : "");
    setInputVal("");
    setPendingMessage(userMessage);
    setLoading(true);

    let statusInterval: NodeJS.Timeout | undefined;

    try {
      // 1. Create Chat First so we have an ID for uploads
      setStatusMessage("Creating chat session...");
      const chat = await fetchWithAuth("/chats", {
        method: "POST",
        body: JSON.stringify({
          title: userMessage.substring(0, 40) + "...",
          chat_type: "chatbot",
        }),
      });

      // 2. Upload attached files
      let uploadedAttachments: any[] = [];
      if (files && files.length > 0) {
        setStatusMessage("Uploading attachments...");
        for (const file of files) {
          const fileName = `uploads/${chat.id}/${Date.now()}_${file.name}`;
          const { error: uploadError } = await supabase.storage.from("projects").upload(fileName, file, {
            contentType: file.type,
            upsert: true,
          });
          if (uploadError) throw uploadError;
          const { data: publicUrlData } = supabase.storage.from("projects").getPublicUrl(fileName);
          uploadedAttachments.push({
            name: file.name,
            url: publicUrlData.publicUrl,
            fileType: file.type,
            size: file.size
          });
        }
      }

      // 3. Vision Analysis
      let visionAnalysisText = "";
      let contextForIntent = userMessage;

      if (uploadedAttachments.length > 0) {
        setStatusMessage("Analyzing attachment...");
        const visionRes = await fetchWithAuth("/vision/analyze", {
            method: "POST",
            body: JSON.stringify({ prompt: userMessage, attachments: uploadedAttachments })
        });
        if (visionRes && visionRes.imageAnalysis) {
            visionAnalysisText = visionRes.imageAnalysis;
            contextForIntent = `[User uploaded a file. Analysis: ${visionAnalysisText}]\n\nUser Query: ${userMessage}`;
        }
      }

      // 4. Intent Classification
      setStatusMessage("Classifying intent...");
      let intent = "GENERAL_CHAT";
      if (selectedChip === "Create Image") {
          intent = "IMAGE_GEN";
      } else if (selectedChip === "Web Search") {
          intent = "WEB_SEARCH";
      } else {
          try {
              const res = await fetchWithAuth("/llm/classify-intent", {
                  method: "POST",
                  body: JSON.stringify({ prompt: contextForIntent }),
              });
              if (res && res.intent) {
                  intent = res.intent;
              }
          } catch (e) {
              console.error("Intent classification failed:", e);
          }
      }

      const isImageRequest = intent === "IMAGE_GEN";
      const isWebSearchRequest = intent === "WEB_SEARCH";

      // 5. Execution
      if (isImageRequest) {
        setPendingIsImage(true);
        setStatusMessage("Creating image...");
        let step = 0;
        statusInterval = setInterval(() => {
          step++;
          if (step === 1) setStatusMessage("Generating image...");
          else if (step === 2) setStatusMessage("Almost there...");
        }, 2500);

        const response = await fetchWithAuth(`/pixazo/generate`, {
          method: "POST",
          body: JSON.stringify({ prompt: visionAnalysisText ? contextForIntent : userMessage, targetModel: selectedModel }),
        });
        
        if (!response.imageUrl) throw new Error("No image URL returned from generator");

        setStatusMessage("Fetching image...");
        const imgRes = await fetch(response.imageUrl);
        const blob = await imgRes.blob();

        setStatusMessage("Almost there...");
        const fileName = `images/${chat.id}/${Date.now()}.png`;
        const { error: uploadError } = await supabase.storage.from("projects").upload(fileName, blob, {
          contentType: "image/png",
          upsert: true,
        });
        
        if (uploadError) throw uploadError;
        
        const { data: publicUrlData } = supabase.storage.from("projects").getPublicUrl(fileName);
        const caption = response.caption || "Here is your generated image.";
        
        await fetchWithAuth(`/chats/${chat.id}/messages`, {
          method: "POST",
          body: JSON.stringify({ 
            content: userMessage, 
            skipAI: true, 
            aiContent: `![Generated image](${publicUrlData.publicUrl})\n\n${caption}`,
            attachments: uploadedAttachments
          }),
        });
      } else {
        if (isWebSearchRequest) {
          setStatusMessage("Searching the web...");
        } else {
          setStatusMessage("Analyzing request...");
        }

        await fetchWithAuth(`/chats/${chat.id}/messages`, {
          method: "POST",
          body: JSON.stringify({
            content: userMessage,
            visionAnalysis: visionAnalysisText,
            selectedModel,
            webSearch: isWebSearchRequest,
            timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            attachments: uploadedAttachments
          }),
        });
      }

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
      setPendingMessage("");
      setPendingIsImage(false);
    } finally {
      clearInterval(statusInterval);
    }
  };



  return (
    <div className={`relative flex h-full w-full flex-col overflow-hidden bg-background ${loading ? "" : "items-center justify-center p-4"}`}>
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

      {/* Main content */}
      {loading ? (
        <>
          <div className="relative z-10 flex-1 overflow-y-auto p-3 sm:p-4 space-y-4 sm:space-y-6 font-mono text-sm pt-16 pb-32 lg:pb-40">
            {pendingMessage && (
              <div className="mx-auto flex w-full max-w-4xl flex-col space-y-1 items-end">
                <span className="text-xs pr-2 font-bold text-muted-foreground uppercase opacity-70 tracking-widest">
                  You
                </span>
                <div className="group flex max-w-[92%] flex-col items-end sm:max-w-[85%]">
                  <div className="w-full rounded-xl rounded-tr-sm bg-primary p-4 font-mono text-sm whitespace-pre-wrap text-primary-foreground">
                    {pendingMessage}
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className={`mt-1 h-8 w-8 opacity-60 transition-opacity hover:bg-accent hover:opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100 ${
                      pendingRequestCopied
                        ? "text-emerald-500 sm:opacity-100"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                    onClick={() => void copyPendingMessage()}
                    title={pendingRequestCopied ? "Request copied" : "Copy request"}
                    aria-label={pendingRequestCopied ? "Request copied" : "Copy request"}
                  >
                    {pendingRequestCopied ? <Check size={15} strokeWidth={2.5} /> : <Copy size={14} />}
                  </Button>
                </div>
              </div>
            )}

            <div className="mx-auto flex w-full max-w-4xl flex-col space-y-1 items-start">
              {pendingIsImage ? (
                <div className="px-4 sm:px-5 lg:px-6 mt-4">
                  <ImageGenerationSkeleton
                    isLoading={true}
                    loadingText={statusMessage || "Generating image..."}
                  />
                </div>
              ) : (
                <div className="flex w-full max-w-full items-center gap-3 px-2 py-4 text-sm text-muted-foreground">
                  <div className="flex space-x-1.5">
                    <div className="h-2 w-2 bg-primary/70 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                    <div className="h-2 w-2 bg-primary/70 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                    <div className="h-2 w-2 bg-primary/70 rounded-full animate-bounce"></div>
                  </div>
                  {statusMessage && <span className="text-xs font-medium animate-pulse">{statusMessage}</span>}
                </div>
              )}
            </div>
          </div>

          <div className="absolute bottom-0 left-0 right-0 z-20 bg-linear-to-t from-background via-background/80 to-transparent px-3 pb-2 pt-8 sm:px-4 sm:pt-10 lg:pb-4 dark:via-background/95">
            <ChatInput
              inputVal={inputVal}
              setInputVal={setInputVal}
              handleSend={handleSend}
              loading={loading}
              selectedChip={selectedChip}
              setSelectedChip={setSelectedChip}
              className="w-full max-w-4xl mx-auto shadow-none"
            />
          </div>
        </>
      ) : (
      <div className="relative z-10 flex w-full max-w-2xl flex-col items-center gap-8">
        {/* AI Orb */}
        <GlowingOrb size={50} className="mb-6" />

        {/* Greeting */}
        <div className="text-center space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">
            {greeting}, {userName}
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
          selectedChip={selectedChip}
          setSelectedChip={setSelectedChip}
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
      )}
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
