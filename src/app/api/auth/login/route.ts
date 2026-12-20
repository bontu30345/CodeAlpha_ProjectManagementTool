import { prisma } from "@/lib/prisma";
import { verifyPassword, setSession } from "@/lib/auth";
import { loginSchema } from "@/lib/validators";
import { handler, ok, err, rateLimit } from "@/lib/api";

export const POST = handler(async (req) => {
  rateLimit(`login:${req.headers.get("x-forwarded-for") ?? "local"}`);
  const { email, password } = loginSchema.parse(await req.json().catch(() => { throw err(400, "BAD_JSON", "Malformed JSON"); }));
  const u = await prisma.user.findUnique({ where: { email } });
  // Same error for unknown email and bad password: no account enumeration.
  if (!u || !(await verifyPassword(password, u.passwordHash))) throw err(401, "INVALID_CREDENTIALS", "Email or password is incorrect");
  await setSession(u.id);
  return ok({ id: u.id, email: u.email, name: u.name });
});
