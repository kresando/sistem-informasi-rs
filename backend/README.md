# SIK Backend

Go backend service for the SIK application.

## Requirements

- Go 1.26+

## Local Development

```bash
cd backend
go run ./cmd/api
```

The server listens on `http://localhost:8080` by default.

## Configuration

Copy `.env.example` to `.env` if you want to document local values, then set the variables in your shell before running the service.

`PORT` controls the HTTP server port and defaults to `8080`.
`DATABASE_URL` controls the SQLite database location and defaults to `file:sik.db?_pragma=foreign_keys(1)`.

## Endpoints

- `GET /health` returns service health status.
- `GET /dashboard` returns billing summary metrics.
- `GET /patients` and `POST /patients` manage billing patient data.
- `GET /services` and `POST /services` manage hospital service tariffs.
- `GET /invoices`, `POST /invoices`, and `GET /invoices/{id}` manage invoices.
- `POST /invoices/{id}/payments` records a payment for an invoice.

## Tests

```bash
go test ./...
```
