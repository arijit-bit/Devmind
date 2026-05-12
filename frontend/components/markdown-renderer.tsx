"use client";

import { useState } from "react";
import type { HTMLAttributes, ReactNode } from "react";
import { Check, Copy } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import rehypeHighlight from "rehype-highlight";
import "katex/dist/katex.min.css";
import "highlight.js/styles/github-dark.css";

interface Props {
  content: string;
  className?: string;
}

type MarkdownAstNode = {
  type?: string;
  value?: string;
  children?: MarkdownAstNode[];
};

type MarkdownPreProps = HTMLAttributes<HTMLPreElement> & {
  node?: MarkdownAstNode;
  children?: ReactNode;
};

type MarkdownCodeProps = HTMLAttributes<HTMLElement> & {
  inline?: boolean;
  className?: string;
  children?: ReactNode;
};

function looksLikeMathExpression(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;

  const latexCommands = /\\(?:begin|end|frac|cdot|sqrt|sum|int|alpha|beta|gamma|theta|pi|times|leq|geq|neq|left|right|ldots|cdots)/;
  const mathOperators = /[=^_]|[+\-*/<>]/;
  const functionPattern = /\b[a-zA-Z]\w*\s*\([^()]+\)/;

  return latexCommands.test(trimmed) || (
    mathOperators.test(trimmed) &&
    (functionPattern.test(trimmed) || /\d/.test(trimmed))
  );
}

function sanitizeMathContent(value: string): string {
  let sanitized = value
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]*\n[ \t]*/g, " ")
    .replace(/\s{2,}/g, " ")
    .replace(/\{\s+/g, "{")
    .replace(/\s+\}/g, "}")
    .trim();

  if (sanitized.includes("\\right") && !sanitized.includes("\\left")) {
    sanitized = sanitized.replace(/\\right\b/g, "");
  }

  if (sanitized.includes("\\left") && !sanitized.includes("\\right")) {
    sanitized = sanitized.replace(/\\left\b/g, "");
  }

  return sanitized.trim();
}

function wrapMathExpression(value: string): string {
  const trimmed = sanitizeMathContent(value);
  const isBlockMath =
    /\\begin\{/.test(trimmed) ||
    /\\\\/.test(trimmed) ||
    trimmed.length > 80;

  return isBlockMath ? `\n$$\n${trimmed}\n$$\n` : `$${trimmed}$`;
}

function normalizeMathMarkdown(content: string): string {
  let normalized = content.replace(/\$\$([^$\n]+?)\$([^$\n]+?)\$\$\$/g, (_, outer, inner) => {
    const left = sanitizeMathContent(outer);
    const right = sanitizeMathContent(inner);
    return `\n$$\n${left}\\left(${right}\\right)\n$$\n`;
  });

  normalized = normalized.replace(/\[([\s\S]*?)\](?!\()/g, (match, inner) => {
    return looksLikeMathExpression(inner) ? wrapMathExpression(inner) : match;
  });

  normalized = normalized.replace(/\(\s*([^()\n]+?)\s*\)/g, (match, inner) => {
    return looksLikeMathExpression(inner) ? `$${inner.trim()}$` : match;
  });

  normalized = normalized.replace(/\$([\s\S]*?)\$/g, (match, inner) => {
    if (!looksLikeMathExpression(inner)) return match;

    const sanitized = sanitizeMathContent(inner);
    const useBlockMath =
      sanitized.length > 80 ||
      /\\begin\{/.test(sanitized) ||
      /\\frac|\\sum|\\int|\\prod|\\approx/.test(sanitized);

    return useBlockMath ? `\n$$\n${sanitized}\n$$\n` : `$${sanitized}$`;
  });

  normalized = normalized
    .split("\n")
    .map((line) => {
      const trimmed = line.trim();

      if (!trimmed || trimmed.includes("$")) {
        return line;
      }

      if (!looksLikeMathExpression(trimmed)) {
        return line;
      }

      const equationLike =
        /\\(?:frac|sum|cdot|approx|left|right)/.test(trimmed) ||
        /[=_^]/.test(trimmed);

      if (!equationLike) {
        return line;
      }

      return wrapMathExpression(trimmed);
    })
    .join("\n");

  return normalized;
}

function CopyButton({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <button
      onClick={handleCopy}
      className="absolute right-2 top-2 rounded-md bg-white/5 p-1.5 text-[#8b949e] transition-colors hover:bg-white/15 hover:text-white"
      title="Copy code"
    >
      {copied ? (
        <Check className="h-3.5 w-3.5 text-emerald-400" />
      ) : (
        <Copy className="h-3.5 w-3.5" />
      )}
    </button>
  );
}

function extractTextFromNode(node?: MarkdownAstNode): string {
  if (!node) return "";
  if (node.type === "text") return node.value || "";
  if (Array.isArray(node.children)) {
    return node.children.map(extractTextFromNode).join("");
  }
  return "";
}

export function MarkdownRenderer({ content, className = "" }: Props) {
  const normalizedContent = normalizeMathMarkdown(content);

  return (
    <div className={`markdown-body min-w-0 max-w-full overflow-x-hidden ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex, rehypeHighlight]}
        components={{
          pre({ node, children, ...props }: MarkdownPreProps) {
            const raw = extractTextFromNode(node);

            return (
              <div className="group relative my-4 max-w-full">
                <pre
                  {...props}
                  className="max-w-full overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 p-4 text-[13px] leading-relaxed text-slate-900 dark:border-[#30363d] dark:bg-[#0d1117] dark:text-[#c9d1d9]"
                >
                  {children}
                </pre>
                <CopyButton code={raw} />
              </div>
            );
          },
          code({ inline, className, children, ...props }: MarkdownCodeProps) {
            if (inline) {
              return (
                <code
                  className="rounded-md border border-border/50 bg-muted/80 px-1.5 py-0.5 font-mono text-[0.85em] text-primary"
                  {...props}
                >
                  {children}
                </code>
              );
            }

            return (
              <code className={`${className ?? ""} font-mono text-[13px] text-inherit`} {...props}>
                {children}
              </code>
            );
          },
          table({ children }) {
            return (
              <div className="my-4 overflow-x-auto">
                <table className="w-full border-collapse text-sm">{children}</table>
              </div>
            );
          },
          th({ children }) {
            return (
              <th className="border border-border/50 bg-muted/30 px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-foreground/90">
                {children}
              </th>
            );
          },
          td({ children }) {
            return (
              <td className="break-words border border-border/50 px-3 py-2 text-sm text-foreground/80">
                {children}
              </td>
            );
          },
          h1({ children }) {
            return (
              <h1 className="mb-3 mt-6 border-b border-border/40 pb-2 text-2xl font-bold text-foreground">
                {children}
              </h1>
            );
          },
          h2({ children }) {
            return (
              <h2 className="mb-2 mt-5 border-b border-border/30 pb-1.5 text-xl font-semibold text-foreground">
                {children}
              </h2>
            );
          },
          h3({ children }) {
            return (
              <h3 className="mb-2 mt-4 text-base font-semibold text-foreground">
                {children}
              </h3>
            );
          },
          p({ children }) {
            return (
              <p className="mb-3 leading-7 text-foreground/90 last:mb-0">
                {children}
              </p>
            );
          },
          ul({ children }) {
            return (
              <ul className="mb-3 list-disc space-y-1.5 pl-5 marker:text-primary/60">
                {children}
              </ul>
            );
          },
          ol({ children }) {
            return (
              <ol className="mb-3 list-decimal space-y-1.5 pl-5 marker:text-primary/60">
                {children}
              </ol>
            );
          },
          li({ children }) {
            return <li className="leading-6 text-foreground/90">{children}</li>;
          },
          blockquote({ children }) {
            return (
              <blockquote className="my-3 rounded-r-md border-l-4 border-primary/40 bg-muted/20 py-2 pl-4 pr-3 italic text-muted-foreground">
                {children}
              </blockquote>
            );
          },
          a({ href, children }) {
            return (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline underline-offset-2 transition-colors hover:text-primary/80"
              >
                {children}
              </a>
            );
          },
          hr() {
            return <hr className="my-6 border-border/40" />;
          },
          strong({ children }) {
            return <strong className="font-semibold text-foreground">{children}</strong>;
          },
          em({ children }) {
            return <em className="italic text-foreground/80">{children}</em>;
          },
        }}
      >
        {normalizedContent}
      </ReactMarkdown>
    </div>
  );
}
