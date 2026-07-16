/**
 * app/api/health/route.ts - API Health Check Endpoint
 *
 * Proxies the backend LLM health endpoint so the frontend can report
 * provider-by-provider status using the same path in local and deployed builds.
 */

export async function GET(): Promise<Response> {
    const startTime = Date.now();
    const backendUrl =
        process.env.BACKEND_URL ||
        process.env.NEXT_PUBLIC_BACKEND_URL ||
        "http://localhost:3001";

    try {
        const response = await fetch(`${backendUrl}/api/llm/health`, {
            method: "GET",
            headers: {
                "Content-Type": "application/json",
            },
            cache: "no-store",
        });
        const latencyMs = Date.now() - startTime;
        const data = await response.json().catch(() => ({}));

        return new Response(
            JSON.stringify({
                status: response.ok ? "ok" : "error",
                api: "llm-fallback",
                latencyMs,
                backend: data,
            }),
            {
                status: response.ok ? 200 : 503,
                headers: { "Content-Type": "application/json" },
            }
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
