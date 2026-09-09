const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const { analyzeImageVLM } = require('../utils/llm-api');
const { prepareAttachmentForLLM } = require('../utils/file-helpers');

router.use(authMiddleware);

// POST /api/vision/analyze
router.post('/analyze', async (req, res) => {
    try {
        const { prompt, attachments } = req.body;
        
        if (!attachments || attachments.length === 0) {
            return res.status(400).json({ error: 'Attachments are required for vision analysis' });
        }

        const analysisPrompt = prompt || "Describe this image in extreme detail, identifying key subjects, text, objects, and overall context so that a text-based AI can fully understand what is in the picture.";

        let parsedAttachments = [];
        try {
            parsedAttachments = await Promise.all(
                attachments.map(att => prepareAttachmentForLLM(att))
            );
        } catch (err) {
            console.error('[Vision Attachment Error]:', err.message);
            return res.status(400).json({ error: 'Failed to process image attachments.' });
        }

        // Call the 3-tier fallback (Gemini -> OpenRouter -> NVIDIA)
        const result = await analyzeImageVLM(analysisPrompt, parsedAttachments);
        
        res.status(200).json({ 
            imageAnalysis: result.text,
            usedModel: result.usedModel
        });

    } catch (error) {
        console.error('[Vision API Error]:', error.message);
        res.status(500).json({ error: 'Failed to analyze image: ' + error.message });
    }
});

module.exports = router;
