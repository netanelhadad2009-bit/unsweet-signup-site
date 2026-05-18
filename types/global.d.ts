/**
 * Global ambient types.
 *
 * Declares `window.fbq` — the Meta Pixel client-side stub installed by the
 * base code in `app/layout.tsx`. Without this declaration, calling
 * `window.fbq(...)` from a TypeScript file would fail strict typecheck.
 *
 * Pixel base code is gated by NEXT_PUBLIC_META_PIXEL_ID, so `fbq` can be
 * undefined at runtime (env unset, ad blocker, network failure). Callers
 * MUST check `typeof window !== 'undefined' && typeof window.fbq === 'function'`
 * before invoking.
 */

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    _fbq?: unknown;
  }
}

export {};
