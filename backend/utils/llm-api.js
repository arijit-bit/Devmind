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

const callHuggingFace = async (prompt) => {
    const response = await fetch("https://api-inference.huggingface.co/v1/chat/completions", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${process.env.HUGGINGFACE_API_KEY}`
        },
        body: JSON.stringify({
            model: "meta-llama/Meta-Llama-3-8B-Instruct",
            messages: [{ role: "user", content: prompt }],
            max_tokens: 4096
        })
    });
    if (!response.ok) throw new Error("HuggingFace API returned " + response.status);
    const data = await response.json();
    return data.choices[0].message.content;
};

const callGemini = async (prompt) => {
    // Assuming you have @google/genai installed in backend since it was in chats.js
    const { GoogleGenAI } = require("@google/genai");
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const geminiResult = await ai.models.generateContent({
        model: "gemini-2.5-flash-lite",
        contents: prompt,
    });
    if (!geminiResult.text) throw new Error("Empty Gemini response");
    return geminiResult.text;
};

const callRaiden = async (prompt) => {
    const url = new URL("https://api.raiden.ovh/ai/generate");
    url.searchParams.set("model", "claude-sonnet-4");
    url.searchParams.set("text", prompt);
    const response = await fetch(url.toString(), {
        method: "GET",
        headers: { Accept: "application/json" }
    });
    if (!response.ok) throw new Error("Raiden API returned " + response.status);
    const data = await response.json();
    if (!data.success) throw new Error("Raiden API success=false");
    return data.generated_text;
};

const callBedrock = async (prompt) => {
    const apiKey = (process.env.BEDROCK_API_KEY || "ABSKQmVkcm9ja0FQSUtleS04aXE5LWF0LTYzMTgyMzA4NzA4OTpWVkUzRGluaTYxbWlyYnZ5Z0hqeXhOa2liTkExWXdBY1ZxR1kzUkI4S2RmTHJoOSsvZHJBWlhkR25aTT0=").trim();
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
    { name: "raiden", fn: callRaiden },
    { name: "bedrock", fn: callBedrock },
    { name: "gemini", fn: callGemini },
    { name: "openrouter", fn: callOpenRouter },
    { name: "groq", fn: callGroq },
    { name: "huggingface", fn: callHuggingFace }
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
        const api = apis.find(a => a.name === targetModel);
        if (api) {
            try {
                const response = await api.fn(prompt);
                return { text: response, usedModel: api.name };
            } catch (error) {
                throw new Error(`${api.name} fails: ${error.message}`);
            }
        } else {
             throw new Error(`Requested model ${targetModel} not found`);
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
