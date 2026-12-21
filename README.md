# UniConnect DBU — Debre Birhan University Campus Event Platform

Multi-module **Spring Boot 3** (Java 17+) Clean Architecture project with a UI-only `presentation` module (`presentation/src/main/frontend/`) integrated with backend `domain`, `application`, and `infrastructure` systems.

See [ARCHITECTURE.md](ARCHITECTURE.md) for the complete module breakdown, database schema overview, and detailed business logic documentation.

## Clean Architecture Structure

```text
.
├── domain/                 # Core entities, domain exceptions, and repository ports
├── application/            # Use-case services, outbound ports, and REST API controllers (/api/**)
├── infrastructure/         # Repository adapters, external integrations, DB config/seeder, and Spring Boot runner
├── presentation/           # UI-only layer: React + Vite SPA (src/main/frontend) and UI route forwarding
├── database/
│   └── schema.sql          # MySQL 8+ DDL schema
├── .gitattributes
├── .gitignore
├── Dockerfile
├── pom.xml                 # Multi-module Maven parent POM
├── Procfile
├── README.md
└── render.yaml
```

### Dependency Direction

```text
application ──(compile)──▶ domain
infrastructure ──(compile)──▶ application & domain
infrastructure ──(runtime)──▶ presentation (UI interface only)
```

## Running Locally

Requires **Java 17+** and **Apache Maven 3.9+**.

1. Copy `.env.example` to `.env` and configure `DATABASE_URL` (e.g. `mysql://user:pass@localhost:3306/uniconnect_dbu` or Neon `postgresql://...`; falls back to in-memory H2 if unset), `UPLOADTHING_TOKEN`, `CLERK_PUBLISHABLE_KEY`, and `CLERK_SECRET_KEY`.
2. Build all modules:

```bash
mvn clean package
```

3. Run the Spring Boot runtime (`infrastructure` hosts the executable app):

```bash
mvn -pl infrastructure spring-boot:run
```

API health check: `http://localhost:8080/api/health`.

### Frontend UI Development (Optional)

```bash
cd presentation/src/main/frontend
npm install
npm run dev
```

Vite runs on `http://localhost:3000` and proxies `/api/*` to the Java backend on `http://localhost:8080`. To build the static UI bundle into `presentation/src/main/resources/static/` for single-JAR serving:

```bash
cd presentation/src/main/frontend
npm run build
```

## Docker Deployment

```bash
docker build -t uniconnect-dbu .
docker run -p 8080:8080 --env-file .env uniconnect-dbu
```
