import ApplyForm from "@/components/ApplyForm";

const BLUEPRINT_RULES = [
  {
    n: "1",
    title: "Daily Volume",
    body: "Post exactly 3 videos per day to maintain algorithmic momentum.",
  },
  {
    n: "2",
    title: "Device Limits",
    body: "One TikTok account per device is the default; if you run multiple accounts, cap at 3 per device to keep each account performing at its best.",
  },
  {
    n: "3",
    title: "Account Warm-up",
    body: "Warm up any new account for 3–4 days before your first post by engaging strictly with content in our core niche.",
  },
  {
    n: "4",
    title: "Pre-Upload Hack",
    body: "Spend 2–3 minutes scrolling through and interacting with our niche content immediately before hitting upload on every video.",
  },
] as const;

export default function ApplyPage() {
  return (
    <main className="mx-auto max-w-2xl px-5 py-10 md:py-16">
      <header className="mb-10">
        <p className="text-sm font-medium uppercase tracking-wider text-stone-500">
          Unsweet Creator Program · Performance Bounty
        </p>
        <h1 className="mt-3 text-4xl font-bold tracking-tight md:text-5xl">
          Get paid to post.
          <br />
          <span className="rounded bg-yellow-200 px-1.5">$100 bonus</span>{" "}
          <span className="text-stone-700">for every video that crosses 100k views.</span>
        </h1>
        <p className="mt-5 text-lg text-stone-700">
          Post pre-made Unsweet videos from your phone. You get a flat <strong>Base Payment</strong> per approved upload — plus a <strong>$100 Performance Bounty</strong> every time one of your videos crosses 100,000 views on TikTok. Five videos hit 100k? That&apos;s $500 in bounties, on top of the base.
        </p>
      </header>

      <section className="mb-10 grid gap-4 md:grid-cols-3">
        {[
          { n: "1", t: "Apply in 10s", d: "Name, email, state, device. That's it." },
          { n: "2", t: "Get videos + your code", d: "Approved creators get ready-to-post Unsweet videos and a unique promo code for attribution." },
          { n: "3", t: "Earn the bounty", d: "Flat Base Payment per upload + $100 every time a post crosses 100k views. No cap on bounties." },
        ].map((step) => (
          <div key={step.n} className="rounded-2xl border border-stone-200 bg-white p-5">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-stone-900 text-sm font-semibold text-white">
              {step.n}
            </div>
            <h3 className="mt-3 text-base font-semibold">{step.t}</h3>
            <p className="mt-1 text-sm text-stone-600">{step.d}</p>
          </div>
        ))}
      </section>

      <section
        aria-labelledby="blueprint-heading"
        className="mb-10 rounded-2xl border-2 border-amber-300 bg-amber-50 p-6 md:p-8"
      >
        <p className="text-sm font-semibold uppercase tracking-wider text-amber-700">
          Guidelines for Success
        </p>
        <h2 id="blueprint-heading" className="mt-2 text-2xl font-bold tracking-tight md:text-3xl">
          The Creator Blueprint
        </h2>
        <p className="mt-3 text-stone-700">
          Top earners in the program follow these four rules every single time. Stick to the Blueprint and the bounties stack up — skip steps and you&apos;re leaving payouts on the table.
        </p>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {BLUEPRINT_RULES.map((rule) => (
            <div
              key={rule.n}
              className="rounded-xl border border-amber-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-500 text-base font-bold text-white">
                  {rule.n}
                </div>
                <h3 className="text-lg font-semibold tracking-tight">{rule.title}</h3>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-stone-700">{rule.body}</p>
            </div>
          ))}
        </div>

        <p className="mt-6 text-sm font-medium text-amber-900">
          Approved creators get the full Blueprint walkthrough plus the Unsweet niche content list at onboarding.
        </p>
      </section>

      <ApplyForm />

      <footer className="mt-12 text-xs text-stone-500">
        Paid creators must disclose sponsored posts per FTC rules (#ad / #sponsored). US residents only. Base Payment details and bounty payout schedule confirmed at onboarding.
      </footer>
    </main>
  );
}
