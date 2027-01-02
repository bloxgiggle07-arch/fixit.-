"use client";

import { useEffect, useRef } from "react";
import Grabber from "./Grabber";
import { useSwipeDown } from "./useSwipeDown";

/** A styled replacement for the browser's yes/no popup. It slides up from the bottom on phones. */
export default function Confirm({ text, onYes, onClose }: { text: string; onYes: () => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const swipe = useSwipeDown(dialog, onClose);
  useEffect(() => { if (!dialog.current?.open) dialog.current?.showModal(); }, []);
  return (
    <dialog ref={dialog} className="confirm" aria-label="Please confirm" onClose={onClose}>
      <Grabber {...swipe} />
      <p className="break-words text-base font-semibold">{text}</p>
      <div className="mt-5 flex justify-end gap-2 max-sm:[&>button]:flex-1">
        <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
        <button type="button" className="btn-primary" data-confirm onClick={() => { onClose(); onYes(); }}>Yes, continue</button>
      </div>
    </dialog>
  );
}
