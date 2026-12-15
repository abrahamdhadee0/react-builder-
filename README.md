# react-builder-

A distributed, Lovable-style AI app builder: Spring Boot microservices plus a React frontend.

| Path | What it is |
| --- | --- |
| `api-gateway` | Spring Cloud Gateway: JWT check, CORS, routing |
| `account-service` | Signup/login (JWT), subscriptions, Stripe billing |
| `workspace-service` | Projects, members, files (MinIO), preview runners (Kubernetes) |
| `intelligence-service` | LLM code generation, SSE chat stream, chat history |
| `config-service` / `discovery-service` | Spring Cloud Config / Eureka |
| `common-lib` | Shared DTOs and security |
| `k8s/` | Manifests (copy `k8s/.env.example` to `k8s/.env`; never commit it) |
| `frontend/` | React + TypeScript + Vite + Tailwind + Framer Motion UI |

## Frontend

```bash
cd frontend
cp .env.example .env     # optional
npm install
npm run dev              # http://localhost:5173, proxies /api -> api-gateway (default http://localhost:8080)
npm run build            # production bundle in frontend/dist
```

Backend contract used by the UI (all via the gateway, `Authorization: Bearer <jwt>`):
`POST /auth/login|signup`, `GET /me/subscription`, `GET|POST /projects`, `GET|PATCH|DELETE /projects/{id}`,
`POST /projects/{id}/deploy`, `GET /projects/{id}/files[/content]`, `/projects/{id}/members`,
`POST /chat/stream` (SSE), `GET /chat/projects/{id}`. The UI prefixes these with `/api`.

Set `GATEWAY_STRIP_API=true` in `frontend/.env` if your gateway routes have no `/api` prefix.
