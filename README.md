# DevMind FS Project

DevMind is a full-stack AI-assisted developer platform with:

- A Next.js frontend (chat UI + multi-agent analyzer)
- An Express backend (auth + persistent chat history)
- MongoDB storage via Mongoose
- Multi-provider AI integration with automatic fallback

## Monorepo Structure

```text
Devmind_fs_project/
	backend/   # Express API, auth, MongoDB persistence
	frontend/  # Next.js App Router UI and AI endpoints
```

## Tech Stack

- Frontend: Next.js 16, React 19, TypeScript, Tailwind CSS, shadcn/ui
- Backend: Node.js, Express 5, JWT auth, bcrypt
- Database: MongoDB (Mongoose)
- AI: OpenRouter, Gemini, Bedrock, and Groq

## Features

- User registration and login (JWT-based auth)
- Persistent chat sessions and messages per user
- Grounded web answers using Tavily search, cleaned Markdown context, and linked sources
- Chat endpoint integrated with AI response generation
- Multi-agent code analysis page with 4 parallel agents:
	- Complexity Analyst
	- Security Auditor
	- Refactor Advisor
	- Documentation Generator
- Frontend health-check endpoint for AI API connectivity

## Prerequisites

- Node.js 18+
- npm 9+

## Installation

Install dependencies for both apps:

```bash
cd backend
npm install

cd ../frontend
npm install
```

## Environment Variables



Create `backend/.env`:

```env
PORT=3001
JWT_SECRET=replace_with_a_strong_secret
MONGO_URI=your_mongodb_connection_string
GEMINI_API_KEY=your_gemini_api_key
GROQ_API_KEY=your_groq_api_key
OPENROUTER_API_KEY=your_openrouter_api_key
OPENROUTER_MODEL=openai/gpt-5.6-luna
BEDROCK_API_KEY=your_bedrock_api_key
TAVILY_API_KEY=your_tavily_api_key
TAVILY_FALLBACK_API_KEY=your_fallback_tavily_api_key
```

Notes:

- `PORT` is required. Backend will exit if missing.
- `JWT_SECRET` is required. Backend will exit if missing.
- `MONGO_URI` is required for authentication and chat persistence.
- Configure at least one supported AI provider key for message generation.
- `OPENROUTER_MODEL` is optional and defaults to `openai/gpt-5.6-luna`; set it to another OpenRouter model ID to control quality and cost.


Notes:

- These values are used by Next.js API routes under `frontend/app/api/*`.
- If not provided, defaults are used from `frontend/lib/config.ts`.

## Run Locally

Open two terminals.

### Terminal 1: Backend

```bash
cd backend
npm run dev
```

Backend runs on `http://localhost:3001`.

### Terminal 2: Frontend

```bash
cd frontend
npm run dev
```

Frontend runs on `http://localhost:3002`.

## Available Scripts

### Backend (`backend/package.json`)

- `npm run dev` - Run Express server with nodemon
- `npm start` - Run Express server with node

### Frontend (`frontend/package.json`)

- `npm run dev` - Run Next.js dev server on port 3002
- `npm run build` - Build production bundle
- `npm run start` - Start production server
- `npm run lint` - Run ESLint

## API Overview

### Backend API (Express)

Base URL: `http://localhost:3001/api`

- `POST /auth/register` - Register user
- `POST /auth/login` - Login user
- `GET /chats` - Get current user chats (auth required)
- `POST /chats` - Create chat (auth required)
- `GET /chats/:id/messages` - Get chat messages (auth required)
- `POST /chats/:id/messages` - Add user message + generate AI reply (auth required); pass `webSearch: true` to ground the reply in live Tavily results

Auth header format:

```http
Authorization: Bearer <jwt_token>
```

### Frontend API Routes (Next.js)

- `POST /api/chat` - Streaming chat response orchestration
- `POST /api/agents` - Parallel multi-agent analysis
- `GET /api/health` - AI provider health check
- `GET /api/llm/health` - Backend LLM provider health check

## Database

The backend stores application data in MongoDB via Mongoose.

Collections used by the app include:

- `users`
- `chats`
- `messages`

## Typical Dev Flow

1. Start backend on port 3001
2. Start frontend on port 3002
3. Register or login from the frontend
4. Create chat sessions and exchange messages
5. Use Agents page to run parallel code analysis

## Troubleshooting

- Backend crashes on startup:
	- Ensure `backend/.env` contains valid `PORT`, `JWT_SECRET`, and `MONGO_URI`.
- Chat requests fail with auth errors:
	- Ensure token is present in browser localStorage and being sent in `Authorization` header.
- AI responses fail:
	- Verify at least one configured AI provider key is valid and its service is reachable.
- Port conflict:
	- Change backend `PORT` or update `frontend/lib/api.ts` base URL accordingly.


