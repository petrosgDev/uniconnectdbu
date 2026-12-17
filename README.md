# UniConnect DBU — Debre Birhan University Campus Event Platform

UniConnect DBU uses a **React + Vite** frontend in `presentation/` paired with a multi-module **Spring Boot 3** Clean Architecture backend (`domain/`, `infrastructure/`, `application/`) and SQL schema in `database/` (or the standalone Node server in `server.js`).

## Project Structure

```text
.
├── application/                # Spring Boot entry point, REST controllers & use-case services
│   ├── src/
│   ├── target/
│   └── pom.xml
├── database/
│   └── schema.sql              # PostgreSQL / H2 database DDL schema
├── domain/                     # Core JPA entities & repository interfaces
│   ├── src/
│   ├── target/
│   └── pom.xml
├── infrastructure/             # Environment, Neon DB, Clerk auth, UploadThing & web config
│   ├── src/
│   ├── target/
│   └── pom.xml
├── presentation/               # React + Vite frontend
│   ├── index.html
│   ├── public/
│   └── src/
├── .gitattributes
├── .gitignore
├── pom.xml                     # Root multi-module Maven POM
└── README.md
```

## Running Independently (Decoupled Presentation + Backend)

### 1. Presentation (React + Vite in `presentation/`)
Run the Vite dev server (proxies `/api` to `http://localhost:3000`, or pass `?api=local` to use a local Spring Boot backend on `http://localhost:8080/api`):

```bash
cd presentation
npm install
npm run dev
```

Or build the presentation app and run via the integrated Node server (`http://localhost:3000`):

```bash
npm run build
npm run dev
```

### 2. Backend (Multi-Module Maven Spring Boot API)
Requires **Java 17+** and **Apache Maven 3.9+**.

1. Copy `.env.example` to `.env` and fill in `DATABASE_URL` (Neon PostgreSQL), `UPLOADTHING_TOKEN`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, and `CLERK_SECRET_KEY`.
2. Build all modules and run the application:

```bash
mvn clean package -DskipTests
mvn -pl application spring-boot:run
```

API health check: `http://localhost:8080/api/health`.

## Member onboarding

Authenticated members can load and save onboarding progress through `GET /api/onboarding` and `PATCH /api/onboarding`. The API persists profile details, academic information, interests, event and post preferences, followed DBU organizations, notification preferences, and completion state with the account. Student and organizer fields are allowlisted by role; account role and organizer approval status remain server-managed.

The Spring Boot API stores onboarding data with the JPA user account and preference collections. The standalone Node server exposes the same onboarding routes using its existing in-memory account store; use the Spring Boot backend when data must survive a server restart.
