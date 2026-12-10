"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

const fieldCls =
  "w-full flex items-center justify-between gap-2 font-body text-[15px] text-brand-navy " +
  "bg-brand-grey/[0.06] rounded-xl px-4 min-h-[46px] border border-transparent " +
  "focus:border-brand-burgundy/40 outline-none transition text-left";

const expandCls = "overflow-hidden rounded-xl border border-brand-grey/10 bg-white";

const panelMotion = {
  initial: { height: 0, opacity: 0 },
  animate: { height: "auto", opacity: 1 },
  exit: { height: 0, opacity: 0 },
  transition: { duration: 0.2, ease: [0.32, 0.72, 0, 1] as const },
};

const chevron = (open: boolean) => (
  <svg
    width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
    className={`text-brand-grey shrink-0 transition-transform duration-150 ${open ? "rotate-180" : ""}`}
  >
    <path d="M6 9l6 6 6-6" />
  </svg>
);

const check = (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-brand-burgundy shrink-0">
    <path d="M5 13l4 4L19 7" />
  </svg>
);

export interface SelectOption {
  value: string;
  label: string;
}

export function SelectField({
  value,
  options,
  onChange,
  placeholder = "None",
}: {
  value: string;
  options: SelectOption[];
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value);
  return (
    <div>
      <button type="button" onClick={() => setOpen((v) => !v)} className={fieldCls}>
        <span className={`truncate ${current ? "" : "text-brand-grey/50"}`}>
          {current?.label ?? placeholder}
        </span>
        {chevron(open)}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div {...panelMotion} className={expandCls} style={{ marginTop: 6 }}>
            <div className="max-h-52 overflow-y-auto divide-y divide-brand-grey/10">
              {placeholder && (
                <button
                  type="button"
                  onClick={() => { onChange(""); setOpen(false); }}
                  className="w-full flex items-center justify-between px-4 py-2.5 text-left
                    font-body text-sm text-brand-navy/70 hover:bg-brand-navy/5 transition-colors"
                >
                  {placeholder}
                  {value === "" && check}
                </button>
              )}
              {options.map((o) => (
                <button
                  key={o.value} type="button"
                  onClick={() => { onChange(o.value); setOpen(false); }}
                  className="w-full flex items-center justify-between px-4 py-2.5 text-left
                    font-body text-sm text-brand-navy hover:bg-brand-navy/5 transition-colors"
                >
                  {o.label}
                  {value === o.value && check}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function MultiSelectField({
  values,
  options,
  onChange,
  placeholder = "None",
}: {
  values: string[];
  options: SelectOption[];
  onChange: (v: string[]) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const label =
    values.length === 0
      ? placeholder
      : options.filter((o) => values.includes(o.value)).map((o) => o.label).join(", ");
  const toggle = (v: string) =>
    onChange(values.includes(v) ? values.filter((x) => x !== v) : [...values, v]);

  return (
    <div>
      <button type="button" onClick={() => setOpen((o) => !o)} className={fieldCls}>
        <span className={`truncate ${values.length ? "" : "text-brand-grey/50"}`}>{label}</span>
        {chevron(open)}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div {...panelMotion} className={expandCls} style={{ marginTop: 6 }}>
            <div className="max-h-52 overflow-y-auto divide-y divide-brand-grey/10">
              {options.map((o) => {
                const on = values.includes(o.value);
                return (
                  <button
                    key={o.value} type="button"
                    onClick={() => toggle(o.value)}
                    className="w-full flex items-center justify-between px-4 py-2.5 text-left
                      font-body text-sm text-brand-navy hover:bg-brand-navy/5 transition-colors"
                  >
                    {o.label}
                    {on && check}
                  </button>
                );
              })}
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
