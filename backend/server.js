const express = require('express');
const cors = require('cors');
require('dotenv').config();
const connectDB = require('./config/db');

// Connect to MongoDB
connectDB();

const app = express();
const PORT = process.env.PORT;
if (!PORT) throw new Error("PORT environment variable must be set.");

const allowedOrigins = new Set([
  process.env.FRONTEND_URL ? process.env.FRONTEND_URL.replace(/\/$/, '') : undefined,
  'http://localhost:3002'
].filter(Boolean));

const allowedOriginPatterns = [
  /^https:\/\/devmind(?:-[a-z0-9-]+)?\.vercel\.app$/,
  /^https?:\/\/localhost:300[0-9]$/,
];

const isAllowedOrigin = (origin) => {
  if (!origin) return true;
  if (allowedOrigins.has(origin)) return true;
  return allowedOriginPatterns.some((pattern) => pattern.test(origin));
};

const corsOptions = {
  origin: (origin, callback) => {
    // Allow requests with no origin (e.g. curl, mobile apps, server-to-server traffic).
    if (isAllowedOrigin(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  optionsSuccessStatus: 204,
};

app.use(cors(corsOptions));
app.options(/.*/, cors(corsOptions));
app.use(express.json());

// Routes
const authRoutes = require('./routes/auth');
const chatsRoutes = require('./routes/chats');
const galleryRoutes = require('./routes/gallery');
const llmRoutes = require('./routes/llm');
const pixazoRoutes = require('./routes/pixazo');
const visionRoutes = require('./routes/vision');
const { checkLLMHealth } = require('./utils/llm-api');

app.use('/api/auth', authRoutes);
app.use('/api/chats', chatsRoutes);
app.use('/api/gallery', galleryRoutes);
app.use('/api/llm', llmRoutes);
app.use('/api/pixazo', pixazoRoutes);
app.use('/api/vision', visionRoutes);

app.get('/api/health', async (req, res) => {
  try {
    const health = await checkLLMHealth();
    res.status(health.status === 'ok' ? 200 : 503).json(health);
  } catch (error) {
    res.status(503).json({
      status: 'error',
      api: 'llm-fallback',
      message: error.message,
    });
  }
});

app.get('/', (req, res) => {
  res.send('DevMind API is running');
});

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});

module.exports = app;
