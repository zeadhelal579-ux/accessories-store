// Preserve a recovery path when the catalog is temporarily unavailable.
"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="narrow panel stack">
      <h1>تعذّر تحميل المتجر</h1>
      <p>راجعي الاتصال وجرّبي تاني بعد لحظات.</p>
      <button className="btn" onClick={reset}>
        إعادة المحاولة
      </button>
    </main>
  );
}
