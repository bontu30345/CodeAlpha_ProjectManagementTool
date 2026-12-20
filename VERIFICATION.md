# Verification checklist

1. **Setup & DB**: `cp .env.example .env`; set `DATABASE_URL` and a 32+ char `SESSION_SECRET` (`openssl rand -hex 32`). Run `npm i`, then `npm run db:migrate` (or `db:push`) and `npm run db:seed`. Expect no errors and users `alice@demo.dev` / `bob@demo.dev` (password `demo-password-1`).
2. **Auth & 404 guard**: registering an existing email shows the 409 message. Signed out, `/projects` redirects to `/login`. Signed in as a user who is not a member, `/projects/<id>/board` and `GET /api/projects/<id>` both return 404, identical to a made-up id. A bad id returns 400 from the API.
3. **Move persistence + 409**: drag a card to another column, reload: it stays. In two browsers on the same board, move the same card in both without refreshing: the second move is undone and a "Refresh board" toast appears.
4. **Socket fallback**: with `npm run socket` running, a move in one window appears in the other and the status line says live. Stop the socket server: the status line shows offline, card create/move/comment still succeed via REST, and the board re-syncs within 30s. Restart it: status returns to live.
5. **Vitest & build**: `npm test` (ordering, permissions, board-state) passes; `npm run typecheck` and `npm run build` complete without errors.
