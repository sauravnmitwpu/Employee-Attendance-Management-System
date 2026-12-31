# Chronicle Attendance — AI-Enhanced MERN Workforce Platform

Full-stack **Employee Attendance & Leave Management System** built on the **MERN stack** (MongoDB, Express.js, React 19, Node.js) with **genuine Mongoose ODM schemas**, **server-side Gemini AI**, **Docker**, **Cloud deployment blueprints** (Google Cloud Run, Render, MongoDB Atlas), and **GitHub Actions CI/CD**.

## Key Features

- **Genuine Mongoose ODM + Zero-Config MongoDB**:
  - Uses real Mongoose schemas (`User`, `Attendance`, `Leave`, `Announcement`, `AiInsight`, `AiChatSession`) with compound unique index `{ employee: 1, date: 1 }` preventing duplicate check-ins atomically.
  - Connects to `MONGODB_URI` when configured (Docker Compose `mongo:7` or MongoDB Atlas); automatically boots an in-memory MongoDB server (`mongodb-memory-server`) and seeds demo data when `MONGODB_URI` is unset.
- **Role-Based Authentication**: bcrypt password hashing (`select: false`), JWT verification, IP login rate limiting, and strict Admin vs. Employee route isolation.
- **Server-Side Gemini AI Workflows**:
  1. **Attendance Anomaly & Insights Briefing** on the Admin Dashboard (14-day late clusters, overtime spikes, missed check-outs).
  2. **AI Leave Assistant & Smart Policy Drafter** inside Leave submission, Leave review comments, and Department Notices.
  3. **AI Workforce Q&A Copilot** for admins with persistent multi-turn MongoDB chat history grounded in live snapshot metrics.
  4. **AI Executive Report Summaries** paired with formula-injection-safe CSV exports.
- **Academic Editorial Warm-Slate UI**: Crisp daylight workspace using `Fraunces` serif display headings, `DM Sans` body typography, and `JetBrains Mono` tabular figures.

## Demo Accounts

| Role | Email | Password |
| :--- | :--- | :--- |
| Administrator | `admin@company.com` | `admin123` |
| Employee | `sarah@company.com` | `emp123` |
| Employee | `alex@company.com` | `emp123` |

## Local Development (Zero-Config)

```bash
npm install
npm run dev
```

Visit `http://localhost:3000`. The server automatically launches the in-memory MongoDB server, builds indexes, and seeds demo accounts.

## Run with Docker Compose (App + MongoDB 7)

```bash
export GEMINI_API_KEY="your-key-here"
export JWT_SECRET="replace-with-32-char-secret"
docker compose up --build
```

Check container and database status at `http://localhost:3000/api/health`.

## Cloud Deployment Blueprints

- **MongoDB Atlas**: Provision a free M0 cluster, copy the SRV URI, and set `MONGODB_URI` in your cloud platform environment.
- **Google Cloud Run**: Update the image/project placeholders in `cloudrun.yaml`, attach Secret Manager entries for `MONGODB_URI`, `JWT_SECRET`, and `GEMINI_API_KEY`, then deploy with `gcloud run services replace cloudrun.yaml`.
- **Render**: Connect this repository; `render.yaml` configures the Docker web service and `/api/health` check automatically.
- **CI/CD**: `.github/workflows/ci.yml` verifies TypeScript types, Vite build, automated tests, and the Docker image build on every push/PR to `main`.
