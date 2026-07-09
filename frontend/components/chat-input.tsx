"use client";

import React, { useRef, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Send, Paperclip, Brain, ImagePlus, BookOpen, Mic, MoreHorizontal, X } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface ChatInputProps {
  inputVal: string;
  setInputVal: (val: string) => void;
  handleSend: (e?: React.FormEvent) => void;
  loading: boolean;
  className?: string;
  autoFocus?: boolean;
  selectedChip?: string | null;
  setSelectedChip?: (val: string | null) => void;
}

export function ChatInput({
  inputVal,
  setInputVal,
  handleSend,
  loading,
  className = "",
  autoFocus = true,
  selectedChip: externalSelectedChip,
  setSelectedChip: externalSetSelectedChip,
}: ChatInputProps) {
  const [internalSelectedChip, setInternalSelectedChip] = useState<string | null>(null);
  const selectedChip = externalSelectedChip !== undefined ? externalSelectedChip : internalSelectedChip;
  const setSelectedChip = externalSetSelectedChip || setInternalSelectedChip;
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  }, [inputVal]);

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend(e as unknown as React.FormEvent);
    }
  };

  const chips = [
    { icon: Brain, label: "Reasoning" },
    { icon: ImagePlus, label: "Create Image" },
    { icon: BookOpen, label: "Deep Research" },
  ];

  return (
    <>
      <form
        onSubmit={(e) => { e.preventDefault(); handleSend(e); }}
        className={`chat-input-card ${className}`}
      >
        {/* Textarea */}
        <div className="px-4 pt-4 pb-2">
          <textarea
            ref={textareaRef}
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Initiate a query or send a command to the AI..."
            rows={1}
            className="chat-textarea min-h-[24px] max-h-[200px]"
            autoFocus={autoFocus}
          />
        </div>

        {/* Bottom bar */}
        <div className="flex items-center justify-between px-3 pb-3">
          {/* Left: attachment + chips */}
          <div className="flex items-center gap-1 flex-wrap">
            <button type="button" className="chip-btn chip-btn-icon" title="Attach">
              <Paperclip size={14} />
            </button>
            
            {/* Chips for large screens */}
            <div className="hidden sm:flex items-center gap-1">
              {chips.map(({ icon: Icon, label }) => {
                const isSelected = selectedChip === label;
                return (
                  <button 
                    key={label} 
                    type="button" 
                    className={`chip-btn ${isSelected ? "selected-chip" : ""}`}
                    onClick={() => setSelectedChip(isSelected ? null : label)}
                  >
                    <Icon size={13} />
                    <span className="text-xs">{label}</span>
                    {isSelected && (
                      <span className="ml-0.5 rounded-full hover:bg-background/20 p-0.5 inline-flex items-center justify-center">
                        <X size={11} strokeWidth={2.5} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Three dots for small screens */}
            <div className="sm:hidden flex items-center">
              {selectedChip && (
                <button 
                  type="button" 
                  className="chip-btn selected-chip mr-1"
                  onClick={() => setSelectedChip(null)}
                >
                  {(() => {
                    const Icon = chips.find(c => c.label === selectedChip)?.icon;
                    return Icon ? <Icon size={13} /> : null;
                  })()}
                  <span className="text-xs">{selectedChip}</span>
                  <span className="ml-0.5 rounded-full hover:bg-background/20 p-0.5 inline-flex items-center justify-center">
                    <X size={11} strokeWidth={2.5} />
                  </span>
                </button>
              )}
              <DropdownMenu>
                <DropdownMenuTrigger className="chip-btn chip-btn-icon" title="More options">
                  <MoreHorizontal size={14} />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-48 mb-2">
                  {chips.map(({ icon: Icon, label }) => (
                    <DropdownMenuItem 
                      key={label} 
                      className={`gap-2 cursor-pointer py-2 ${selectedChip === label ? "bg-accent text-accent-foreground" : ""}`}
                      onClick={() => setSelectedChip(selectedChip === label ? null : label)}
                    >
                      <Icon size={14} className={selectedChip === label ? "" : "text-muted-foreground"} />
                      <span className="text-sm">{label}</span>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          {/* Right: mic + send */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="p-2 text-muted-foreground hover:text-foreground transition-colors rounded-full hover:bg-accent cursor-pointer"
              title="Voice input"
            >
              <Mic size={18} />
            </button>
            <Button
              type="submit"
              size="icon"
              disabled={!inputVal.trim() || loading}
              className="chat-send-btn"
            >
              <Send size={16} strokeWidth={1.8} />
            </Button>
          </div>
        </div>
      </form>

      <style jsx>{`
        /* Input card — light mode */
        .chat-input-card {
          background: var(--card);
          border: 1px solid var(--border);
          border-radius: 20px;
          box-shadow:
            0 4px 24px oklch(0 0 0 / 8%),
            0 1px 4px oklch(0 0 0 / 4%),
            inset 0 1px 0 oklch(1 0 0 / 50%);
          transition: box-shadow 0.2s, border-color 0.2s;
        }
        .chat-input-card:focus-within {
          border-color: oklch(0.55 0.18 280 / 60%);
          box-shadow:
            0 4px 32px oklch(0.5 0.2 280 / 15%),
            0 1px 4px oklch(0 0 0 / 6%),
            inset 0 1px 0 oklch(1 0 0 / 50%);
        }
        /* Dark mode — ChatGPT style: flat elevated bar, no glow */
        :global(.dark) .chat-input-card {
          box-shadow: none;
          border-radius: 16px;
        }
        :global(.dark) .chat-input-card:focus-within {
          border-color: var(--border);
          box-shadow: none;
        }

        .chat-textarea {
          width: 100%;
          background: transparent;
          border: none;
          outline: none;
          resize: none;
          font-size: 0.9rem;
          line-height: 1.6;
          color: var(--foreground);
          font-family: inherit;
        }
        .chat-textarea::placeholder {
          color: var(--muted-foreground);
        }

        /* Chip buttons */
        .chip-btn {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 5px 10px;
          border-radius: 20px;
          border: 1px solid var(--border);
          background: transparent;
          color: var(--muted-foreground);
          font-size: 0.75rem;
          cursor: pointer;
          transition: all 0.15s;
          white-space: nowrap;
        }
        .chip-btn:hover {
          background: var(--accent);
          color: var(--accent-foreground);
          border-color: transparent;
        }
        .chip-btn-icon {
          padding: 5px 8px;
        }

        .selected-chip {
          background: oklch(0.5 0.22 280 / 15%) !important;
          border-color: oklch(0.5 0.22 280 / 50%) !important;
          color: oklch(0.5 0.22 280) !important;
          animation: pulse-glow-light 2s infinite alternate;
        }
        :global(.dark) .selected-chip {
          background: oklch(0.7 0.15 280 / 20%) !important;
          border-color: oklch(0.7 0.15 280 / 60%) !important;
          color: oklch(0.7 0.15 280) !important;
          animation: pulse-glow-dark 2s infinite alternate;
        }

        @keyframes pulse-glow-light {
          0% { box-shadow: 0 0 4px oklch(0.5 0.22 280 / 30%), inset 0 0 2px oklch(0.5 0.22 280 / 10%); }
          100% { box-shadow: 0 0 12px oklch(0.5 0.22 280 / 60%), inset 0 0 6px oklch(0.5 0.22 280 / 30%); }
        }
        @keyframes pulse-glow-dark {
          0% { box-shadow: 0 0 6px oklch(0.7 0.15 280 / 30%), inset 0 0 2px oklch(0.7 0.15 280 / 10%); }
          100% { box-shadow: 0 0 16px oklch(0.7 0.15 280 / 60%), inset 0 0 6px oklch(0.7 0.15 280 / 30%); }
        }

        /* Send button */
        .chat-send-btn {
          width: 38px; height: 38px;
          border-radius: 12px;
          background: oklch(0.45 0.2 280);
          color: white;
          border: none;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.15s;
          flex-shrink: 0;
        }
        .chat-send-btn:hover:not(:disabled) {
          background: oklch(0.5 0.22 280);
          transform: scale(1.05);
          box-shadow: 0 4px 12px oklch(0.45 0.2 280 / 40%);
        }
        .chat-send-btn:disabled {
          opacity: 0.4;
          cursor: not-allowed;
        }
      `}</style>
    </>
  );
}
