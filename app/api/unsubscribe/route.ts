import { NextResponse } from "next/server";
import { getSupabaseAdmin, normalizeEmail } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function decodeEmail(token: string): string | null {
  try {
    const padded = token + "=".repeat((4 - (token.length % 4)) % 4);
    const decoded = Buffer.from(padded, "base64url").toString("utf-8")
      || Buffer.from(padded, "base64").toString("utf-8");
    if (!decoded.includes("@")) return null;
    return normalizeEmail(decoded);
  } catch {
    return null;
  }
}

async function record(email: string, source: "link" | "one-click"): Promise<void> {
  try {
    const supabase = getSupabaseAdmin();
    const { error } = await supabase
      .from("unsubscribes")
      .upsert({ email, source }, { onConflict: "email" });
    if (error) {
      console.error("Supabase unsubscribes upsert failed", error);
    }
  } catch (err) {
    console.error("Unsubscribe handler threw", err);
  }
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = url.searchParams.get("e");
  const email = token ? decodeEmail(token) : null;
  if (email) await record(email, "link");
  return NextResponse.redirect(new URL("/unsubscribe", req.url));
}

// RFC 8058 one-click unsubscribe (Gmail/Yahoo bulk sender requirement).
export async function POST(req: Request) {
  const url = new URL(req.url);
  const token = url.searchParams.get("e");
  const email = token ? decodeEmail(token) : null;
  if (email) await record(email, "one-click");
  return new NextResponse(null, { status: 200 });
}
