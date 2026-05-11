# Sistem Informasi Rumah Sakit - Modul Billing

Project ini adalah aplikasi tugas kuliah untuk modul **Billing & Pembayaran** pada Sistem Informasi Rumah Sakit.

## Fitur

- Dashboard ringkasan billing.
- Data pasien untuk kebutuhan invoice.
- Data layanan dan tarif rumah sakit.
- Pembuatan invoice digital.
- Riwayat invoice pasien.
- Pencatatan pembayaran tunai, transfer bank, e-wallet, dan asuransi.
- Status tagihan: belum dibayar, sebagian, dan lunas.

## Tech Stack

- Frontend: Next.js, React, TypeScript, Tailwind CSS.
- Backend: Go dengan clean architecture.
- Database: SQLite lokal via `modernc.org/sqlite`.

## Struktur Project

```txt
.
├── backend/   # REST API Go, SQLite, domain billing
└── frontend/  # Dashboard Next.js
```

## Menjalankan Backend

```bash
cd backend
go run ./cmd/api
```

Backend berjalan di `http://localhost:8080`.

Konfigurasi tersedia di `backend/.env.example`.

## Menjalankan Frontend

```bash
cd frontend
pnpm install
pnpm dev
```

Frontend berjalan di `http://localhost:3000`.

Frontend akan mem-proxy request `/api/*` ke backend melalui konfigurasi `frontend/next.config.ts`.

## Verifikasi

Backend:

```bash
cd backend
go test ./...
go vet ./...
```

Frontend:

```bash
cd frontend
pnpm lint
pnpm build
```

## Endpoint Utama

- `GET /health`
- `GET /dashboard`
- `GET /patients`
- `POST /patients`
- `GET /services`
- `POST /services`
- `GET /invoices`
- `POST /invoices`
- `GET /invoices/{id}`
- `POST /invoices/{id}/payments`
