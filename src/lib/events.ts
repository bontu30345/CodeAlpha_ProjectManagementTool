// Fire-and-forget: called AFTER the DB commit; failure is logged, never thrown.
export type BoardEvent = "card:created" | "card:moved" | "card:updated" | "card:deleted" | "comment:added" | "comment:deleted" | "board:updated";
export type SocketEvent = BoardEvent | "notification:created";

async function post(url: string, room: string, event: SocketEvent, payload: Record<string, unknown>) {
  try {
    const secret = process.env.EMIT_SHARED_SECRET;
    const response = await fetch(`${url}/emit`, { method: "POST", headers: { "content-type": "application/json", ...(secret ? { "x-emit-secret": secret } : {}) },
      body: JSON.stringify({ room, event, payload }), signal: AbortSignal.timeout(500) });
    if (!response.ok) console.warn("socket_emit_failed", { status: response.status });
  } catch {
    console.warn("socket_emit_failed");
  }
}

export async function emit(projectId: string, event: BoardEvent, payload: Record<string, unknown>) {
  const url = process.env.SOCKET_INTERNAL_URL ?? `http://localhost:${process.env.SOCKET_PORT ?? 4001}`;
  await post(url, `project:${projectId}`, event, payload);
}

export async function emitToUser(userId: string, event: "notification:created", payload: Record<string, unknown>) {
  const url = process.env.SOCKET_INTERNAL_URL ?? `http://localhost:${process.env.SOCKET_PORT ?? 4001}`;
  await post(url, `user:${userId}`, event, payload);
}
