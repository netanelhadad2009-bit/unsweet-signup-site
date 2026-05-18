import { NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin, normalizeEmail } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ApplySchema = z.object({
  first_name: z.string().min(1).max(60),
  last_name: z.string().min(1).max(60),
  email: z.string().email().max(254),
  state: z.string().length(2),
  device: z.enum(["ios", "android"]),
  terms_agreed: z.literal("yes"),
  company: z.string().optional(),
});

export async function POST(req: Request) {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = ApplySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid form input", details: parsed.error.flatten() }, { status: 400 });
  }

  const data = parsed.data;

  // Honeypot: bots fill all fields; humans never see the hidden `company` input.
  // Return 200 to avoid signaling that we detected them.
  if (data.company && data.company.trim().length > 0) {
    return NextResponse.json({ ok: true });
  }

  const email = normalizeEmail(data.email);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
  const ipCountry = req.headers.get("x-vercel-ip-country") ?? null;
  const referrer = req.headers.get("referer") ?? null;

  // Refuse to register an applicant who already unsubscribed from outreach.
  const supabase = getSupabaseAdmin();
  const { data: existingUnsub } = await supabase
    .from("unsubscribes")
    .select("email")
    .eq("email", email)
    .maybeSingle();
  if (existingUnsub) {
    // Pretend success — don't tip off the form filler.
    return NextResponse.json({ ok: true });
  }

  const { error } = await supabase
    .from("applicants")
    .upsert(
      {
        first_name: data.first_name,
        last_name: data.last_name,
        email,
        state: data.state.toUpperCase(),
        device: data.device,
        ip,
        ip_country: ipCountry,
        referrer,
      },
      { onConflict: "email" },
    );

  if (error) {
    console.error("Supabase applicants upsert failed", error);
    return NextResponse.json({ error: "Could not save your application. Please try again." }, { status: 502 });
  }

  return NextResponse.json({ ok: true });
}
