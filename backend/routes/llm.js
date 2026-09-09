const express = require('express');
const router = express.Router();
const { generateLLMResponse, checkLLMHealth } = require('../utils/llm-api');

// GET /api/llm/health
router.get('/health', async (req, res) => {
    try {
        const health = await checkLLMHealth();
        res.status(health.status === "ok" ? 200 : 503).json(health);
    } catch (error) {
        console.error('[LLM Health Error]:', error.message);
        res.status(503).json({
            status: "error",
            api: "llm-fallback",
            message: error.message
        });
    }
});

// POST /api/llm/generate
router.post('/generate', async (req, res) => {
    try {
        const { prompt, targetModel } = req.body;
        
        if (!prompt) {
            return res.status(400).json({ error: 'Prompt is required' });
        }

        const result = await generateLLMResponse(prompt, targetModel || 'auto');
        
        res.status(200).json({ 
            response: result.text,
            usedModel: result.usedModel
        });

    } catch (error) {
        console.error('[LLM API Error]:', error.message);
        res.status(500).json({ error: error.message });
    }
});

// POST /api/llm/classify-intent
router.post('/classify-intent', async (req, res) => {
    try {
        const { prompt } = req.body;
        
        if (!prompt) {
            return res.status(400).json({ error: 'Prompt is required' });
        }

        const systemPrompt = `You are a helpful intent classifier for an AI assistant. You must classify the user's prompt into exactly ONE of the following categories:
- IMAGE_GEN: The user explicitly wants to create, generate, draw, or render a picture, image, poster, or mockup.
- IMAGE_GEN: The user explicitly wants to create, generate, draw, or render a new picture, image, poster, or mockup.
- IMAGE_ANALYSIS: The user is asking about, explaining, or analyzing an attached image or screenshot.
- DOC_ANALYSIS: The user wants to summarize, extract data from, or ask questions about an attached document or code file.
- WEB_SEARCH: The user wants to search the web, look up current information, or get the latest news on a topic.
- GENERAL_CHAT: Everything else (e.g., coding help, general questions, casual chat).

Respond with ONLY a JSON object containing the "intent" field. Do not include any other text or markdown formatting.
Example: {"intent": "IMAGE_GEN"}`;

        const result = await generateLLMResponse(prompt, 'auto', {
            systemPrompt: systemPrompt,
            maxTokens: 50
        });

        let intent = "GENERAL_CHAT";
        try {
            const cleanedText = result.text.replace(/```json/gi, '').replace(/```/gi, '').trim();
            const parsed = JSON.parse(cleanedText);
            if (parsed && parsed.intent) {
                intent = parsed.intent;
            }
        } catch (e) {
            console.error('[Intent Parse Error]:', e.message, 'Raw response:', result.text);
        }
        
        res.status(200).json({ intent });

    } catch (error) {
        console.error('[LLM Intent API Error]:', error.message);
        // Fallback to general chat if it fails
        res.status(200).json({ intent: "GENERAL_CHAT" });
    }
});

module.exports = router;
