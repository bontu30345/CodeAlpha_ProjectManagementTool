import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { randomUUID } from "node:crypto";
import { prisma } from "./prisma";
import { currentUserId } from "./auth";
import { can, type Action, type Role } from "./permissions";

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) { super(message); }
}
export const err = (s: number, c: string, m: string, d?: unknown) => new ApiError(s, c, m, d);

export function log(rid: string, msg: string, extra: Record<string, unknown> = {}) {
  // Never log bodies, emails, cookies or hashes.
  console.log(JSON.stringify({ t: new Date().toISOString(), rid, msg, ...extra }));
}

/** Wraps a handler: request id, uniform error envelope, Zod -> 422, DB down -> 503. */
export function handler(fn: (req: Request, ctx: any, rid: string) => Promise<Response>) {
  return async (req: Request, ctx: any) => {
    const rid = req.headers.get("x-request-id") ?? randomUUID();
    const t0 = Date.now();
    let res: Response;
    try { res = await fn(req, ctx, rid); }
    catch (e) {
      const body = (s: number, code: string, message: string, details?: unknown) =>
        NextResponse.json({ error: { code, message, details } }, { status: s });
      if (e instanceof ApiError) res = body(e.status, e.code, e.message, e.details);
      else if (e instanceof ZodError) res = body(422, "VALIDATION_ERROR", "Invalid request", e.flatten().fieldErrors);
      else if ((e as any)?.code === "P2034") res = body(409, "CONFLICT", "Request conflict, please retry");
      else if ((e as any)?.code === "P1001" || (e as any)?.code === "P2024") res = body(503, "DB_UNAVAILABLE", "Database unavailable, try again");
      else {
        const error = e instanceof Error ? e : new Error(String(e));
        log(rid, "unhandled", { name: error.name, message: error.message, stack: error.stack });
        res = body(500, "INTERNAL", "Something went wrong");
      }
    }
    res.headers.set("x-request-id", rid);
    log(rid, "req", { method: req.method, path: new URL(req.url).pathname, status: res.status, ms: Date.now() - t0 });
    return res;
  };
}
export const ok = (data: unknown, status = 200) => NextResponse.json({ data }, { status });

export async function requireUser(): Promise<string> {
  const id = await currentUserId();
  if (!id) throw err(401, "UNAUTHENTICATED", "Sign in required");
  return id;
}
/** Membership check on EVERY endpoint. Non-members get 404 to avoid leaking existence. */
export async function requireRole(projectId: string, userId: string, action: Action): Promise<Role> {
  const m = await prisma.projectMember.findUnique({ where: { projectId_userId: { projectId, userId } }, select: { role: true } });
  if (!m) throw err(404, "NOT_FOUND", "Not found");
  if (!can(m.role, action)) throw err(403, "FORBIDDEN", "You don't have permission");
  return m.role;
}

// Simple in-memory limiter hook; swap for Redis when running >1 instance.
const hits = new Map<string, { n: number; reset: number }>();
export function rateLimit(key: string, max = 10, windowMs = 60_000) {
  const now = Date.now(), h = hits.get(key);
  if (!h || h.reset < now) { hits.set(key, { n: 1, reset: now + windowMs }); return; }
  if (++h.n > max) throw err(429, "RATE_LIMITED", "Too many attempts, wait a minute");
}
