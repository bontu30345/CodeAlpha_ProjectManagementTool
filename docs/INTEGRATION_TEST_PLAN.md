# Integration test plan

1. Register an existing email and assert 409, then register/login with two users.
2. Create a project and add the second user. Verify the member appears only to project members.
3. Assign a card to the second user and verify an avatar and live/REST notification.
4. Open two sessions, comment as one user, and verify live comment de-duplication and recipient notifications in the other.
5. Move a card, reload, and verify persistence.
6. Issue simultaneous moves and verify the stale session receives 409 and refreshes.
7. Open the board as a non-member and verify 404; open unauthenticated and verify redirect to `/login`.
8. Remove a member and verify assigned cards become unassigned; verify the last owner cannot be removed/demoted.
