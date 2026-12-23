# DynoMoves Team Tracker

A production-ready, real-time team workspace for DynoMoves built with **React, TypeScript, Tailwind CSS, Node.js, Express, Socket.IO, and SQLite**.

## Features

- **Phone + Password Authentication**: Secure bcrypt (cost 12) + JWT sessions, rate-limited auth endpoints, first-user Workspace Admin setup, and Admin member onboarding & role management.
- **Channels, DMs, Threads & File Sharing**: Public & private channels with membership access control, direct messages, slide-over threaded replies, emoji reactions, message editing/deleting, pinned filters, live typing indicators, and validated file uploads.
- **Task & Sprint Board**: Drag-and-drop Kanban & List views with priorities, assignees, estimates, due dates, and automatic channel status updates.
- **Attendance & Daily Check-ins**: Live shift clock-in/clock-out tracking, active team roster, and daily standups shared to `#daily-standups`.
- **Time Tracking & Workload**: Live task-linked stopwatch, manual logging, billable utilization metrics, workload breakdown, and CSV timesheet export.
- **Global Search & Dark/Light Mode**: Instant `Ctrl+K` (`Cmd+K`) command palette across channels, messages, tasks, and teammates.

## Local Development

```bash
npm run install:all
npm run dev
```

Open **http://localhost:5173** and create the first Workspace Admin account using your phone number and password.

## Production Deployment

Set the required environment variables (see `.env.example`):
- `NODE_ENV=production`
- `JWT_SECRET` *(required, minimum 24 characters)*
- `DATA_DIR=/data` *(persistent volume path for SQLite database and uploads)*

```bash
docker build -t dynomoves-team-tracker:latest .
docker run -d --name dynomoves-team-tracker --restart unless-stopped -p 127.0.0.1:4000:4000 --env-file .env -v /opt/dynomoves-team-tracker/data:/data dynomoves-team-tracker:latest
```
