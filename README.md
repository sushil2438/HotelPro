# HotelPro — Full-Stack Hotel Management System (MERN Stack)

> Full-stack Hotel Management & Reservation System built on the MERN stack (MongoDB, Express.js, React, Node.js) featuring role-based access control, real-time date-based room availability checks, simulated payment checkout, booking cancellation policies, and a 4-tab Admin Operations Dashboard.

**Author:** Sushil Kumar • **Program:** FutureSkills (NASSCOM) Individual Full-Stack Project  
**Repository:** https://github.com/sushil2438/HotelPro

---

## Project Overview

HotelPro is a full-stack Hotel Reservation and Operations Management System built with **MongoDB, Express.js, React.js, and Node.js (MERN)**. It streamlines both guest booking journeys and hotel administration workflows with two isolated roles (**Customer** and **Admin**), live date-based room availability checks that prevent overlapping bookings, server-authoritative pricing, a simulated payment module (Cash & Simulated Online Checkout), customer booking history with cancellation rules, and a 4-tab Admin Operations Console.

---

## Key Features

### 1. Role-Based Access Control (RBAC)
- **Customer (`CUSTOMER`)**: Public registration, login, personalized dashboard (`Hi, {user name}`), live date-based room search, 10-step booking & payment simulation flow, booking history (`My Bookings`), eligible booking cancellation, and personal profile management.
- **Administrator (`ADMIN`)**: Dedicated secure Admin login (`/admin/login`), protected Admin Dashboard (`/admin`) with 4 operational tabs (**All Bookings**, **All Rooms**, **Add Room**, **All Users**), room CRUD with image uploads, booking status monitoring, and customer directory inspection.
- **Security Guarantee**: Public registration (`POST /api/auth/register`) strictly enforces `role: 'CUSTOMER'` and rejects any attempt to self-register as `ADMIN`. Admin accounts are provisioned exclusively via administrative CLI (`npm --prefix server run create-admin`) or controlled seeding (`npm run seed`).

### 2. Date-Based Room Availability Engine
- Uses location-agnostic `YYYY-MM-DD` calendar dates normalized to UTC midnight to prevent timezone drift.
- Overlap detection uses half-open `[checkIn, checkOut)` stay intervals (`existing.checkIn < requested.checkOut && existing.checkOut > requested.checkIn`) against `Confirmed` and `Pending Payment` bookings.
- Allows same-day room turnover (a guest checking in on the exact departure day of a previous booking) while blocking any overlapping stay.

### 3. Simulated Payment Module (Academic)
- Supports **Simulated Online Payment** (with success/declined gateway simulation for retry testing) and **Cash Payment (Cash on Arrival)**.
- Bookings remain in `Pending Payment` until payment simulation succeeds or Cash on Arrival is accepted.
- **Zero real card data** is collected or stored; all transactions are clearly marked as simulated.

### 4. Authentication & Session Security
- Passwords hashed with `bcryptjs` (12 salt rounds) and excluded by default (`select: false`) from Mongoose queries.
- JWT issued on login/register and stored in an **HttpOnly cookie** (`hotelpro_token`, `SameSite=Lax`, `Secure` in production) to protect tokens from XSS exfiltration (`localStorage` is intentionally avoided).
  - *Note on local development*: In HTTP local development (`NODE_ENV=development`), `Secure` is `false` so cookies work over `http://localhost:5173` via the Vite proxy; in HTTPS production (`NODE_ENV=production`), `Secure: true` is enforced.

---

## Project Architecture

```text
HotelPro/
├── package.json                 # Root workspace scripts (dev, build, seed, test)
├── README.md
├── server/
│   ├── .env.example             # Environment variables template
│   ├── uploads/rooms/           # Static hotel room photographs & Multer uploads
│   ├── tests/
│   │   └── hotelpro.test.js     # Vitest + Supertest + MongoMemoryServer integration suite
│   └── src/
│       ├── app.js               # Express app, Helmet, CORS, Cookie Parser, Routes
│       ├── server.js            # Entrypoint
│       ├── config/db.js         # Mongoose connection (MONGO_URI or USE_MEMORY_DB=true)
│       ├── middleware/          # JWT auth, RBAC authorize, Multer upload, Error handler
│       ├── models/              # User, Room, Booking, Payment Mongoose schemas
│       ├── controllers/         # Auth, Rooms, Bookings, Payments, Users, Dashboard
│       ├── routes/              # REST API routers
│       └── utils/               # Date math, availability engine, seed & admin CLI
└── client/
    ├── vite.config.js           # Vite dev server + /api & /uploads proxy to :5000
    └── src/
        ├── styles/hotelpro.css  # Hospitality theme, @container tables, <dialog>, tabs
        ├── context/             # AuthContext, ToastContext
        ├── components/          # Navbar, Footer, RoomCarousel, ModalDialog, ProtectedRoute
        └── pages/               # Home, Login, Register, AdminLogin, UserHome, Rooms,
                                 # Payment, MyBookings, Profile, AdminDashboard
```

---

## Setup & Installation

### Prerequisites
- **Node.js** v18+ (tested on Node v24)
- **MongoDB** (local `mongod` service, MongoDB Atlas URI, or `USE_MEMORY_DB=true` for zero-setup academic evaluation)

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Configure Environment Variables
Copy `server/.env.example` to `server/.env` and configure `MONGO_URI` and `JWT_SECRET`:
```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://127.0.0.1:27017/hotelpro
USE_MEMORY_DB=false
JWT_SECRET=replace-with-a-strong-random-secret
CLIENT_URL=http://localhost:5173
```
> **Quick Evaluation Mode (No Local MongoDB Installed):** Set `USE_MEMORY_DB=true` in `server/.env` to automatically boot an ephemeral in-memory MongoDB server with seeded rooms and admin credentials.

### 3. Seed Initial Data / Create Additional Admin
```bash
# Seed default rooms & initial admin from .env
npm run seed

# Create an additional admin interactively via CLI
npm --prefix server run create-admin
```

Default seeded Admin credentials (from `server/.env.example`):
- **Admin Portal URL**: `http://localhost:5173/admin/login`
- **Email**: `admin@hotelpro.com`
- **Password**: `Admin@HotelPro2026!`

### 4. Run Development Servers
```bash
npm run dev
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000`

### 5. Build Frontend & Run Automated Tests
```bash
# Build React production bundle into client/dist
npm run build

# Start production Express server (serves API + client/dist)
npm start

# Run full Vitest + Supertest integration & security suite
npm test
```

---

## Deploying to Vercel (Frontend + Backend) & MongoDB Atlas

HotelPro supports **two separate Vercel projects** from this single repository (`client/` and `server/`):

### 1. Backend Vercel Project (`Root Directory: server`)
- **Framework Preset:** Other
- **Root Directory:** `server`
- **Build Command:** *(leave empty / default)*
- **Output Directory:** *(leave empty)*
- **Serverless Entry Point:** [server/api/index.js](server/api/index.js) (routed via [server/vercel.json](server/vercel.json))
- **Required Environment Variables:**
  - `NODE_ENV=production`
  - `MONGO_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/hotelpro?retryWrites=true&w=majority`
  - `USE_MEMORY_DB=false`
  - `JWT_SECRET=<strong 64+ char random string>`
  - `CLIENT_URL=https://<your-frontend>.vercel.app`
  - `CLOUDINARY_CLOUD_NAME=<your-cloud-name>`
  - `CLOUDINARY_API_KEY=<your-api-key>`
  - `CLOUDINARY_API_SECRET=<your-api-secret>`

### 2. Frontend Vercel Project (`Root Directory: client`)
- **Framework Preset:** Vite
- **Root Directory:** `client`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **SPA Routing:** [client/vercel.json](client/vercel.json) rewrites all routes to `/index.html`
- **Required Environment Variables:**
  - `VITE_API_URL=https://<your-backend>.vercel.app` *(no trailing slash)*

> **Security Note:** Never add `JWT_SECRET` or `MONGO_URI` to the `client/` Vercel project; only `VITE_API_URL` is exposed to the browser bundle. After deploying the frontend, ensure `CLIENT_URL` on the backend Vercel project matches the exact frontend URL (`https://<your-frontend>.vercel.app`) and redeploy the backend.

---

## Deploying to Render & MongoDB Atlas

HotelPro is configured as a unified **single-origin Render Web Service** where Express serves both `/api/*` REST endpoints and the static React build from `client/dist`, keeping authentication cookies same-origin (`HttpOnly`, `Secure`, `SameSite=Lax`).

### Render Service Configuration
- **Build Command:** `npm run install:all && npm run build`
- **Start Command:** `npm start`
- **Health Check Path:** `/api/health`

### Required Production Environment Variables
| Variable | Value / Example | Purpose |
| :--- | :--- | :--- |
| `PORT` | `10000` (provided automatically by Render) | Express server listen port (binds to `0.0.0.0`) |
| `NODE_ENV` | `production` | Enables `Secure` cookies, serves `client/dist`, enforces strict env checks |
| `MONGO_URI` | `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/hotelpro?retryWrites=true&w=majority` | MongoDB Atlas connection string |
| `USE_MEMORY_DB` | `false` | Disables in-memory database fallback in production |
| `JWT_SECRET` | `<64-char random hex secret>` | Signs and verifies authentication JWTs |
| `CLIENT_URL` | `https://<your-service>.onrender.com` | Allowed CORS origin |
| `CLOUDINARY_CLOUD_NAME` | `<your-cloud-name>` | Persistent cloud storage for admin-uploaded room photos |
| `CLOUDINARY_API_KEY` | `<your-api-key>` | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | `<your-api-secret>` | Cloudinary API secret |

---

## REST API Reference

| Group | Method & Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| **Auth** | `POST /api/auth/register` | Public | Register a new `CUSTOMER` account |
| | `POST /api/auth/login` | Public | Login & set HttpOnly JWT cookie |
| | `GET /api/auth/me` | Auth | Get current logged-in user |
| | `PATCH /api/auth/profile` | Auth | Update personal name & phone |
| | `POST /api/auth/logout` | Public | Clear session cookie |
| **Rooms** | `GET /api/rooms` | Public | List/filter catalog rooms |
| | `GET /api/rooms/available?checkIn=&checkOut=` | Public | Date-verified available rooms |
| | `GET /api/rooms/:id` | Public | Single room details |
| | `POST /api/rooms` | Admin | Create room + upload images |
| | `PUT /api/rooms/:id` | Admin | Update room details/images |
| | `DELETE /api/rooms/:id` | Admin | Delete room (blocked if active bookings exist) |
| **Bookings** | `POST /api/bookings` | Auth | Create `Pending Payment` reservation |
| | `GET /api/bookings/my-bookings` | Auth | Current customer's booking history |
| | `GET /api/bookings` | Admin | All customer bookings (search & filter) |
| | `GET /api/bookings/:id` | Owner/Admin | Booking detail + payment receipt |
| | `PATCH /api/bookings/:id/cancel` | Owner/Admin | Cancel eligible booking |
| | `PATCH /api/bookings/:id/status` | Admin | Update operational status (`Completed`, etc.) |
| **Payments** | `POST /api/payments` | Owner/Admin | Process Cash or Simulated Online payment |
| | `GET /api/payments` | Auth | List own payments (or all for Admin) |
| | `GET /api/payments/:id` | Owner/Admin | Payment record details |
| **Users** | `GET /api/users` | Admin | List registered customers (no password hashes) |
| | `GET /api/users/:id` | Admin | Customer details & booking history |
| | `PATCH /api/users/:id/status` | Admin | Toggle `ACTIVE` / `SUSPENDED` |
| **Dashboard** | `GET /api/dashboard/stats` | Admin | Aggregated KPI statistics |

---

## Security & Testing Checklist Verified

- [x] Customer registration validates name, email, phone, password strength, and password confirmation.
- [x] Public registration blocks `ADMIN` role elevation (`403 Forbidden`).
- [x] Passwords are hashed via `bcryptjs` and never returned in API responses.
- [x] Customers cannot access `/admin` routes or admin APIs (`403 Forbidden`).
- [x] Customers cannot view, pay for, or cancel another customer's bookings (`403 Forbidden`).
- [x] Booking `totalAmount` and `numberOfNights` are calculated server-side to prevent price tampering.
- [x] Overlapping bookings on the same room are rejected (`409 Conflict`).
- [x] Rooms with active/pending reservations cannot be deleted (`409 Conflict`).
