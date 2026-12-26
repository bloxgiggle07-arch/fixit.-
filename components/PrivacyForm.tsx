"use client";

import { startTransition, useActionState } from "react";
import { savePrivacy } from "@/app/actions/privacy";
import type { FormState } from "@/app/actions/auth";
import { PRIVACY_FIELDS } from "@/lib/privacy";

export default function PrivacyForm({ initial }: { initial: Record<string, string | boolean> }) {
  const [state, action, pending] = useActionState<FormState, FormData>(savePrivacy, {});
  return (
    <form onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => action(data)); }} className="card mt-6 space-y-4">
      <label className="flex items-start gap-3">
        <input type="checkbox" name="private" defaultChecked={Boolean(initial.private)} className="mt-1 size-5 accent-emerald-500" />
        <span><b>Private profile</b>
          <span className="block text-sm text-muted">Only followers you approve see your profile sections. Your name, picture, banner, bio and level stay visible, and problems and answers you post stay public on FIXIT.</span></span>
      </label>
      {PRIVACY_FIELDS.map((f) => (
        <label key={f.name} className="block text-sm">{f.label}
          <select name={f.name} defaultValue={String(initial[f.name])} className="field mt-1">
            {f.options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      ))}
      {state.error && <p role="alert" className="text-sm text-red-400">{state.error}</p>}
      {state.message && <p role="status" className="text-sm text-emerald-400">{state.message}</p>}
      <button disabled={pending} className="btn-primary w-full">{pending ? "Saving…" : "Save privacy settings"}</button>
    </form>
  );
}
