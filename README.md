# UniConnect DBU — Debre Birhan University Campus Event Platform

Multi-module **Spring Boot 3** (Java 17+) Clean Architecture project with an integrated React + Vite UI bundled inside the `presentation` layer.

## Clean Architecture Structure

```text
.
├── domain/                 # Core domain entities, domain exceptions, and repository port interfaces
│   ├── src/
│   └── pom.xml
├── application/            # Use-case services and outbound ports (depends only on domain)
│   ├── src/
│   └── pom.xml
├── infrastructure/         # JPA persistence adapters, Neon DB config, Clerk auth, UploadThing, PDF/QR & seeder
│   ├── src/
│   └── pom.xml
├── presentation/           # Spring Boot entry point, REST controllers, exception advice, CORS & React UI
│   ├── src/main/java/
│   ├── src/main/resources/
│   ├── src/main/frontend/  # React + Vite SPA source (served from classpath:/static when built)
│   └── pom.xml
├── database/
│   └── schema.sql          # PostgreSQL / Neon & H2 DDL schema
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
presentation ──(compile)──▶ application ──(compile)──▶ domain
presentation ──(compile)──▶ domain
presentation ──(runtime)──▶ infrastructure ──(compile)──▶ application & domain
```

- `domain` has zero dependencies on outer layers or Spring Web/Data frameworks.
- `application` depends solely on `domain`.
- `infrastructure` implements `domain` repository ports and `application` outbound ports.
- `presentation` depends on `application` and `domain` at compile time, and wires `infrastructure` at runtime only.

## Running Locally

Requires **Java 17+** and **Apache Maven 3.9+**.

1. Copy `.env.example` to `.env` and fill in `DATABASE_URL` (Neon PostgreSQL; falls back to in-memory H2 if unset), `UPLOADTHING_TOKEN`, `CLERK_PUBLISHABLE_KEY`, and `CLERK_SECRET_KEY`.
2. Build and test all modules:

```bash
mvn clean test
mvn clean package
```

3. Run the Spring Boot presentation server:

```bash
mvn -pl presentation spring-boot:run
```

API health check: `http://localhost:8080/api/health`.

### Frontend Development (Optional)
If running Vite in hot-reload mode alongside the Java API on port `8080`:

```bash
cd presentation/src/main/frontend
npm install
npm run dev
```

To bundle the static SPA into `presentation/src/main/resources/static/` for standalone JAR execution:

```bash
cd presentation/src/main/frontend
npm run build
```

## Docker Deployment

```bash
docker build -t uniconnect-dbu .
docker run -p 8080:8080 --env-file .env uniconnect-dbu
```
