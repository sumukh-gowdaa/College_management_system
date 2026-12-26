# CampusSphere — College Management Application

A responsive, full-stack College Management web application built with **React.js** (Vite + Tailwind CSS + Recharts), **Node.js + Express.js**, and **SQLite** (using Node's built-in `node:sqlite`, zero native compilation required).

---

## Features & Role-Based Access Control (RBAC)

Four roles enforced on both **UI routes** and **Express REST API endpoints** (returning `401`/`403` on unauthorized access):

| Capability | Admin | Dept. Coordinator | Faculty | Student |
| :--- | :---: | :---: | :---: | :---: |
| Departments & Courses CRUD | Full | Read (own dept) | — | — |
| Manage Users & Roster | Full | Read (own dept) | Read (enrolled students) | Own profile only |
| Subjects & Faculty Mapping | Full | Manage (own dept) | View assigned | View enrolled |
| Weekly Timetable (conflict check) | Full | Manage (own dept) | View teaching | View class |
| Mark Attendance & `<75%` Alerts | Full | View reports (dept) | **Assigned subjects only** | **Own attendance only** |
| Assignments (File/Link Submit & Grade) | Full | View (dept) | **Publish & grade assigned** | **Submit & track own** |
| Exams & Marks / Results | Full | Schedule & view (dept) | **Assigned subjects only** | **Own results & SGPA** |
| Fees & Mock Receipts *(Demo Only)* | Full | View (dept) | — | **Own ledger & receipt** |
| AI Academic Assistant (`/api/ai/chat`) | Role-scoped | Role-scoped | Role-scoped | Role-scoped |

### Core Highlights
- **Security**: `bcryptjs` password hashing, JWT stored in `HttpOnly` `SameSite=Lax` cookies (also accepts `Authorization: Bearer <token>`), `helmet` security headers, rate-limited auth endpoints, `zod` server-side validation, safe file uploads via `multer` (extension allow-list + 5 MB limit).
- **Attendance Engine**: Automatically calculates `(Attended / Total) × 100` (Present + Late count as attended) and highlights students below **75%** across dashboards, mark sheets, and reports.
- **Synthetic Fee Data**: Fee heads (`Tuition`, `Lab`, `Exam`) and receipt references (`DEMO-RCPT-2026-xxxx`) are clearly labeled as **Demo / Synthetic Data** with no real payment processing.
- **AI Academic Assistant**: Available as a slide-over **Drawer** on every page and as a dedicated `/ai-assistant` page. Connects to `POST /api/ai/chat` using `GEMINI_API_KEY` from `backend/.env` with strictly role-scoped context and a graceful preview mode when the placeholder key is still present.

---

## Project Structure

```
/
├── backend/
│   ├── src/
│   │   ├── config/env.js          # Environment loader & Gemini key check
│   │   ├── db/
│   │   │   ├── database.js        # SQLite schema & WAL connection
│   │   │   ├── seed.js            # Idempotent fictional demo data seeder
│   │   │   └── reset.js           # Drops & re-seeds the demo database
│   │   ├── middleware/            # auth, validate, errorHandler, upload
│   │   ├── routes/                # auth, users, academics, attendance, assignments, fees, exams, dashboard, ai
│   │   ├── utils/                 # RBAC access checks & academic calculators
│   │   └── server.js              # Express app entrypoint
│   ├── uploads/                   # Safe student file submissions (gitignored)
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── api/client.js          # Fetch wrapper w/ credentials & error handling
│   │   ├── components/            # Layout, AIChatPanel, AIAssistantDrawer, ui/*
│   │   ├── context/               # AuthContext, ToastContext
│   │   ├── pages/                 # Login, Dashboard, Academics, Users, Attendance, Assignments, Fees, Exams, Profile, AIAssistant
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   ├── vite.config.js             # Dev proxy /api -> http://localhost:5000
│   └── package.json
├── .env.example                   # Root reference environment template
├── .gitignore                     # Ignores .env, node_modules, *.db, uploads
└── README.md
```

---

## Quick Start (Local Development)

### Prerequisites
- **Node.js v22.5+** (recommended **v24+**, which ships built-in `node:sqlite`)
- **npm 10+**

### 1. Configure Environment Variables
Copy the example env file for the backend:
```powershell
Copy-Item backend/.env.example backend/.env
```
Update `JWT_SECRET` for production and optionally add your Google AI Studio key in `backend/.env`:
```env
GEMINI_API_KEY=your_google_ai_studio_api_key_here
GEMINI_MODEL=gemini-2.0-flash
```
> **Security Note:** Never commit `.env` files. Only `.env.example` files are committed.

### 2. Install Dependencies & Run Backend
```powershell
cd backend
npm install
npm run dev
```
On first launch, the backend automatically initializes `backend/data/campus.db` and seeds the fictional demo dataset. The API runs at `http://localhost:5000` (health check: `GET /api/health`).

To reset the database back to its initial demo state at any time:
```powershell
cd backend
npm run reset-db
```

### 3. Install Dependencies & Run Frontend
Open a second terminal:
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser. Vite proxies `/api/*` directly to `http://localhost:5000`.

### 4. Production Build (Frontend)
```powershell
cd frontend
npm run build
```

---

## Fictional Demo Accounts (Vanguard Institute of Technology)

All seeded users come from `backend/src/db/seed-data.json` with their demo passwords **hashed using `bcryptjs` (cost 10)** before insertion into SQLite. Click any card on the Login screen's Demo Accounts panel to autofill its email and password.

| Role | Name | Reg No. | Email | Demo Input Password |
| :--- | :--- | :--- | :--- | :--- |
| **Admin** | Kavita Deshmukh | `EMP-ADM-001` | `kavita.deshmukh@vanguard-edu.example` | `hashed_demo_pass_admin_123` |
| **Dept. Coordinator (CSE)** | Dr. Raghav Menon | `EMP-CRD-004` | `raghav.menon@vanguard-edu.example` | `hashed_demo_pass_coord_123` |
| **Faculty (CSE)** | Prof. Ananya Kulkarni | `EMP-FAC-012` | `ananya.kulkarni@vanguard-edu.example` | `hashed_demo_pass_fac_01` |
| **Faculty (ECE)** | Prof. Vikramaditya Rao | `EMP-FAC-019` | `vikram.rao@vanguard-edu.example` | `hashed_demo_pass_fac_02` |
| **Student (CSE · Eligible)** | Aarav Nair | `VIT24CS014` | `aarav.nair@vanguard-edu.example` | `hashed_demo_pass_stu_01` |
| **Student (CSE · `66.7%` CS501)** | Meera Iyer | `VIT24CS029` | `meera.iyer@vanguard-edu.example` | `hashed_demo_pass_stu_02` |
| **Student (ECE · `66.7%` EC502)** | Rohan Verma | `VIT24EC008` | `rohan.verma@vanguard-edu.example` | `hashed_demo_pass_stu_03` |
| **Student (ECE · Eligible)** | Priya Banerjee | `VIT24EC021` | `priya.banerjee@vanguard-edu.example` | `hashed_demo_pass_stu_04` |

---

## Key REST API Endpoints

- **Auth**: `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `POST /api/auth/change-password`, `GET /api/auth/demo-accounts`
- **Users**: `GET/POST /api/users`, `GET/PUT/DELETE /api/users/:id`, `PUT /api/users/me`
- **Academics**: `GET/POST/DELETE /api/academics/departments`, `GET/POST/DELETE /api/academics/courses`, `GET/POST/PUT/DELETE /api/academics/subjects`, `GET/POST/DELETE /api/academics/timetable`, `GET /api/academics/faculty-options`
- **Attendance**: `GET /api/attendance/sheet`, `POST /api/attendance/mark`, `GET /api/attendance/my`, `GET /api/attendance/report`
- **Assignments**: `GET/POST /api/assignments`, `DELETE /api/assignments/:id`, `POST /api/assignments/:id/submit`, `GET /api/assignments/:id/submissions`, `GET /api/assignments/submissions/:subId/download`, `PUT /api/assignments/submissions/:subId/grade`
- **Fees (Demo)**: `GET/POST /api/fees`, `PUT /api/fees/:id/payment`, `DELETE /api/fees/:id`
- **Exams & Results**: `GET/POST/DELETE /api/exams`, `GET/POST /api/exams/:id/marks`, `GET /api/exams/my-results`
- **Analytics**: `GET /api/dashboard/summary`
- **AI Assistant**: `GET /api/ai/status`, `POST /api/ai/chat`

---

## Enabling Live Gemini AI Responses

1. Create an API key in [Google AI Studio](https://aistudio.google.com/app/apikey).
2. Add it to `backend/.env`:
   ```env
   GEMINI_API_KEY=AIza...your_key_here
   GEMINI_MODEL=gemini-2.0-flash
   ```
3. Restart the backend server. The AI Assistant drawer and `/ai-assistant` page will automatically switch from **Preview mode** to **Gemini live**.
