const express = require('express');
const https = require('https');
const { generateLLMResponse } = require('../utils/llm-api');

const router = express.Router();

const PIXAZO_FLUX_SCHNELL_URL = 'https://gateway.pixazo.ai/flux-1-schnell/v1/getData';
const PIXAZO_STATUS_URL = 'https://gateway.pixazo.ai/flux-1-schnell/v1/checkStatus';
const REQUEST_TIMEOUT_MS = 90_000;

const getPixazoApiKey = () => {
  const apiKey = process.env.PIXAZO_API_KEY?.trim();
  if (!apiKey) {
    const error = new Error('PIXAZO_API_KEY environment variable is not configured');
    error.statusCode = 500;
    throw error;
  }
  return apiKey;
};

const readUpstreamJson = async (response) => {
  const text = await response.text();
  if (!text) return {};

  try {
    return JSON.parse(text);
  } catch {
    return { message: text };
  }
};

const normalizePositiveInt = (value, fallback, min, max) => {
  const number = Number(value ?? fallback);
  if (!Number.isInteger(number) || number < min || number > max) return fallback;
  return number;
};

const cleanPromptText = (value) => {
  if (typeof value !== 'string') return '';

  return value
    .trim()
    .replace(/^```(?:text|prompt)?/i, '')
    .replace(/```$/i, '')
    .replace(/^["'`]+|["'`]+$/g, '')
    .replace(/^(image\s+prompt|prompt|refined\s+prompt)\s*:\s*/i, '')
    .trim();
};

const buildPromptRefinementRequest = (userPrompt) => (
  `Rewrite the user's image request into one polished prompt for an image generation model.

Rules:
- Return only the final image prompt.
- Do not include labels, quotes, markdown, explanations, or extra alternatives.
- Preserve the user's subject and intent.
- Add concise visual detail for composition, lighting, material, camera style, and background.
- Make the result photorealistic when the user asks for a photo.

User request: ${userPrompt}`
);

const refineImagePrompt = async (userPrompt, targetModel) => {
  const fallbackPrompt = cleanPromptText(userPrompt);

  try {
    const result = await generateLLMResponse(
      buildPromptRefinementRequest(fallbackPrompt),
      targetModel || 'auto'
    );
    const refinedPrompt = cleanPromptText(result.text);

    if (!refinedPrompt) {
      throw new Error('Prompt refinement returned an empty response');
    }

    return {
      prompt: refinedPrompt.slice(0, 2000),
      usedModel: result.usedModel,
      refined: true,
    };
  } catch (error) {
    console.error('[Image Prompt Refinement Error]:', error.message);
    return {
      prompt: fallbackPrompt,
      usedModel: 'fallback',
      refined: false,
      warning: error.message,
    };
  }
};

const extractImageUrl = (data) => {
  if (typeof data?.output === 'string') return data.output;
  if (Array.isArray(data?.output) && typeof data.output[0] === 'string') return data.output[0];
  if (typeof data?.imageUrl === 'string') return data.imageUrl;
  if (Array.isArray(data?.images) && typeof data.images[0] === 'string') return data.images[0];
  return undefined;
};

const buildImageCaption = (userPrompt) => {
  const cleaned = cleanPromptText(userPrompt)
    .replace(/^(create|generate|make|draw)\s+(an?\s+)?/i, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return 'Here is your generated image.';

  const sentence = cleaned.endsWith('.') ? cleaned.slice(0, -1) : cleaned;
  return `Here is your image: ${sentence}.`;
};

const buildFluxSchnellBody = (body) => {
  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
  if (!prompt) {
    const error = new Error('Prompt is required');
    error.statusCode = 400;
    throw error;
  }

  if (prompt.length > 2000) {
    const error = new Error('Prompt must be 2000 characters or fewer');
    error.statusCode = 400;
    throw error;
  }

  const payload = {
    prompt,
    num_steps: normalizePositiveInt(body.num_steps, 4, 1, 8),
    height: normalizePositiveInt(body.height, 512, 256, 1024),
    width: normalizePositiveInt(body.width, 512, 256, 1024),
  };

  if (body.seed !== undefined) {
    payload.seed = normalizePositiveInt(body.seed, 0, 0, Number.MAX_SAFE_INTEGER);
  }

  return payload;
};

const callPixazo = async (url, body) => {
  const apiKey = getPixazoApiKey();
  const payload = JSON.stringify(body);
  const parsedUrl = new URL(url);

  const data = await new Promise((resolve, reject) => {
    const headers = {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-cache',
      'Ocp-Apim-Subscription-Key': apiKey,
      'Content-Length': Buffer.byteLength(payload),
    };

    if (url === PIXAZO_STATUS_URL) {
      // Some Pixazo status examples use X-Secret-Key.
      headers['X-Secret-Key'] = apiKey;
    }

    const request = https.request({
      hostname: parsedUrl.hostname,
      path: `${parsedUrl.pathname}${parsedUrl.search}`,
      method: 'POST',
      timeout: REQUEST_TIMEOUT_MS,
      headers,
    }, (response) => {
      let responseText = '';
      response.on('data', (chunk) => {
        responseText += chunk;
      });
      response.on('end', () => {
        resolve({
          ok: response.statusCode >= 200 && response.statusCode < 300,
          status: response.statusCode,
          text: async () => responseText,
        });
      });
    });

    request.on('timeout', () => {
      request.destroy(new Error('Pixazo request timed out'));
    });
    request.on('error', reject);
    request.write(payload);
    request.end();
  });

  const responseBody = await readUpstreamJson(data);
  if (!data.ok) {
    const error = new Error(responseBody.message || responseBody.error || `Pixazo API returned ${data.status}`);
    error.statusCode = data.status;
    error.details = responseBody;
    throw error;
  }

  return responseBody;
};

const generateFluxSchnell = async (req, res) => {
  try {
    const model = req.body?.model || 'flux-schnell';
    if (model !== 'flux-schnell' && model !== 'flux-1-schnell') {
      return res.status(400).json({ error: 'Only flux-schnell is currently supported' });
    }

    const originalPrompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    const promptResult = await refineImagePrompt(originalPrompt, req.body?.targetModel || req.body?.selectedModel);
    const imageBody = buildFluxSchnellBody({
      ...(req.body || {}),
      prompt: promptResult.prompt,
    });
    const data = await callPixazo(PIXAZO_FLUX_SCHNELL_URL, imageBody);

    res.json({
      provider: 'pixazo',
      model: 'flux-schnell',
      imageUrl: extractImageUrl(data),
      prompt: promptResult.prompt,
      originalPrompt,
      promptRefined: promptResult.refined,
      promptModel: promptResult.usedModel,
      promptWarning: promptResult.warning,
      caption: buildImageCaption(originalPrompt),
      data,
    });
  } catch (error) {
    const statusCode = error.statusCode || (error.message === 'Pixazo request timed out' ? 504 : 500);
    res.status(statusCode).json({
      error: error.message,
      details: error.details,
    });
  }
};

router.post('/generate', generateFluxSchnell);
router.post('/flux-schnell', generateFluxSchnell);

router.post('/status', async (req, res) => {
  try {
    const requestId = typeof req.body?.requestId === 'string' ? req.body.requestId.trim() : '';
    if (!requestId) return res.status(400).json({ error: 'requestId is required' });

    const data = await callPixazo(PIXAZO_STATUS_URL, { requestId });
    res.json({ provider: 'pixazo', model: 'flux-schnell', data });
  } catch (error) {
    const statusCode = error.statusCode || (error.message === 'Pixazo request timed out' ? 504 : 500);
    res.status(statusCode).json({
      error: error.message,
      details: error.details,
    });
  }
});

module.exports = router;
