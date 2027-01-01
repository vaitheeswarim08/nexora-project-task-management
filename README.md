# NEXORA — Smart Project & Team Management Platform

> **Plan Smarter. Work Better. Achieve More.**

NEXORA is a full-stack multi-user SaaS platform designed for collaborative project management, task execution, analytics, workload balancing, and decision tracking. It includes an instant **Explore Live Demo** mode showcasing the **TechNova Solutions** sample workspace without requiring sign-up.

---

## Key Features

- **Authentication & Role-Based Access Control (RBAC)**: JWT + `bcryptjs` password hashing with `Admin`, `Project Manager`, and `Team Member` roles enforced on the backend.
- **Explore Live Demo (`TechNova Solutions`)**: Instant, zero-login interactive workspace with **8 Projects** (5 Active, 2 Completed, 1 On Hold), **64 Tasks**, and **12 Team Members**. Demo edits stay in browser memory and never touch real database records.
- **13 Integrated Modules**:
  1. Dashboard (KPIs, charts, risk alerts, deadlines, activity log)
  2. Projects (Grid/Table views, CRUD, filters, project discussions)
  3. Tasks (Filterable, sortable, paginated table, CSV export, subtasks, attachments, comments)
  4. Kanban Board (Drag-and-drop with predecessor dependency blocking checks)
  5. Team Members (Directory, profiles, invitations, role management)
  6. Analytics (Project progress, task status, priority, team productivity, monthly activity)
  7. Notifications (Real-time Socket.io alerts with REST fallback and read/unread state)
  8. Calendar (Interactive monthly deadline schedule with overdue highlights)
  9. Workload Management (Capacity tracking, overload alerts, rebalancing tips)
  10. Project Timeline (Gantt-style schedule with today marker)
  11. Decision Diary (Problem, solution, reasoning, impact linked to projects)
  12. Project Templates (Website Development, Mobile App Development, Marketing Campaign, Software Testing, Product Launch)
  13. Settings (Profile, organization, theme, notification preferences, password change, storage mode status)
- **Rule-Based Task Risk Detection**: Transparent, deterministic checks (overdue, due soon, critical/high priority pending, blocked dependencies, overloaded assignee) with explicit reasons. No fabricated AI claims.
- **Light & Dark Mode**: Full dual-theme support with Tailwind CSS v4.

---

## Technology Stack

- **Frontend**: React 19, Vite, TypeScript, Tailwind CSS v4, React Router, Axios, Recharts, Lucide React, Socket.io Client
- **Backend**: Node.js, Express, REST API, Socket.io, Zod validation, Multer (safe uploads), Helmet, Scoped CORS
- **Database**: MongoDB Atlas & Mongoose (`server/models/index.ts`). When `MONGODB_URI` is unset, the backend transparently uses a local persistent JSON file store (`.data/nexora-store.json`) and displays the active storage mode in **Settings**.
- **Security**: `bcryptjs` password hashes, JWT Bearer tokens kept in application memory (never in `localStorage`), server-side RBAC, organization-level data isolation, MIME/size upload checks, and path traversal confinement.

---

## Project Architecture

```text
├── server.ts                       # Express + Socket.io + Vite middleware entry point
├── server/
│   ├── config/
│   │   ├── env.ts                  # Safe environment variable loader
│   │   └── db.ts                   # MongoDB Atlas connection with local-file fallback
│   ├── middleware/
│   │   └── auth.ts                 # JWT verification & RBAC authorize() helpers
│   ├── models/
│   │   └── index.ts                # All 11 Mongoose models
│   ├── routes/
│   │   └── api.ts                  # Complete REST API endpoints
│   ├── services/
│   │   ├── repository.ts           # Dual-mode MongoDB / JSON data repository
│   │   └── automationService.ts    # Rule-based workflow automations
│   └── socket.ts                   # Room-isolated Socket.io real-time server
├── src/
│   ├── App.tsx                     # React Router routes & protected shell
│   ├── index.css                   # Tailwind v4 + dark variant + typography tokens
│   ├── types/nexora.ts             # Shared TypeScript interfaces
│   ├── utils/                      # Risk engine, templates, formatting helpers
│   ├── data/demoData.ts            # TechNova Solutions demo snapshot (8 / 64 / 12)
│   ├── services/api.ts             # Axios client (in-memory Bearer token)
│   ├── context/NexoraContext.tsx   # Auth, Demo Mode, CRUD actions, Socket.io sync
│   ├── components/                 # AppLayout, Modal, TaskDetailModal, Avatar, Logo, Toasts
│   └── pages/                      # Auth + all 13 feature modules
├── .env.example                    # Environment variable template (no secrets)
└── README.md
```

---

## REST API Overview

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Health check & active `storageMode` |
| `GET` | `/api/templates` | Public | Reusable project templates |
| `POST` | `/api/auth/register` | Public | Create user + organization (Admin) |
| `POST` | `/api/auth/login` | Public | Authenticate and issue JWT |
| `GET` | `/api/auth/me` | Auth | Fetch current user profile |
| `PATCH` | `/api/auth/profile` | Auth | Update profile & notification prefs |
| `POST` | `/api/auth/change-password` | Auth | Update password with bcrypt |
| `GET` | `/api/workspace` | Auth | Load org-scoped workspace snapshot |
| `PATCH` | `/api/organization` | Admin | Edit organization details |
| `POST` | `/api/members/invite` | Admin / PM | Create member invitation |
| `PATCH` | `/api/members/:id/role` | Admin | Change member role |
| `DELETE` | `/api/members/:id` | Admin | Remove member |
| `GET / POST` | `/api/projects` | Auth / Admin+PM | List or create projects |
| `POST` | `/api/projects/from-template/:id` | Admin / PM | Spawn project + starter tasks |
| `PATCH / DELETE` | `/api/projects/:id` | Admin / PM | Update or delete project |
| `GET / POST` | `/api/tasks` | Auth / Admin+PM | List or create tasks |
| `PATCH` | `/api/tasks/:id` | Role-scoped | Update task / move Kanban (checks dependencies) |
| `DELETE` | `/api/tasks/:id` | Admin / PM | Delete task |
| `POST` | `/api/tasks/:id/attachments` | Auth | Upload validated attachment |
| `POST` | `/api/comments` | Auth | Post comment with `@mentions` |
| `GET / POST / DELETE` | `/api/decisions` | Auth / Admin+PM | Decision Diary CRUD |
| `GET / PATCH / POST` | `/api/notifications` | Auth | Read notifications & mark read |
| `GET` | `/api/analytics/summary` | Auth | Live KPIs, workload, and risks |
| `POST` | `/api/automations/deadline-check` | Admin / PM | Trigger overdue/due-soon alerts |

---

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in optional values (`MONGODB_URI`, `JWT_SECRET`, `CLOUDINARY_*`):
   ```bash
   cp .env.example .env
   ```
3. Start the full-stack server (Express API + Socket.io + Vite frontend on port `3000`):
   ```bash
   npm run dev
   ```
4. Build for production:
   ```bash
   npm run build
   ```

---

## GitHub & Deployment Guide

Suggested repository name: **`nexora-project-management`**

- **Never commit `.env` or `.data/`**. Confirm `.gitignore` excludes them before pushing.
- **MongoDB Atlas**: Create a free M0 cluster, create a database user, allow network access, and copy the connection string into `MONGODB_URI`.
- **Render (Backend)** / **Vercel (Frontend)**: Set `MONGODB_URI`, `JWT_SECRET`, and `CORS_ORIGINS` in the hosting dashboard. Keep all private keys strictly server-side.

---

## Beginner-Friendly Guide

- **How React connects to Express**: Every button and form calls functions inside `src/context/NexoraContext.tsx`, which sends HTTP requests via Axios (`src/services/api.ts`) to `/api/*` endpoints on `server/routes/api.ts`.
- **How MongoDB stores data**: All 11 collections are defined in `server/models/index.ts`. When `MONGODB_URI` is set, Mongoose persists everything in MongoDB Atlas; otherwise, the server transparently stores data in `.data/nexora-store.json`.
- **How authentication works**: Passwords are salted and hashed using `bcryptjs`. On login, the server returns a signed JWT held inside React memory and sent on every protected request as `Authorization: Bearer <token>`.
- **How Demo Mode works**: Clicking **Explore Live Demo** loads `buildTechNovaDemoSnapshot()` into browser state with zero authentication and zero writes to the backend database. Clicking **Exit Demo** clears it and returns to `/login`.
