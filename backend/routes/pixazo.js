const express = require('express');
const https = require('https');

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

    const data = await callPixazo(PIXAZO_FLUX_SCHNELL_URL, buildFluxSchnellBody(req.body || {}));
    res.json({
      provider: 'pixazo',
      model: 'flux-schnell',
      imageUrl: typeof data.output === 'string' ? data.output : undefined,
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
