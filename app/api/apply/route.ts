import { NextResponse } from "next/server";
import { z } from "zod";
import crypto from "node:crypto";
import { getSupabaseAdmin, normalizeEmail } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// --------------------------------------------------------------------------
// Meta Conversions API forwarder
// --------------------------------------------------------------------------
//
// On a successful application, we POST a server-side `Lead` event to the
// Supabase `meta-capi` edge function. That function does the SHA-256 hashing
// + Meta API call. We pass raw PII (email, name, country); meta-capi handles
// hashing per Meta's normalization rules.
//
// The same `event_id` is also returned to the client so the in-browser
// Pixel can fire `fbq('track','Lead',…,{eventID})` with the matching id.
// Meta dedupes the two signals on (event_id, event_name, action_source) →
// single conversion, better Event Match Quality.
//
// Forwarding is best-effort: if META_* env vars are unset or the fetch
// fails/times out, we still return success to the user. The Pixel client
// signal alone is enough to record the conversion (just lower EMQ).

const CAPI_TIMEOUT_MS = 3000;

interface CapiUserData {
  em?: string;
  fn?: string;
  ln?: string;
  country?: string;
  client_ip_address?: string;
  client_user_agent?: string;
  fbc?: string;
  fbp?: string;
}

function parseCookieHeader(header: string | null): Record<string, string> {
  if (!header) return {};
  const out: Record<string, string> = {};
  for (const part of header.split(";")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const k = trimmed.slice(0, eq);
    const v = trimmed.slice(eq + 1);
    try {
      out[k] = decodeURIComponent(v);
    } catch {
      out[k] = v;
    }
  }
  return out;
}

async function forwardLeadToMetaCapi(args: {
  eventId: string;
  eventTimeSeconds: number;
  userData: CapiUserData;
}): Promise<void> {
  const capiUrl = process.env.META_CAPI_URL;
  const capiSecret = process.env.META_CAPI_INTERNAL_SECRET;
  if (!capiUrl || !capiSecret) {
    // Tracking disabled — totally fine for previews / local dev.
    return;
  }

  const payload = {
    event_name: "Lead",
    event_id: args.eventId,
    event_time: args.eventTimeSeconds,
    action_source: "website",
    user_data: args.userData,
    custom_data: {
      content_name: "creator_apply",
      currency: "USD",
      value: 0,
    },
  };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), CAPI_TIMEOUT_MS);
  try {
    const res = await fetch(capiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${capiSecret}`,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      console.error(
        `meta-capi forward failed (non-fatal): HTTP ${res.status} ${detail.slice(0, 200)}`,
      );
    }
  } catch (err) {
    // Timeout, network error, etc. — non-fatal. The browser Pixel fire still
    // captures the conversion; we just lose the server-side dedup partner.
    const message = err instanceof Error ? err.message : "unknown";
    console.error("meta-capi forward error (non-fatal):", message);
  } finally {
    clearTimeout(timeout);
  }
}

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
  // Return 200 to avoid signaling that we detected them. Skip CAPI/Pixel fire
  // — no event_id in response means the client also won't fire the Pixel.
  if (data.company && data.company.trim().length > 0) {
    return NextResponse.json({ ok: true });
  }

  const email = normalizeEmail(data.email);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
  const ipCountry = req.headers.get("x-vercel-ip-country") ?? null;
  const referrer = req.headers.get("referer") ?? null;
  const userAgent = req.headers.get("user-agent") ?? null;
  const cookies = parseCookieHeader(req.headers.get("cookie"));

  // Refuse to register an applicant who already unsubscribed from outreach.
  // Suppressed users also bypass Pixel/CAPI fire — they're a known no-conversion.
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

  // Successful application → fire to Meta CAPI server-side and return the
  // event_id to the client so the in-browser Pixel can fire `Lead` with the
  // matching id. Both signals dedupe in Meta on (event_id, event_name).
  const eventId = crypto.randomUUID();
  const eventTimeSeconds = Math.floor(Date.now() / 1000);

  await forwardLeadToMetaCapi({
    eventId,
    eventTimeSeconds,
    userData: {
      em: email,
      fn: data.first_name,
      ln: data.last_name,
      country: "US",
      client_ip_address: ip ?? undefined,
      client_user_agent: userAgent ?? undefined,
      // Pixel base code sets these cookies on PageView — including them in
      // user_data boosts Event Match Quality (+1-2 typically).
      fbc: cookies._fbc,
      fbp: cookies._fbp,
    },
  });

  return NextResponse.json({ ok: true, event_id: eventId });
}
