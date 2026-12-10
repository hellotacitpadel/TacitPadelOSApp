"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

const fieldCls =
  "w-full flex items-center justify-between gap-2 font-body text-[15px] text-brand-navy " +
  "bg-brand-grey/[0.06] rounded-xl px-4 min-h-[46px] border border-transparent " +
  "focus:border-brand-burgundy/40 outline-none transition text-left";

const expandCls =
  "overflow-hidden rounded-xl border border-brand-grey/10 bg-white";

const panelMotion = {
  initial: { height: 0, opacity: 0 },
  animate: { height: "auto", opacity: 1 },
  exit: { height: 0, opacity: 0 },
  transition: { duration: 0.2, ease: [0.32, 0.72, 0, 1] as const },
};

function ymd(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function DateField({
  value,
  onChange,
  placeholder = "Pick a date",
}: {
  value: string;                 // YYYY-MM-DD or ""
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = value ? new Date(`${value}T00:00:00`) : null;
  const [view, setView] = useState(() => selected ?? new Date());
  const today = ymd(new Date());

  useEffect(() => {
    if (selected) setView(selected);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const year = view.getFullYear();
  const month = view.getMonth();
  const firstDow = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array<null>(firstDow).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7) cells.push(null);

  const label = selected
    ? selected.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
    : placeholder;

  return (
    <div>
      <button type="button" onClick={() => setOpen((v) => !v)} className={fieldCls}>
        <span className={selected ? "" : "text-brand-grey/50"}>{label}</span>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="text-brand-grey shrink-0">
          <rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" />
        </svg>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div {...panelMotion} className={expandCls} style={{ marginTop: 6 }}>
            <div className="p-3">
              <div className="flex items-center justify-between px-1 pb-2">
                <button type="button" aria-label="Previous month"
                  onClick={() => setView(new Date(year, month - 1, 1))}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-brand-navy hover:bg-brand-navy/5">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M15 18l-6-6 6-6" /></svg>
                </button>
                <span className="font-body text-sm font-semibold text-brand-navy">
                  {MONTHS[month]} {year}
                </span>
                <button type="button" aria-label="Next month"
                  onClick={() => setView(new Date(year, month + 1, 1))}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-brand-navy hover:bg-brand-navy/5">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M9 6l6 6-6 6" /></svg>
                </button>
              </div>
              <div className="grid grid-cols-7 gap-y-1">
                {WEEKDAYS.map((d, i) => (
                  <span key={i} className="text-center font-body text-[10px] font-semibold text-brand-grey/70 pb-1">
                    {d}
                  </span>
                ))}
                {cells.map((d, i) => {
                  if (!d) return <span key={i} />;
                  const iso = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
                  const isSel = value === iso;
                  const isToday = today === iso;
                  return (
                    <button
                      key={i} type="button"
                      onClick={() => { onChange(iso); setOpen(false); }}
                      className={`mx-auto w-9 h-9 rounded-full font-body text-[13px] flex items-center justify-center transition-colors
                        ${isSel ? "bg-brand-burgundy text-white font-semibold"
                          : isToday ? "text-brand-burgundy font-semibold ring-1 ring-brand-burgundy/40"
                          : "text-brand-navy hover:bg-brand-navy/5"}`}
                    >
                      {d}
                    </button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0"));

function Wheel({
  options, value, onPick, ariaLabel,
}: {
  options: string[];
  value: string;
  onPick: (v: string) => void;
  ariaLabel: string;
}) {
  const selRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    selRef.current?.scrollIntoView({ block: "center" });
  }, []);
  return (
    <div aria-label={ariaLabel} className="h-44 overflow-y-auto snap-y snap-mandatory
      [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {options.map((o) => (
        <button
          key={o} type="button"
          ref={o === value ? selRef : undefined}
          onClick={() => onPick(o)}
          className={`w-full snap-center py-2 font-body text-[15px] rounded-lg transition-colors
            ${o === value ? "bg-brand-burgundy text-white font-semibold" : "text-brand-navy hover:bg-brand-navy/5"}`}
        >
          {o}
        </button>
      ))}
    </div>
  );
}

export function TimeField({
  value,
  onChange,
  placeholder = "--:--",
}: {
  value: string;                 // HH:MM or ""
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [h, m] = value ? value.split(":") : ["", ""];
  const draft = useRef<{ h: string; m: string }>({ h: "10", m: "00" });

  const pick = (part: "h" | "m") => (v: string) => {
    draft.current = { ...draft.current, [part]: v };
    onChange(`${draft.current.h}:${draft.current.m}`);
  };

  return (
    <div>
      <button type="button" onClick={() => {
        if (!value) draft.current = { h: "10", m: "00" };
        setOpen((v) => !v);
      }} className={fieldCls}>
        <span className={value ? "tabular-nums" : "text-brand-grey/50 tabular-nums"}>
          {value || placeholder}
        </span>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="text-brand-grey shrink-0">
          <circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" />
        </svg>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div {...panelMotion} className={expandCls} style={{ marginTop: 6 }}>
            <div className="p-2 grid grid-cols-2 gap-2">
              <Wheel ariaLabel="Hour" options={HOURS} value={h || draft.current.h} onPick={pick("h")} />
              <Wheel ariaLabel="Minute" options={MINUTES} value={m || draft.current.m} onPick={pick("m")} />
            </div>
            <button
              type="button" onClick={() => setOpen(false)}
              className="w-full py-2 border-t border-brand-grey/10 font-body text-[13px]
                font-medium text-brand-burgundy hover:bg-brand-burgundy/5 transition-colors"
            >
              Done
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
