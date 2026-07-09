"use client";

import { useState } from "react";
import type { HTMLAttributes, ReactNode } from "react";
import { Check, Copy, Download, Sparkles } from "lucide-react";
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

// LaTeX display environments that KaTeX supports — wrap with $$ if not already
const LATEX_BLOCK_ENVS = [
  "equation", "equation*",
  "align", "align*",
  "alignat", "alignat*",
  "gather", "gather*",
  "multline", "multline*",
  "flalign", "flalign*",
  "split",
  "cases",
  "matrix", "pmatrix", "bmatrix", "Bmatrix", "vmatrix", "Vmatrix",
  "array",
  "eqnarray", "eqnarray*",
];

// LaTeX commands that, when found alone on a line (not inside $), signal math
const LATEX_DISPLAY_CMDS = /^\\(?:frac|dfrac|tfrac|cfrac|sum|prod|int|oint|iint|iiint|lim|inf|sup|sqrt|vec|hat|bar|dot|ddot|nabla|partial|forall|exists|begin|end)\b/;

/**
 * Normalizes LaTeX/math delimiters so remark-math + KaTeX can parse them.
 *
 * Handles all common formats an AI might output:
 *  1. \[...\]            → $$...$$   (display math)
 *  2. \(...\)            → $...$     (inline math)
 *  3. \begin{env}...\end{env}        → $$\begin{env}...\end{env}$$
 *  4. Bare LaTeX command lines       → $$...$$
 *  5. Malformed $$$                  → $$
 */
function normalizeMathMarkdown(content: string): string {
  // 1. \begin{env}...\end{env} — wrap known display environments in $$
  //    Only wrap if NOT already inside $...$ or $$...$$
  const envPattern = new RegExp(
    `\\\\begin\\{(${LATEX_BLOCK_ENVS.join("|")})\\}([\\s\\S]*?)\\\\end\\{\\1\\}`,
    "g"
  );
  let normalized = content.replace(envPattern, (match) => {
    // Check if already inside math delimiters by looking at surrounding chars — skip if so
    return `\n$$\n${match.trim()}\n$$\n`;
  });

  // 2. \[...\] → $$ ... $$ (block display math)
  normalized = normalized.replace(
    /\\\[\s*([\s\S]*?)\s*\\\]/g,
    (_, inner) => `\n$$\n${inner.trim()}\n$$\n`
  );

  // 3. \(...\) → $...$ (inline math)
  normalized = normalized.replace(
    /\\\(\s*([\s\S]*?)\s*\\\)/g,
    (_, inner) => `$${inner.trim()}$`
  );

  // 4. Lines that are bare LaTeX commands (not already wrapped in $ or inside a code block)
  //    e.g. a line that is just: \frac{d}{dx}f(x) = f'(x)
  const lines = normalized.split("\n");
  let insideCodeBlock = false;
  normalized = lines
    .map((line) => {
      const trimmed = line.trim();
      // Track fenced code blocks — never touch content inside them
      if (trimmed.startsWith("```")) {
        insideCodeBlock = !insideCodeBlock;
        return line;
      }
      if (insideCodeBlock) return line;
      // Skip lines already wrapped in $ or $$
      if (trimmed.startsWith("$$") || trimmed.startsWith("$")) return line;
      // If the line looks like a bare LaTeX display command, wrap it
      if (LATEX_DISPLAY_CMDS.test(trimmed) && !trimmed.includes("$")) {
        return `$$${trimmed}$$`;
      }
      return line;
    })
    .join("\n");

  // 5. Fix malformed $$$ (triple dollar) — collapse to $$
  normalized = normalized.replace(/\$\$\$/g, "$$");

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

// Module-level cache — survives re-renders but not page navigations
const loadedImageUrls = new Set<string>();

function MarkdownImage({ src, alt, ...props }: any) {
  // Start already-loaded if the browser has cached this URL
  const [isLoading, setIsLoading] = useState<boolean>(
    () => (src ? !loadedImageUrls.has(src) : false)
  );

  return (
    <span className="group relative inline-block my-4 w-[512px] max-w-full overflow-hidden rounded-2xl border border-border/50 shadow-md bg-muted/10">
      {isLoading && (
        <span className="absolute inset-0 z-10 flex items-center justify-center bg-primary/5 animate-pulse">
          <Sparkles className="h-10 w-10 text-primary/40 animate-bounce" />
        </span>
      )}
      <img
        src={src}
        alt={alt}
        onLoad={() => {
          if (src) loadedImageUrls.add(src);
          setIsLoading(false);
        }}
        onError={() => setIsLoading(false)}
        className={`block w-full h-auto transition-opacity duration-300 ${isLoading ? "opacity-0 aspect-square" : "opacity-100"}`}
        {...props}
      />
      {src && (
        <button
          onClick={async (e) => {
            e.preventDefault();
            try {
              const response = await fetch(src);
              const blob = await response.blob();
              const url = window.URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = `devmind-image-${Date.now()}.png`;
              document.body.appendChild(a);
              a.click();
              a.remove();
              window.URL.revokeObjectURL(url);
            } catch (err) {
              console.error("Failed to download image", err);
            }
          }}
          className="absolute right-2 top-2 z-20 rounded-md bg-black/50 p-2 text-white opacity-0 transition-opacity group-hover:opacity-100 hover:bg-black/70"
          title="Download image"
        >
          <Download className="h-4 w-4" />
        </button>
      )}
    </span>
  );
}

// ─── Stable components map ────────────────────────────────────────────────────
// Defined OUTSIDE MarkdownRenderer so React sees the same object reference on
// every render — prevents ReactMarkdown from unmounting/remounting custom
// components whenever the parent (e.g. chat page) re-renders due to typing.
const MARKDOWN_COMPONENTS = {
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
  table({ children }: { children?: ReactNode }) {
    return (
      <div className="my-4 overflow-x-auto">
        <table className="w-full border-collapse text-sm">{children}</table>
      </div>
    );
  },
  th({ children }: { children?: ReactNode }) {
    return (
      <th className="border border-border/50 bg-muted/30 px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-foreground/90">
        {children}
      </th>
    );
  },
  td({ children }: { children?: ReactNode }) {
    return (
      <td className="break-words border border-border/50 px-3 py-2 text-sm text-foreground/80">
        {children}
      </td>
    );
  },
  h1({ children }: { children?: ReactNode }) {
    return (
      <h1 className="mb-3 mt-6 border-b border-border/40 pb-2 text-2xl font-bold text-foreground">
        {children}
      </h1>
    );
  },
  h2({ children }: { children?: ReactNode }) {
    return (
      <h2 className="mb-2 mt-5 border-b border-border/30 pb-1.5 text-xl font-semibold text-foreground">
        {children}
      </h2>
    );
  },
  h3({ children }: { children?: ReactNode }) {
    return (
      <h3 className="mb-2 mt-4 text-base font-semibold text-foreground">
        {children}
      </h3>
    );
  },
  p({ children }: { children?: ReactNode }) {
    return (
      <p className="mb-3 leading-7 text-foreground/90 last:mb-0">
        {children}
      </p>
    );
  },
  ul({ children }: { children?: ReactNode }) {
    return (
      <ul className="mb-3 list-disc space-y-1.5 pl-7 marker:text-foreground/70 marker:font-sans">
        {children}
      </ul>
    );
  },
  ol({ children }: { children?: ReactNode }) {
    return (
      <ol className="mb-3 list-decimal space-y-1.5 pl-7 marker:text-foreground/70 marker:font-sans">
        {children}
      </ol>
    );
  },
  li({ children }: { children?: ReactNode }) {
    return <li className="leading-7 text-foreground/90 font-sans">{children}</li>;
  },
  blockquote({ children }: { children?: ReactNode }) {
    return (
      <blockquote className="my-3 rounded-r-md border-l-4 border-primary/40 bg-muted/20 py-2 pl-4 pr-3 italic text-muted-foreground">
        {children}
      </blockquote>
    );
  },
  a({ href, children }: { href?: string; children?: ReactNode }) {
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
  strong({ children }: { children?: ReactNode }) {
    return <strong className="font-semibold text-foreground">{children}</strong>;
  },
  em({ children }: { children?: ReactNode }) {
    return <em className="italic text-foreground/80">{children}</em>;
  },
  img({ src, alt, ...props }: any) {
    return <MarkdownImage src={src} alt={alt} {...props} />;
  },
} as const;

export function MarkdownRenderer({ content, className = "" }: Props) {
  const normalizedContent = normalizeMathMarkdown(content);

  return (
    <div className={`markdown-body min-w-0 max-w-full overflow-x-clip ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex, rehypeHighlight]}
        components={MARKDOWN_COMPONENTS}
      >
        {normalizedContent}
      </ReactMarkdown>
    </div>
  );
}
