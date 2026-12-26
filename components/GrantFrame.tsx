"use client";

import { useActionState } from "react";
import { grantFrame } from "@/app/actions/owner";
import type { FormState } from "@/app/actions/auth";

export default function GrantFrame({ userId }: { userId: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(grantFrame.bind(null, userId), {});
  return (
    <details className="mt-2 text-sm">
      <summary className="cursor-pointer py-1 text-muted">Special frames</summary>
      <form action={action} className="mt-2 flex flex-wrap items-center gap-2">
        <select name="item" aria-label="Special frame" className="field !w-auto !py-2">
          <option value="guardian">Guardian</option>
          <option value="founder">Founder&apos;s Seal</option>
          <option value="dragon">Jade Dragon (profile card)</option>
        </select>
        <label className="flex items-center gap-1"><input type="checkbox" name="remove" className="size-4 accent-emerald-500" /> Remove</label>
        <button disabled={pending} className="btn-ghost !py-2">Apply</button>
        {state.error && <span role="alert" className="text-red-400">{state.error}</span>}
        {state.message && <span role="status" className="text-emerald-400">{state.message}</span>}
      </form>
    </details>
  );
}
