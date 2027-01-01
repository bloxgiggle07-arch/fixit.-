"use client";

import { useParams } from "next/navigation";
import { ViewTransition } from "react";

// Uses the same transition name as the card you tapped, so the card grows into this placeholder and then into the page.
export default function Loading() {
  const { id } = useParams<{ id: string }>();
  return (
    <div role="status" aria-label="Loading" className="wrap !max-w-3xl py-8 sm:py-12">
      <div className="skeleton h-5 w-28" />
      <ViewTransition name={`problem-${id}`} share="morph" default="none">
        <div className="card mt-4 space-y-4 !p-5 sm:!p-8">
          <div className="skeleton h-5 w-20" />
          <div className="skeleton h-9 w-4/5" />
          <div className="skeleton h-4 w-40" />
          <div className="skeleton h-4 w-full" />
          <div className="skeleton h-4 w-2/3" />
        </div>
      </ViewTransition>
    </div>
  );
}
