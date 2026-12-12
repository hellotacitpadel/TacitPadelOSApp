"use client";

import { createContext, useCallback, useContext, useState } from "react";
import type { DirectorySale } from "@/components/dashboard/sales-directory";

// Optimistic-create store — sale-new injects a temp row the instant the
// user submits; the directory renders it with a "Saving…" chip until the
// server action resolves (then router.refresh() swaps in the real row).
const PendingSalesCtx = createContext<{
  pending: DirectorySale[];
  add: (s: DirectorySale) => void;
  remove: (id: string) => void;
}>({ pending: [], add: () => {}, remove: () => {} });

export function PendingSalesProvider({ children }: { children: React.ReactNode }) {
  const [pending, setPending] = useState<DirectorySale[]>([]);
  const add = useCallback(
    (s: DirectorySale) => setPending((p) => [s, ...p]),
    []
  );
  const remove = useCallback(
    (id: string) => setPending((p) => p.filter((s) => s.id !== id)),
    []
  );
  return (
    <PendingSalesCtx.Provider value={{ pending, add, remove }}>
      {children}
    </PendingSalesCtx.Provider>
  );
}

export const usePendingSales = () => useContext(PendingSalesCtx);
