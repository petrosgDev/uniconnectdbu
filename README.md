# UniConnect DBU — Debre Birhan University Campus Event Platform

UniConnect DBU is split into two independent folders:
- `frontend/` — **React + Vite** frontend (deployable to Vercel / Netlify)
- `backend/` — Self-contained multi-module **Spring Boot 3** (Java 17) Clean Architecture backend with `Dockerfile`, `render.yaml`, `Procfile`, and SQL schema (deployable to Render / Railway / Fly.io / Docker)

## Project Structure

```text
.
├── backend/                    # Independent Spring Boot 3 API (Root Directory for Render/Docker)
│   ├── application/            # Spring Boot entry point, REST controllers & use-case services
│   ├── database/               # PostgreSQL / H2 database DDL schema (schema.sql)
│   ├── domain/                 # Core JPA entities & repository interfaces
│   ├── infrastructure/         # Neon DB, Clerk auth, UploadThing, PDF/QR & CORS config
│   ├── .dockerignore
│   ├── .env.example
│   ├── .gitignore
│   ├── Dockerfile
│   ├── pom.xml                 # Multi-module Maven parent POM
│   ├── Procfile
│   ├── README.md
│   └── render.yaml
├── frontend/                   # React + Vite frontend
│   ├── index.html
│   ├── public/images/          # All consolidated frontend images
│   └── src/
├── .gitattributes
├── .gitignore
├── render.yaml                 # Monorepo Render Blueprint (rootDir: backend)
└── README.md
```

## Running Independently

### 1. Frontend (`frontend/`)
```bash
cd frontend
npm install
npm run dev
```

### 2. Backend (`backend/`)
Requires **Java 17+** and **Apache Maven 3.9+**.

1. Copy `backend/.env.example` to `backend/.env` and fill in `DATABASE_URL` (Neon PostgreSQL), `UPLOADTHING_TOKEN`, `CLERK_PUBLISHABLE_KEY`, and `CLERK_SECRET_KEY`.
2. Build and run:

```bash
cd backend
mvn clean package -DskipTests
mvn -pl application spring-boot:run
```

API health check: `http://localhost:8080/api/health`.

See [backend/README.md](backend/README.md) for deployment instructions (Render, Railway, Docker).

## Member onboarding

Authenticated members can load and save onboarding progress through `GET /api/onboarding` and `PATCH /api/onboarding`. The API persists profile details, academic information, interests, event and post preferences, followed DBU organizations, notification preferences, and completion state with the account. Student and organizer fields are allowlisted by role; account role and organizer approval status remain server-managed.

The Spring Boot API stores onboarding data with the JPA user account and preference collections. The standalone Node server exposes the same onboarding routes using its existing in-memory account store; use the Spring Boot backend when data must survive a server restart.
# uniconnectdbu
