"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";

type Ctx = { q: string; setQ: (v: string) => void };
const ModuleSearchCtx = createContext<Ctx | null>(null);

// Client-side search channel: ExpandingSearch writes, the directory reads
// and filters in JS — ?q= syncs via history.replaceState, so typing never
// triggers an RSC navigation (no loading flash / table flicker).
export function ModuleSearchProvider({ children }: { children: ReactNode }) {
  const searchParams = useSearchParams();
  const [q, setQ] = useState(() => searchParams.get("q") ?? "");
  return <ModuleSearchCtx.Provider value={{ q, setQ }}>{children}</ModuleSearchCtx.Provider>;
}

export function useModuleSearch() {
  return useContext(ModuleSearchCtx);
}
