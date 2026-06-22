/**
 * app/api/health/route.ts — API Health Check Endpoint
 *
 * Makes a test call through the configured LLM fallback service.
 * Useful for debugging deployment issues and monitoring API availability.
 *
 * Response:
 *   200 → { status: "ok", api: "llm-fallback", latencyMs: number }
 *   503 → { status: "error", message: string }
 */

import { CallAPI } from "@/lib/llm-fallback";

/**
 * GET /api/health — Check LLM service connectivity.
 *
 * Sends a simple "ping" request through the fallback chain and measures
 * the round-trip time.
 */
export async function GET(): Promise<Response> {
    const startTime = Date.now();

    try {
        // Make a quick test call to the global AI API
        await CallAPI("ping");

        const latencyMs = Date.now() - startTime;

        return new Response(
            JSON.stringify({
                status: "ok",
                api: "llm-fallback",
                latencyMs,
            }),
            { status: 200, headers: { "Content-Type": "application/json" } }
        );
    } catch (error: unknown) {
        const latencyMs = Date.now() - startTime;
        const message =
            error instanceof Error ? error.message : "Unknown error";

        return new Response(
            JSON.stringify({
                status: "error",
                message: `Health check failed: ${message}`,
                latencyMs,
            }),
            { status: 503, headers: { "Content-Type": "application/json" } }
        );
    }
}
