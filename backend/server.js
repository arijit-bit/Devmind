const express = require('express');
const cors = require('cors');
require('dotenv').config();
const connectDB = require('./config/db');

// Connect to MongoDB
connectDB();

const app = express();
const PORT = process.env.PORT;
if (!PORT) throw new Error("PORT environment variable must be set.");

const allowedOrigins = [
  process.env.FRONTEND_URL || 'http://localhost:3002',
  'http://localhost:3002',
  'https://devmind-omega.vercel.app',
];
app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (e.g. mobile apps, curl)
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
}));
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
