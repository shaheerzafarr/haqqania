# Haqqania Madrasa — Attendance & Financial Management System

Production web application for managing daily madrasa operations: GPS-verified teacher attendance, student fee invoicing, cash-only fee collections with carried-forward previous balances, configurable teacher salaries, and automatic email notifications.

## Repository Layout

- `../haqqania-backend` — NestJS 11 + Mongoose 9 REST API (JWT auth, Swagger, Resend + SMTP email service, audit logging)
- `./frontend` — Next.js 15 App Router web application (mobile-first teacher attendance + Admin / Super Admin ledgers)
- `./face-service` — Internal Python service for face detection, matching and anti-spoofing (never published to the internet)
- `./docs/BIOMETRIC_ATTENDANCE.md` — Face-verified attendance: setup, enrollment, calibration, limitations
- `./docker-compose.yml` — Production Docker orchestration (`mongo`, `face-service`, `backend`, `frontend`)

## Quick Local Development

1. **Start MongoDB** (local MongoDB on `mongodb://localhost:27017/haqqania` or via `docker compose up -d mongo`).
2. **Face service** (needs `FACE_SERVICE_TOKEN` and `BIOMETRIC_ENCRYPTION_KEY` in `.env`):
   ```bash
   docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d --build face-service
   ```
   Put the same two values and `FACE_SERVICE_URL="http://127.0.0.1:8010"` in `../haqqania-backend/env/.env.development.local` (ignored by git).
   If the backend container is running, stop it first with `docker compose stop backend`: it uses the same port (5006).
3. **Backend (`../haqqania-backend`):**
   ```bash
   cd ../haqqania-backend
   npm install
   npm run start:dev
   ```
   The API automatically seeds roles (`super-admin`, `admin`, `teacher`), default `SchoolSettings` (`24.9494894, 66.9988765`, radius `120m`), default fee structures, and the initial Super Admin account (`superadmin@haqqania.edu.pk` / `ChangeMe123!`).
4. **Frontend (`./frontend`):**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Open `http://localhost:3000`.

## Production Deployment (Docker)

1. Copy `.env.docker.example` to `.env` and set strong `JWT_SECRET`, `FACE_SERVICE_TOKEN`, `BIOMETRIC_ENCRYPTION_KEY`, `RESEND_API_KEY`, `CORS_ORIGINS`, and `SEED_SUPER_ADMIN_PASSWORD`.
2. Build and launch:
   ```bash
   docker compose up -d --build
   ```
3. Place Nginx or Caddy in front of port `3000` with HTTPS enabled (required by mobile browsers for GPS geolocation and the camera).
4. **Database Backups:**
   ```bash
   docker exec haqqania-mongo mongodump --db haqqania --out /backups/$(date +%F)
   ```
