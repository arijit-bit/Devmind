"use client";

import { createContext, useContext, useState, useCallback, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import type {
  VirtualFileSystem,
  AgentAction,
  AgentLogEntry,
  ConversationTurn,
} from "@/lib/agent-engine";
import { applyActionsToVFS } from "@/lib/agent-engine";
import type { ProjectContext } from "@/lib/project-context";
import {
  generateProjectContext,
  saveProjectContext,
  loadProjectContext,
  clearProjectContext,
} from "@/lib/project-context";
import { supabase } from "@/lib/supabase";

type ProjectMode = "scratch" | "existing" | null;

type AgentContextType = {
  projectName: string;
  setProjectName: (name: string) => void;
  projectMode: ProjectMode;
  setProjectMode: (mode: ProjectMode) => void;
  vfs: VirtualFileSystem;
  setVfs: (vfs: VirtualFileSystem) => void;
  applyActions: (actions: AgentAction[]) => void;
  activeFile: string | null;
  setActiveFile: (path: string | null) => void;
  agentLog: AgentLogEntry[];
  addLogEntry: (entry: Omit<AgentLogEntry, "timestamp">) => void;
  conversationHistory: ConversationTurn[];
  addConversationTurn: (turn: ConversationTurn) => void;
  resetProject: () => void;
  /** The AI-generated context summary for the current project */
  projectContext: ProjectContext | null;
  /** True while the project file system is being restored from storage */
  isProjectLoading: boolean;
  /** Triggers context generation and saves it for the current chatId */
  generateAndSaveContext: (vfsOverride?: VirtualFileSystem, nameOverride?: string) => Promise<ProjectContext | null>;
};

const AgentContext = createContext<AgentContextType>({
  projectName: "Untitled Project",
  setProjectName: () => {},
  projectMode: null,
  setProjectMode: () => {},
  vfs: {},
  setVfs: () => {},
  applyActions: () => {},
  activeFile: null,
  setActiveFile: () => {},
  agentLog: [],
  addLogEntry: () => {},
  conversationHistory: [],
  addConversationTurn: () => {},
  resetProject: () => {},
  projectContext: null,
  isProjectLoading: false,
  generateAndSaveContext: async () => null,
});

export function AgentProvider({ children }: { children: React.ReactNode }) {
  const [projectName, setProjectName] = useState("Untitled Project");
  const [projectMode, setProjectMode] = useState<ProjectMode>(null);
  const [vfs, setVfs] = useState<VirtualFileSystem>({});
  const [activeFile, setActiveFile] = useState<string | null>(null);
  const [agentLog, setAgentLog] = useState<AgentLogEntry[]>([]);
  const [conversationHistory, setConversationHistory] = useState<ConversationTurn[]>([]);
  const [projectContext, setProjectContext] = useState<ProjectContext | null>(null);
  const [isProjectLoading, setIsProjectLoading] = useState(false);

  const pathname = usePathname();
  const currentChatId = pathname?.match(/\/agent\/chat\/([a-zA-Z0-9_-]+)/)?.[1] || null;
  const initializedRef = useRef(false);

  // Load state when chat ID changes
  useEffect(() => {
    // Mark as not initialized so auto-save doesn't fire during load
    initializedRef.current = false;

    if (!currentChatId) {
      setIsProjectLoading(false);
      setProjectMode(null);
      setVfs({});
      setActiveFile(null);
      setAgentLog([]);
      setConversationHistory([]);
      setProjectName("Untitled Project");
      setProjectContext(null);
      initializedRef.current = true;
      return;
    }

    setIsProjectLoading(true);
    console.log(`[CONTEXT] 🔄 Chat ID changed to ${currentChatId} — loading saved state...`);

    const fetchState = async () => {
      try {
        const { data, error } = await supabase.storage.from("projects").download(`${currentChatId}.json`);
        if (error) throw error;
        
        if (data) {
          const stored = await data.text();
          console.log(`[CONTEXT] Downloaded raw text length:`, stored.length);
          console.log(`[CONTEXT] Raw text preview:`, stored.substring(0, 100));
          
          let parsed;
          try {
            parsed = JSON.parse(stored);
            console.log(`[CONTEXT] Parsed object keys:`, Object.keys(parsed));
          } catch (e) {
            console.error(`[CONTEXT] Failed to parse JSON from Supabase:`, e);
            parsed = {};
          }

          setProjectName(parsed.projectName || "Untitled Project");
          setProjectMode(parsed.projectMode || null);
          setVfs(parsed.vfs || {});
          setActiveFile(parsed.activeFile || null);
          setAgentLog(parsed.agentLog || []);
          console.log(`[CONTEXT] ✅ Project state restored from Supabase: "${parsed.projectName}" (${Object.keys(parsed.vfs || {}).length} files)`);

          // Load cached context if it exists; otherwise leave null — agent will generate on first request
          const cachedContext = loadProjectContext(currentChatId);
          if (cachedContext) {
            setProjectContext(cachedContext);
            console.log(`[CONTEXT] ✅ Cached context loaded for "${parsed.projectName}"`);
          } else {
            setProjectContext(null);
            console.log(`[CONTEXT] ℹ️ No cached context — will generate on first agent request`);
          }
        } else {
          // Reset if no saved state but keep 'scratch' mode so workspace renders
          setProjectMode("scratch");
          setVfs({});
          setActiveFile(null);
          setAgentLog([]);
          setProjectName("Untitled Project");
          setProjectContext(null);
          console.log(`[CONTEXT] ℹ️  No saved state in Supabase for chatId ${currentChatId} — starting fresh`);
        }
      } catch (err) {
        console.error("[CONTEXT] ❌ Failed to restore project state from Supabase:", err);
      } finally {
        setIsProjectLoading(false);
        // ONLY enable auto-save AFTER we have finished loading the initial state
        setTimeout(() => { initializedRef.current = true; }, 50);
      }
    };

    fetchState();

    return () => { initializedRef.current = false; };
  }, [currentChatId]);

  // Save state when it changes
  useEffect(() => {
    if (!initializedRef.current || !currentChatId) return;

    // Debounce the save to Supabase to prevent excessive uploads
    const timeoutId = setTimeout(async () => {
      try {
        const stateToSave = {
          projectName,
          projectMode,
          vfs,
          activeFile,
          agentLog
        };
        const blob = new Blob([JSON.stringify(stateToSave)], { type: 'application/json' });
        await supabase.storage.from("projects").upload(
          `${currentChatId}.json`, 
          blob, 
          { upsert: true }
        );
      } catch (err) {
        console.error("[CONTEXT] ❌ Failed to save project state to Supabase:", err);
      }
    }, 2000);

    return () => clearTimeout(timeoutId);
  }, [currentChatId, projectName, projectMode, vfs, activeFile, agentLog]);

  const applyActions = useCallback((actions: AgentAction[]) => {
    setVfs((prev) => applyActionsToVFS(prev, actions));
  }, []);

  const addLogEntry = useCallback((entry: Omit<AgentLogEntry, "timestamp">) => {
    const ts = new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
    setAgentLog((prev) => [...prev, { ...entry, timestamp: ts }]);
  }, []);

  const addConversationTurn = useCallback((turn: ConversationTurn) => {
    setConversationHistory((prev) => [...prev.slice(-20), turn]);
  }, []);

  /**
   * Generate and save context for the current project.
   * Accepts optional overrides for the VFS and name (useful during initialization
   * before the state has fully propagated to the context).
   */
  const generateAndSaveContext = useCallback(
    async (vfsOverride?: VirtualFileSystem, nameOverride?: string): Promise<ProjectContext | null> => {
      const targetVfs = vfsOverride ?? vfs;
      const targetName = nameOverride ?? projectName;

      if (Object.keys(targetVfs).length === 0) {
        console.log(`[CONTEXT] ⚠️  generateAndSaveContext called with empty VFS — skipping`);
        return null;
      }

      if (!currentChatId) {
        console.warn(`[CONTEXT] ⚠️  generateAndSaveContext called with no chatId — context will not be saved`);
      }

      console.log(`[CONTEXT] 🔄 generateAndSaveContext called for "${targetName}" (${Object.keys(targetVfs).length} files)`);

      try {
        const ctx = await generateProjectContext(targetVfs, targetName);
        setProjectContext(ctx);
        if (currentChatId) {
          saveProjectContext(currentChatId, ctx);
        }
        return ctx;
      } catch (err) {
        console.error("[CONTEXT] ❌ generateAndSaveContext failed:", err);
        return null;
      }
    },
    [vfs, projectName, currentChatId]
  );

  const resetProject = useCallback(() => {
    if (currentChatId) {
      clearProjectContext(currentChatId);
      console.log(`[CONTEXT] 🗑️  Project reset — context cleared for chatId ${currentChatId}`);
    }
    setProjectMode(null);
    setVfs({});
    setActiveFile(null);
    setAgentLog([]);
    setConversationHistory([]);
    setProjectName("Untitled Project");
    setProjectContext(null);
  }, [currentChatId]);

  return (
    <AgentContext.Provider value={{
      projectName, setProjectName,
      projectMode, setProjectMode,
      vfs, setVfs, applyActions,
      activeFile, setActiveFile,
      agentLog, addLogEntry,
      conversationHistory, addConversationTurn,
      resetProject,
      projectContext,
      isProjectLoading,
      generateAndSaveContext,
    }}>
      {children}
    </AgentContext.Provider>
  );
}

export function useAgent() {
  return useContext(AgentContext);
}
