"use client";

import { useState } from "react";

const US_STATES = [
  "AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA","HI","ID","IL","IN","IA",
  "KS","KY","LA","ME","MD","MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ",
  "NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT","VT",
  "VA","WA","WV","WI","WY","DC",
];

type Status = "idle" | "submitting" | "ok" | "error";

export default function ApplyForm() {
  const [status, setStatus] = useState<Status>("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus("submitting");
    setErrorMsg(null);

    const fd = new FormData(e.currentTarget);
    const payload = Object.fromEntries(fd.entries());

    try {
      const res = await fetch("/api/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? `Request failed (${res.status})`);
      }

      // Read the server-generated event_id and fire the Meta Pixel `Lead`
      // event with the SAME id the server already used for server-side CAPI.
      // Meta dedupes on (event_id, event_name, action_source) so the two
      // signals collapse into one conversion → cleaner attribution + better
      // EMQ. The honeypot path returns no event_id; we skip Pixel for those.
      const body: { ok?: boolean; event_id?: string } = await res
        .json()
        .catch(() => ({}));

      if (
        body.event_id &&
        typeof window !== "undefined" &&
        typeof window.fbq === "function"
      ) {
        try {
          window.fbq(
            "track",
            "Lead",
            {
              content_name: "creator_apply",
              currency: "USD",
              value: 0,
            },
            { eventID: body.event_id },
          );
        } catch {
          // Pixel call failure must not break the user's success flow.
          // Server-side CAPI has already fired anyway — conversion captured.
        }
      }

      setStatus("ok");
    } catch (err) {
      setStatus("error");
      setErrorMsg(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    }
  }

  if (status === "ok") {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6">
        <h2 className="text-xl font-semibold">You&apos;re in the queue.</h2>
        <p className="mt-2 text-stone-700">
          We&apos;ll review and email you within 3 business days. If approved, you&apos;ll get your first batch of videos and your unique promo code.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-5 rounded-2xl border border-stone-200 bg-white p-6">
      {/* Honeypot — bots fill all fields; humans never see this. */}
      <input
        type="text"
        name="company"
        tabIndex={-1}
        autoComplete="off"
        className="hidden"
        aria-hidden="true"
      />

      <div className="grid gap-4 md:grid-cols-2">
        <Field label="First name" name="first_name" required />
        <Field label="Last name" name="last_name" required />
      </div>

      <Field label="Email" name="email" type="email" required />

      <Select label="State" name="state" required options={US_STATES.map((s) => ({ v: s, l: s }))} />

      <fieldset>
        <legend className="mb-2 text-sm font-medium text-stone-800">Primary device</legend>
        <div className="flex gap-6">
          <label className="flex items-center gap-2 text-sm">
            <input type="radio" name="device" value="ios" required className="h-4 w-4" />
            iOS (iPhone)
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="radio" name="device" value="android" className="h-4 w-4" />
            Android
          </label>
        </div>
      </fieldset>

      <label className="flex items-start gap-3 text-sm text-stone-700">
        <input type="checkbox" name="terms_agreed" required value="yes" className="mt-1 h-4 w-4" />
        <span>I am a US resident and I agree to include the required FTC <code className="rounded bg-stone-100 px-1">#ad</code> disclosure on every Unsweet post.</span>
      </label>

      {status === "error" && errorMsg ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {errorMsg}
        </div>
      ) : null}

      <button
        type="submit"
        disabled={status === "submitting"}
        className="rounded-xl bg-stone-900 px-5 py-3 text-base font-semibold text-white transition hover:bg-stone-800 disabled:opacity-60"
      >
        {status === "submitting" ? "Submitting…" : "Apply →"}
      </button>

      <p className="text-center text-xs text-stone-500">
        Must be 13 or older to apply.
      </p>
    </form>
  );
}

function Field({
  label, name, type = "text", required = false, placeholder, pattern,
}: {
  label: string; name: string; type?: string; required?: boolean; placeholder?: string; pattern?: string;
}) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-stone-800">{label}</span>
      <input
        type={type}
        name={name}
        required={required}
        placeholder={placeholder}
        pattern={pattern}
        className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-base outline-none transition focus:border-stone-900 focus:ring-2 focus:ring-stone-900/10"
      />
    </label>
  );
}

function Select({
  label, name, required = false, options,
}: {
  label: string; name: string; required?: boolean; options: { v: string; l: string }[];
}) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-stone-800">{label}</span>
      <select
        name={name}
        required={required}
        defaultValue=""
        className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-base outline-none transition focus:border-stone-900 focus:ring-2 focus:ring-stone-900/10"
      >
        <option value="" disabled>
          Select…
        </option>
        {options.map((o) => (
          <option key={o.v} value={o.v}>{o.l}</option>
        ))}
      </select>
    </label>
  );
}
