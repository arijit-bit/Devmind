/**
 * app/api/agents/route.ts - Multi-Agent Code Analyzer (Raiden API)
 *
 * Flow:
 * 1. Validate code is not empty and within length limits
 * 2. Dispatch 4 specialized agents in true parallel via Promise.allSettled()
 * 3. Each agent uses a best-fit model with per-model fallback chain
 */

import { buildAgentPrompt, CallAPI } from "@/lib/llm-fallback";
import { MAX_CODE_LENGTH } from "@/lib/config";

type AgentId = "complexity" | "security" | "refactor" | "docs";

interface AgentDefinition {
    id: AgentId;
    name: string;
    emoji: string;
    role: string;
    instructions: string;
    preferredModels: string[];
}

interface AgentResponse {
    id: AgentId;
    name: string;
    emoji: string;
    status: "success" | "error";
    result: string;
    durationMs: number;
    modelUsed?: string;
    error?: string;
}

const AGENTS: AgentDefinition[] = [
    {
        id: "complexity",
        name: "Complexity Analyst",
        emoji: "📊",
        role: "You are a senior software performance analyst specializing in code complexity and runtime behavior.",
        instructions:
            "Analyze this code for time complexity, space complexity, runtime hotspots, and scalability concerns. " +
            "Use Big O notation where it meaningfully applies, and for non-algorithmic code discuss operational cost, I/O patterns, query behavior, rendering cost, or network overhead as appropriate. " +
            "Identify bottlenecks, nested loops, recursion, repeated work, expensive allocations, or inefficient data access. " +
            "Suggest optimizations with before/after tradeoffs when possible. " +
            "Structure your output with: Overall Complexity, Section-by-Section Analysis, Bottlenecks Identified, Optimization Recommendations, and a Confidence Score (0-100).",
        preferredModels: ["deepseek-r1", "gemini-2.5-pro", "gpt-5", "claude-sonnet-4", "gpt-4o-latest", "deepseek-v3.1", "gpt-5.2", "o3-mini"],
    },
    {
        id: "security",
        name: "Security Auditor",
        emoji: "🔐",
        role: "You are a senior application security engineer reviewing general-purpose software code.",
        instructions:
            "Scan this code for security vulnerabilities. Check for: " +
            "injection risks, auth/authz flaws, input validation issues, insecure data handling, hardcoded secrets, " +
            "unsafe deserialization, SSRF, XSS, CSRF, path traversal, improper error handling, dependency or configuration risks, and OWASP Top 10 issues where relevant. " +
            "Rate each finding as [CRITICAL], [HIGH], [MEDIUM], [LOW], or [INFO]. " +
            "For each finding include: severity, description, location, impact, and remediation. " +
            "End with an overall risk assessment and Confidence Score (0-100).",
        preferredModels: ["claude-sonnet-4", "gpt-5", "gemini-2.5-pro", "deepseek-r1", "gpt-4o-latest", "gpt-5.2", "deepseek-v3.1", "o3-mini"],
    },
    {
        id: "refactor",
        name: "Refactor Advisor",
        emoji: "✨",
        role: "You are a clean code expert and software architect reviewing maintainability and design quality.",
        instructions:
            "Suggest concrete refactoring improvements for this code. " +
            "Focus on: DRY violations, naming conventions, function length, single responsibility principle, cohesion, coupling, testability, and modern language idioms. " +
            "Show before/after examples where possible. " +
            "Identify applicable design patterns or architecture improvements (Strategy, Factory, Iterator, composition, modularization, etc.). " +
            "Structure: Code Quality Summary, Refactoring Opportunities, Modern Idioms, and a Confidence Score (0-100).",
        preferredModels: ["gemini-2.5-pro", "claude-sonnet-4", "gpt-5", "deepseek-v3.1", "gpt-4o-latest", "deepseek-r1", "gpt-5.2", "gemini-2.5-flash"],
    },
    {
        id: "docs",
        name: "Documentation Generator",
        emoji: "📝",
        role: "You are a technical documentation specialist for general-purpose software code.",
        instructions:
            "Generate complete documentation for this code including: " +
            "JSDoc/docstring comments for every function/procedure, parameter descriptions with types, return value descriptions, usage examples with sample inputs and expected outputs, " +
            "and a brief README section describing what this code does, how it is structured, and any important assumptions or side effects. " +
            "Structure: Code Overview, Function Documentation, Usage Examples, Type Definitions, and a Confidence Score (0-100).",
        preferredModels: ["gpt-4o-latest", "gemini-2.5-flash", "gpt-5", "gemini-2.5-pro", "deepseek-v3", "deepseek-v3.1", "claude-sonnet-4", "gpt-5.2"],
    },
];

async function runSingleAgent(agent: AgentDefinition, code: string): Promise<AgentResponse> {
    const startTime = Date.now();

    try {
        const prompt = buildAgentPrompt(agent.role, code, agent.instructions);
        console.log(`[ANALYZER] Agent ${agent.name} starting analysis via CallAPI...`);
        const text = await CallAPI(prompt);

        return {
            id: agent.id,
            name: agent.name,
            emoji: agent.emoji,
            status: "success",
            result: text,
            durationMs: Date.now() - startTime,
            modelUsed: "auto",
        };
    } catch (error: unknown) {
        return {
            id: agent.id,
            name: agent.name,
            emoji: agent.emoji,
            status: "error",
            result: "",
            durationMs: Date.now() - startTime,
            error: error instanceof Error ? error.message : "Unknown error",
        };
    }
}

function validateRequest(body: unknown): string {
    if (!body || typeof body !== "object" || !("code" in body)) {
        throw new Error("Request body must contain a 'code' field");
    }

    const { code } = body as { code: string };

    if (typeof code !== "string") throw new Error("Code must be a string");

    const trimmed = code.trim();

    if (trimmed.length === 0) throw new Error("Code cannot be empty");

    if (trimmed.length > MAX_CODE_LENGTH) {
        throw new Error(
            `Code exceeds maximum length of ${MAX_CODE_LENGTH} characters (submitted: ${trimmed.length})`
        );
    }

    return trimmed;
}

export async function POST(request: Request): Promise<Response> {
    try {
        const body: unknown = await request.json();
        const code = validateRequest(body);
        const totalStart = Date.now();

        const results = await Promise.allSettled(
            AGENTS.map((agent) => runSingleAgent(agent, code))
        );

        const totalDurationMs = Date.now() - totalStart;

        const agentResponses: AgentResponse[] = results.map((result, index) => {
            if (result.status === "fulfilled") return result.value;

            const agent = AGENTS[index];
            return {
                id: agent.id,
                name: agent.name,
                emoji: agent.emoji,
                status: "error" as const,
                result: "",
                durationMs: totalDurationMs,
                error: result.reason instanceof Error ? result.reason.message : "Unknown error",
            };
        });

        return new Response(
            JSON.stringify({ agents: agentResponses, totalDurationMs }),
            { status: 200, headers: { "Content-Type": "application/json" } }
        );
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : "An unexpected error occurred";
        const status = message.includes("exceeds maximum")
            ? 413
            : message.includes("must contain") || message.includes("cannot be empty")
                ? 400
                : 500;

        return new Response(
            JSON.stringify({ error: message, code: "VALIDATION_ERROR" }),
            { status, headers: { "Content-Type": "application/json" } }
        );
    }
}
