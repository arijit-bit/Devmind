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

module.exports = router;
