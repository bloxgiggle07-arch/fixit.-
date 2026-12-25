"use client";

import { useActionState } from "react";
import ActionButton from "./ActionButton";
import { reportUser, setBlock } from "@/app/actions/social";
import type { FormState } from "@/app/actions/auth";

export default function UserSafety({ userId, username, blocked }: { userId: string; username: string; blocked: boolean }) {
  const [state, send, pending] = useActionState<FormState, FormData>(reportUser.bind(null, userId), {});

  return (
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer py-2 text-muted hover:text-gold">Block or report @{username}</summary>
      <div className="mt-2 rounded-xl border border-line bg-ink/60 p-4">
        <ActionButton action={setBlock.bind(null, userId, !blocked)}
          confirmText={blocked ? undefined : `Block @${username}? Neither of you will be able to message the other.`}>
          {blocked ? "Unblock" : "Block"}
        </ActionButton>
        <form action={send} className="mt-4 space-y-3">
          <label className="block">
            Report to the site owner
            <textarea name="reason" required minLength={3} maxLength={500} rows={3} defaultValue={state.values?.reason}
              placeholder="What happened?" className="field mt-1" />
          </label>
          <label className="flex items-start gap-2 text-muted">
            <input type="checkbox" name="share" className="mt-1 size-4 accent-emerald-500" />
            Let the owner see the last 10 messages this member sent me
          </label>
          <button disabled={pending} className="btn-ghost !py-2">Send report</button>
          {state.error && <p role="alert" className="text-red-400">{state.error}</p>}
          {state.message && <p role="status" className="text-emerald-400">{state.message}</p>}
        </form>
      </div>
    </details>
  );
}
