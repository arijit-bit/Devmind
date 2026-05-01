/**
 * app/api/chat/route.ts — Streaming Chat API Endpoint (Gemini AI)
 *
 * Receives the full conversation history from the client, builds a
 * structured prompt from the history, calls the Gemini AI API, and
 * returns a simulated streaming response (word-by-word typewriter).
 *
 * ARCHITECTURE:
 * - POST method accepts { messages, newSession } body
 * - Builds a single prompt from conversation history (last 10 messages)
 * - Prepends the DevMind system prompt for consistent persona
 * - Uses geminiAIStream() for simulated streaming response
 * - Returns ReadableStream with Content-Type: text/plain
 */

// ── Old Gemini import (commented out) ──
// import { geminiAIStream } from "@/lib/gemini";
import { DEVMIND_SYSTEM_PROMPT, MAX_CHAT_MESSAGES } from "@/lib/config";
import { CallAPI } from "@/lib/llm-fallback";

/**
 * Message interface matching the frontend contract.
 * Each message has a role (user or assistant) and text content.
 */
interface Message {
    role: "user" | "assistant";
    content: string;
}

/** Request body shape for the chat endpoint */
interface ChatRequestBody {
    messages: Message[];
    newSession?: boolean;
}

/**
 * Validates and parses the incoming chat request body.
 * Returns validated messages and newSession flag, or throws on invalid input.
 */
function validateRequest(body: unknown): { messages: Message[]; newSession: boolean } {
    if (!body || typeof body !== "object" || !("messages" in body)) {
        throw new Error("Request body must contain a 'messages' array");
    }

    const { messages, newSession } = body as ChatRequestBody;

    if (!Array.isArray(messages) || messages.length === 0) {
        throw new Error("Messages array must contain at least one message");
    }

    for (const msg of messages) {
        if (!msg.role || !msg.content) {
            throw new Error("Each message must have 'role' and 'content' fields");
        }
        if (msg.role !== "user" && msg.role !== "assistant") {
            throw new Error("Message role must be 'user' or 'assistant'");
        }
        if (typeof msg.content !== "string") {
            throw new Error("Message content must be a string");
        }
    }

    // Limit to last N messages to control prompt length
    const limitedMessages = messages.slice(-MAX_CHAT_MESSAGES);

    return {
        messages: limitedMessages,
        newSession: Boolean(newSession),
    };
}

/**
 * Builds a single prompt string from the conversation history.
 *
 * Format:
 *   [System prompt]
 *
 *   Previous conversation:
 *   User: [message]
 *   Assistant: [message]
 *   ...
 *
 *   Current question: [last user message]
 */
function buildChatPrompt(messages: Message[]): string {
    const parts: string[] = [DEVMIND_SYSTEM_PROMPT, ""];

    // All messages except the last user message form the history
    const history = messages.slice(0, -1);
    const currentMessage = messages[messages.length - 1];

    if (history.length > 0) {
        parts.push("Previous conversation:");
        for (const msg of history) {
            const role = msg.role === "user" ? "User" : "Assistant";
            parts.push(`${role}: ${msg.content}`);
        }
        parts.push("");
    }

    parts.push(`Current question: ${currentMessage.content}`);

    return parts.join("\n");
}

/**
 * POST /api/chat — Streaming chat endpoint using Gemini AI.
 *
 * Flow:
 * 1. Parse and validate the request body
 * 2. Build a structured prompt from conversation history
 * 3. Call geminiAIStream() to get a simulated streaming response
 * 4. Pipe the stream back to the client
 */
export async function POST(request: Request): Promise<Response> {
    try {
        const body: unknown = await request.json();
        const { messages } = validateRequest(body);
        const selectedModel = (body as any).selectedModel || 'auto';
        const prompt = buildChatPrompt(messages);

        // Simulated streaming function
        const simulateStream = (text: string) => {
            const encoder = new TextEncoder();
            const words = text.split(" ");
            let wordIndex = 0;
            return new ReadableStream<Uint8Array>({
                async pull(controller) {
                    if (wordIndex >= words.length) {
                        controller.close();
                        return;
                    }
                    const chunk = words[wordIndex] + (wordIndex < words.length - 1 ? " " : "");
                    controller.enqueue(encoder.encode(chunk));
                    wordIndex++;
                    await new Promise((resolve) => setTimeout(resolve, 18 + Math.random() * 12));
                },
            });
        };

        let aiResponse = "";
        try {
            aiResponse = await CallAPI(prompt, selectedModel);
        } catch (error: any) {
            aiResponse = error.message;
        }

        return new Response(simulateStream(aiResponse), {
            headers: {
                "Content-Type": "text/plain; charset=utf-8",
                "Cache-Control": "no-cache",
                "X-Content-Type-Options": "nosniff",
            },
        });
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : "An unexpected error occurred";
        return new Response(
            JSON.stringify({ error: message, code: "API_ERROR" }),
            { status: 500, headers: { "Content-Type": "application/json" } }
        );
    }
}
