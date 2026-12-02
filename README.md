# WorkMate — On-Demand Local Home Services Platform

WorkMate is a full-stack, local-area on-demand service marketplace connecting homeowners with verified local service professionals (Electricians, Plumbers, AC Repair, Carpenters, Painters, Cleaners, and more) within a strict **30 km radius**.

---

## 🌟 Key Features & Client Deliverables

### 1. Multi-Role System Architecture
- **Customer Portal:** Browse verified nearby workers, book instantly, pay online or cash, track worker arrival live on map, chat with the AI assistant, submit reviews, and file complaints.
- **Worker Portal:** Real-time job request alerts, 1-click Accept/Reject, live navigation to customer destination, step-by-step job progress stepper (`Accepted` ➔ `On the Way` ➔ `In Progress` ➔ `Completed`), revenue and earnings analytics.
- **Admin Portal:** Manage user verification status, review and resolve customer complaints, monitor platform analytics, and audit service categories.

### 2. Strict 30 km Local Area Constraint
- Uses server-side **Haversine geospatial calculations** to strictly restrict worker discovery and booking creation to within 30.0 km of the customer's coordinates.
- Prevents out-of-area requests and guarantees local service dispatching.

### 3. Mutual Live GPS Location Tracking
- **Gated Tracking:** Customers can only track workers once the worker reviews and accepts the job (`ACCEPTED`, `ON_THE_WAY`, `IN_PROGRESS`).
- **Worker-Side Navigation:** Workers can track customer destination on an interactive Leaflet map, sync device GPS, simulate approach, or launch turn-by-turn navigation directly in **Google Maps**.
- **Live ETA & Distance:** Dynamic urban route distance and arrival time calculation.

### 4. Interactive AI Work Assistant Chatbot
- Embedded AI chatbot equipped with home repair domain knowledge (Electrical safety, Plumbing triage, AC diagnostics, pricing estimates, emergency tips, and booking guidance).
- Includes one-click quick action chips and direct service redirection.

### 5. Payment Gateway Simulation & Receipts
- Supports **Online Payment** (UPI, Credit/Debit Card, Net Banking) and **Cash on Delivery (COD)**.
- Generates unique transaction IDs (`TXN_...`), timestamps, and verifiable payment receipts.

---

## 🛠️ Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend** | Python 3.10+, Django 5.x, Django REST Framework (DRF), SimpleJWT |
| **Database** | MySQL 8.0+ |
| **Frontend** | React 19, Vite 8, React Router v7, Bootstrap 5, Bootstrap Icons |
| **Maps & Geospatial** | Leaflet.js, OpenStreetMap, Haversine Geospatial Formula |
| **Security** | Role-based Authorization, Bearer JWT Auth with auto-refresh interceptors |

---

## 🚀 Quickstart & Setup Guide

### ⚡ 1-Click Launch (Both Backend & Frontend)
Double-click **[start_workmate.bat](file:///C:/WorkMate/start_workmate.bat)** in the project root folder. It will automatically:
1. Open the Django Backend API Server on `http://127.0.0.1:8000/`.
2. Open the React Vite Frontend on `http://localhost:5173/`.
3. Both run side-by-side in their own terminal windows.

---

### Manual Step-by-Step Setup
- **Python:** 3.10 or higher
- **Node.js:** v18 or higher (with npm)
- **MySQL Server:** 8.0 running locally on port `3306`

### 2. Database Setup
Create the MySQL database:
```sql
CREATE DATABASE workmate_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### 3. Backend Setup
You can start the backend with the 1-click launcher script:
- Double-click `start_backend.bat` in the root folder, OR
- Run via terminal:
```powershell
cd C:\WorkMate\backend

# Run server (automatically detects my_env and falls back safely if MySQL is stopped)
python manage.py runserver
```
The backend API will run at `http://127.0.0.1:8000/`.

### 4. Frontend Setup
```powershell
cd C:\WorkMate\frontend

# Install dependencies
npm install

# Run Vite dev server
npm run dev

# Or build for production
npm run build
```
The frontend UI will run at `http://localhost:5173/`.

---

## 👥 Pre-Configured Demo Accounts

All demo accounts come pre-loaded via `python manage.py seed_demo_data`:

| Role | Email | Password | Location / Notes |
| :--- | :--- | :--- | :--- |
| **Platform Admin** | `admin@gmail.com` | `admin123` | Full administrative control & verification |
| **Customer** | `customer@example.com` | `customer123` | Palarivattom, Kochi (Has active demo booking) |
| **Worker (Electrician)** | `rahul@example.com` | `worker123` | Edappally, Kochi (Has accepted active booking) |
| **Worker (Plumbing)** | `sreejith.plumber@example.com` | `worker123` | Palarivattom, Kochi (Has pending booking) |
| **Worker (AC Repair)** | `anoop.acrepair@example.com` | `worker123` | Kakkanad / Infopark, Kochi |
| **Worker (Carpentry)** | `manoj.carpenter@example.com` | `worker123` | MG Road / Ernakulam South, Kochi |
| **Worker (Painting)** | `thomas.painter@example.com` | `worker123` | Fort Kochi |
| **Worker (Cleaning)** | `biju.cleaner@example.com` | `worker123` | Aluva Bypass, Kochi |
| **Worker (Construction)** | `dileep.construction@example.com`| `worker123` | Tripunithura, Kochi |
| **Worker (Mechanic)** | `akhil.mechanic@example.com` | `worker123` | Vyttila Mobility Hub, Kochi |
| **Pending Worker** | `pending.worker@example.com` | `worker123` | Mattancherry (Test admin approval workflow) |

---

## 📡 Key API Endpoints Reference

### Authentication & Profiles
- `POST /api/auth/register/` — Register customer or worker
- `POST /api/auth/login/` — Authenticate and receive JWT access & refresh tokens
- `POST /api/auth/token/refresh/` — Refresh expired access token
- `GET /api/workers/my-profile/` — Get worker profile & availability
- `PATCH /api/auth/worker/profile/` — Update worker hourly rate, service area, and bio

### Discovery & Bookings
- `GET /api/workers/nearby/?latitude=...&longitude=...&radius=30` — Find nearby verified workers (strictly <= 30 km)
- `POST /api/bookings/create/` — Create new booking request with GPS coordinates
- `GET /api/bookings/my/` — List all user bookings
- `POST /api/bookings/<id>/respond/` — Worker accept/reject request
- `POST /api/bookings/<id>/journey/` — Worker mark "On the Way"
- `POST /api/bookings/<id>/start/` — Worker mark "In Progress"
- `POST /api/bookings/<id>/complete/` — Worker mark job completed
- `POST /api/bookings/<id>/pay/` — Payment gateway confirmation
- `GET /api/bookings/<id>/track/` — Mutual live GPS tracking coordinates & ETA calculation

### AI Assistant & Support
- `POST /api/bookings/ai-assistant/` — AI Assistant query endpoint
- `POST /api/bookings/<id>/complaint/` — Customer lodge complaint
- `POST /api/reviews/create/` — Submit customer star review

---

## 📋 Client Handover Checklist

- [x] Full-Stack Feature Implementation (Auth, Search, Booking, Live Tracking, Payment, Chatbot)
- [x] Strict 30 km Local Area Constraint on Backend and Frontend
- [x] Mutual Live GPS Leaflet Tracking for both Worker & Customer
- [x] Zero build errors on frontend (`npm run build` passes cleanly)
- [x] Zero compilation errors on backend Python scripts
- [x] Seed data script with authentic Kochi locations & workers
- [x] System Architecture & Setup Documentation
- [ ] Configure live production environment variables (`.env` with `DEBUG=False` and production database credentials)
- [ ] Deploy frontend build to web server (Nginx / Vercel / Netlify / AWS S3)
- [ ] Bind backend to production WSGI server (Gunicorn / uWSGI) behind Nginx with SSL certificate
