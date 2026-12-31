"use client";

import * as React from "react";
import { jakartaYear, msUntilNextJakartaYear } from "@/lib/date";

// Batas maksimum delay 32-bit signed integer pada setTimeout (~24,8 hari).
const MAX_TIMEOUT_MS = 2_147_483_647;
// Buffer kecil agar saat timer jalan jam sudah pasti melewati 00:00:00.000 WIB.
const ROLLOVER_BUFFER_MS = 50;

function subscribeJakartaYear(onStoreChange: () => void): () => void {
  let timerId: ReturnType<typeof setTimeout> | undefined;

  const schedule = () => {
    const remaining = msUntilNextJakartaYear();
    const delay = Math.min(remaining + ROLLOVER_BUFFER_MS, MAX_TIMEOUT_MS);
    timerId = setTimeout(() => {
      onStoreChange();
      schedule();
    }, delay);
  };

  const handleVisibility = () => {
    if (document.visibilityState === "visible") {
      onStoreChange();
      if (timerId !== undefined) clearTimeout(timerId);
      schedule();
    }
  };

  schedule();
  document.addEventListener("visibilitychange", handleVisibility);

  return () => {
    if (timerId !== undefined) clearTimeout(timerId);
    document.removeEventListener("visibilitychange", handleVisibility);
  };
}

export function JakartaYear({ initialYear }: { initialYear: number }) {
  const year = React.useSyncExternalStore(
    subscribeJakartaYear,
    () => Math.max(initialYear, jakartaYear()),
    () => initialYear
  );

  return <>{year}</>;
}
