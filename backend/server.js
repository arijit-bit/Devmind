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
  process.env.FRONTEND_URL || 'http://localhost:3002',
  'http://localhost:3002',
  'https://devmind-omega.vercel.app',
]);

const allowedOriginPatterns = [
  /^https:\/\/devmind(?:-[a-z0-9-]+)?\.vercel\.app$/,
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
const llmRoutes = require('./routes/llm');

app.use('/api/auth', authRoutes);
app.use('/api/chats', chatsRoutes);
app.use('/api/llm', llmRoutes);

app.get('/', (req, res) => {
  res.send('DevMind API is running');
});

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});

module.exports = app;
