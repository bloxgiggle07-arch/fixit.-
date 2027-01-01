"use client";

import { useActionState, useRef, useState } from "react";
import Confirm from "./Confirm";
import type { FormState } from "@/app/actions/auth";

type Props = {
  action: () => Promise<FormState>;
  children: React.ReactNode;
  className?: string;
  confirmText?: string;
  pressed?: boolean;
};

export default function ActionButton({ action, children, className = "btn-ghost !px-4", confirmText, pressed }: Props) {
  const [state, run, pending] = useActionState<FormState>(async () => action(), {});
  const [asking, setAsking] = useState(false);
  const form = useRef<HTMLFormElement>(null);

  return (
    <form action={run} ref={form}>
      <button type={confirmText ? "button" : "submit"} disabled={pending} aria-pressed={pressed} className={className}
        onClick={confirmText ? () => setAsking(true) : undefined}>{children}</button>
      {asking && <Confirm text={confirmText!} onClose={() => setAsking(false)} onYes={() => form.current?.requestSubmit()} />}
      {state.message && <p role="status" className="mt-1 text-xs text-emerald-400">{state.message}</p>}
      {state.error && <p role="alert" className="mt-1 text-xs text-red-400">{state.error}</p>}
    </form>
  );
}
