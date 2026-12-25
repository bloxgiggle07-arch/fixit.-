"use client";

import { useActionState, useRef, useState } from "react";
import PhotoInput from "./PhotoInput";
import Icon from "./Icon";
import { photoUrl } from "@/lib/photos";
import { createProblem, updateProblem } from "@/app/actions/content";
import type { FormState } from "@/app/actions/auth";
import { CATEGORIES } from "@/lib/constants";

type Values = { title: string; description: string; category: string; image_path?: string | null };
type Draft = { title: string; description: string };

export default function ProblemForm({ id, initial, ai = false }: { id?: string; initial?: Values; ai?: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    id ? updateProblem.bind(null, id) : createProblem, {});
  const v = state.values ?? initial;
  const [preparing, setPreparing] = useState(false);
  const title = useRef<HTMLInputElement>(null);
  const description = useRef<HTMLTextAreaElement>(null);
  const [thinking, setThinking] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [aiError, setAiError] = useState("");

  async function improve() {
    setThinking(true);
    setAiError("");
    setDraft(null);
    try {
      const response = await fetch("/api/ai", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mode: "improve", title: title.current!.value, description: description.current!.value }),
      });
      const data = await response.json();
      if (!response.ok) setAiError(data.error);
      else setDraft(data);
    } catch {
      setAiError("Could not reach FIXIT AI. Check your connection.");
    } finally {
      setThinking(false);
    }
  }

  function accept() {
    title.current!.value = draft!.title;
    description.current!.value = draft!.description;
    setDraft(null);
  }

  return (
    <form action={action} className="card mt-8 space-y-5">
      <label className="block text-sm">
        Title
        <input ref={title} name="title" required minLength={10} maxLength={120} defaultValue={v?.title}
          placeholder="What needs fixing?" className="field mt-1" />
      </label>
      <label className="block text-sm">
        Category
        <select key={v?.category} name="category" required defaultValue={v?.category ?? ""} className="field mt-1">
          <option value="" disabled>Choose one</option>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
      </label>
      <label className="block text-sm">
        Description
        <textarea ref={description} name="description" required minLength={20} maxLength={5000} rows={7} defaultValue={v?.description}
          placeholder="What happened, and what have you already tried? Use @name to mention someone." className="field mt-1" />
      </label>
      {ai && (
        <div>
          <button type="button" onClick={improve} disabled={thinking} className="btn-ghost !py-2">
            <Icon name="spark" className="size-4 text-gold" />{thinking ? "Improving…" : "Improve with AI"}
          </button>
          {aiError && <p role="alert" className="mt-2 text-sm text-red-400">{aiError}</p>}
          {draft && (
            <div className="animate-rise mt-3 rounded-xl border border-gold/40 bg-ink/60 p-4 text-sm">
              <p className="font-bold text-gold">AI suggestion</p>
              <p className="mt-2 font-bold">{draft.title}</p>
              <p className="mt-2 whitespace-pre-wrap text-muted">{draft.description}</p>
              <div className="mt-3 flex gap-3">
                <button type="button" onClick={accept} className="btn-primary !py-2">Use this</button>
                <button type="button" onClick={() => setDraft(null)} className="btn-ghost !py-2">Keep mine</button>
              </div>
            </div>
          )}
        </div>
      )}
      <PhotoInput resetKey={state} onBusy={setPreparing}
        current={initial?.image_path ? photoUrl(initial.image_path) : undefined} />
      {state.error && <p role="alert" className="text-sm text-red-400">{state.error}</p>}
      <button disabled={pending || preparing} className="btn-primary">{preparing ? "Preparing photo…" : pending ? "Saving…" : id ? "Save changes" : "Post problem"}</button>
    </form>
  );
}
