# EventHub DBU — Independent Spring Boot REST API

Standalone **Spring Boot 3 (Java 17 + Spring Web + Spring Data JPA + Neon PostgreSQL)** REST API for **EventHub DBU**, decoupled from the React frontend in `/frontend/`.

## Quick Start (Local Development)

Requires **Java 17+** and **Apache Maven 3.9+**.

```bash
cd backend
mvn spring-boot:run
```

Once started on `http://localhost:8080`:

- **API Status:** `http://localhost:8080/`
- **Health Check:** `http://localhost:8080/api/health`
- **REST API Base URL:** `http://localhost:8080/api`
- *(When testing the static frontend locally against this local backend, open `http://localhost:5500/index.html?api=local`.)*

## REST Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/events` | List all campus events |
| `GET` | `/api/events/{id}` | Retrieve a single campus event |
| `POST` | `/api/events` | Create & publish a new campus event |
| `PUT` | `/api/events/{id}` | Update an existing event |
| `PATCH` | `/api/events/{id}/status` | Approve or archive an event |
| `GET` | `/api/tickets` | List all QR tickets |
| `POST` | `/api/tickets/register` | Register a student & issue a deterministic `DBU-2026-XXXX` QR ticket |
| `POST` | `/api/tickets/scan` | Validate a QR ticket at the door & auto-issue a digital certificate |
| `DELETE` | `/api/tickets/{id}` | Cancel a ticket and release the seat |
| `GET` | `/api/certificates` | List all issued digital certificates |
| `GET` | `/api/admin/applications` | List student organizer verification applications |
| `PATCH` | `/api/admin/applications/{id}` | Approve or decline an organizer application |
| `GET` | `/api/admin/logs` | Retrieve admin governance audit logs |
| `POST` | `/api/auth/login` | Sign in with DBU credentials |
| `POST` | `/api/auth/register` | Register a new DBU student or organizer account |
