
export const callGroq = async (prompt: string) => {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${process.env.GROQ_API_KEY}`
        },
        body: JSON.stringify({
            model: "llama-3.1-8b-instant",
            messages: [{ role: "user", content: prompt }]
        })
    });
    if (!res.ok) throw new Error("Groq failed");
    const data = await res.json();
    return data.choices[0].message.content;
};

export const callOpenRouter = async (prompt: string) => {
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${process.env.OPENROUTER_API_KEY}`
        },
        body: JSON.stringify({
            model: "openai/gpt-3.5-turbo",
            messages: [{ role: "user", content: prompt }]
        })
    });
    if (!res.ok) throw new Error("OpenRouter failed");
    const data = await res.json();
    return data.choices[0].message.content;
};

// State variable to remember which API to call next
export const callHuggingFace = async (prompt: string) => {
    const res = await fetch("https://api-inference.huggingface.co/v1/chat/completions", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${process.env.HUGGINGFACE_API_KEY}`
        },
        body: JSON.stringify({
            model: "meta-llama/Meta-Llama-3-8B-Instruct",
            messages: [{ role: "user", content: prompt }],
            max_tokens: 2048
        })
    });
    if (!res.ok) throw new Error("HuggingFace failed");
    const data = await res.json();
    return data.choices[0].message.content;
};
 

export const callGemini = async (prompt: string) => {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`;
    const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
    });
    if (!res.ok) throw new Error("Gemini failed");
    const data = await res.json();
    return data.candidates[0].content.parts[0].text;
};

export const callRaiden = async (prompt: string) => {
    const url = new URL("https://api.raiden.ovh/ai/generate");
    url.searchParams.set("model", "claude-sonnet-4");
    url.searchParams.set("text", prompt);
    const res = await fetch(url.toString());
    if (!res.ok) throw new Error("Raiden failed");
    const data = await res.json();
    if (!data.success) throw new Error("Raiden success=false");
    return data.generated_text;
};



// State variable to remember which API to call next
let currentApiIndex = 0;

export async function CallAPI(input: string, targetModel: string = 'auto'): Promise<string> {
    const apis = [
 
        { name: "groq", fn: callGroq },
        { name: "openrouter", fn: callOpenRouter },
        { name: "huggingface", fn: callHuggingFace },
        { name: "raiden", fn: callRaiden },
        { name: "gemini", fn: callGemini }
    ];
    
    let attempts = 0;
    const maxAttempts = apis.length;
    let failureLog: string[] = [];

    // If a specific model is targeted, try only that model
    if (targetModel !== 'auto') {
        const api = apis.find(a => a.name === targetModel);
        if (api) {
            try {
                return await api.fn(input);
            } catch (error: any) {
                throw new Error(`${api.name} fails: ${error.message}`);
            }
        }
    }

    // iterator to monitor if all api calls have failed
    while (attempts < maxAttempts) {
        const api = apis[currentApiIndex];
        try {
            const response = await api.fn(input);
            return response; // Success, return response and keep currentApiIndex same for next call
        } catch (error: any) {
            console.error(`${api.name} failed:`, error.message);
            failureLog.push(`${api.name} fails`);
            
            // Increment index, loop back to 0 if at the end
            currentApiIndex = (currentApiIndex + 1) % apis.length;
            attempts++;
        }
    }

    // If it reaches here, multiple calls failed and reached the starting point again
    throw new Error(`To much request please try after some time\n\nList of failures:\n${failureLog.join("\n")}`);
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
