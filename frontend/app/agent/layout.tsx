"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import dynamic from "next/dynamic";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { fetchWithAuth } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import {
  Bot,
  Plus,
  LogOut,
  Menu,
  PanelLeftClose,
  Trash2,
  Sparkles,
  Pencil,
  Check,
  X,
  FolderSync,
  FileCode2,
} from "lucide-react";
import { ChatHistoryLoading } from "@/components/chat-history-loading";
import { AgentProvider, useAgent } from "./agent-context";
import { ProjectInitModal } from "./project-init-modal";
import { SettingsModal } from "@/components/settings-modal";
import { PrimaryNavigation } from "@/components/primary-navigation";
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

const AgentWorkspacePanel = dynamic(
  () =>
    import("./workspace-panel").then((module) => module.AgentWorkspacePanel),
  {
    ssr: false,
    loading: () => <WorkspaceLoadingScreen label="Preparing workspace" />,
  }
);

type ProjectChat = {
  id: number;
  title: string;
  is_project?: boolean;
  chat_type?: "chatbot" | "agent";
};

type SessionUser = {
  name?: string;
};

export default function AgentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AgentProvider>
      <AgentLayoutInner>{children}</AgentLayoutInner>
    </AgentProvider>
  );
}

const PROJECT_IDS_KEY = "devmind_project_chat_ids";

function getLocalProjectIds(): Set<number> {
  try {
    const stored = localStorage.getItem(PROJECT_IDS_KEY);
    return stored ? new Set(JSON.parse(stored) as number[]) : new Set();
  } catch {
    return new Set();
  }
}

function addLocalProjectId(id: number) {
  const ids = getLocalProjectIds();
  ids.add(id);
  localStorage.setItem(PROJECT_IDS_KEY, JSON.stringify([...ids]));
}

function removeLocalProjectId(id: number) {
  const ids = getLocalProjectIds();
  ids.delete(id);
  localStorage.setItem(PROJECT_IDS_KEY, JSON.stringify([...ids]));
}

function WorkspaceLoadingScreen({
  label = "Restoring project",
}: {
  label?: string;
}) {
  return (
    <div className="relative flex h-full min-h-0 w-full flex-1 items-center justify-center overflow-hidden bg-background">
      <div className="pointer-events-none absolute inset-0 opacity-40 [background-image:radial-gradient(circle_at_center,oklch(0.5_0.2_280/0.16),transparent_52%)]" />
      <div className="pointer-events-none absolute inset-0 opacity-[0.035] [background-image:linear-gradient(to_right,currentColor_1px,transparent_1px),linear-gradient(to_bottom,currentColor_1px,transparent_1px)] [background-size:32px_32px]" />

      <div className="relative flex w-full max-w-sm flex-col items-center px-8 text-center">
        <div className="relative mb-6 flex h-20 w-20 items-center justify-center">
          <div className="absolute inset-0 animate-ping rounded-2xl border border-primary/20 [animation-duration:2.4s]" />
          <div className="absolute inset-2 animate-pulse rounded-2xl bg-primary/10" />
          <div className="relative flex h-12 w-12 items-center justify-center rounded-xl border border-primary/30 bg-card shadow-[0_0_36px_oklch(0.5_0.2_280/0.22)]">
            <FolderSync className="h-5 w-5 animate-[spin_2.8s_linear_infinite] text-primary" />
          </div>
        </div>

        <h2 className="text-sm font-semibold text-foreground">{label}</h2>
        <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
          Syncing files and rebuilding your editor state…
        </p>

        <div className="mt-6 w-full overflow-hidden rounded-xl border border-border/50 bg-card/30 p-3 text-left shadow-xl shadow-black/5">
          <div className="mb-3 flex items-center gap-2 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            <FileCode2 className="h-3 w-3 text-primary" />
            Loading workspace
          </div>
          <div className="space-y-2">
            {[74, 58, 86].map((width, index) => (
              <div
                key={width}
                className="h-1.5 animate-pulse rounded-full bg-muted"
                style={{
                  width: `${width}%`,
                  animationDelay: `${index * 160}ms`,
                }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function WorkspaceStage() {
  const { isProjectLoading } = useAgent();

  if (isProjectLoading) {
    return <WorkspaceLoadingScreen />;
  }

  return <AgentWorkspacePanel />;
}

function AgentLayoutInner({
  children,
}: {
  children: React.ReactNode;
}) {
  const [allChats, setAllChats] = useState<ProjectChat[]>([]);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editVal, setEditVal] = useState("");
  const editInputRef = useRef<HTMLInputElement>(null);
  const [creating] = useState(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [isLoadingChats, setIsLoadingChats] = useState(true);
  const [hasLoadedChats, setHasLoadedChats] = useState(false);
  const [projectToDelete, setProjectToDelete] = useState<number | null>(null);
  const router = useRouter();
  const pathname = usePathname();
  useAgent();

  const currentChatIdFromUrl = pathname?.match(/\/agent\/chat\/([^/]+)/)?.[1];

  const loadChats = useCallback(() => {
    setIsLoadingChats(true);
    fetchWithAuth("/chats?type=agent")
      .then((data) => {
        const localIds = getLocalProjectIds();
        const merged = data.map((c: ProjectChat) => ({
          ...c,
          is_project: c.is_project || localIds.has(Number(c.id)),
        }));
        setAllChats(merged);

        merged.forEach((c: ProjectChat) => {
          if (c.is_project) addLocalProjectId(Number(c.id));
        });

        setHasLoadedChats(true);
      })
      .catch(() => {
        setHasLoadedChats(true);
      })
      .finally(() => setIsLoadingChats(false));
  }, []);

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
    queueMicrotask(() => {
      setUser(JSON.parse(storedUser) as SessionUser);
      setIsCheckingAuth(false);
      loadChats();
      if (window.innerWidth < 768) setSidebarOpen(false);
    });
  }, [router, loadChats]);

  useEffect(() => {
    window.addEventListener("devmind-chats-refresh", loadChats);
    return () => window.removeEventListener("devmind-chats-refresh", loadChats);
  }, [loadChats]);

  const projectChats = allChats.filter((c) => c.chat_type === "agent" || c.is_project);

  const createNewProject = () => {
    router.push("/agent");
  };

  const promptDeleteProject = (chatId: number, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setProjectToDelete(chatId);
  };

  const executeDeleteProject = async () => {
    if (projectToDelete === null) return;
    const chatId = projectToDelete;
    setProjectToDelete(null);
    try {
      await fetchWithAuth(`/chats/${chatId}`, { method: "DELETE" });
      
      // Also delete the associated Virtual File System from Supabase storage
      await supabase.storage.from("projects").remove([`${chatId}.json`]).catch(err => {
        console.warn("Failed to delete project state from Supabase:", err);
      });

      removeLocalProjectId(chatId);
      setAllChats((prev) => prev.filter((c) => c.id !== chatId));
      if (String(chatId) === currentChatIdFromUrl) router.push("/agent");
    } catch {}
  };

  const startEdit = (chat: ProjectChat, e: React.MouseEvent) => {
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

    setAllChats((prev) =>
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

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    router.push("/login");
  };

  if (isCheckingAuth) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background font-mono text-foreground">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-background/80 backdrop-blur-sm md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`absolute md:relative z-50 h-full shrink-0 overflow-hidden bg-card/95 backdrop-blur-xl transition-all duration-300 ease-in-out md:bg-card/50
          ${sidebarOpen
            ? "w-[80vw] max-w-[280px] translate-x-0 border-r border-border shadow-2xl md:w-64 md:max-w-none md:shadow-none"
            : "w-[80vw] max-w-[280px] -translate-x-full md:w-0 md:max-w-none md:translate-x-0 md:border-r-0"}`}
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between p-4 pb-2">
            <div className="flex items-center gap-2">
              <Bot size={13} className="text-primary" />
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Projects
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
              onClick={createNewProject}
              disabled={creating}
              variant="outline"
              className="h-9 w-full justify-start gap-2 border-primary/30 text-sm text-primary hover:bg-primary/10 hover:text-primary"
            >
              {creating ? (
                <span className="flex items-center gap-2">
                  <span className="h-3 w-3 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                  Creating...
                </span>
              ) : (
                <>
                  <Plus size={14} />
                  New Project
                </>
              )}
            </Button>
          </div>

          <PrimaryNavigation
            pathname={pathname}
            onNavigate={() => {
              if (window.innerWidth < 768) setSidebarOpen(false);
            }}
          />

          <div className="mx-3 mb-2 border-t border-border" />

          <div className="flex-1 overflow-y-auto px-3 space-y-1">
            {!hasLoadedChats && isLoadingChats ? (
              <ChatHistoryLoading />
            ) : (
              <>
                {projectChats.length === 0 && (
                  <div className="px-2 py-8 text-center text-[11px] leading-relaxed text-muted-foreground">
                    No projects yet.
                    <br />
                    Click &quot;New Project&quot; to start.
                  </div>
                )}

                {projectChats.map((chat) => {
                  const isActive = String(chat.id) === currentChatIdFromUrl;
                  const isEditing = editingId === chat.id;

                  return (
                    <div key={chat.id} className="group relative">
                      {isEditing ? (
                        <div className="flex items-center gap-1 rounded-md border border-primary/40 bg-muted/30 p-1 pr-1">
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
                          <Link href={`/agent/chat/${chat.id}`}>
                            <div
                              className={`flex cursor-pointer items-center gap-2 rounded-md p-2 pr-16 text-sm transition-colors ${
                                isActive
                                  ? "border border-primary/20 bg-primary/8 text-foreground"
                                  : "text-foreground/80 hover:bg-accent/50"
                              }`}
                            >
                              <Bot
                                size={13}
                                className={
                                  isActive
                                    ? "shrink-0 text-foreground"
                                    : "shrink-0 text-primary/50"
                                }
                              />
                              <span className={`truncate ${isActive ? "font-medium" : ""}`}>{chat.title}</span>
                            </div>
                          </Link>

                          <button
                            onClick={(e) => startEdit(chat, e)}
                            className="absolute right-7 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground opacity-0 transition-opacity hover:bg-muted hover:text-foreground group-hover:opacity-100"
                            title="Rename"
                          >
                            <Pencil size={11} />
                          </button>
                          <button
                            onClick={(e) => promptDeleteProject(chat.id, e)}
                            className="absolute right-1 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground opacity-0 transition-opacity hover:cursor-pointer hover:bg-destructive/20 hover:text-destructive group-hover:opacity-100"
                            title="Delete"
                          >
                            <Trash2 size={11} />
                          </button>
                        </>
                      )}
                    </div>
                  );
                })}
              </>
            )}
          </div>

          <div className="mt-auto flex items-center justify-between border-t border-border p-4">
            <div className="flex items-center gap-2 overflow-hidden">
              <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-primary/20 text-xs font-bold uppercase text-primary">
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
                <LogOut size={15} className="text-muted-foreground" />
              </Button>
            </div>
          </div>
        </div>
      </aside>

      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="z-10 flex h-14 items-center justify-between border-b border-border bg-background px-4 shrink-0">
          <div className="flex items-center">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="mr-2 h-9 w-9"
            >
              <Menu size={20} />
            </Button>
            <div className="flex items-center gap-2">
              <Sparkles size={16} className="text-primary" />
              <span className="select-none text-sm font-semibold">
                DevMind Agent
              </span>
            </div>
          </div>
          <Link href="/chat">
            <Button
              variant="ghost"
              size="sm"
              className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
              Back to Chat
            </Button>
          </Link>
        </header>

        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden lg:grid lg:grid-cols-[minmax(0,1fr)_20rem]">
          <ProjectInitModal
            onProjectCreated={(chatId: number) => {
              addLocalProjectId(chatId);
              fetchWithAuth("/chats?type=agent")
                .then((data) => {
                  const localIds = getLocalProjectIds();
                  setAllChats(
                    data.map((c: ProjectChat) => ({
                      ...c,
                      is_project: c.is_project || localIds.has(Number(c.id)),
                    }))
                  );
                })
                .catch(() => {});
              router.push(`/agent/chat/${chatId}`);
            }}
          />

          <main className="flex min-h-0 min-w-0 flex-1 overflow-hidden">
            <WorkspaceStage />
          </main>

          <aside className="flex h-1/2 w-full shrink-0 flex-col overflow-hidden border-t border-border/40 bg-card/10 lg:h-full lg:w-auto lg:border-l lg:border-t-0">
            {children}
          </aside>
        </div>
      </div>

      <AlertDialog
        open={projectToDelete !== null}
        onOpenChange={(open) => !open && setProjectToDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Project</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure that you want to delete this project?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={executeDeleteProject}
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
