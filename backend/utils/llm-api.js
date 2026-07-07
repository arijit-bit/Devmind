const callGroq = async (prompt) => {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${process.env.GROQ_API_KEY}`
        },
        body: JSON.stringify({
            model: "llama-3.1-8b-instant",
            messages: [{ role: "user", content: prompt }],
            max_tokens: 4096
        })
    });
    if (!response.ok) throw new Error("Groq API returned " + response.status);
    const data = await response.json();
    return data.choices[0].message.content;
};

const callOpenRouter = async (prompt) => {
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${process.env.OPENROUTER_API_KEY}`
        },
        body: JSON.stringify({
            model: "openai/gpt-3.5-turbo",
            messages: [{ role: "user", content: prompt }],
            max_tokens: 4096
        })
    });
    if (!response.ok) throw new Error("OpenRouter API returned " + response.status);
    const data = await response.json();
    return data.choices[0].message.content;
};

const callGitHubModels = async (prompt) => {
    const token = process.env.GITHUB_TOKEN?.trim();
    if (!token) {
        throw new Error("GITHUB_TOKEN environment variable is not configured");
    }
    const model = process.env.GITHUB_MODELS_MODEL?.trim() || "openai/gpt-4o-mini";

    const response = await fetch("https://models.github.ai/inference/chat/completions", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Accept": "application/vnd.github+json",
            "Authorization": `Bearer ${token}`,
            "X-GitHub-Api-Version": "2026-03-10"
        },
        body: JSON.stringify({
            model,
            messages: [
                { role: "system", content: "You are DevMind, a precise software engineering assistant." },
                { role: "user", content: prompt }
            ]
        })
    });

    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`GitHub Models API returned ${response.status}${errorText ? `: ${errorText}` : ""}`);
    }

    const data = await response.json();
    const text = data?.choices?.[0]?.message?.content;
    if (!text) throw new Error("Empty GitHub Models response");
    return text;
};

const callGemini = async (prompt) => {
    // Assuming you have @google/genai installed in backend since it was in chats.js
    const { GoogleGenAI } = require("@google/genai");
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const geminiResult = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
    });
    if (!geminiResult.text) throw new Error("Empty Gemini response");
    return geminiResult.text;
};

const callBedrock = async (prompt) => {
    const apiKey = process.env.BEDROCK_API_KEY?.trim();
    if (!apiKey) {
        throw new Error("BEDROCK_API_KEY environment variable is not configured");
    }

    const response = await fetch("https://bedrock-runtime.us-east-1.amazonaws.com/model/amazon.nova-micro-v1:0/converse", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${apiKey}`
        },
        body: JSON.stringify({
            messages: [
                {
                    role: "user",
                    content: [{ text: prompt }]
                }
            ]
        })
    });
    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Bedrock API returned ${response.status}${errorText ? `: ${errorText}` : ""}`);
    }
    const data = await response.json();
    const content = data?.output?.message?.content;
    const text = Array.isArray(content)
        ? content
            .filter(item => typeof item?.text === "string")
            .map(item => item.text)
            .join("\n")
            .trim()
        : "";
    if (!text) throw new Error("Empty Bedrock response");
    return text;
};

const apis = [
    { name: "openrouter", fn: callOpenRouter },
    { name: "gemini", fn: callGemini },
    { name: "bedrock", fn: callBedrock },
    { name: "groq", fn: callGroq },
    { name: "github", fn: callGitHubModels }
];

let currentApiIndex = 0;

/**
 * Unified LLM generation function with fallback logic.
 * @param {string} prompt 
 * @param {string} targetModel - e.g. 'auto', 'groq', 'gemini'
 * @returns {Promise<{text: string, usedModel: string}>}
 */
const generateLLMResponse = async (prompt, targetModel = 'auto') => {
    let failureLog = [];

    // If a specific model is targeted, try only that model
    if (targetModel && targetModel !== 'auto') {
        const apiIndex = apis.findIndex(a => a.name === targetModel);
        const api = apis[apiIndex];
        if (api) {
            try {
                const response = await api.fn(prompt);
                return { text: response, usedModel: api.name };
            } catch (error) {
                console.error(`${api.name} failed:`, error.message);
                failureLog.push(`${api.name} fails`);
                currentApiIndex = (apiIndex + 1) % apis.length;
            }
        }

        if (!api) {
            // Older clients may submit a provider that is no longer supported.
            console.warn(`Requested model ${targetModel} is unavailable; using automatic fallback`);
        }
    }

    // Fallback system - "auto"
    let attempts = 0;
    const maxAttempts = apis.length;

    while (attempts < maxAttempts) {
        const api = apis[currentApiIndex];
        try {
            const response = await api.fn(prompt);
            return { text: response, usedModel: api.name };
        } catch (error) {
            console.error(`${api.name} failed:`, error.message);
            failureLog.push(`${api.name} fails`);
            
            currentApiIndex = (currentApiIndex + 1) % apis.length;
            attempts++;
        }
    }

    throw new Error(`Unable to process request\nPlease try after some time\n\nList of failures:\n${failureLog.join("\n")}`);
};

module.exports = {
    generateLLMResponse
};
