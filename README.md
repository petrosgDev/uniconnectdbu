# EventHub DBU — Debre Birhan University Campus Event Platform

EventHub DBU uses a **React** frontend (built with **Vite** and **React Router**) in `frontend/` paired with an optional **Spring Boot 3** REST API in `backend/` (or the standalone Node server in `server.js`).

## Project Structure

```text
.
├── frontend/                   # React + Vite frontend
│   ├── index.html              # SPA entry HTML
│   ├── public/                 # Static campus imagery & env.js
│   └── src/
│       ├── config/             # Route definitions
│       ├── context/            # Theme & EventHub application state contexts
│       ├── data/               # Campus reference & sample demo data
│       ├── services/           # REST API client, localStorage fallback & Clerk auth
│       ├── styles/             # CSS design system (styles.css)
│       ├── components/         # Reusable layout, event, ticket, organizer & admin components
│       └── pages/              # Home, Explore, Event Details, Auth, Student, Tickets, Certificates, Organizer, Create Event, QR Scanner & Admin pages
└── backend/                    # Spring Boot 3 (Java 17 + JPA + H2/PostgreSQL) REST API
```

## Running Independently (Decoupled Frontend + Backend)

### 1. Frontend (React + Vite in `frontend/`)
Run the Vite dev server (proxies `/api` to `http://localhost:3000`, or pass `?api=local` to use a local Spring Boot backend on `http://localhost:8080/api`):

```bash
cd frontend
npm install
npm run dev
```

Or build the frontend and run via the integrated Node server (`http://localhost:3000`):

```bash
npm run build
npm run dev
```

### 2. Backend (Spring Boot REST API in `backend/`)
Requires **Java 17+** and **Apache Maven 3.9+**.

1. Copy `.env.example` to `.env` and fill in `DATABASE_URL` (Neon PostgreSQL), `UPLOADTHING_TOKEN`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, and `CLERK_SECRET_KEY`.
2. Start the standalone API server:

```bash
cd backend
mvn spring-boot:run
```

API health check: `http://localhost:8080/api/health`.

## Deployment

### Backend on Render (`https://eventhubdbu.onrender.com`)
- Deploy via root [Dockerfile](Dockerfile) or [backend/Dockerfile](backend/Dockerfile) (if setting Render **Root Directory** to `backend`).
- Set `DATABASE_URL`, `UPLOADTHING_TOKEN`, `CLERK_PUBLISHABLE_KEY`, and `CLERK_SECRET_KEY` in Render Environment Variables. Health check path: `/api/health`.

### Frontend on Vercel (`frontend/`)
- Set **Framework Preset** to `Vite` and **Output Directory** to `frontend/dist` (or deploy directly via [vercel.json](vercel.json)).
- All API calls and Clerk auth config requests automatically route to `https://eventhubdbu.onrender.com/api` unless `BACKEND_API_URL` is configured.

