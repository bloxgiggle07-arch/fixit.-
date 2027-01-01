"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="wrap py-28 text-center">
      <h1 className="page-title">Something went wrong</h1>
      <button onClick={reset} className="btn-primary mt-8">Try again</button>
    </div>
  );
}
