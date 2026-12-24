"use client";

import { useActionState } from "react";
import type { FormState } from "@/app/actions/auth";

type Props = {
  action: () => Promise<FormState>;
  children: React.ReactNode;
  className?: string;
  confirmText?: string;
  pressed?: boolean;
};

export default function ActionButton({ action, children, className = "btn-ghost !px-3 !py-2", confirmText, pressed }: Props) {
  const [state, run, pending] = useActionState<FormState>(async () => action(), {});

  return (
    <form action={run} onSubmit={(e) => { if (confirmText && !window.confirm(confirmText)) e.preventDefault(); }}>
      <button disabled={pending} aria-pressed={pressed} className={className}>{children}</button>
      {state.message && <p role="status" className="mt-1 text-xs text-emerald-400">{state.message}</p>}
      {state.error && <p role="alert" className="mt-1 text-xs text-red-400">{state.error}</p>}
    </form>
  );
}
