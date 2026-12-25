"use client";

import { useActionState, useState } from "react";
import PhotoInput from "./PhotoInput";
import { updateProfile } from "@/app/actions/profile";
import type { FormState } from "@/app/actions/auth";
import { ACCENTS } from "@/lib/constants";

type Values = { username: string; bio: string; accent: string; avatar?: string; banner?: string };

export default function SettingsForm({ initial }: { initial: Values }) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateProfile, {});
  const v = { ...initial, ...state.values };
  const [busy, setBusy] = useState({ avatar: false, banner: false });
  const preparing = busy.avatar || busy.banner;

  return (
    <form action={action} className="card mt-8 space-y-6">
      <PhotoInput name="avatar" removeName="remove_avatar" label="Profile picture" maxSide={512} note={false}
        current={initial.avatar} resetKey={state} onBusy={(on) => setBusy((b) => ({ ...b, avatar: on }))} />
      <PhotoInput name="banner" removeName="remove_banner" label="Banner" maxSide={1600} note={false}
        current={initial.banner} resetKey={state} onBusy={(on) => setBusy((b) => ({ ...b, banner: on }))} />
      <p className="!mt-2 text-xs text-muted">Pictures are public. Don&apos;t upload documents or anything private.</p>
      <label className="block text-sm">
        Username
        <input name="username" required minLength={3} maxLength={20} pattern="[A-Za-z0-9_]+" defaultValue={v.username} className="field mt-1" />
      </label>
      <label className="block text-sm">
        Bio
        <textarea name="bio" maxLength={300} rows={3} defaultValue={v.bio} placeholder="What are you good at fixing?" className="field mt-1" />
      </label>
      <fieldset>
        <legend className="text-sm">Profile theme</legend>
        <div key={v.accent} className="mt-2 flex flex-wrap gap-3">
          {Object.entries(ACCENTS).map(([name, colour]) => (
            <label key={name} className="flex cursor-pointer flex-col items-center gap-1 text-xs capitalize text-muted">
              <input type="radio" name="accent" value={name} defaultChecked={v.accent === name} className="peer sr-only" />
              <span style={{ background: colour }} className="size-11 rounded-full border-2 border-transparent transition peer-checked:scale-110 peer-checked:border-white peer-focus-visible:border-white" />
              {name}
            </label>
          ))}
        </div>
      </fieldset>
      {state.error && <p role="alert" className="text-sm text-red-400">{state.error}</p>}
      <button disabled={pending || preparing} className="btn-primary w-full">{preparing ? "Preparing picture…" : pending ? "Saving…" : "Save profile"}</button>
    </form>
  );
}
