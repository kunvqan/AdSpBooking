# 🏸 AdSpBooking — Online Badminton Court Booking Platform

Discover badminton venues, browse locations on an interactive map, book courts visually by 30-minute time slots, and pay online with VNPay.

**Live demo:** https://adspbooking.duckdns.org

A full-stack web application built for **Players (Guests & Customers)**, **Venue Staff**, **Venue Owners**, and **Administrators** — featuring casual and recurring bookings, real-time court availability updates (Socket.IO), pre-booking venue chat, revenue reporting with detailed order history, and automated HTTPS deployment on AWS EC2.

<p align="center">
  <img src="docs/screenshots/home-venues.png" alt="AdSpBooking venue discovery home page" width="48%">
  <img src="docs/screenshots/venue-detail.png" alt="Venue details and hourly pricing table" width="48%">
</p>

> 📚 **Deployment & Infrastructure:** [AWS EC2 Deployment Guide](deploy/README.md) · [Production Docker Compose](deploy/compose.aws.yml) · [CI/CD Pipeline](.github/workflows/ci.yml)

---

## Contents

- [Features](#features)
- [Screenshots](#screenshots)
- [How to use the app](#how-to-use-the-app)
  - [For Players](#for-players)
  - [For Venue Owners & Staff](#for-venue-owners--staff)
  - [For Administrators](#for-administrators)
- [Tech stack](#tech-stack)
- [Quick start (local)](#quick-start-local)
- [Deployment & CI/CD](#deployment--cicd)
- [Security & privacy](#security--privacy)
- [Project structure](#project-structure)

---

## Features

- **Venue discovery & search:** Search venues by name or address, paginate smoothly, and view venue photos, opening hours, active courts, and detailed hourly pricing by weekday and time slot.
- **Interactive venue map:** Browse venues on a MapLibre + OpenFreeMap map, filter within the current map viewport, preview court info in popups, and jump directly to Google Maps directions.
- **Visual 30-minute court booking:**
  - **Casual bookings:** Select multiple 30-minute slots across different courts in the same venue or across multiple dates.
  - **Recurring bookings:** Schedule daily or specific weekdays over 30–90 days with automatic conflict detection and a 10% recurring discount.
- **10-minute reservation holds & real-time sync:** Row-level MySQL transactions prevent double booking, while Socket.IO broadcasts live availability changes across open browser tabs.
- **VNPay Sandbox checkout:** HMAC-SHA512 signed payment URLs, verified IPN confirmation, seamless resume-payment flow, and support for both signed-in accounts and guest bookings.
- **Direct venue chat:** Guests and customers can message a venue before booking; assigned staff and owners claim conversations and reply in real time from the venue inbox.
- **Venue management & revenue reports:** Owners submit venue applications (with 2D map pin picking and photos), manage courts and pricing tiers, handle booking cancellations, and view revenue analytics alongside a searchable, filterable **detailed booking history**.
- **Modern account experience:** Sign in with Email, Vietnamese phone number, or Google OAuth; email OTP verification; custom user **Avatar** upload; and a role-aware profile dropdown menu in the top-right navigation bar.

---

## Screenshots

### Interactive Map & Visual Court Booking

<p align="center">
  <img src="docs/screenshots/venues-map.png" alt="Interactive badminton venue map" width="48%">
  <img src="docs/screenshots/visual-booking.png" alt="Visual booking calendar by court and time slot" width="48%">
</p>

### Sign In (Email, Phone & Google OAuth)

<p align="center">
  <img src="docs/screenshots/login.png" alt="AdSpBooking sign-in screen" width="68%">
</p>

---

## How to use the app

### For Players

#### 1. Find a venue & check prices
1. Open **Discover Venues** (`/venues`) to search by name or address, or switch to **Map View** (`/venues/map`) to explore nearby venues.
2. Open any venue card to view photos, contact phone, Google Maps link, active courts, and the **Pricing Table** for your chosen date.

#### 2. Book courts (Casual or Recurring)
1. From a venue page, click **Book Courts** (`/venues/:id/booking`).
2. Choose **Casual Booking** (tap available 30-minute slots) or **Recurring Booking** (pick start date, time range, and repeat schedule for 30–90 days).
3. Click **Next**, review the server-verified quote, enter your contact details, and place a **10-minute hold**.
4. Complete payment via **VNPay** before the hold timer expires to confirm your booking.
   - **Guests** receive a private access link to check status or resume payment later.
   - **Signed-in users** track all orders in **My Bookings** (`/bookings`) and can submit a **Cancellation Request** prior to the first playing slot.

#### 3. Chat & manage your profile
- Click **Chat with Venue** on any venue page to ask questions before booking, and view active conversations in **Messages** (`/messages`).
- Click your **Avatar** in the top-right corner to access **Profile**, **My Bookings**, **Messages**, owner registration, management tools (based on your role), and **Sign Out**.
- On the **Profile** page (`/account`), upload or remove your **Avatar**, update your full name and phone number, or change your password.

---

### For Venue Owners & Staff

| Feature | Route | Description |
|---|---|---|
| **Venue Registration** | `/owner-registration` | Submit a new venue with name, address, phone, interactive 2D map pin, and 1–6 venue photos for Admin approval. |
| **Managed Venues** | `/management` | View assigned venues, publication status, and a compact summary of assigned **Owners** and **Staff** (with `+N` overflow badge). |
| **Courts, Pricing & Team** | `/management/venues/:id` | Edit venue details/photos, view full assigned staff list, add courts, toggle maintenance mode, configure pricing rules, and publish/unpublish the venue. |
| **Bookings & Cancellations** | `/management/venues/:id/bookings` | Review venue orders, filter pending cancellation requests, approve or reject cancellations, and reschedule bookings. |
| **Venue Support Inbox** | `/management/venues/:id/messages` | Claim incoming customer/guest support chats and reply in real time. |
| **Revenue & Order Reports** | `/management/venues/:id/reports` | Quick date presets (Today / Last 7 Days / This Month / Last Month), revenue & booked-hours summary, daily breakdown, and a searchable **detailed booking history**. |

---

### For Administrators

- **Review Owner Applications (`/admin/owner-applications`):** Inspect submitted venue details, map coordinates, and uploaded photos; approve (automatically creating the venue and promoting the applicant to Owner), request revisions, or reject with a reason.
- **User & Role Management (`/admin/users`):** Search and filter accounts by role or status, update basic profiles, lock/unlock accounts (with strict protection for the last active Admin and sole venue Owner), assign roles (`CUSTOMER`, `STAFF`, `OWNER`, `ADMIN`), and manage venue assignments.
- **System-Wide Venue Oversight (`/management`):** View all venues across the platform, immediately see who owns and staffs each venue, and inspect revenue reports for any venue.

---

## Tech stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, TypeScript, Vite 8, React Router 8, Vanilla CSS |
| **Backend** | NestJS 12, TypeScript, Express, Socket.IO, `class-validator` |
| **Database & Cache** | MySQL 8.4 (Prisma 7 + `@prisma/adapter-mariadb`), Redis 7.4 (`express-session`, `connect-redis`, rate limiting & geocoding cache) |
| **Maps & Geocoding** | MapLibre GL + OpenFreeMap (venue map), Leaflet + OpenStreetMap / Nominatim (location picker) |
| **Auth & Payments** | Argon2id, `HttpOnly` session cookies, CSRF protection, Email OTP (Nodemailer), Google OAuth 2.0, VNPay Sandbox (HMAC-SHA512) |
| **Infrastructure & CI/CD** | Docker, Docker Compose, Nginx, Caddy (automatic HTTPS), AWS EC2, GitHub Actions |

---

## Quick start (local)

### Prerequisites
- **Node.js** `>= 22.12`
- **Docker Desktop** (for MySQL and Redis)

### Setup & run

```bash
# 1. Clone the repository and install dependencies
git clone https://github.com/kunvqan/AdSpBooking.git
cd AdSpBooking
npm ci

# 2. Create your local environment file
cp .env.example .env
# Set MySQL/Redis passwords and generate two 64-char hex secrets for OTP_SECRET and SESSION_SECRET
```

```bash
# 3. Start MySQL & Redis, apply migrations, and seed sample data
docker compose up -d
npm run db:generate
npm run db:migrate
npm run db:seed
```

```bash
# 4. Run Backend (terminal 1) and Frontend (terminal 2)
npm run dev:api
npm run dev:web
```

Open **http://localhost:5173/venues** in your browser (API health check: **http://localhost:3000/api/health**).

> **Optional external integrations:**
> - **Email OTP:** Configure `SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_FROM` in `.env`.
> - **Google Sign-In:** Set `GOOGLE_CLIENT_ID` in `.env` and `VITE_GOOGLE_CLIENT_ID` in `ReactJS/.env.local`, and add your origin (`http://localhost:5173`) in Google Cloud Console.
> - **VNPay Sandbox:** Set `VNPAY_ENABLED=true`, fill in `VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET`, and public HTTPS callback URLs (via ngrok locally or your production domain).

### Build, lint & test

```bash
npm run lint                            # Run oxlint across Backend & Frontend
npm run build:web                       # Build frontend bundle
npm run build:api                       # Compile NestJS backend
npm run test:api                        # Run integration & unit test suite against MySQL & Redis
npm run test:cov                        # Run test suite with line coverage report
npm run test:bookings                   # Run booking unit, API, E2E and measurement tests
npm run test:booking-e2e                # Run the Guest booking and simulated VNPay callback E2E
```

---

## Deployment & CI/CD

Production Docker configurations for a single **AWS EC2 (Ubuntu)** host live in [`deploy/`](deploy/):

- **`caddy`:** Automatic Let's Encrypt HTTPS certificates, reverse-proxying `/api` (including Socket.IO WebSockets) to `api:3000` and all other routes to `web:80`.
- **`web`:** Multi-stage React production build served via Nginx with SPA fallback (`deploy/nginx.conf`).
- **`api`:** NestJS running in production mode with `trust proxy` enabled so `Secure` session cookies work reliably behind HTTPS.
- **Persistent storage:** MySQL data, Redis state, uploaded images (`NestJS/uploads`), and Caddy certificates are mounted to host directories (`/srv/adspbooking/`), surviving container rebuilds.
- **Automated CI/CD (`.github/workflows/ci.yml`):**
  - Every Pull Request targeting `main` runs **Lint**, **Build frontend**, **Build backend**, **Test and coverage** (MySQL/Redis, Prisma migrations, integration tests & coverage), **Build Docker images**, and **Static analysis** (SonarQube Cloud).
  - Merging into `main` automatically triggers **Deploy to EC2** (pulling `main`, running Prisma migrations, rebuilding & restarting `api` and `web`, pruning unused images) followed by **Smoke test** verifying the public HTTPS deployment.

See **[deploy/README.md](deploy/README.md)** for full step-by-step EC2 setup instructions.

---

## Security & privacy

- **Authentication & sessions:** Passwords are hashed with **Argon2id**. Sessions are stored in Redis using `HttpOnly`, `SameSite=Lax` cookies (`Secure` in production), with CSRF tokens and `Origin` verification on all state-changing requests.
- **Abuse prevention:** Redis-backed rate limits protect login, OTP requests, bookings, image uploads, and chat messaging.
- **Transactional integrity:** Ordered row locking in MySQL transactions prevents double bookings; VNPay callbacks require valid HMAC-SHA512 signatures; business rules prevent locking, deleting, or demoting the last active Admin or sole venue Owner.
- **Secrets hygiene:** `.env` and `.env.aws` are excluded via `.gitignore` and `.dockerignore`; no credentials or secrets are committed to source control.

---

## Project structure

```text
AdSpBooking/
├── ReactJS/                  # Frontend SPA (React + Vite + TypeScript)
│   └── src/
│       ├── pages/            # Route pages (Venues, Map, Booking, Reports, Account, Admin)
│       ├── features/         # Domain modules (auth, venues, bookings, chat, maps)
│       └── layouts/          # Shared shell & Header Avatar dropdown
├── NestJS/                   # Backend API & WebSocket server (NestJS + Prisma 7)
│   └── src/
│       ├── auth/             # Registration, Email OTP, Google OAuth, Sessions & CSRF
│       ├── venues/           # Venues, courts, pricing, geocoding & owner applications
│       ├── bookings/         # Casual/recurring holds, rescheduling & cancellations
│       ├── payments/         # VNPay Sandbox integration (URL, Return, IPN, QueryDr)
│       ├── chat/             # Real-time venue support chat (Socket.IO)
│       ├── media/            # Image upload & serving (venue photos & user avatars)
│       └── users/            # Profiles, admin account management, RBAC & reports
├── Database/prisma/          # MySQL schema, migrations, seed.ts & sample assets
├── deploy/                   # Dockerfile.api, Dockerfile.web, compose.aws.yml, Caddyfile, nginx.conf
├── docs/screenshots/         # Product screenshots showcased in this README
└── .github/workflows/ci.yml  # GitHub Actions CI/CD workflow (Build, Test & Deploy to EC2)
```
