"use client";

import { useOptimistic, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Segmented from "@/components/ui/segmented";

const OPTIONS: { v: string; l: string }[] = [
  { v: "all", l: "All time" },
  { v: "today", l: "Today" },
  { v: "week", l: "This week" },
  { v: "month", l: "This month" },
];

/** Segmented period scoper — the pill slides instantly (optimistic) while the
 *  server-driven analytics reslice lands and charts tween to the new values. */
export default function PeriodScoper({ period }: { period: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [live, setLive] = useOptimistic(period);
  const [, startTransition] = useTransition();

  function pick(v: string) {
    const p = new URLSearchParams(searchParams);
    if (v === "all") p.delete("period");
    else p.set("period", v);
    startTransition(() => {
      setLive(v);
      router.replace(`${pathname}?${p.toString()}`, { scroll: false });
    });
  }

  return (
    <Segmented options={OPTIONS} value={live} onChange={pick} equal={false} compact />
  );
}
