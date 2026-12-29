"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CATEGORIES, db, friendly } from "@/lib/community";
import { Notice } from "./ui";

export default function CreateServer() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <div className="wrap !max-w-lg py-8">
      <h1 className="text-3xl font-black">Create a server</h1>
      <form className="card mt-5 space-y-4" onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setBusy(true); setError("");
        const { data, error } = await db().rpc("create_server", {
          p_name: String(f.get("name")), p_description: String(f.get("description")),
          p_category: String(f.get("category")), p_public: f.get("public") === "yes",
        });
        if (error) { setError(friendly(error.message)); setBusy(false); }
        else router.push(`/s/${data}/settings`);
      }}>
        <label className="block text-sm font-bold">Name<input name="name" required minLength={2} maxLength={50} className="field mt-1" /></label>
        <label className="block text-sm font-bold">Description<textarea name="description" maxLength={300} rows={3} className="field mt-1" /></label>
        <label className="block text-sm font-bold">Category
          <select name="category" className="field mt-1 capitalize">{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
        </label>
        <label className="block text-sm font-bold">Who can find it?
          <select name="public" className="field mt-1"><option value="yes">Public: listed in discovery</option><option value="no">Private: invite only</option></select>
        </label>
        <p className="text-xs text-muted">You can add an icon and banner on the next screen.</p>
        <button disabled={busy} className="btn-primary w-full">{busy ? "Creating…" : "Create server"}</button>
        <Notice error={error} />
      </form>
    </div>
  );
}
