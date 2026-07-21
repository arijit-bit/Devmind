"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { Images, LogOut, Menu, MessageSquare, PanelLeftClose, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PrimaryNavigation } from "@/components/primary-navigation";
import { SettingsModal } from "@/components/settings-modal";

type SessionUser = { name?: string };

export default function GalleryLayout({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    const token = localStorage.getItem("token");
    const storedUser = localStorage.getItem("user");
    if (!token || !storedUser || token === "undefined" || storedUser === "undefined") {
      router.push("/login");
      return;
    }

    try {
      const parsedUser = JSON.parse(storedUser) as SessionUser;
      queueMicrotask(() => {
        setUser(parsedUser);
        setSidebarOpen(window.innerWidth >= 768);
        setIsCheckingAuth(false);
      });
    } catch {
      router.push("/login");
      return;
    }
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    router.push("/login");
  };

  if (isCheckingAuth) {
    return (
      <div className="flex h-[100dvh] items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="flex h-[100dvh] overflow-hidden bg-background text-foreground">
      {sidebarOpen && (
        <button
          aria-label="Close navigation"
          className="fixed inset-0 z-20 bg-background/80 backdrop-blur-sm md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`absolute z-30 h-full w-[82vw] max-w-[280px] shrink-0 overflow-hidden border-r border-border bg-card/95 backdrop-blur-xl transition-transform duration-300 md:relative md:w-64 md:max-w-none md:bg-card/50 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full md:hidden"
        }`}
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between p-4 pb-2">
            <div className="flex items-center gap-2">
              <Images size={14} className="text-primary" />
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Image Library
              </span>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-muted-foreground"
              onClick={() => setSidebarOpen(false)}
              aria-label="Collapse sidebar"
            >
              <PanelLeftClose size={16} />
            </Button>
          </div>

          <div className="px-4 pb-3">
            <Link
              href="/chat"
              className="flex h-9 w-full items-center justify-start gap-2 rounded-lg border border-border bg-background px-2.5 text-sm font-medium transition hover:bg-muted"
            >
              <Plus size={14} />
              Create an image
            </Link>
          </div>

          <PrimaryNavigation
            pathname={pathname}
            onNavigate={() => {
              if (window.innerWidth < 768) setSidebarOpen(false);
            }}
          />

          <div className="mx-3 border-t border-border" />
          <div className="px-5 py-4">
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Every image you create in Chat is collected here automatically.
            </p>
          </div>

          <div className="mt-auto flex items-center justify-between border-t border-border p-4">
            <div className="flex min-w-0 items-center gap-2">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/20 text-xs font-bold uppercase text-primary">
                {user?.name?.charAt(0) || "U"}
              </div>
              <span className="truncate text-sm font-semibold">{user?.name}</span>
            </div>
            <div className="flex items-center gap-1">
              <SettingsModal user={user} onUpdateUser={setUser} />
              <Button variant="ghost" size="icon" onClick={handleLogout} title="Logout">
                <LogOut size={15} className="text-muted-foreground" />
              </Button>
            </div>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-border bg-background/90 px-3 backdrop-blur md:px-5">
          <div className="flex min-w-0 items-center">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSidebarOpen((open) => !open)}
              className="mr-2 h-9 w-9"
              aria-label="Toggle navigation"
            >
              <Menu size={20} />
            </Button>
            <div className="flex min-w-0 items-center gap-2">
              <Images size={17} className="shrink-0 text-primary" />
              <span className="truncate text-sm font-semibold">DevMind Gallery</span>
            </div>
          </div>

          <Link
            href="/chat"
            className="ml-3 inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground transition hover:border-primary/30 hover:bg-accent"
          >
            <MessageSquare size={15} />
            <span className="hidden min-[380px]:inline">Go to Chat</span>
            <span className="min-[380px]:hidden">Chat</span>
          </Link>
        </header>
        <main className="min-h-0 flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
