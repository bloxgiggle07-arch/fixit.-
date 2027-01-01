"use client";

import { useEffect, useRef, useState } from "react";
import RichText from "./RichText";

/** A text box with formatting buttons and a preview. The text box always stays in the form. */
export default function Writer({ className = "", ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const box = useRef<HTMLTextAreaElement>(null);
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    const form = box.current?.form;
    const reset = () => setPreview(null);
    form?.addEventListener("reset", reset);
    return () => form?.removeEventListener("reset", reset);
  }, []);

  /** Wraps the selection, or starts each selected line with the mark. */
  function format(before: string, after = "", sample = "text") {
    const el = box.current!;
    const { selectionStart: from, selectionEnd: to, value } = el;
    const chosen = value.slice(from, to) || sample;
    const lead = before.endsWith("\n") || before === "- " ? (from && value[from - 1] !== "\n" ? "\n" : "") : "";
    const inside = before === "- " ? chosen.replace(/\n/g, "\n- ") : chosen;
    el.focus();
    el.setRangeText(lead + before + inside + after, from, to, "end");
    el.setSelectionRange(from + lead.length + before.length, from + lead.length + before.length + inside.length);
  }

  const tool = "min-h-9 cursor-pointer rounded-full px-3 text-xs font-bold text-muted transition hover:bg-brand/10 hover:text-brand";
  return (
    <div className="mt-1">
      <div className="mb-1 flex flex-wrap items-center gap-1">
        {preview === null && (
          <>
            <button type="button" className={tool} onClick={() => format("**", "**")}>Bold</button>
            <button type="button" className={tool} onClick={() => format("- ", "", "item")}>List</button>
            <button type="button" className={tool} onClick={() => format("```\n", "\n```", "code")}>Code</button>
          </>
        )}
        <button type="button" className={`${tool} ml-auto`} aria-pressed={preview !== null}
          onClick={() => setPreview(preview === null ? box.current!.value : null)}>{preview === null ? "Preview" : "Keep writing"}</button>
      </div>
      <textarea {...props} ref={box} className={preview === null ? `field ${className}` : "sr-only"} />
      {preview !== null && (
        <div data-testid="preview" className="min-h-28 break-words rounded-2xl border border-dashed border-line px-4 py-3 text-base">
          {preview.trim() ? <RichText text={preview} /> : <p className="text-muted">Nothing to preview yet.</p>}
        </div>
      )}
    </div>
  );
}
