"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { fetchWithAuth } from "@/lib/api";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  MessageSquare,
  Plus,
  LogOut,
  Menu,
  PanelLeftClose,
  Trash2,
  Pencil,
  Check,
  X,
  MoreVertical,
  ChevronDown,
  Bot,
  Hammer,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import { ChatHistoryLoading } from "@/components/chat-history-loading";
import { SettingsModal } from "@/components/settings-modal";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

type ChatSummary = {
  id: number;
  title: string;
  chat_type?: "chatbot" | "agent";
};

type SessionUser = {
  name?: string;
};

export default function ChatLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [chats, setChats] = useState<ChatSummary[]>([]);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const [searchQuery, setSearchQuery] = useState("");
  const [recentChatIds, setRecentChatIds] = useState<string[]>([]);

  const [projectIds, setProjectIds] = useState<Set<number>>(new Set());
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editVal, setEditVal] = useState("");
  const editInputRef = useRef<HTMLInputElement>(null);
  const editContainerRef = useRef<HTMLDivElement>(null);
  const [creating, setCreating] = useState(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [isLoadingChats, setIsLoadingChats] = useState(true);
  const [hasLoadedChats, setHasLoadedChats] = useState(false);
  const [chatToDelete, setChatToDelete] = useState<number | null>(null);
  const [selectedModel, setSelectedModel] = useState("auto");

  useEffect(() => {
    const storedModel = localStorage.getItem("devmind_selected_model");
    if (storedModel) {
      setSelectedModel(storedModel);
    }
  }, []);

  const handleModelChange = (modelId: string) => {
    setSelectedModel(modelId);
    localStorage.setItem("devmind_selected_model", modelId);
    window.dispatchEvent(new CustomEvent("devmind_model_changed", { detail: modelId }));
  };
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const openMenuRef = useRef<HTMLDivElement>(null);

  const currentChatIdFromUrl = pathname?.match(/\/chat\/([^/]+)/)?.[1];

  useEffect(() => {
    const token = localStorage.getItem("token");
    const storedUser = localStorage.getItem("user");
    if (
      !token ||
      token === "undefined" ||
      token === "null" ||
      !storedUser ||
      storedUser === "undefined" ||
      storedUser === "null"
    ) {
      router.push("/login");
      return;
    }
    setUser(JSON.parse(storedUser));
    setIsCheckingAuth(false);

    try {
      const stored = localStorage.getItem("devmind_project_chat_ids");
      if (stored) setProjectIds(new Set(JSON.parse(stored) as number[]));
    } catch {}

    if (window.innerWidth >= 768) setSidebarOpen(true);
  }, [router]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem("devmind_recent_chats");
      if (stored) setRecentChatIds(JSON.parse(stored));
    } catch {}
  }, []);

  useEffect(() => {
    if (currentChatIdFromUrl) {
      setRecentChatIds((prev) => {
        const newIds = [
          currentChatIdFromUrl,
          ...prev.filter((id) => id !== currentChatIdFromUrl),
        ].slice(0, 50);
        localStorage.setItem("devmind_recent_chats", JSON.stringify(newIds));
        return newIds;
      });
    }
  }, [currentChatIdFromUrl]);

  const loadChats = useCallback(() => {
    const token = localStorage.getItem("token");
    if (!token) return;

    setIsLoadingChats(true);
    fetchWithAuth("/chats?type=chatbot")
      .then((data) => {
        setChats(data);
        setHasLoadedChats(true);
      })
      .catch(() => {
        setHasLoadedChats(true);
      })
      .finally(() => setIsLoadingChats(false));
  }, []);

  useEffect(() => {
    loadChats();
  }, [pathname, loadChats]);

  useEffect(() => {
    window.addEventListener("devmind-chats-refresh", loadChats);
    return () => window.removeEventListener("devmind-chats-refresh", loadChats);
  }, [loadChats]);

  const regularChats = chats.filter((c) => c.chat_type !== "agent" && !projectIds.has(c.id));

  const sortedChats = [...regularChats].sort((a, b) => {
    const idxA = recentChatIds.indexOf(String(a.id));
    const idxB = recentChatIds.indexOf(String(b.id));
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return 0;
  });

  const filteredChats = sortedChats.filter(c => 
    c.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    router.push("/login");
  };

  const createNewChat = async () => {
    if (creating) return;
    try {
      setCreating(true);
      const data = await fetchWithAuth("/chats", {
        method: "POST",
        body: JSON.stringify({ title: "New Chat Session", chat_type: "chatbot" }),
      });
      setChats([data, ...chats]);
      router.push(`/chat/${data.id}`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to create chat";
      toast.error(message);
    } finally {
      setCreating(false);
    }
  };

  const promptDeleteChat = (chatId: number, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setChatToDelete(chatId);
  };

  const executeDeleteChat = async () => {
    if (chatToDelete === null) return;
    const chatId = chatToDelete;
    setChatToDelete(null);
    try {
      await fetchWithAuth(`/chats/${chatId}`, { method: "DELETE" });
      setChats((prev) => prev.filter((c) => c.id !== chatId));
      if (String(chatId) === currentChatIdFromUrl) router.push("/chat");
    } catch {}
  };

  const startEdit = (chat: ChatSummary, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setEditingId(chat.id);
    setEditVal(chat.title);
    setTimeout(() => editInputRef.current?.focus(), 0);
  };

  const saveEdit = async (chatId: number) => {
    if (editingId !== chatId) return;
    const trimmed = editVal.trim();
    setEditingId(null);
    if (!trimmed) return;

    setChats((prev) =>
      prev.map((c) => (c.id === chatId ? { ...c, title: trimmed } : c))
    );

    try {
      await fetchWithAuth(`/chats/${chatId}`, {
        method: "PATCH",
        body: JSON.stringify({ title: trimmed }),
      });
      window.dispatchEvent(new CustomEvent("devmind-chats-refresh"));
    } catch {}
  };

  const cancelEdit = () => setEditingId(null);

  useEffect(() => {
    if (editingId === null) return;

    const handleOutsidePointer = (event: PointerEvent) => {
      if (!editContainerRef.current) return;
      if (!editContainerRef.current.contains(event.target as Node)) {
        setEditingId(null);
      }
    };

    document.addEventListener("pointerdown", handleOutsidePointer, true);
    return () => {
      document.removeEventListener("pointerdown", handleOutsidePointer, true);
    };
  }, [editingId]);

  useEffect(() => {
    if (openMenuId === null) return;

    const handleOutsidePointer = (event: PointerEvent) => {
      if (!openMenuRef.current) return;
      if (!openMenuRef.current.contains(event.target as Node)) {
        setOpenMenuId(null);
      }
    };

    document.addEventListener("pointerdown", handleOutsidePointer, true);
    return () => {
      document.removeEventListener("pointerdown", handleOutsidePointer, true);
    };
  }, [openMenuId]);

  if (isCheckingAuth) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="flex h-[100dvh] overflow-hidden bg-background font-sans text-foreground">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-20 bg-background/80 backdrop-blur-sm md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`absolute md:relative z-30 h-full shrink-0 overflow-hidden bg-card/95 backdrop-blur-xl transition-all duration-300 ease-in-out md:bg-card/50
          ${sidebarOpen
            ? "w-[80vw] max-w-[280px] translate-x-0 border-r border-border"
            : "w-[80vw] max-w-[280px] -translate-x-full md:w-0 md:translate-x-0 md:border-r-0"}`}
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between p-4 pb-2">
            <div className="flex items-center gap-2">
              <MessageSquare size={13} className="text-muted-foreground" />
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Chat History
              </span>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-muted-foreground hover:text-foreground"
              onClick={() => setSidebarOpen(false)}
            >
              <PanelLeftClose size={16} />
            </Button>
          </div>

          <div className="px-4 pb-3">
            <Button
              onClick={createNewChat}
              disabled={creating}
              variant="outline"
              className="h-9 w-full justify-start gap-2 border-border/50 text-sm text-muted-foreground hover:text-foreground"
            >
              {creating ? (
                <span className="flex items-center gap-2">
                  <span className="h-3 w-3 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                  Creating...
                </span>
              ) : (
                <>
                  <Plus size={14} />
                  New Chat
                </>
              )}
            </Button>
          </div>

          {/* ── Navigation shortcuts ── */}
          <div className="px-3 pb-2 space-y-0.5">
            <Link
              href="/analizer"
              onClick={() => { if (window.innerWidth < 768) setSidebarOpen(false); }}
            >
              <div className={`flex items-center gap-3 rounded-md px-2 py-2 cursor-pointer transition-colors
                ${ pathname === "/analizer"
                  ? "bg-primary/10 text-primary"
                  : "text-foreground/80 hover:bg-accent/60 hover:text-foreground"
                }`}>
                <Bot size={15} className="shrink-0" />
                <span className="text-sm">Analizer</span>
              </div>
            </Link>
            <Link
              href="/agent"
              onClick={() => { if (window.innerWidth < 768) setSidebarOpen(false); }}
            >
              <div className={`flex items-center gap-3 rounded-md px-2 py-2 cursor-pointer transition-colors
                ${ pathname === "/agent"
                  ? "bg-primary/10 text-primary"
                  : "text-foreground/80 hover:bg-accent/60 hover:text-foreground"
                }`}>
                <Hammer size={15} className="shrink-0" />
                <span className="text-sm">Agent</span>
              </div>
            </Link>
          </div>

          {/* ── Divider ── */}
          <div className="mx-3 mb-1 border-t border-border" />
          
          <div className="px-4 py-1.5 flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">
              Recent Chats
            </span>
          </div>

          <div className="px-4 pb-2">
            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search history"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-8 w-full rounded-md border border-border/50 bg-muted/50 pl-8 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary/50 focus:outline-none focus:ring-1 focus:ring-primary/50 transition-all"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-3 space-y-1">
            {!hasLoadedChats && isLoadingChats ? (
              <ChatHistoryLoading />
            ) : (
              <>
                {filteredChats.map((chat) => {
                  const isActive = String(chat.id) === currentChatIdFromUrl;
                  const isEditing = editingId === chat.id;
                  const isMenuOpen = openMenuId === chat.id;

                  return (
                    <div
                      key={chat.id}
                      className={`group relative ${isMenuOpen ? "z-40" : "z-0"}`}
                    >
                      {isEditing ? (
                        <div
                          ref={editContainerRef}
                          className="flex items-center gap-1 rounded-md border border-primary/40 bg-muted/30 p-1 pr-1"
                        >
                          <input
                            ref={editInputRef}
                            value={editVal}
                            onChange={(e) => setEditVal(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") saveEdit(chat.id);
                              if (e.key === "Escape") cancelEdit();
                            }}
                            onBlur={() => saveEdit(chat.id)}
                            className="min-w-0 flex-1 bg-transparent px-1 text-sm text-foreground focus:outline-none"
                          />
                          <button
                            onClick={() => saveEdit(chat.id)}
                            className="shrink-0 p-1 text-muted-foreground hover:text-emerald-400"
                          >
                            <Check size={12} />
                          </button>
                          <button
                            onMouseDown={cancelEdit}
                            className="shrink-0 p-1 text-muted-foreground hover:text-destructive"
                          >
                            <X size={12} />
                          </button>
                        </div>
                      ) : (
                        <>
                          <Link
                            href={`/chat/${chat.id}`}
                            onClick={() => {
                              if (window.innerWidth < 768) setSidebarOpen(false);
                            }}
                          >
                            <div
                              className={`flex cursor-pointer items-center gap-2 rounded-md p-2 pr-10 text-sm transition-colors ${
                                isActive
                                  ? "border border-primary/20 bg-primary/8 text-foreground"
                                  : "text-foreground/80 hover:bg-accent/50"
                              }`}
                            >
                              <MessageSquare
                                size={13}
                                className={`shrink-0 ${isActive ? "text-foreground" : "text-muted-foreground"}`}
                              />
                              <span className={`truncate ${isActive ? "font-medium" : ""}`}>{chat.title}</span>
                            </div>
                          </Link>

                          <div
                            ref={isMenuOpen ? openMenuRef : null}
                            className="absolute right-1 top-1/2 z-30 -translate-y-1/2"
                            onClick={(e) => e.stopPropagation()}
                            onMouseDown={(e) => e.stopPropagation()}
                            onPointerDown={(e) => e.stopPropagation()}
                            onTouchStart={(e) => e.stopPropagation()}
                          >
                            <button
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setOpenMenuId(isMenuOpen ? null : chat.id);
                              }}
                              onMouseDown={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                              }}
                              onPointerDown={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                              }}
                              onTouchStart={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                              }}
                              className={`rounded-md p-1.5 text-muted-foreground transition-all hover:bg-muted hover:text-foreground
                                md:opacity-0 md:group-hover:opacity-100
                                ${isMenuOpen ? "bg-muted text-foreground opacity-100" : "opacity-100 md:opacity-0"}`}
                              title="Options"
                            >
                              <MoreVertical size={13} />
                            </button>

                            {isMenuOpen && (
                              <>
                                <div
                                  className="fixed inset-0 z-40"
                                  onClick={() => setOpenMenuId(null)}
                                />
                                <div
                                  className="absolute right-0 top-full z-[60] mt-1 w-32 overflow-hidden rounded-lg border border-border bg-card py-1 shadow-lg"
                                  onClick={(e) => e.stopPropagation()}
                                  onMouseDown={(e) => e.stopPropagation()}
                                  onPointerDown={(e) => e.stopPropagation()}
                                  onTouchStart={(e) => e.stopPropagation()}
                                >
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setOpenMenuId(null);
                                      startEdit(chat, e);
                                    }}
                                    onMouseDown={(e) => e.stopPropagation()}
                                    onPointerDown={(e) => e.stopPropagation()}
                                    onTouchStart={(e) => e.stopPropagation()}
                                    className="flex w-full items-center gap-2 px-3 py-2 text-xs text-foreground transition-colors hover:bg-muted"
                                  >
                                    <Pencil
                                      size={11}
                                      className="text-muted-foreground"
                                    />
                                    Rename
                                  </button>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setOpenMenuId(null);
                                      promptDeleteChat(chat.id, e);
                                    }}
                                    onMouseDown={(e) => e.stopPropagation()}
                                    onPointerDown={(e) => e.stopPropagation()}
                                    onTouchStart={(e) => e.stopPropagation()}
                                    className="flex w-full items-center gap-2 px-3 py-2 text-xs text-destructive transition-colors hover:bg-destructive/10"
                                  >
                                    <Trash2 size={11} />
                                    Delete
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}

                {filteredChats.length === 0 && (
                  <div className="py-6 text-center text-xs text-muted-foreground">
                    {searchQuery ? "No matching chats." : "No chats yet. Start one!"}
                  </div>
                )}
              </>
            )}
          </div>

          <div className="flex items-center justify-between border-t border-border p-4">
            <div className="flex items-center gap-2 overflow-hidden">
              <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-primary/20 text-sm font-bold uppercase text-primary">
                {user?.name?.charAt(0) || "U"}
              </div>
              <span className="truncate text-sm font-semibold">{user?.name}</span>
            </div>
            <div className="flex items-center gap-1">
              <SettingsModal user={user} onUpdateUser={setUser} />
              <Button
                variant="ghost"
                size="icon"
                onClick={handleLogout}
                title="Logout"
              >
                <LogOut size={16} className="text-muted-foreground" />
              </Button>
            </div>
          </div>
        </div>
      </aside>

      <main className="flex max-w-full flex-1 flex-col overflow-hidden">
        <header className="z-10 flex h-12 items-center justify-between border-b border-border bg-background/95 backdrop-blur-sm px-3 shrink-0">
          {/* Left — menu + brand/model */}
          <div className="flex items-center">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className={`h-8 w-8 mr-1 text-muted-foreground hover:text-foreground shrink-0 ${sidebarOpen ? "md:hidden" : ""}`}
            >
              <Menu size={17} />
            </Button>

            {/* Brand + Model selector — "DevMind Auto ∨" */}
            <DropdownMenu>
              <DropdownMenuTrigger className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 hover:bg-accent transition-colors outline-none cursor-pointer border-0 bg-transparent">
                <span className="text-sm font-semibold text-foreground">DevMind</span>
                <span className="text-sm font-normal text-muted-foreground">
                  {({
                    auto: "Auto",
                    github: "Copilot",
                    gemini: "Gemini",
                    groq: "Groq",
                    openrouter: "OpenRouter",
                    bedrock: "Bedrock"
                  } as Record<string, string>)[selectedModel] || "Auto"}
                </span>
                <ChevronDown size={13} className="text-muted-foreground mt-px" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-44 mt-1">
                {[
                  { id: "auto",       label: "Auto" },
                  { id: "github",     label: "Copilot" },
                  { id: "gemini",     label: "Gemini" },
                  { id: "groq",       label: "Groq" },
                  { id: "openrouter", label: "OpenRouter" },
                  { id: "bedrock",    label: "Bedrock" },
                ].map((m) => (
                  <DropdownMenuItem
                    key={m.id}
                    onClick={() => handleModelChange(m.id)}
                    className={`text-sm cursor-pointer ${
                      selectedModel === m.id
                        ? "font-medium text-foreground"
                        : "text-muted-foreground"
                    }`}
                  >
                    {m.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Right — Temporary chat */}
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              className="h-8 px-3 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-accent"
              onClick={() => toast.info("Temporary chat initiated (UI Placeholder)")}
            >
              Temporary chat
            </Button>
          </div>
        </header>
        <div className="flex-1 overflow-hidden">{children}</div>
      </main>

      <AlertDialog
        open={chatToDelete !== null}
        onOpenChange={(open) => !open && setChatToDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Chat</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure that you want to delete this chat?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={executeDeleteChat}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
