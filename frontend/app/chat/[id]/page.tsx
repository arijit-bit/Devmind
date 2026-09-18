"use client";

import { useEffect, useState, useRef } from "react";
import { useParams } from "next/navigation";
import { fetchWithAuth } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { MarkdownRenderer } from "@/components/markdown-renderer";
import { ChatInput } from "@/components/chat-input";
import { useTheme } from "next-themes";
import { GlowingOrb } from "@/components/glowing-orb";
import { supabase } from "@/lib/supabase";
import { ImageGenerationSkeleton } from "@/components/image-generation-skeleton";
import { normalizeLLMModel } from "@/lib/llm-models";


type ChatMessage = {
  id: string | number;
  role: "user" | "ai";
  content: string;
  usedModel?: string;
  attachments?: { name: string, url: string, fileType: string, size: number }[];
};

type ChatSummary = {
  id: number;
  title: string;
};

export default function ChatSessionPage() {
  const { id } = useParams();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputVal, setInputVal] = useState("");
  const [loading, setLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [chatTitle, setChatTitle] = useState("New Chat");
  const scrollRef = useRef<HTMLDivElement>(null);
  const prevMessagesLengthRef = useRef(0);
  const [selectedModel, setSelectedModel] = useState("auto");
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const [userName, setUserName] = useState("there");
  const [greeting, setGreeting] = useState("Hello");
  const [selectedChip, setSelectedChip] = useState<string | null>(null);
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const [lastImagePrompt, setLastImagePrompt] = useState<string>("");
  const [copiedRequestId, setCopiedRequestId] = useState<ChatMessage["id"] | null>(null);
  const [copiedResponseId, setCopiedResponseId] = useState<ChatMessage["id"] | null>(null);
  const copyResetTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const responseCopyResetTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const copyRequest = async (message: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopiedRequestId(message.id);
      if (copyResetTimeoutRef.current) clearTimeout(copyResetTimeoutRef.current);
      copyResetTimeoutRef.current = setTimeout(() => {
        setCopiedRequestId(null);
        copyResetTimeoutRef.current = null;
      }, 3000);
    } catch {
      toast.error("Unable to copy to clipboard");
    }
  };

  const copyResponse = async (message: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopiedResponseId(message.id);
      if (responseCopyResetTimeoutRef.current) clearTimeout(responseCopyResetTimeoutRef.current);
      responseCopyResetTimeoutRef.current = setTimeout(() => {
        setCopiedResponseId(null);
        responseCopyResetTimeoutRef.current = null;
      }, 3000);
    } catch {
      toast.error("Unable to copy to clipboard");
    }
  };

  useEffect(() => () => {
    if (copyResetTimeoutRef.current) clearTimeout(copyResetTimeoutRef.current);
    if (responseCopyResetTimeoutRef.current) clearTimeout(responseCopyResetTimeoutRef.current);
  }, []);

  useEffect(() => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) setGreeting("Good Morning");
    else if (hour >= 12 && hour < 17) setGreeting("Good Afternoon");
    else setGreeting("Good Evening");
  }, []);

  useEffect(() => {
    try {
      const stored = localStorage.getItem("user");
      if (stored) {
        const user = JSON.parse(stored);
        if (user?.name) setUserName(user.name.split(" ")[0]);
      }
    } catch {}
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

  const chatId = Array.isArray(id) ? id[0] : id;
  const [currentChatId, setCurrentChatId] = useState(chatId);

  if (chatId !== currentChatId) {
    setCurrentChatId(chatId);
    setMessages([]);
    setLoading(true);
    setIsSending(false);
    setStatusMessage("");
  }

  useEffect(() => {
    if (!chatId) return;
    
    // Ensure loading state is active for the fetch
    setLoading(true);
    fetchWithAuth(`/chats/${chatId}/messages`)
      .then((data) => setMessages(data))
      .catch((err) => toast.error("Error loading messages: " + err.message))
      .finally(() => setLoading(false));

    fetchWithAuth("/chats")
      .then((data: any[]) => {
        if (chatId?.startsWith('temp-')) {
          setChatTitle("Temporary Chat");
        } else {
          const currentChat = data.find((chat) => String(chat.id) === String(chatId));
          setChatTitle(currentChat?.title || "New Chat");
          if (currentChat) {
            console.log(`[DEBUG] Chat Context for ${chatId}:`, currentChat.context);
          }
        }
      })
      .catch(() => setChatTitle(chatId?.startsWith('temp-') ? "Temporary Chat" : "New Chat"));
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

  const sendMessage = async (e?: React.FormEvent, files?: File[]) => {
    if (e) e.preventDefault();
    if (!inputVal.trim() && !(files && files.length > 0)) return;
    if (loading || isSending) return;

    const userMessage = inputVal.trim() || (files && files.length > 0 ? "Attached files for analysis." : "");
    setInputVal("");
    setIsSending(true);

    const localAttachments = files ? Array.from(files).map(f => ({
      name: f.name,
      url: URL.createObjectURL(f),
      fileType: f.type,
      size: f.size
    })) : [];
    
    const tempId = Date.now().toString();
    setMessages((prev) => [...prev, { id: tempId, role: "user", content: userMessage, attachments: localAttachments }]);

    // Auto-rename if this is the first message
    if (messages.length === 0 && !chatId?.startsWith('temp-')) {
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

    let statusInterval: NodeJS.Timeout | undefined;

    try {
      // 1. Process attached files
      let uploadedAttachments: any[] = [];
      if (files && files.length > 0) {
        setStatusMessage("Processing attachments...");
        for (const file of files) {
          if (chatId?.startsWith('temp-')) {
            const base64Str = await new Promise<string>((resolve) => {
              const reader = new FileReader();
              reader.onloadend = () => resolve(reader.result as string);
              reader.readAsDataURL(file);
            });
            uploadedAttachments.push({
              name: file.name,
              url: URL.createObjectURL(file), // for local display
              data: base64Str, // for backend processing
              fileType: file.type,
              size: file.size
            });
          } else {
            const fileName = `uploads/${chatId}/${Date.now()}_${file.name}`;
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
      }

      // 2. Vision Analysis (Early Textual Grounding)
      let visionAnalysisText = "";
      let contextForIntent = userMessage;

      if (uploadedAttachments.length > 0) {
        setStatusMessage("Analyzing image...");
        const visionRes = await fetchWithAuth("/vision/analyze", {
            method: "POST",
            body: JSON.stringify({ prompt: userMessage, attachments: uploadedAttachments })
        });
        if (visionRes && visionRes.imageAnalysis) {
            visionAnalysisText = visionRes.imageAnalysis;
            contextForIntent = `[User uploaded an image. Vision Analysis: ${visionAnalysisText}]\n\nUser Query: ${userMessage}`;
        }
      }

      // 3. Intent Classification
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

      // 4. Branching Execution
      if (isImageRequest) {
        setIsGeneratingImage(true);
        setImageError(null);
        setLastImagePrompt(userMessage);
        setStatusMessage("Creating image...");
        let step = 0;
        statusInterval = setInterval(() => {
          step++;
          if (step === 1) setStatusMessage("Generating image...");
          else if (step === 2) setStatusMessage("Almost there...");
        }, 2500);

        const response = await fetchWithAuth(`/pixazo/generate`, {
          method: "POST",
          // Pass the enriched context so the generator knows about the uploaded image
          body: JSON.stringify({ prompt: visionAnalysisText ? contextForIntent : userMessage, targetModel: selectedModel }),
        });
        
        if (!response.imageUrl) throw new Error("No image URL returned from generator");

        setStatusMessage("Fetching image...");
        const imgRes = await fetch(response.imageUrl);
        const blob = await imgRes.blob();
        
        let publicUrl;
        if (chatId?.startsWith('temp-')) {
          publicUrl = URL.createObjectURL(blob);
        } else {
          setStatusMessage("Almost there...");
          const fileName = `images/${chatId}/${Date.now()}.png`;
          const { error: uploadError } = await supabase.storage.from("projects").upload(fileName, blob, {
            contentType: "image/png",
            upsert: true,
          });
          
          if (uploadError) throw uploadError;

          const { data: publicUrlData } = supabase.storage.from("projects").getPublicUrl(fileName);
          publicUrl = publicUrlData.publicUrl;
        }

        const caption = response.caption || "Here is your generated image.";

        const newDocs = await fetchWithAuth(`/chats/${chatId}/messages`, {
          method: "POST",
          body: JSON.stringify({ 
            content: userMessage, 
            skipAI: true, 
            aiContent: `![Generated image](${publicUrl})\n\n${caption}`,
            attachments: uploadedAttachments,
            historyText: chatId?.startsWith('temp-') ? messages.map(m => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`).join('\n') : undefined
          }),
        });

        const savedUserMsg = newDocs.find((m: ChatMessage) => m.role === "user");
        const aiResponse = newDocs.find((m: ChatMessage) => m.role === "ai");
        
        setMessages((prev) => {
          const updated = prev.map(m => (m.id === tempId && savedUserMsg ? savedUserMsg : m));
          if (aiResponse) {
            aiResponse.usedModel = "flux-schnell";
            updated.push(aiResponse);
          }
          return updated;
        });

        setIsGeneratingImage(false);
      } else {
        if (isWebSearchRequest) {
          setStatusMessage("Searching the web...");
          let step = 0;
          statusInterval = setInterval(() => {
            step++;
            if (step === 1) setStatusMessage("Reading sources...");
            else if (step === 2) setStatusMessage("Grounding answer...");
            else if (step === 3) setStatusMessage("Generating response...");
            else if (statusInterval) clearInterval(statusInterval);
          }, 1200);
        } else {
          setStatusMessage("Analyzing request...");
          let step = 0;
          statusInterval = setInterval(() => {
            step++;
            if (step === 1) setStatusMessage("Selecting model...");
            else if (step === 2) setStatusMessage("Fetching answer...");
            else if (statusInterval) clearInterval(statusInterval);
          }, 1000);
        }

        const newDocs = await fetchWithAuth(`/chats/${chatId}/messages`, {
          method: "POST",
          body: JSON.stringify({
            content: userMessage,
            visionAnalysis: visionAnalysisText,
            selectedModel,
            webSearch: isWebSearchRequest,
            timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            attachments: uploadedAttachments,
            historyText: chatId?.startsWith('temp-') ? messages.map(m => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`).join('\n') : undefined
          }),
        });

        const savedUserMsg = newDocs.find((m: ChatMessage) => m.role === "user");
        const aiResponse = newDocs.find((m: ChatMessage) => m.role === "ai");
        
        setMessages((prev) => {
          const updated = prev.map(m => (m.id === tempId && savedUserMsg ? savedUserMsg : m));
          if (aiResponse) updated.push(aiResponse);
          return updated;
        });
      }

    } catch (outerErr: unknown) {
      const message = outerErr instanceof Error ? outerErr.message : "Failed to process message";
      if (isGeneratingImage) {
        setImageError("Image generation failed: " + message);
        setIsGeneratingImage(false);
      } else {
        toast.error(message);
      }
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
    } finally {
      setIsSending(false);
      setStatusMessage("");
      if (statusInterval) clearInterval(statusInterval);
    }
  };

  const isEmpty = messages.length === 0 && !loading;

  return (
    <div className="flex flex-col h-full w-full bg-background relative selection:bg-primary/30 font-sans overflow-hidden">
      {/* Empty State Background Blobs */}
      {isEmpty && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden z-0">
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
      )}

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
            {msg.role === "user" ? (
              <div className="group flex max-w-[92%] flex-col items-end sm:max-w-[85%]">
                <div className="w-full rounded-xl rounded-tr-sm bg-primary p-4 font-mono text-sm whitespace-pre-wrap text-primary-foreground">
                  {msg.attachments && msg.attachments.length > 0 && (
                    <div className="flex flex-wrap gap-2 mb-3">
                      {msg.attachments.map((att, idx) => {
                        const isImage = att.fileType?.startsWith("image/");
                        return (
                          <a 
                            key={idx} 
                            href={att.url} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="flex items-center gap-2 bg-background/20 hover:bg-background/30 rounded-md px-2 py-1.5 transition-colors border border-primary-foreground/20 text-xs"
                          >
                            {isImage ? (
                              <div className="w-6 h-6 rounded overflow-hidden flex-shrink-0">
                                <img src={att.url} alt={att.name} className="w-full h-full object-cover" />
                              </div>
                            ) : (
                              <span className="text-primary-foreground/80 font-bold ml-1">FILE</span>
                            )}
                            <span className="truncate max-w-[150px]">{att.name}</span>
                          </a>
                        );
                      })}
                    </div>
                  )}
                  {msg.content}
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className={`mt-1 h-8 w-8 opacity-60 transition-opacity hover:bg-accent hover:opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100 ${
                    copiedRequestId === msg.id
                      ? "text-emerald-500 sm:opacity-100"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                  onClick={() => void copyRequest(msg)}
                  title={copiedRequestId === msg.id ? "Request copied" : "Copy request"}
                  aria-label={copiedRequestId === msg.id ? "Request copied" : "Copy request"}
                >
                  {copiedRequestId === msg.id ? <Check size={15} strokeWidth={2.5} /> : <Copy size={14} />}
                </Button>
              </div>
            ) : (
              <div className="w-full max-w-full rounded-xl bg-transparent px-4 py-4 text-sm text-foreground sm:px-5 lg:px-6">
                <div className="flex flex-col group">
                  <MarkdownRenderer content={msg.content} />
                  <div className={`mt-2 flex items-center transition-opacity ${
                    copiedResponseId === msg.id
                      ? "opacity-100"
                      : "opacity-60 sm:opacity-0 sm:group-hover:opacity-100"
                  }`}>
                    <Button
                      variant="ghost"
                      size="icon"
                      className={`h-8 w-8 hover:bg-accent ${
                        copiedResponseId === msg.id
                          ? "text-emerald-500"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                      onClick={() => void copyResponse(msg)}
                      title={copiedResponseId === msg.id ? "Response copied" : "Copy response"}
                      aria-label={copiedResponseId === msg.id ? "Response copied" : "Copy response"}
                    >
                      {copiedResponseId === msg.id ? <Check size={15} strokeWidth={2.5} /> : <Copy size={14} />}
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        ))}

        {/* Image error state — shown even after isSending stops */}
        {imageError && !isSending && (
          <div className="mx-auto flex w-full max-w-4xl flex-col space-y-1 items-start">
            <div className="px-4 sm:px-5 lg:px-6 mt-4">
              <ImageGenerationSkeleton
                isLoading={false}
                error={imageError}
                onRetry={() => {
                  setImageError(null);
                  setInputVal(lastImagePrompt);
                }}
              />
            </div>
          </div>
        )}

        {isSending && (
          <div className="mx-auto flex w-full max-w-4xl flex-col space-y-1 items-start">
            {isGeneratingImage ? (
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
        )}
      </div>

      {/* Input — center when empty, docked at bottom otherwise */}
      <div
        className={`transition-all duration-[800ms] ease-[cubic-bezier(0.23,1,0.32,1)] p-4 z-20
          ${isEmpty
            ? "absolute inset-0 flex flex-col items-center justify-center bg-transparent pt-0 px-3 sm:px-4"
            : "absolute bottom-0 left-0 right-0 bg-gradient-to-t from-background via-background/80 to-transparent pt-8 sm:pt-10 px-3 sm:px-4 pb-2 lg:pb-4 dark:via-background/95"
          }`}
      >
        {isEmpty ? (
          <div className="relative z-10 flex w-full max-w-2xl flex-col items-center gap-8">
            <GlowingOrb size={50} className="mb-6" />
            <div className="text-center space-y-2">
              <h1 className="text-2xl sm:text-3xl font-bold text-foreground">
                {greeting}, {userName}
              </h1>
              <p className="text-xl sm:text-2xl font-semibold">
                How Can I{" "}
                <span className="gradient-text">Assist You Today?</span>
              </p>
            </div>
            <ChatInput
              inputVal={inputVal}
              setInputVal={setInputVal}
              handleSend={sendMessage}
              loading={loading || isSending}
              selectedChip={selectedChip}
              setSelectedChip={setSelectedChip}
              className="w-full shadow-[0_8px_24px_rgba(15,23,42,0.06)] dark:shadow-2xl"
            />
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
        ) : (
          <ChatInput
            inputVal={inputVal}
            setInputVal={setInputVal}
            handleSend={sendMessage}
            loading={loading || isSending}
            selectedChip={selectedChip}
            setSelectedChip={setSelectedChip}
            className="w-full max-w-4xl mx-auto shadow-none"
          />
        )}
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
