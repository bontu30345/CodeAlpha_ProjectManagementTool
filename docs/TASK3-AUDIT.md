# CodeAlpha Task 3 Feature Audit

| Area | Feature | Status | Evidence / gap |
|---|---|---|---|
| Auth | Register duplicate email 409 | PASS | `src/app/api/auth/register/route.ts` maps Prisma `P2002` to `EMAIL_TAKEN` 409. |
| Auth | Login generic error | PASS | `src/app/api/auth/login/route.ts` returns the same `INVALID_CREDENTIALS` message for unknown/bad credentials. |
| Auth | Logout | PASS | `src/app/api/auth/logout/route.ts` clears the session. |
| Auth | Cookie HttpOnly/SameSite=Lax/Secure production | PASS | `src/lib/auth.ts` sets HttpOnly, `sameSite: "lax"`, and Secure outside production only. |
| Auth | Signed-out redirect | PASS | Protected pages redirect to `/login`; API auth returns 401 and client redirects. |
| Projects | Create 4 default columns transaction | PASS | `src/app/api/projects/route.ts` creates project, owner membership, and four defaults in one transaction. |
| Projects | List only mine | PASS | project queries are membership-filtered. |
| Projects | Slug URLs | PASS | project create stores a slug and board page resolves id or slug. |
| Projects | Rename/description/roles/members panel | FIXED | Member-role select and leave-project control added to `ProjectsDashboard`; routes enforce owner/last-owner rules. Browser interaction remains NOT VERIFIED. |
| Boards/cards | CRUD, assign, move, delete | PASS | routes/components exist; touch column select and drag behavior depend on browser verification. |
| Boards/cards | 409 conflict toast/refresh | PASS | move route returns conflict and board handles refresh action. |
| Comments | Add/list/paginate/delete/count | PASS | routes and live/comment count UI exist; database integration was not run without TEST_DATABASE_URL. |
| Notifications | Bell/read/live/poll/rooms | PASS | bell, notification API/socket rooms and fallback polling exist; browser/socket end-to-end not shared. |
| Security | Membership checks/secrets/XSS/gitignore/rate limit | PASS | routes use requireRole/404; React escapes text; `.env*` ignored; auth routes rate-limit. |
| Quality | Responsive/demo controls/docs | PARTIAL | demo controls are hidden in production; responsive/browser measurements not verified; README/RUNBOOK present and need final refresh. |

## Known NOT VERIFIED
- Cross-browser/account flows and exact 320/375/768/1024/1440 layouts.
- TEST_DATABASE_URL-gated integration suites (environment unset).
- Live socket restart/cookie/browser behavior.
