# DynoMoves Team Tracker

A full-stack, real-time Slack-style team collaboration and tracking workspace built with **React, TypeScript, Tailwind CSS, Node.js, Express, Socket.IO, and SQLite**.

## Features

- **Authentication & Team Profiles**: Sign in, create new teammate accounts (bcrypt + JWT), custom status emoji/text, live online/busy/away presence, and 1-click demo accounts.
- **Slack-Style Messaging**: Public & private channels, Direct Messages, slide-over threaded replies, emoji reactions, message editing/deleting, pinned message filters, live typing indicators, unread badges, and real file uploads with inline image previews.
- **Sprint Task Board (Kanban & List)**: Drag-and-drop columns (`Backlog`, `To Do`, `In Progress`, `In Review`, `Done`), priorities, assignees, tags, due dates, auto-incrementing `DYN-XXX` keys, and automatic task status broadcasts into linked channels.
- **Daily Check-ins & Attendance**: Live shift clock-in/clock-out stopwatch, real-time team attendance roster, daily standup check-ins with mood selection, and automatic sharing to `#daily-standups`.
- **Time Tracking & Team Workload**: Live stopwatch linked to tasks, manual time logging, billable utilization KPIs, per-member workload distribution chart, and one-click CSV timesheet export.
- **Global Command Palette & Dark/Light Mode**: Press `Ctrl+K` (`Cmd+K`) to search channels, messages, tasks, and teammates instantly, and toggle smoothly between Dark and Light themes.

## Getting Started

```bash
# Install all dependencies (root, server, client)
npm run install:all

# Run both backend (port 4000) and frontend (port 5173) in dev mode
npm run dev
```

Open **http://localhost:5173** in your browser.

### Demo Accounts (password: `password123`)
- `alex@dynomoves.io` — Alex Rivera (Founder & Ops Lead)
- `maya@dynomoves.io` — Maya Chen (Staff Frontend Engineer)
- `jordan@dynomoves.io` — Jordan Patel (Backend & Systems)
- `sofia@dynomoves.io` — Sofia Morales (Product Designer)
- `liam@dynomoves.io` — Liam Brooks (Growth & Logistics)

### Production Build

```bash
npm run build
npm start
```

The Express server automatically serves `client/dist` on **http://localhost:4000**.

## Deploy Live (Railway or Render)

This repository includes `Dockerfile`, `railway.toml`, and `render.yaml` configured for Node.js 24 (`node:sqlite`), WebSockets, and persistent storage under `/data`.

### Deploy on Railway (Recommended)
1. Push this repo to GitHub.
2. On [Railway](https://railway.com), click **New Project → Deploy from GitHub repo** and select this repository.
3. Railway automatically detects `Dockerfile` and `railway.toml`.
4. Add a **Volume** mounted at `/data` (persists SQLite database + uploaded files).
5. Under **Variables**, set:
   - `JWT_SECRET` = *(a long random secret string)*
   - `DATA_DIR` = `/data`
6. Under **Settings → Networking**, click **Generate Domain** to get your live HTTPS link.

### Deploy on Render
1. Push this repo to GitHub.
2. On [Render](https://render.com), click **New → Blueprint** and select this repository.
3. Render reads `render.yaml` automatically (Docker runtime, `/api/health` check, auto-generated `JWT_SECRET`, and a 1 GB persistent disk at `/data`).
   - *Note: Render persistent disks require the Starter plan (or remove the `disk:` block in `render.yaml` to test on Render's free tier without persistence across restarts).*

