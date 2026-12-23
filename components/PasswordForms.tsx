"use client";

import Link from "next/link";
import { useActionState } from "react";
import { requestReset, updatePassword, type FormState } from "@/app/actions/auth";

export default function PasswordForm({ mode }: { mode: "request" | "update" }) {
  const isRequest = mode === "request";
  const [state, action, pending] = useActionState<FormState, FormData>(isRequest ? requestReset : updatePassword, {});

  return (
    <form action={action} className="card animate-rise mt-8 space-y-4">
      <label className="block text-sm">
        {isRequest ? "Email" : "New password"}
        {isRequest ? (
          <input key="email" name="email" type="email" required autoComplete="email"
            defaultValue={state.values?.email} className="field mt-1" />
        ) : (
          <input key="password" name="password" type="password" required minLength={8}
            autoComplete="new-password" className="field mt-1" />
        )}
      </label>
      {state.error && <p role="alert" className="text-sm text-red-400">{state.error}</p>}
      {state.message && <p role="status" className="text-sm text-emerald-400">{state.message}</p>}
      <button disabled={pending} className="btn-primary w-full">
        {pending ? "Please wait…" : isRequest ? "Send reset link" : "Change password"}
      </button>
      <Link href={isRequest ? "/login" : "/problems"} className="block text-center text-sm text-brand hover:underline">
        {isRequest ? "Back to log in" : "Go to problems"}
      </Link>
    </form>
  );
}
