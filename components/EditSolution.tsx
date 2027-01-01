"use client";

import { useActionState } from "react";
import Writer from "./Writer";
import { updateSolution } from "@/app/actions/content";
import type { FormState } from "@/app/actions/auth";

export default function EditSolution({ id, body }: { id: string; body: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateSolution.bind(null, id), {});

  return (
    <details className="mt-3 w-full">
      <summary className="cursor-pointer text-sm text-muted hover:text-white">Edit</summary>
      <form action={action} className="mt-3 space-y-3">
        <Writer name="body" aria-label="Edit your solution" required minLength={10} maxLength={5000} rows={4}
          defaultValue={state.values?.body ?? body} />
        {state.error && <p role="alert" className="text-sm text-red-400">{state.error}</p>}
        {state.message && <p role="status" className="text-sm text-emerald-400">{state.message}</p>}
        <button disabled={pending} className="btn-primary !py-2">{pending ? "Saving…" : "Save"}</button>
      </form>
    </details>
  );
}
