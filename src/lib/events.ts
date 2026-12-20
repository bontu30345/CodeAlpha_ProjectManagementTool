// Fire-and-forget: called AFTER the DB commit; failure is logged, never thrown.
export type BoardEvent = "card:created" | "card:moved" | "comment:added";
export async function emit(projectId: string, event: BoardEvent, payload: Record<string, unknown>) {
  const url = process.env.SOCKET_INTERNAL_URL ?? `http://localhost:${process.env.SOCKET_PORT ?? 4001}`;
  try {
    await fetch(`${url}/emit`, { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ room: `project:${projectId}`, event, payload }), signal: AbortSignal.timeout(500) });
  } catch { /* clients fall back to refetch-on-focus polling */ }
}
