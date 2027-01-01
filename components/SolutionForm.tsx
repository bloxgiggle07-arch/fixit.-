"use client";

import Writer from "./Writer";
import { useActionState } from "react";
import { addSolution } from "@/app/actions/content";
import type { FormState } from "@/app/actions/auth";

export default function SolutionForm({ problemId }: { problemId: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addSolution.bind(null, problemId), {});

  return (
    <form action={action} className="card mt-6 space-y-4">
      <div className="text-sm">
        <label htmlFor="solution">Your solution</label>
        <Writer id="solution" name="body" required minLength={10} maxLength={5000} rows={5}
          defaultValue={state.values?.body} />
      </div>
      {state.error && <p role="alert" className="text-sm text-red-400">{state.error}</p>}
      {state.message && <p role="status" className="text-sm text-emerald-400">{state.message}</p>}
      <button disabled={pending} className="btn-primary">{pending ? "Posting…" : "Share solution"}</button>
    </form>
  );
}
