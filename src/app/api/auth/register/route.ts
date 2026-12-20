import { prisma } from "@/lib/prisma";
import { hashPassword, setSession } from "@/lib/auth";
import { registerSchema } from "@/lib/validators";
import { handler, ok, err, rateLimit } from "@/lib/api";

export const POST = handler(async (req) => {
  rateLimit(`reg:${req.headers.get("x-forwarded-for") ?? "local"}`);
  const { email, name, password } = registerSchema.parse(await req.json().catch(() => { throw err(400, "BAD_JSON", "Malformed JSON"); }));
  try {
    const u = await prisma.user.create({ data: { email, name, passwordHash: await hashPassword(password) }, select: { id: true, email: true, name: true } });
    await setSession(u.id);
    return ok(u, 201);
  } catch (e: any) {
    if (e?.code === "P2002") throw err(409, "EMAIL_TAKEN", "An account with this email already exists");
    throw e;
  }
});
