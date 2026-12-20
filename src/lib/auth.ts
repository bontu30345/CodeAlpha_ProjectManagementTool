import { randomBytes, scrypt as _scrypt, timingSafeEqual, createHmac } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
const scrypt = promisify(_scrypt) as (p: string, s: Buffer, n: number) => Promise<Buffer>;
const COOKIE = "session";
const TTL_S = 60 * 60 * 24 * 7;

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET must be set (>=32 chars)");
  return s;
}
export async function hashPassword(pw: string): Promise<string> {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${(await scrypt(pw, salt, 64)).toString("hex")}`;
}
export async function verifyPassword(pw: string, stored: string): Promise<boolean> {
  const [s, h] = stored.split(":");
  if (!s || !h) return false;
  const a = Buffer.from(h, "hex"), b = await scrypt(pw, Buffer.from(s, "hex"), 64);
  return a.length === b.length && timingSafeEqual(a, b);
}
const sign = (p: string) => createHmac("sha256", secret()).update(p).digest("base64url");
export function makeToken(userId: string, now = Date.now()): string {
  const p = `${userId}.${Math.floor(now / 1000) + TTL_S}`;
  return `${p}.${sign(p)}`;
}
export function readToken(t: string, now = Date.now()): string | null {
  const i = t.lastIndexOf("."); if (i < 0) return null;
  const p = t.slice(0, i), sig = Buffer.from(t.slice(i + 1)), exp = Buffer.from(sign(p));
  if (sig.length !== exp.length || !timingSafeEqual(sig, exp)) return null;
  const [uid, e] = p.split("."); return Number(e) * 1000 > now ? uid : null;
}
export async function setSession(userId: string) {
  (await cookies()).set(COOKIE, makeToken(userId), {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: TTL_S,
    secure: process.env.NODE_ENV === "production", // localhost http would drop Secure cookies
  });
}
export async function clearSession() { (await cookies()).delete(COOKIE); }
export async function currentUserId(): Promise<string | null> {
  const t = (await cookies()).get(COOKIE)?.value; return t ? readToken(t) : null;
}
