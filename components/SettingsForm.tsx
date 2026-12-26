"use client";

import { useActionState, useState } from "react";
import PhotoInput from "./PhotoInput";
import { updateProfile } from "@/app/actions/profile";
import type { FormState } from "@/app/actions/auth";

type Values = { username: string; bio: string; avatar?: string };

export default function SettingsForm({ initial }: { initial: Values }) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateProfile, {});
  const v = { ...initial, ...state.values };
  const [preparing, setPreparing] = useState(false);

  return (
    <form action={action} className="card mt-8 space-y-6">
      <PhotoInput name="avatar" removeName="remove_avatar" label="Profile picture" maxSide={512} note={false}
        current={initial.avatar} resetKey={state} onBusy={setPreparing} />
      <p className="!mt-2 text-xs text-muted">Pictures are public. Don&apos;t upload documents or anything private.</p>
      <label className="block text-sm">
        Username
        <input name="username" required minLength={3} maxLength={20} pattern="[A-Za-z0-9_]+" defaultValue={v.username} className="field mt-1" />
      </label>
      <label className="block text-sm">
        Bio
        <textarea name="bio" maxLength={300} rows={3} defaultValue={v.bio} placeholder="What are you good at fixing?" className="field mt-1" />
      </label>
      {state.error && <p role="alert" className="text-sm text-red-400">{state.error}</p>}
      <button disabled={pending || preparing} className="btn-primary w-full">{preparing ? "Preparing picture…" : pending ? "Saving…" : "Save profile"}</button>
    </form>
  );
}
