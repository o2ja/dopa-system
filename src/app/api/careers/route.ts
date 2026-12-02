import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { guard, Invalid, oneOf, readBody, str } from "@/app/api/admin/_util";
import { ROLE_IDS, SCHEDULES } from "@/components/customer/careers";

const PHONE = /^\+?[0-9 ()-]{7,20}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Public: the /careers application form. ponytail: honeypot only, add a per-IP rate limit if spam shows up.
export const POST = guard(async (req: Request) => {
  const b = await readBody(req);
  const text = (k: string, label: string, o: Parameters<typeof str>[3]) => str(b, k, label, o) ?? "";
  if (typeof b.website === "string" && b.website) return NextResponse.json({ ok: true }); // bots fill the hidden field

  const phone = text("phone", "Phone", { max: 20 });
  if (!PHONE.test(phone)) throw new Invalid("Enter a valid phone number");
  const email = text("email", "Email", { optional: true, allowEmpty: true, max: 120 });
  if (email && !EMAIL.test(email)) throw new Invalid("Enter a valid email address");

  const branchSlug = text("branch", "Branch", { optional: true, allowEmpty: true, max: 60 });
  if (branchSlug && !(await db.branch.findUnique({ where: { slug: branchSlug }, select: { id: true } }))) throw new Invalid("Unknown branch");

  await db.jobApplication.create({
    data: {
      role: oneOf(b, "role", "Role", ROLE_IDS) as string, // throws when missing; never undefined here
      branchSlug,
      name: text("name", "Name", { max: 80 }),
      phone,
      email,
      experience: text("experience", "Experience", { optional: true, allowEmpty: true, max: 300 }),
      schedule: oneOf(b, "schedule", "Availability", SCHEDULES),
      message: text("message", "Message", { optional: true, allowEmpty: true, max: 1500 }),
    },
  });
  return NextResponse.json({ ok: true }, { status: 201 });
});
