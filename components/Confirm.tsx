"use client";

import { useEffect, useRef } from "react";

/** A styled replacement for the browser's yes/no popup. */
export default function Confirm({ text, onYes, onClose }: { text: string; onYes: () => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!dialog.current?.open) dialog.current?.showModal(); }, []);
  return (
    <dialog ref={dialog} className="confirm" aria-label="Please confirm" onClose={onClose}>
      <p className="break-words text-base font-semibold">{text}</p>
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
        <button type="button" className="btn-primary" data-confirm onClick={() => { onClose(); onYes(); }}>Yes, continue</button>
      </div>
    </dialog>
  );
}
