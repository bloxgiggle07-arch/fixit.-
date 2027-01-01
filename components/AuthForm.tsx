"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn, signUp, type FormState } from "@/app/actions/auth";

export default function AuthForm({ mode, next }: { mode: "login" | "signup"; next?: string }) {
  const isSignup = mode === "signup";
  const [state, action, pending] = useActionState<FormState, FormData>(isSignup ? signUp : signIn, {});

  return (
    <form action={action} className="card animate-rise mt-8 space-y-4 text-left">
      {next && <input type="hidden" name="next" value={next} />}
      {isSignup && (
        <label className="block text-sm">
          Username
          <input name="username" required minLength={3} maxLength={20} pattern="[A-Za-z0-9_]+"
            autoComplete="username" defaultValue={state.values?.username} className="field mt-1" />
        </label>
      )}
      <label className="block text-sm">
        Email
        <input name="email" type="email" required autoComplete="email" defaultValue={state.values?.email} className="field mt-1" />
      </label>
      <label className="block text-sm">
        Password
        <input name="password" type="password" required minLength={isSignup ? 8 : undefined}
          autoComplete={isSignup ? "new-password" : "current-password"} className="field mt-1" />
      </label>
      {!isSignup && (
        <Link href="/forgot-password" className="block text-right text-sm text-brand hover:underline">Forgot password?</Link>
      )}
      {state.error && <p role="alert" className="text-sm text-red-400">{state.error}</p>}
      {state.message && <p role="status" className="text-sm text-emerald-400">{state.message}</p>}
      <button disabled={pending} className="btn-primary w-full">
        {pending ? "Please wait…" : isSignup ? "Create account" : "Log in"}
      </button>
      <p className="text-center text-sm text-muted">
        {isSignup ? "Already a member? " : "New to FIXIT? "}
        <Link href={isSignup ? "/login" : "/signup"} className="text-brand hover:underline">
          {isSignup ? "Log in" : "Create an account"}
        </Link>
      </p>
    </form>
  );
}
