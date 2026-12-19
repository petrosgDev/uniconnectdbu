# UniConnect DBU — Independent Spring Boot Backend

Self-contained multi-module **Spring Boot 3** (Java 17) Clean Architecture backend for UniConnect DBU. Ready to deploy directly from this folder (`backend/`) or pushed as its own repository.

## Structure

```text
backend/
├── application/        # Spring Boot entry point, REST controllers & use-case services
├── database/
│   └── schema.sql      # PostgreSQL / H2 DDL schema
├── domain/             # Core JPA entities & repository interfaces
├── infrastructure/     # Env config (Neon DB), Clerk auth, UploadThing, PDF/QR & CORS
│   └── src/main/resources/images/   # Bundled DBU crest & logo for PDF certificates
├── .dockerignore
├── .env.example
├── .gitignore
├── Dockerfile          # Multi-stage Maven + Eclipse Temurin 17 JRE Alpine build
├── pom.xml             # Multi-module Maven parent POM
├── Procfile            # PaaS start command (Railway / Heroku / Render)
└── render.yaml         # Standalone Render Blueprint
```

## Environment Variables

Copy `.env.example` to `.env` for local development (or set these in your hosting dashboard):

| Variable | Required | Description |
|---|---|---|
| `PORT` | No (default `8080`) | HTTP port (automatically provided by Render/Railway/Fly.io) |
| `DATABASE_URL` | For persistence | Neon PostgreSQL connection string (falls back to in-memory H2 if unset) |
| `CLERK_PUBLISHABLE_KEY` | For auth | Clerk publishable key |
| `CLERK_SECRET_KEY` | For auth | Clerk secret key |
| `UPLOADTHING_TOKEN` | For uploads | UploadThing v7 API token |

## Local Development

Requires **Java 17+** and **Apache Maven 3.9+**.

```bash
cd backend
mvn clean package -DskipTests
mvn -pl application spring-boot:run
```

Health check: `http://localhost:8080/api/health`

## Deploy Independently

### Render (Docker)
- **From this monorepo:** Set **Root Directory** to `backend`, **Runtime** to `Docker`, **Health Check Path** to `/api/health`, and add the env vars above.
- **Or use the Blueprint:** Root `render.yaml` already sets `rootDir: backend`.
- **As a standalone repo:** Push the contents of `backend/` to its own repo and deploy directly with `backend/render.yaml`.

### Railway / Fly.io / Any Docker Host
Build and run from `backend/`:

```bash
docker build -t uniconnect-backend ./backend
docker run -p 8080:8080 --env-file ./backend/.env uniconnect-backend
```

On Railway, set **Root Directory** to `backend` — it will detect `Dockerfile` automatically.

