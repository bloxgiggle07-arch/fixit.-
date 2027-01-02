"use client";

import { catStyle } from "@/lib/categories";
import { useActionState } from "react";
import CategoryArt from "./CategoryArt";
import { saveTopics } from "@/app/actions/welcome";
import type { FormState } from "@/app/actions/auth";
import { CATEGORIES } from "@/lib/constants";

export default function TopicPicker({ chosen }: { chosen: string[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveTopics, {});
  return (
    // The key puts the ticks back to what is saved after React resets the form.
    <form action={action} key={chosen.join()} className="mt-4">
      <fieldset className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <legend className="sr-only">Topics</legend>
        {CATEGORIES.map((c) => (
          <label key={c} style={catStyle(c)} className="flex min-h-12 cursor-pointer items-center gap-2 rounded-2xl border border-line bg-ink/50 px-3 text-sm font-bold transition has-checked:border-[var(--cat)] has-checked:bg-[color-mix(in_srgb,var(--cat)_16%,transparent)] has-checked:text-[var(--cat)] has-focus-visible:outline-2 has-focus-visible:outline-brand">
            <input type="checkbox" name="topic" value={c} defaultChecked={chosen.includes(c)} className="sr-only" />
            <CategoryArt name={c} className="size-7" />
            {c}
          </label>
        ))}
      </fieldset>
      <button disabled={pending} className="btn-primary mt-4">{pending ? "Saving…" : "Save topics"}</button>
      {state.message && <p role="status" className="mt-2 text-sm text-emerald-400">{state.message}</p>}
      {state.error && <p role="alert" className="mt-2 text-sm text-red-400">{state.error}</p>}
    </form>
  );
}
