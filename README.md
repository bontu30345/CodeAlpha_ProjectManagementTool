# CodeAlpha_ProjectManagementTool
Trello-style collaborative boards: Next.js (App Router), Prisma, PostgreSQL, Socket.io.

## Setup
1. `npm i` and `cp .env.example .env` (set `DATABASE_URL`, `SESSION_SECRET`)
2. `npx prisma migrate dev` then `npm run db:seed` (demo logins: alice@demo.dev / bob@demo.dev, password `demo-password-1`)
3. `npm run dev` (and `npm run socket` for live updates)
4. `npm test`

## Schema
User, Project, ProjectMember(OWNER|MEMBER), BoardColumn, TaskCard, TaskComment. Indexes: member(projectId,userId) unique, column(projectId,position), card(columnId,position), card(assigneeId), comment(taskId,createdAt).

## API
`POST /api/auth/{register,login,logout}`, `GET|POST /api/projects`, `PATCH /api/tasks/:id/move`, `GET|POST /api/tasks/:id/comments`.

## Integration test plan
Register (dup email => 409) → login → create project (4 columns) → move card, reload, position persists → two simultaneous moves (one 409) → non-member gets 404 → empty comment 422 → comment pagination via cursor.
