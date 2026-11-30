# Haqqania Madrasa — Attendance & Financial Management System

Production web application for managing daily madrasa operations: GPS-verified teacher attendance, student fee invoicing, cash-only fee collections with carried-forward previous balances, configurable teacher salaries, and automatic email notifications.

## Repository Layout

- `../haqqania-backend` — NestJS 11 + Mongoose 9 REST API (JWT auth, Swagger, Resend + SMTP email service, audit logging)
- `./frontend` — Next.js 15 App Router web application (mobile-first teacher attendance + Admin / Super Admin ledgers)
- `./docker-compose.yml` — Production Docker orchestration (`mongo`, `backend`, `frontend`)

## Quick Local Development

1. **Start MongoDB** (local MongoDB on `mongodb://localhost:27017/haqqania` or via `docker compose up -d mongo`).
2. **Backend (`../haqqania-backend`):**
   ```bash
   cd ../haqqania-backend
   npm install
   npm run start:dev
   ```
   The API automatically seeds roles (`super-admin`, `admin`, `teacher`), default `SchoolSettings` (`24.956027, 66.997261`, radius `120m`), default fee structures, and the initial Super Admin account (`superadmin@haqqania.edu.pk` / `ChangeMe123!`).
3. **Frontend (`./frontend`):**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Open `http://localhost:3000`.

## Production Deployment (Docker)

1. Copy `.env.docker.example` to `.env` and set strong `JWT_SECRET`, `RESEND_API_KEY`, `CORS_ORIGINS`, and `SEED_SUPER_ADMIN_PASSWORD`.
2. Build and launch:
   ```bash
   docker compose up -d --build
   ```
3. Place Nginx or Caddy in front of port `3000` with HTTPS enabled (required by mobile browsers for GPS geolocation).
4. **Database Backups:**
   ```bash
   docker exec haqqania-mongo mongodump --db haqqania --out /backups/$(date +%F)
   ```
