const buildOpenAIMessages = (prompt, options = {}) => {
    const hasInlineData = options.parsedAttachments?.some(a => a.inlineData);

    if (hasInlineData && options.useVisionFormat !== false) {
        let contentArray = [{ type: "text", text: prompt }];
        
        options.parsedAttachments.forEach(att => {
            if (att.inlineData) {
                const dataUrl = `data:${att.inlineData.mimeType};base64,${att.inlineData.data}`;
                contentArray.push({
                    type: "image_url",
                    image_url: { url: dataUrl }
                });
            } else if (att.text) {
                contentArray[0].text += `\n\n--- Attachment: ${att.originalAttachment?.name || 'File'} ---\n${att.text}\n--- End Attachment ---\n\n`;
            }
        });

        return [
            ...(options.systemPrompt ? [{ role: "system", content: options.systemPrompt }] : []),
            { role: "user", content: contentArray }
        ];
    }

    let finalPrompt = prompt;
    if (options.parsedAttachments && options.parsedAttachments.length > 0) {
        let textAttachments = options.parsedAttachments
            .filter(a => a.text)
            .map(a => `\n\n--- Attachment: ${a.originalAttachment?.name || 'File'} ---\n${a.text}\n--- End Attachment ---\n\n`)
            .join('');
        
        let binaryAttachments = options.parsedAttachments.filter(a => a.inlineData).length;
        if (binaryAttachments > 0) {
             textAttachments += `\n[System note: ${binaryAttachments} image/binary file(s) were attached but could not be fully read by this specific text-only model fallback.]\n`;
        }

        finalPrompt = textAttachments + finalPrompt;
    }

    return [
        ...(options.systemPrompt ? [{ role: "system", content: options.systemPrompt }] : []),
        { role: "user", content: finalPrompt }
    ];
};

const callGroq = async (prompt, options = {}) => {
    const model = process.env.GROQ_MODEL?.trim() || "groq/compound-mini";
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${process.env.GROQ_API_KEY}`
        },
        body: JSON.stringify({
            model,
            messages: buildOpenAIMessages(prompt, options),
            max_tokens: options.maxTokens || 2048
        })
    });
    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Groq API returned ${response.status}${errorText ? `: ${errorText}` : ""}`);
    }
    const data = await response.json();
    return data.choices[0].message.content;
};

const callOpenRouter = async (prompt, options = {}) => {
    const model = process.env.OPENROUTER_MODEL?.trim() || "openai/gpt-5.6-luna";
    const maxTokens = options.maxTokens || 4096;
    const reasoningEffort = options.reasoningEffort || (maxTokens < 1025 ? "none" : "low");
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${process.env.OPENROUTER_API_KEY}`
        },
        body: JSON.stringify({
            model,
            messages: buildOpenAIMessages(prompt, options),
            max_tokens: maxTokens,
            reasoning: {
                effort: reasoningEffort,
                exclude: true
            }
        })
    });
    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`OpenRouter API returned ${response.status}${errorText ? `: ${errorText}` : ""}`);
    }
    const data = await response.json();
    const choice = data.choices?.[0];
    if (!choice?.message?.content) throw new Error("Empty OpenRouter response");
    if (choice.finish_reason === "length") {
        console.warn(`[OpenRouter] Response reached the output limit (${maxTokens} tokens).`);
    }
    return choice.message.content;
};

const callGemini = async (prompt, options = {}) => {
    // Assuming you have @google/genai installed in backend since it was in chats.js
    const { GoogleGenAI } = require("@google/genai");
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    let contents = prompt;
    if (options.parsedAttachments && options.parsedAttachments.length > 0) {
        const parts = [];
        options.parsedAttachments.forEach(att => {
            if (att.inlineData) {
                parts.push({ inlineData: att.inlineData });
            } else if (att.text) {
                parts.push(`\n\n--- Attachment: ${att.originalAttachment?.name || 'File'} ---\n${att.text}\n--- End Attachment ---\n\n`);
            }
        });
        parts.push(prompt);
        contents = parts;
    }

    const request = {
        model: "gemini-2.5-flash",
        contents: prompt,
        contents: contents,
    };

    if (options.systemPrompt || (options.maxTokens && options.maxTokens >= 32)) {
        request.config = {};
        if (options.systemPrompt) request.config.systemInstruction = options.systemPrompt;
        if (options.maxTokens && options.maxTokens >= 32) {
            request.config.maxOutputTokens = options.maxTokens;
        }
    }

    const geminiResult = await ai.models.generateContent(request);
    if (!geminiResult.text) throw new Error("Empty Gemini response");
    return geminiResult.text;
};

const callBedrock = async (prompt, options = {}) => {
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
            ...(options.systemPrompt ? { system: [{ text: options.systemPrompt }] } : {}),
            messages: [
                {
                    role: "user",
                    content: [{ text: prompt }]
                }
            ],
            inferenceConfig: {
                maxTokens: options.maxTokens || 4096
            }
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

const callNvidia = async (prompt, options = {}) => {
    const apiKey = process.env.NVIDIA_API_KEY?.trim();
    if (!apiKey) {
        throw new Error("NVIDIA_API_KEY environment variable is not configured");
    }
    const model = process.env.NVIDIA_MODEL?.trim() || "meta/llama-3.2-11b-vision-instruct";

    const response = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${apiKey}`
        },
        body: JSON.stringify({
            model,
            messages: buildOpenAIMessages(prompt, options),
            max_tokens: options.maxTokens || 4096
        })
    });
    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`NVIDIA API returned ${response.status}${errorText ? `: ${errorText}` : ""}`);
    }
    const data = await response.json();
    const text = data?.choices?.[0]?.message?.content;
    if (!text) throw new Error("Empty NVIDIA response");
    return text;
};

const apis = [
    { name: "openrouter", fn: callOpenRouter, envVars: ["OPENROUTER_API_KEY"] },
    { name: "gemini", fn: callGemini, envVars: ["GEMINI_API_KEY"] },
    { name: "bedrock", fn: callBedrock, envVars: ["BEDROCK_API_KEY"] },
    { name: "groq", fn: callGroq, envVars: ["GROQ_API_KEY"] },
    { name: "nvidia", fn: callNvidia, envVars: ["NVIDIA_API_KEY"] }
];

let currentApiIndex = 0;

/**
 * Unified LLM generation function with fallback logic.
 * @param {string} prompt 
 * @param {string} targetModel - e.g. 'auto', 'groq', 'gemini'
 * @param {{systemPrompt?: string, maxTokens?: number, reasoningEffort?: string}} options
 * @returns {Promise<{text: string, usedModel: string}>}
 */
const generateLLMResponse = async (prompt, targetModel = 'auto', options = {}) => {
    let failureLog = [];

    // If the request contains image/binary attachments, force Gemini first
    // because it is the only multimodal model in our chain.
    const hasVisionAttachments = options.parsedAttachments?.some(a => a.inlineData);
    if (hasVisionAttachments) {
        console.log('[LLM Router] Vision attachments detected — routing to Gemini.');
        try {
            const response = await callGemini(prompt, options);
            return { text: response, usedModel: 'gemini' };
        } catch (error) {
            console.error('Gemini (vision) failed:', error.message);
            failureLog.push('gemini (vision) fails');
            // Fall through to standard routing below, text-only models will get a note
        }
    }

    // If a specific model is targeted, try only that model
    if (targetModel && targetModel !== 'auto') {
        const apiIndex = apis.findIndex(a => a.name === targetModel);
        const api = apis[apiIndex];
        if (api) {
            try {
                const response = await api.fn(prompt, options);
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
            const response = await api.fn(prompt, options);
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

const checkLLMHealth = async () => {
    const prompt = "Reply with only the word ok.";
    const startedAt = Date.now();

    const providers = await Promise.all(apis.map(async (api) => {
        const missingEnv = api.envVars.filter((envVar) => !process.env[envVar]?.trim());
        if (missingEnv.length) {
            return {
                name: api.name,
                status: "not_configured",
                latencyMs: 0,
                missingEnv,
            };
        }

        const providerStart = Date.now();
        try {
            await api.fn(prompt, { maxTokens: 16 });
            return {
                name: api.name,
                status: "ok",
                latencyMs: Date.now() - providerStart,
            };
        } catch (error) {
            return {
                name: api.name,
                status: "error",
                latencyMs: Date.now() - providerStart,
                message: error.message,
            };
        }
    }));

    const available = providers.filter((provider) => provider.status === "ok").length;
    const configured = providers.filter((provider) => provider.status !== "not_configured").length;

    return {
        status: available > 0 ? "ok" : "error",
        api: "llm-fallback",
        latencyMs: Date.now() - startedAt,
        summary: {
            available,
            configured,
            total: providers.length,
        },
        providers,
    };
};

/**
 * Specialized fallback chain just for processing images into text descriptions.
 * Order: Gemini -> OpenRouter -> NVIDIA
 */
const analyzeImageVLM = async (prompt, parsedAttachments) => {
    let failureLog = [];
    const options = { parsedAttachments, useVisionFormat: true, maxTokens: 1024 };

    // 1. Gemini
    try {
        console.log('[VLM] Trying Gemini...');
        const response = await callGemini(prompt, options);
        return { text: response, usedModel: 'gemini' };
    } catch (err) {
        console.error('[VLM] Gemini failed:', err.message);
        failureLog.push(`Gemini fails: ${err.message}`);
    }

    // 2. OpenRouter (assuming GPT-4o or similar handles vision)
    try {
        console.log('[VLM] Trying OpenRouter...');
        const response = await callOpenRouter(prompt, options);
        return { text: response, usedModel: 'openrouter' };
    } catch (err) {
        console.error('[VLM] OpenRouter failed:', err.message);
        failureLog.push(`OpenRouter fails: ${err.message}`);
    }

    // 3. NVIDIA (Llama 3.2 Vision)
    try {
        console.log('[VLM] Trying NVIDIA...');
        const response = await callNvidia(prompt, options);
        return { text: response, usedModel: 'nvidia' };
    } catch (err) {
        console.error('[VLM] NVIDIA failed:', err.message);
        failureLog.push(`NVIDIA fails: ${err.message}`);
    }

    throw new Error(`All VLM providers failed to analyze the image:\n${failureLog.join('\n')}`);
};

module.exports = {
    generateLLMResponse,
    checkLLMHealth,
    analyzeImageVLM
};
