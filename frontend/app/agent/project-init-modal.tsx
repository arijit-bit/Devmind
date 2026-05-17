"use client";

import { useState, useEffect } from "react";
import { Sparkles, FolderOpen, ArrowRight, Hammer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAgent } from "./agent-context";
import { getStarterVFS, readDirectoryToVFS } from "@/lib/agent-engine";
import { fetchWithAuth } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { usePathname } from "next/navigation";

type Step = "choose" | "scratch_form" | "loading";

const PROJECT_TYPES = [
  { id: "next", label: "Next.js App", icon: "▲", description: "Full-stack React framework" },
  { id: "react", label: "React SPA", icon: "⚛", description: "Single page application" },
  { id: "node", label: "Node.js API", icon: "🟢", description: "Backend REST/GraphQL API" },
  { id: "html", label: "Static Site", icon: "🌐", description: "HTML/CSS/JS website" },
];

interface Props {
  onProjectCreated: (chatId: number) => void;
}

export function ProjectInitModal({ onProjectCreated }: Props) {
  const { projectMode, setProjectMode, setProjectName, setVfs, addLogEntry, setActiveFile } = useAgent();
  const [step, setStep] = useState<Step>("choose");
  const [nameInput, setNameInput] = useState("");
  const [selectedType, setSelectedType] = useState("next");
  const [loadingMsg, setLoadingMsg] = useState("Initializing...");
  const pathname = usePathname();

  useEffect(() => {
    if (projectMode !== null || pathname !== "/agent") {
      setStep("choose");
      setNameInput("");
      setLoadingMsg("Initializing...");
    }
  }, [projectMode, pathname]);

  if (projectMode !== null || pathname !== "/agent") return null;

  const handleStartFromScratch = async () => {
    console.log("[AGENT INIT] Starting handleStartFromScratch with name:", nameInput, "type:", selectedType);
    if (!nameInput.trim()) {
      console.log("[AGENT INIT] nameInput is empty, aborting");
      return;
    }
    setStep("loading");
    setLoadingMsg("Generating project scaffold...");
    const name = nameInput.trim();

    // Create a backend chat record for this project
    let chatId: number | null = null;
    try {
      console.log("[AGENT INIT] Creating chat record via POST /chats...");
      const data = await fetchWithAuth("/chats", {
        method: "POST",
        body: JSON.stringify({ title: name, is_project: true, chat_type: "agent" }),
      });
      chatId = data.id;
      console.log("[AGENT INIT] Chat record created successfully, id:", chatId);
    } catch (err) {
      console.error("[AGENT INIT] Failed to create backend chat:", err);
    }

    console.log("[AGENT INIT] Getting starter VFS...");
    const vfs = getStarterVFS(name, selectedType);
    const firstFile = Object.keys(vfs).find((k) => k.endsWith(".tsx") || k.endsWith(".ts")) ?? Object.keys(vfs)[0] ?? null;
    const initialLog: Array<{ type: "system"; text: string }> = [{ type: "system", text: `✦ "${name}" initialized (${selectedType}) — ${Object.keys(vfs).length} files` }];

    if (chatId) {
      try {
        console.log(`[AGENT INIT] Saving initial state to Supabase for chat ${chatId}...`);
        const stateToSave = {
          projectName: name,
          projectMode: "scratch",
          vfs,
          activeFile: firstFile,
          agentLog: initialLog
        };
        const blob = new Blob([JSON.stringify(stateToSave)], { type: 'application/json' });
        const { error } = await supabase.storage.from("projects").upload(
          `${chatId}.json`, 
          blob, 
          { upsert: true }
        );
        if (error) throw error;
        console.log("[AGENT INIT] State saved to Supabase successfully.");
      } catch (e) {
        console.error("[AGENT INIT] Failed to save scratch project to Supabase:", e);
      }
    } else {
      console.warn("[AGENT INIT] No chatId available, skipping localStorage save.");
    }

    console.log("[AGENT INIT] Setting context states...");
    setProjectName(name);
    setVfs(vfs);
    setActiveFile(firstFile);
    addLogEntry(initialLog[0]);
    setProjectMode("scratch");

    // Context is generated lazily on first agent request — not here
    if (chatId) {
      console.log(`[AGENT INIT] Triggering onProjectCreated callback with chatId: ${chatId}`);
      onProjectCreated(chatId);
    } else {
      console.error("[AGENT INIT] Aborting onProjectCreated callback, no chatId!");
    }
  };

  const handleOpenExisting = async () => {
    console.log("[AGENT INIT] Starting handleOpenExisting...");
    try {
      console.log("[AGENT INIT] Requesting directory picker...");
      const dirHandle = await (window as any).showDirectoryPicker({ mode: "read" });
      console.log("[AGENT INIT] Directory selected:", dirHandle.name);
      setStep("loading");
      setLoadingMsg(`Reading "${dirHandle.name}"...`);

      let chatId: number | null = null;
      try {
        console.log("[AGENT INIT] Creating chat record via POST /chats...");
        const data = await fetchWithAuth("/chats", {
          method: "POST",
          body: JSON.stringify({ title: dirHandle.name, is_project: true, chat_type: "agent" }),
        });
        chatId = data.id;
        console.log("[AGENT INIT] Chat record created successfully, id:", chatId);
      } catch (err) {
        console.error("[AGENT INIT] Failed to create backend chat:", err);
      }

      console.log("[AGENT INIT] Reading directory into VFS...");
      const vfs = await readDirectoryToVFS(dirHandle);
      const fileCount = Object.keys(vfs).length;
      console.log(`[AGENT INIT] VFS generated with ${fileCount} files.`);
      const firstFile = Object.keys(vfs)[0] ?? null;
      const initialLog: Array<{ type: "system"; text: string }> = [{ type: "system", text: `✦ Opened "${dirHandle.name}" — ${fileCount} files` }];

      if (chatId) {
        try {
          console.log(`[AGENT INIT] Saving initial state to Supabase for chat ${chatId}...`);
          const stateToSave = {
            projectName: dirHandle.name,
            projectMode: "existing",
            vfs,
            activeFile: firstFile,
            agentLog: initialLog
          };
          const blob = new Blob([JSON.stringify(stateToSave)], { type: 'application/json' });
          const { error } = await supabase.storage.from("projects").upload(
            `${chatId}.json`, 
            blob, 
            { upsert: true }
          );
          if (error) throw error;
          console.log("[AGENT INIT] State saved to Supabase successfully.");
        } catch (storageErr: any) {
          console.error("[AGENT INIT] Failed to save existing project to Supabase:", storageErr);
          alert("Failed to save project state to Supabase.");
          if (chatId) {
            console.log(`[AGENT INIT] Reverting: Deleting chat ${chatId}...`);
            await fetchWithAuth(`/chats/${chatId}`, { method: "DELETE" }).catch(() => {});
          }
          setStep("choose");
          return;
        }
      } else {
        console.warn("[AGENT INIT] No chatId available, skipping localStorage save.");
      }

      console.log("[AGENT INIT] Setting context states...");
      setProjectName(dirHandle.name);
      setVfs(vfs);
      setActiveFile(firstFile);
      addLogEntry(initialLog[0]);
      setProjectMode("existing");

      // Context is generated lazily on first agent request — not here
      if (chatId) {
        console.log(`[AGENT INIT] Triggering onProjectCreated callback with chatId: ${chatId}`);
        onProjectCreated(chatId);
      } else {
        console.error("[AGENT INIT] Aborting onProjectCreated callback, no chatId!");
      }
    } catch (err: any) {
      console.error("[AGENT INIT] Error in handleOpenExisting:", err);
      if (err?.name !== "AbortError") alert("Could not open folder. Use Chrome or Edge.");
      setStep("choose");
    }
  };

  return (
    <div className="absolute inset-0 z-30 bg-background/95 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-lg">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-primary/10 ring-1 ring-primary/20 mb-4">
            <Hammer className="w-7 h-7 text-primary" />
          </div>
          <h2 className="text-2xl font-bold text-foreground tracking-tight">New Project</h2>
          <p className="text-sm text-muted-foreground mt-1">Choose how you want to initialize</p>
        </div>

        {step === "choose" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              onClick={() => setStep("scratch_form")}
              className="group p-6 rounded-2xl border border-border bg-card hover:border-primary/50 hover:bg-primary/5 transition-all duration-200 text-left cursor-pointer"
            >
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center mb-4">
                <Sparkles className="w-5 h-5 text-primary" />
              </div>
              <h3 className="font-semibold text-foreground mb-1">Start from Scratch</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Generate a full project structure. Files live in-browser, exportable as ZIP.
              </p>
              <div className="mt-4 flex items-center gap-1 text-xs text-primary font-medium">
                Choose template <ArrowRight className="w-3 h-3" />
              </div>
            </button>

            <button
              onClick={handleOpenExisting}
              className="group p-6 rounded-2xl border border-border bg-card hover:border-emerald-500/50 hover:bg-emerald-500/5 transition-all duration-200 text-left cursor-pointer relative"
            >
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center mb-4">
                <FolderOpen className="w-5 h-5 text-emerald-400" />
              </div>
              <h3 className="font-semibold text-foreground mb-1">Open Existing Project</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Grant access to a local folder. DevMind reads your code and generates context.
              </p>
              <div className="mt-4 flex items-center gap-1 text-xs text-emerald-400 font-medium">
                Browse folder <ArrowRight className="w-3 h-3" />
              </div>
              <span className="absolute top-3 right-3 text-[10px] text-muted-foreground bg-muted px-2 py-0.5 rounded-full">Chrome/Edge</span>
            </button>
          </div>
        )}

        {step === "scratch_form" && (
          <div className="bg-card border border-border rounded-2xl p-6 space-y-5">
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-2">Project Name</label>
              <Input value={nameInput} onChange={(e) => setNameInput(e.target.value)} placeholder="My Awesome App" autoFocus onKeyDown={(e) => e.key === "Enter" && handleStartFromScratch()} />
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-3">Project Type</label>
              <div className="grid grid-cols-2 gap-2">
                {PROJECT_TYPES.map((pt) => (
                  <button key={pt.id} onClick={() => setSelectedType(pt.id)}
                    className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-all ${
                      selectedType === pt.id ? "border-primary bg-primary/10 text-primary" : "border-border bg-background/50 hover:border-border/80 text-foreground/80"
                    }`}>
                    <span className="text-xl">{pt.icon}</span>
                    <div>
                      <div className="text-sm font-medium">{pt.label}</div>
                      <div className="text-[10px] text-muted-foreground">{pt.description}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <Button variant="outline" onClick={() => setStep("choose")} className="flex-1">Back</Button>
              <Button onClick={handleStartFromScratch} disabled={!nameInput.trim()} className="flex-1">
                <Sparkles className="w-4 h-4 mr-2" /> Initialize
              </Button>
            </div>
          </div>
        )}

        {step === "loading" && (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="w-10 h-10 rounded-full border-2 border-primary border-t-transparent animate-spin mb-4" />
            <p className="text-sm text-muted-foreground">{loadingMsg}</p>
          </div>
        )}
      </div>
    </div>
  );
}
