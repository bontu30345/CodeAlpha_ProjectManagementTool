import { createServer, type IncomingMessage, type Server as HttpServer, type ServerResponse } from "node:http";
import { randomUUID } from "node:crypto";
import { Server, type Socket } from "socket.io";
import { prisma } from "./prisma";
import { readToken } from "./auth";
import { idParam } from "./validators";

const EVENTS = new Set(["card:created", "card:moved", "card:updated", "card:deleted", "comment:added", "comment:deleted", "board:updated", "notification:created"]);
const ROOM_RE = /^(project:[a-z0-9]+|user:[a-z0-9]+)$/;
const MAX_BODY = 64 * 1024;
const MAX_ROOMS = 20;
const LOOPBACK = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);
const log = (msg: string, extra: Record<string, unknown> = {}) => console.log(JSON.stringify({ t: new Date().toISOString(), svc: "socket", msg, ...extra }));

function cookieValue(header: string | undefined, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) { try { return decodeURIComponent(part.slice(i + 1).trim()); } catch { return null; } }
  }
  return null;
}
function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => { size += c.length; if (size > MAX_BODY) { reject(new Error("too_large")); req.destroy(); return; } chunks.push(c); });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

export function attachSocketServer(httpServer: HttpServer) {
  const io = new Server(httpServer, {
    cors: { origin: process.env.APP_ORIGIN ?? "http://localhost:3000", credentials: true },
    maxHttpBufferSize: 8 * 1024, pingInterval: 20_000, pingTimeout: 20_000,
  });
  io.use((socket, next) => { // same signed session cookie as the REST API
    const token = cookieValue(socket.handshake.headers.cookie, "session");
    const userId = token ? readToken(token) : null;
    if (!userId) return next(new Error("UNAUTHENTICATED"));
    socket.data.userId = userId;
    next();
  });
  io.on("connection", (socket: Socket) => {
    const userId: string = socket.data.userId;
    void socket.join(`user:${userId}`);
    socket.on("join", async (projectId: unknown, ack?: (r: { ok: boolean; code?: string }) => void) => {
      const reply = (r: { ok: boolean; code?: string }) => { if (typeof ack === "function") ack(r); };
      try {
        const parsed = idParam.safeParse(projectId);
        if (!parsed.success) return reply({ ok: false, code: "BAD_ID" });
        const m = await prisma.projectMember.findUnique({ where: { projectId_userId: { projectId: parsed.data, userId } }, select: { id: true } });
        if (!m) return reply({ ok: false, code: "FORBIDDEN" });
        if ([...socket.rooms].filter((r) => r.startsWith("project:")).length >= MAX_ROOMS) return reply({ ok: false, code: "TOO_MANY_ROOMS" });
        await socket.join(`project:${parsed.data}`);
        reply({ ok: true });
      } catch { log("join_failed"); reply({ ok: false, code: "INTERNAL" }); }
    });
    socket.on("leave", (projectId: unknown) => { const p = idParam.safeParse(projectId); if (p.success) void socket.leave(`project:${p.data}`); });
  });
  return io;
}

function createStandaloneServer() {
  let io: Server;
  const httpServer = createServer(async (req: IncomingMessage, res: ServerResponse) => {
    try {
      if (req.method === "GET" && req.url === "/health") { res.writeHead(200, { "content-type": "application/json" }).end('{"ok":true}'); return; }
      if (req.method === "POST" && req.url === "/emit") { // contract used by src/lib/events.ts
        if (process.env.EMIT_ALLOW_REMOTE !== "1" && !LOOPBACK.has(req.socket.remoteAddress ?? "")) { res.writeHead(403).end(); return; }
        if (process.env.EMIT_ALLOW_REMOTE === "1") {
          const secret = process.env.EMIT_SHARED_SECRET;
          if (!secret || req.headers["x-emit-secret"] !== secret) { res.writeHead(403).end(); return; }
        }
        const { room, event, payload } = JSON.parse(await readBody(req)) ?? {};
        if (typeof room !== "string" || !ROOM_RE.test(room) || !EVENTS.has(event)) { res.writeHead(400).end(); return; }
        const isProject = room.startsWith("project:");
        io.to(room).emit(event, { id: randomUUID(), event, ...(isProject ? { projectId: room.slice("project:".length) } : {}), ts: Date.now(), payload: payload ?? {} });
        res.writeHead(204).end(); return;
      }
      if (!req.url?.startsWith("/socket.io")) res.writeHead(404).end();
    } catch (e) {
      if (!res.headersSent) res.writeHead((e as Error).message === "too_large" ? 413 : 400);
      res.end();
    }
  });
  io = attachSocketServer(httpServer);
  return { httpServer, io };
}

if (require.main === module) {
  const port = Number(process.env.SOCKET_PORT ?? 4001);
  const { httpServer, io } = createStandaloneServer();
  httpServer.listen(port, () => log("listening", { port }));
  process.on("unhandledRejection", () => log("unhandled_rejection"));
  const shutdown = () => { log("shutdown"); void io.close(() => { void prisma.$disconnect().finally(() => process.exit(0)); }); setTimeout(() => process.exit(1), 5000).unref(); };
  process.on("SIGINT", shutdown); process.on("SIGTERM", shutdown);
}
