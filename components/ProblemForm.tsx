"use client";

import { useActionState, useState } from "react";
import PhotoInput from "./PhotoInput";
import Writer from "./Writer";
import { photoUrl } from "@/lib/photos";
import { createProblem, updateProblem } from "@/app/actions/content";
import type { FormState } from "@/app/actions/auth";
import { CATEGORIES } from "@/lib/constants";

type Values = { title: string; description: string; category: string; image_path?: string | null };

export default function ProblemForm({ id, initial }: { id?: string; initial?: Values }) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    id ? updateProblem.bind(null, id) : createProblem, {});
  const v = state.values ?? initial;
  const [preparing, setPreparing] = useState(false);
  return (
    <form action={action} className="card mt-8 space-y-5">
      <label className="block text-sm">
        Title
        <input name="title" required minLength={10} maxLength={120} defaultValue={v?.title}
          placeholder="What needs fixing?" className="field mt-1" />
      </label>
      <label className="block text-sm">
        Category
        <select key={v?.category} name="category" required defaultValue={v?.category ?? ""} className="field mt-1">
          <option value="" disabled>Choose one</option>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
      </label>
      <div className="text-sm">
        <label htmlFor="description">Description</label>
        <Writer id="description" name="description" required minLength={20} maxLength={5000} rows={7} defaultValue={v?.description}
          placeholder="What happened, and what have you already tried? Use @name to mention someone." />
      </div>
      <PhotoInput resetKey={state} onBusy={setPreparing}
        current={initial?.image_path ? photoUrl(initial.image_path) : undefined} />
      {state.error && <p role="alert" className="text-sm text-red-400">{state.error}</p>}
      <button disabled={pending || preparing} className="btn-primary">{preparing ? "Preparing photo…" : pending ? "Saving…" : id ? "Save changes" : "Post problem"}</button>
    </form>
  );
}
