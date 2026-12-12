// The reminder that HotRead is a teaching tool. The wording lives here so the
// home page and the viewer always say the same thing.

// Home page: a thin strip that stays visible while the case list scrolls.
export function HomeTeachingNotice() {
  return (
    <p
      role="note"
      className="shrink-0 border-t border-amber-500/30 bg-amber-500/10 px-4 py-2 text-center text-xs text-amber-100"
    >
      <strong>For teaching only.</strong> Not for clinical decisions. Use de-identified cases only.
    </p>
  );
}

// Viewer: a small label over the image. Clicks pass through to the image.
export function ViewerTeachingNotice() {
  return (
    <p
      role="note"
      className="pointer-events-none fixed right-3 bottom-16 z-20 rounded-lg border border-white/10 bg-slate-950/70 px-2 py-1 text-[11px] text-slate-200"
    >
      For teaching only. Not for clinical decisions.
    </p>
  );
}
