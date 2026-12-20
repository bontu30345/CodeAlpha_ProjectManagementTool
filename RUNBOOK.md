# Runbook
- **Stale board / 409 STALE_VERSION**: expected under concurrent moves; client refetches. Persistent => check clock/replica lag.
- **Migration drift**: `npx prisma migrate status`; never edit applied migrations; use `migrate deploy` in prod.
- **Cookie not sticking**: `Secure` cookies are dropped on http. Prod must be HTTPS; localhost works because Secure is off outside production. Check `SESSION_SECRET` is identical across instances.
- **WebSocket reconnect loop**: confirm `NEXT_PUBLIC_SOCKET_URL`, CORS origin, proxy upgrade headers; clients use capped exponential backoff.
- **503 DB_UNAVAILABLE**: check `connect_timeout` and pool size. Trace any request by its `x-request-id` in logs.
