import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { db } from "@/lib/db";

export type Role = "SUPER_ADMIN" | "OWNER" | "CASHIER";
export const ROLES: Role[] = ["SUPER_ADMIN", "OWNER", "CASHIER"];
export type SessionUser = { id: string; username: string; name: string; role: Role; branchId: string | null };

export const SESSION_COOKIE = "dopa_session";
const DAY = 86_400_000;
export const REMEMBER_MS = 90 * DAY; // "Remember this device": rolling 90 days
const SHORT_MS = 12 * 3_600_000; // otherwise: one working day, cookie dies with the browser

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

export async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString("hex")}$${(await scrypt(pw, salt, 64)).toString("hex")}`;
}

export async function verifyPassword(pw: string, stored: string) {
  const [, salt, hash] = stored.split("$");
  if (!salt || !hash) return false;
  const a = await scrypt(pw, Buffer.from(salt, "hex"), 64);
  const b = Buffer.from(hash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

const sha = (t: string) => createHash("sha256").update(t).digest("hex");

export async function createSession(userId: string, remember: boolean, userAgent: string) {
  const token = randomBytes(32).toString("base64url");
  await db.session.create({
    data: { id: sha(token), userId, remember, userAgent: userAgent.slice(0, 200), expiresAt: new Date(Date.now() + (remember ? REMEMBER_MS : SHORT_MS)) },
  });
  return token;
}

export const revokeSession = (token: string) => db.session.deleteMany({ where: { id: sha(token) } });
export const revokeUserSessions = (userId: string) => db.session.deleteMany({ where: { userId } });
/** Every device of this user except the one holding `token` (after changing your own password). */
export const revokeOtherSessions = (userId: string, token: string) => db.session.deleteMany({ where: { userId, id: { not: sha(token) } } });

/** Account hierarchy: the super admin manages everyone; owners manage owners and cashiers, never the super admin; cashiers manage nobody. Checked server-side on every user write. */
export const canManage = (actor: Role, target: Role) => actor === "SUPER_ADMIN" || (actor === "OWNER" && target !== "SUPER_ADMIN");
/** Roles a viewer may see or assign. Only the super admin ever learns the SUPER_ADMIN role exists. */
export const visibleRoles = (viewer: Role): Role[] => (viewer === "SUPER_ADMIN" ? ROLES : ROLES.filter((r) => r !== "SUPER_ADMIN"));

/**
 * Resolves a cookie token to its user. `renewed` is set when a remembered session was slid forward
 * (at most once a day), so the caller can re-issue the cookie with a fresh max-age.
 */
export async function readSession(token: string | undefined): Promise<{ user: SessionUser; renewed: boolean; remember: boolean } | null> {
  if (!token) return null;
  const s = await db.session.findUnique({ where: { id: sha(token) }, include: { user: true } });
  if (!s || s.expiresAt.getTime() < Date.now() || !s.user.isActive) return null;
  let renewed = false;
  if (Date.now() - s.lastSeenAt.getTime() > DAY) {
    renewed = s.remember;
    await db.session.update({
      where: { id: s.id },
      data: { lastSeenAt: new Date(), ...(s.remember && { expiresAt: new Date(Date.now() + REMEMBER_MS) }) },
    });
  }
  const { id, username, name, role, branchId } = s.user;
  return { user: { id, username, name, role: role as Role, branchId }, renewed, remember: s.remember };
}

/** Current user in a server component or route handler (proxy has already rejected anonymous requests). */
export async function currentUser() {
  return (await readSession((await cookies()).get(SESSION_COOKIE)?.value))?.user ?? null;
}

export function cookieOptions(req: Request, remember: boolean) {
  const https = req.headers.get("x-forwarded-proto")?.split(",")[0].trim() === "https" || new URL(req.url).protocol === "https:";
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: https || process.env.NODE_ENV === "production",
    path: "/",
    ...(remember && { maxAge: REMEMBER_MS / 1000 }),
  };
}

// Super-admin-only areas: branch/printer/hours settings, menu & pricing & modifiers, QR codes.
// Users is open to owners too: the user API itself keeps them away from the super admin (canManage).
export const SUPER_ONLY = ["/admin/branches", "/admin/menu", "/admin/qr", "/api/admin/branches", "/api/admin/categories", "/api/admin/items", "/api/admin/modifier-groups", "/api/admin/menu"];
const under = (path: string, prefix: string) => path === prefix || path.startsWith(prefix + "/");

/** null = allowed; otherwise where a page request should be sent instead. */
export function denyRedirect(role: Role, path: string): string | null {
  const admin = under(path, "/admin") || under(path, "/api/admin");
  if (!admin) return null; // /pos, /api/pos, /api/shifts, /api/upload: every signed-in role
  if (role === "CASHIER") return "/pos";
  if (role !== "SUPER_ADMIN" && SUPER_ONLY.some((p) => under(path, p))) return "/admin";
  return null;
}
