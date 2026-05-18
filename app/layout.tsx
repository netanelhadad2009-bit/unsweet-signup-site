import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";

export const metadata: Metadata = {
  title: "Unsweet Creators — Get paid per view",
  description:
    "Get paid $5 for every 10,000 TikTok views, uncapped, plus 30% recurring revenue share. Apply to the Unsweet creator program.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // NEXT_PUBLIC_ env vars are inlined at build time; safe to expose to browser.
  // When unset (e.g. dev without secrets), the Pixel block becomes a no-op
  // so the site keeps working without tracking — useful for previews/local dev.
  const pixelId = process.env.NEXT_PUBLIC_META_PIXEL_ID;

  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        {pixelId ? (
          <>
            {/*
              Meta Pixel base code — Next.js 16 / App Router pattern.
              `strategy="afterInteractive"` defers loading until the page is
              interactive so first paint isn't blocked by fbevents.js.
              The script also auto-sets `_fbp` (browser id) and `_fbc`
              (click id from ?fbclid=…) cookies, which the server-side
              CAPI handler reads to boost Event Match Quality.
            */}
            <Script
              id="meta-pixel-base"
              strategy="afterInteractive"
              dangerouslySetInnerHTML={{
                __html: `
!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
fbq('init', '${pixelId}');
fbq('track', 'PageView');
                `.trim(),
              }}
            />
            <noscript>
              {/*
                JS-disabled / blocker fallback — fires a single PageView via
                a 1×1 tracking img. Doesn't set cookies (no JS context) so
                EMQ for these visits is degraded, but at least the impression
                is counted.
              */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                height="1"
                width="1"
                style={{ display: "none" }}
                src={`https://www.facebook.com/tr?id=${pixelId}&ev=PageView&noscript=1`}
                alt=""
              />
            </noscript>
          </>
        ) : null}
        {children}
      </body>
    </html>
  );
}
