# CodeAlpha_ProjectManagementTool
Trello-style collaborative boards: Next.js (App Router), Prisma, PostgreSQL, Socket.io.

## Setup
1. `npm i` and `cp .env.example .env` (set `DATABASE_URL`, `SESSION_SECRET`)
2. `npx prisma migrate dev` then `npm run db:seed` (demo logins: alice@demo.dev / bob@demo.dev, password `demo-password-1`)
3. `npm run dev` (and `npm run socket` for live updates)
   Socket health: `curl http://localhost:4001/health`
4. `npm test`

Production: run `npx prisma migrate deploy` before starting web. Deploy the web and socket services separately with the same `SESSION_SECRET`, set `NEXT_PUBLIC_SOCKET_URL` to the public socket origin and `APP_ORIGIN` to the web origin. If `EMIT_ALLOW_REMOTE=1`, set matching `EMIT_SHARED_SECRET` on web and socket and protect `/emit` with the `x-emit-secret` header.
Environment: `SOCKET_PORT`, `SOCKET_INTERNAL_URL`, `NEXT_PUBLIC_SOCKET_URL`, `APP_ORIGIN`, `EMIT_ALLOW_REMOTE`, `EMIT_SHARED_SECRET`.
For local development use `NEXT_PUBLIC_SOCKET_URL=http://localhost:4001` and `APP_ORIGIN=http://localhost:3000`. Set `TEST_DATABASE_URL=postgresql://.../pmtool_test` to run database integration tests; unit tests do not require a database.
Use `npx prisma db push` for local schema iteration and `npx prisma migrate deploy` for deployed migrations.
For task-assignment email notifications, set `RESEND_API_KEY` and optionally `RESEND_FROM_EMAIL` (for example a verified domain sender). Email delivery is best-effort: notification creation remains successful if Resend is unavailable or not configured.
Docker compose example: `SESSION_SECRET=... EMIT_SHARED_SECRET=... NEXT_PUBLIC_SOCKET_URL=http://localhost:4001 APP_ORIGIN=http://localhost:3000 docker compose up --build`; run migrations in the web container before start.

## Schema
User, Project, ProjectMember(OWNER|MEMBER), BoardColumn, TaskCard, TaskComment, Notification. Notification types include assignment/reassignment, due-date changes, mentions, comments, moves, and project additions.

## API
`POST /api/auth/{register,login,logout}`, `GET|POST /api/projects`, `PATCH /api/tasks/:id/move`, `GET|POST /api/tasks/:id/comments`.
Notifications: `GET /api/notifications?cursor&limit`, `PATCH /api/notifications/read`.

## Integration test plan
Register (dup email => 409) → login → create project (4 columns) → move card, reload, position persists → two simultaneous moves (one 409) → non-member gets 404 → empty comment 422 → comment pagination via cursor.

## Known limits
- Each project has exactly one owner (its creator).
