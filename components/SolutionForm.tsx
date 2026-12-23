"use client";

import { useActionState } from "react";
import { addSolution } from "@/app/actions/content";
import type { FormState } from "@/app/actions/auth";

export default function SolutionForm({ problemId }: { problemId: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addSolution.bind(null, problemId), {});

  return (
    <form action={action} className="card mt-6 space-y-4">
      <label className="block text-sm">
        Your solution
        <textarea name="body" required minLength={10} maxLength={5000} rows={5}
          defaultValue={state.values?.body} className="field mt-1" />
      </label>
      {state.error && <p role="alert" className="text-sm text-red-400">{state.error}</p>}
      {state.message && <p role="status" className="text-sm text-emerald-400">{state.message}</p>}
      <button disabled={pending} className="btn-primary">{pending ? "Posting…" : "Share solution"}</button>
    </form>
  );
}
