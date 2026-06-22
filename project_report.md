# DevMind Project Report

## Executive Summary
DevMind is a comprehensive, full-stack AI-assisted developer platform designed to provide intelligent coding assistance, multi-agent code analysis, and interactive chat capabilities. 

## Architecture & Technology Stack
The project is structured as a monorepo consisting of a modern Next.js frontend and an Express-based Node.js backend, communicating via RESTful APIs.

### Frontend
* **Framework:** Next.js 16 (App Router), React 19
* **Language:** TypeScript
* **Styling & UI:** Tailwind CSS, shadcn/ui components
* **Key Endpoints:** 
  * `/api/chat` (Streaming chat responses)
  * `/api/agents` (Parallel multi-agent analysis)
  * `/api/health` (AI provider health check)
* **Local Development Port:** 3002

### Backend
* **Environment:** Node.js, Express 5
* **Authentication:** JWT (JSON Web Tokens), bcrypt for password hashing
* **Database:** MongoDB (using Mongoose) with collections for `users`, `chats`, and `messages`
* **Local Development Port:** 3001

### External Integrations
* **AI Providers:** GitHub Models (GPT-4o Mini), OpenRouter, Gemini, Bedrock, and Groq, coordinated through an automatic fallback service for chat and multi-agent analysis.

## Core Features
1. **Secure Authentication:** Complete user registration and login flows utilizing JWT-based auth.
2. **AI Chat Interface:** Persistent chat sessions allowing users to interact with an AI coding assistant. Chat history is stored per user in the MongoDB database.
3. **Multi-Agent Code Analysis:** A specialized parallel processing feature that runs code through 4 distinct AI agents simultaneously:
   * **Complexity Analyst:** Evaluates code complexity and performance.
   * **Security Auditor:** Scans for potential vulnerabilities.
   * **Refactor Advisor:** Suggests structural improvements and best practices.
   * **Documentation Generator:** Automatically generates code documentation.

## Development & Deployment Overview
The development workflow requires running both the frontend and backend servers concurrently. The backend handles data persistence via MongoDB and user authentication, while the frontend handles the UI presentation and orchestrates streaming responses from the AI API. Environment configurations (`.env`) are critical for defining ports, MongoDB URI, secret keys, and AI API URLs to ensure system stability.
