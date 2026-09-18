"use client";

import React, { useRef, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Send, Paperclip, ImagePlus, Globe2, Mic, MoreHorizontal, X, FileIcon, ImageIcon, Brain } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface ChatInputProps {
  inputVal: string;
  setInputVal: (val: string) => void;
  handleSend: (e?: React.FormEvent, files?: File[]) => void;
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
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const selectedChip = externalSelectedChip !== undefined ? externalSelectedChip : internalSelectedChip;
  const setSelectedChip = externalSetSelectedChip || setInternalSelectedChip;
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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
      handleSend(e as unknown as React.FormEvent, selectedFiles);
      setSelectedFiles([]);
    }
  };

  const onFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setSelectedFiles((prev) => [...prev, ...Array.from(e.target.files!)]);
    }
    // reset input so same file can be selected again if removed
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const removeFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const onDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      setSelectedFiles((prev) => [...prev, ...Array.from(e.dataTransfer.files)]);
    }
  };

  const chips = [
    { icon: Brain, label: "Brain" },
    { icon: Globe2, label: "Web Search" },
    { icon: ImagePlus, label: "Create Image" },
  ];

  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend(e, selectedFiles);
          setSelectedFiles([]);
        }}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        className={`chat-input-card ${isDragging ? "border-primary bg-primary/10 border-dashed" : ""} ${className}`}
      >
        {/* Attachment Tray */}
        {selectedFiles.length > 0 && (
          <div className="flex flex-wrap gap-2 px-4 pt-3 pb-1">
            {selectedFiles.map((file, idx) => {
              const isImage = file.type.startsWith("image/");
              return (
                <div key={`${file.name}-${idx}`} className="flex items-center gap-2 bg-accent rounded-md px-2 py-1 relative group text-xs border border-border">
                  {isImage ? (
                    <div className="w-5 h-5 rounded overflow-hidden relative">
                      <img src={URL.createObjectURL(file)} alt="preview" className="w-full h-full object-cover" />
                    </div>
                  ) : (
                    <FileIcon size={14} className="text-muted-foreground" />
                  )}
                  <span className="truncate max-w-[120px] text-muted-foreground">{file.name}</span>
                  <button 
                    type="button" 
                    onClick={() => removeFile(idx)} 
                    className="absolute -top-1.5 -right-1.5 bg-background border border-border rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-destructive hover:text-destructive-foreground"
                  >
                    <X size={10} />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Textarea */}
        <div className="px-4 pt-4 pb-2">
          <textarea
            ref={textareaRef}
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={isDragging ? "Drop files here..." : "Initiate a query or send a command to the AI..."}
            rows={1}
            className="chat-textarea min-h-[24px] max-h-[200px]"
            autoFocus={autoFocus}
          />
        </div>

        {/* Bottom bar */}
        <div className="flex items-center justify-between px-3 pb-3">
          {/* Left: attachment + chips */}
          <div className="flex items-center gap-1 flex-wrap">
            <input 
              type="file" 
              multiple 
              className="hidden" 
              ref={fileInputRef} 
              onChange={onFileSelect} 
              accept="image/*,.pdf,.docx,.txt,.md,.csv,.json,.ts,.tsx,.js,.py,.html,.css" 
            />
            <button 
              type="button" 
              className="chip-btn chip-btn-icon" 
              title="Attach" 
              onClick={() => fileInputRef.current?.click()}
            >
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
          padding: 5px 9px;
          border-radius: 8px;
          border: 1px solid transparent;
          background: transparent;
          color: var(--muted-foreground);
          font-size: 0.75rem;
          cursor: pointer;
          transition: background-color 120ms ease, border-color 120ms ease, color 120ms ease;
          white-space: nowrap;
        }
        .chip-btn:hover {
          background: var(--accent);
          color: var(--accent-foreground);
          border-color: var(--border);
        }
        .chip-btn-icon {
          padding: 5px 8px;
        }

        .selected-chip {
          background: color-mix(in oklch, var(--primary) 10%, var(--card)) !important;
          border-color: color-mix(in oklch, var(--primary) 32%, var(--border)) !important;
          color: var(--foreground) !important;
          box-shadow: none !important;
          animation: none !important;
        }
        :global(.dark) .selected-chip {
          background: color-mix(in oklch, var(--primary) 14%, var(--card)) !important;
          border-color: color-mix(in oklch, var(--primary) 38%, var(--border)) !important;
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
