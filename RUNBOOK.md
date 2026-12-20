# Runbook
- **Stale board / 409 STALE_VERSION**: expected under concurrent moves; client refetches. Persistent => check clock/replica lag.
- **Migration drift**: `npx prisma migrate status`; never edit applied migrations; use `migrate deploy` in prod.
- **Cookie not sticking**: `Secure` cookies are dropped on http. Prod must be HTTPS; localhost works because Secure is off outside production. Check `SESSION_SECRET` is identical across instances.
- **WebSocket reconnect loop**: confirm `NEXT_PUBLIC_SOCKET_URL`, CORS origin, proxy upgrade headers; clients use capped exponential backoff.
- **503 DB_UNAVAILABLE**: check `connect_timeout` and pool size. Trace any request by its `x-request-id` in logs.
- **Socket not connecting**: verify `NEXT_PUBLIC_SOCKET_URL`, `APP_ORIGIN`, `SOCKET_PORT`, and proxy WebSocket upgrade support. Check `curl http://localhost:4001/health`.
- **Cookie/CORS**: socket auth reads the `session` cookie; `withCredentials` must be enabled and the socket CORS origin must match `APP_ORIGIN`. Different ports are allowed on localhost, but HTTPS/proxy deployments need matching secure-cookie/CORS configuration.
- **Notification backlog**: REST `GET /api/notifications` remains the fallback. Verify unreadCount and run `PATCH /api/notifications/read` with `{ all: true }`; inspect for stuck emit-processes only after DB notification writes succeed.
