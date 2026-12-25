"use client";

import { useActionState } from "react";
import { setWeek } from "@/app/actions/owner";
import type { FormState } from "@/app/actions/auth";

export default function WeekForm({ title, prize }: { title: string; prize: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(setWeek, {});
  return (
    <form action={action} className="card mt-5 space-y-4">
      <label className="block text-sm">This week&apos;s title
        <input name="title" required minLength={3} maxLength={80} defaultValue={state.values?.title ?? title} className="field mt-1" />
      </label>
      <label className="block text-sm">Reward
        <input name="prize" maxLength={200} defaultValue={state.values?.prize ?? prize} className="field mt-1" />
      </label>
      <button disabled={pending} className="btn-primary">Save competition</button>
      {state.error && <p role="alert" className="text-sm text-red-400">{state.error}</p>}
      {state.message && <p role="status" className="text-sm text-emerald-400">{state.message}</p>}
    </form>
  );
}
