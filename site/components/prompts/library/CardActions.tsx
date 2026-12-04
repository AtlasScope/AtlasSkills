"use client";
import { useState, type ReactNode } from "react";
import { CopyButton } from "@/components/CopyButton";

// A library card's Preview, Star and Copy. The prompt text arrives once, for Copy; the preview draws it only after
// someone opens it, so the Prompts page doesn't carry every payload twice.
export function CardActions({ text, label, name, star }: { text: string; label: string; name: string; star: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <details className="lc__peek" onToggle={(e) => setOpen(e.currentTarget.open)}>
        <summary>Preview</summary>
        {open && <pre>{text}</pre>}
      </details>
      {star}
      <CopyButton className="btn btn--sm card-copy lc__copy" text={text} label={label} name={name} icon />
    </>
  );
}
