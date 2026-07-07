# DevMind API Monitor Report

Checked on: 2026-07-06

## Summary

Backend, MongoDB-backed auth/chat APIs, frontend API routes, and the main LLM fallback route are working locally when network access is available. One configured LLM provider is not working: GitHub Models rejects the configured token/model with `403 no_access`. Supabase Storage is not working because the configured Supabase hostname does not resolve.

## External Services

| Service | Used by | Status | Result |
| --- | --- | --- | --- |
| MongoDB Atlas | Backend auth/chat persistence | Working | Backend connected to `dev-mind-backend.lg9almy.mongodb.net`; full register/login/chat/message flow passed and test user was cleaned up. |
| Groq | Backend LLM fallback | Working | Direct provider call returned HTTP 200. |
| OpenRouter | Backend LLM fallback | Working | Direct provider call returned HTTP 200. Backend `/api/llm/generate` used `openrouter` successfully. |
| Gemini | Backend LLM fallback | Working | Direct Gemini `gemini-2.5-flash` call returned text. |
| Bedrock | Backend LLM fallback | Working | Direct configured Bedrock endpoint returned HTTP 200. |
| GitHub Models | Backend LLM fallback | Not working | Direct call returned HTTP 403: `No access to model: openai/gpt-4o-mini`. |
| Supabase Storage | Agent project state in bucket `projects` | Not working | Configured host `vspatldmspruodrsdcsa.supabase.co` failed DNS lookup: `ENOTFOUND`. Upload/download/remove could not run. |

## Backend API Routes

Backend server: `http://localhost:3001`

| Endpoint | Status | Notes |
| --- | --- | --- |
| `GET /` | Working | Returned HTTP 200: `DevMind API is running`. |
| `POST /api/auth/register` | Working | Returned HTTP 201 in end-to-end test. |
| `POST /api/auth/login` | Working | Returned HTTP 200 in end-to-end test. |
| `PUT /api/auth/user` | Working | Returned HTTP 200 in end-to-end test. |
| `GET /api/chats` | Working | Returned HTTP 200 with valid JWT. Returns expected HTTP 401 without JWT. |
| `POST /api/chats` | Working | Returned HTTP 201 in end-to-end test. |
| `POST /api/chats/:id/messages` | Working | Returned HTTP 201 using `skipAI: true` to test persistence without extra LLM cost. |
| `GET /api/chats/:id/messages` | Working | Returned HTTP 200 in end-to-end test. |
| `PATCH /api/chats/:id` | Working | Returned HTTP 200 in end-to-end test. |
| `DELETE /api/chats/:id` | Working | Returned HTTP 200 and removed test chat/messages. |
| `POST /api/llm/generate` | Working with fallback | `targetModel=auto` returned HTTP 200 using `openrouter`. `targetModel=github` still returned HTTP 200 because the app fell back to `openrouter` after GitHub failed. |

## Frontend API Routes

Frontend server: `http://localhost:3002`

| Endpoint | Status | Notes |
| --- | --- | --- |
| `POST /api/chat` | Working | Returned HTTP 200 with streamed response text. |
| `GET /api/health` | Working | Returned HTTP 200: `{"status":"ok","api":"llm-fallback"}`. |
| `POST /api/agent-turn` | Working | Returned HTTP 200: `{"rawText":"Ok"}`. |
| `POST /api/agents` | Working | All four agents returned `success`: complexity, security, refactor, docs. |
| `POST /api/shell/write-vfs` | Working in dev | Returned HTTP 200 and wrote temporary VFS files. |
| `POST /api/shell` | Working in dev | Ran harmless `node -v` command and returned SSE output. |
| `DELETE /api/shell` | Reachable in dev | Returned expected HTTP 404 for fake PID `999999`; this confirms the route is responding. |

## Issues To Fix

1. GitHub Models is configured but not usable with the current token/model. Fix by granting the token access to `openai/gpt-4o-mini`, changing to an accessible GitHub Models model, or removing GitHub from the fallback order.
2. Supabase URL in `frontend/.env.local` does not resolve. Verify the project ref in `NEXT_PUBLIC_SUPABASE_URL`; after DNS works, retest the `projects` storage bucket permissions.
3. `frontend/.env.example` has invalid placeholder values (`NEXT_PUBLIC_BACKEND_URL=localhost3001` and `NEXT_PUBLIC_SUPABASE_URL={GCP_API_KEY}`), which can mislead deployments.
4. The backend requires network access at startup for MongoDB Atlas. Without network access, it starts briefly and then exits after Mongo DNS timeout.

## Follow-up Diagnostics

### GitHub Models

- `GITHUB_TOKEN` is present and valid for the GitHub REST API.
- The token can read the GitHub Models catalog.
- The configured model `openai/gpt-4o-mini` exists in the catalog.
- Inference still fails with HTTP 403 `no_access`.
- The same token also received HTTP 403 `no_access` for other tested catalog models: `openai/gpt-4.1`, `openai/gpt-4.1-mini`, `openai/gpt-4.1-nano`, `mistral-ai/codestral-2501`, `meta/llama-3.2-11b-vision-instruct`, and `deepseek/deepseek-r1`.

Conclusion: this is not a code URL typo and not a missing token. The GitHub account/token currently does not have GitHub Models inference access.

Code-side mitigation applied:

- `backend/utils/llm-api.js` now reads the GitHub model from `GITHUB_MODELS_MODEL`, defaulting to `openai/gpt-4o-mini`.
- The automatic fallback order now starts with working providers before GitHub: OpenRouter, Gemini, Bedrock, Groq, then GitHub.
- Verified after the change: `targetModel=auto` uses `openrouter` successfully; `targetModel=github` still receives GitHub 403 but falls back to `openrouter`.

Remaining external action: grant the GitHub token/account inference access to GitHub Models, then set `GITHUB_MODELS_MODEL` to the model you want to use.

### Supabase

- `NEXT_PUBLIC_SUPABASE_URL` is set to `https://vspatldmspruodrsdcsa.supabase.co`.
- The configured host fails DNS lookup with `ENOTFOUND`.
- General Supabase hosts resolve from the same machine: `supabase.co` and `api.supabase.com`.
- Because DNS fails first, the project never reaches the stage where the publishable key or `projects` storage bucket permissions can be verified.

Conclusion: the configured Supabase project host is invalid, deleted, paused without an active API host, or otherwise not provisioned in DNS. Fix the project URL first, then retest Storage.
