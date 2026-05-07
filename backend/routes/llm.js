const express = require('express');
const router = express.Router();
const { generateLLMResponse } = require('../utils/llm-api');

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
