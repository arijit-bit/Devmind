
export async function CallAPI(input: string, targetModel: string = 'auto'): Promise<string> {
    const backendUrl = process.env.BACKEND_URL || process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:3001';
    
    try {
        const res = await fetch(`${backendUrl}/api/llm/generate`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ 
                prompt: input, 
                targetModel 
            })
        });

        if (!res.ok) {
            const errorData = await res.json().catch(() => ({}));
            throw new Error(errorData.error || `LLM API request failed with status: ${res.status}`);
        }

        const data = await res.json();
        return data.response; // Returning only the generated text
    } catch (error: any) {
        console.error("[CallAPI] Error calling centralized LLM service:", error.message);
        throw new Error(`LLM Generation Failed: ${error.message}`);
    }
}

export function buildAgentPrompt(
    agentRole: string,
    code: string,
    instructions: string
): string {
    const template = `${agentRole}

## Code to Analyze
\`\`\`
${code}
\`\`\`

## Your Instructions
${instructions}

Provide a thorough, structured analysis. Include a confidence score (0-100) at the end.`;

    // If the prompt is within limits, return as-is
    if (template.length <= 3000) {
        return template;
    }

    // Truncate the code to fit within the prompt length limit
    const overhead = template.length - code.length;
    const maxCodeLength = 3000 - overhead - 20;
    const truncatedCode = code.slice(0, maxCodeLength) + "\n[truncated]";

    return `${agentRole}

## Code to Analyze
\`\`\`
${truncatedCode}
\`\`\`

## Your Instructions
${instructions}

Provide a thorough, structured analysis. Include a confidence score (0-100) at the end.`;
}
