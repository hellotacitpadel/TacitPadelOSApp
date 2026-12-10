"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  OFFERINGS,
  buildEventTitle,
  productMeta,
} from "@/lib/finance";
import {
  createEvent,
  searchEventPeople,
  type EventPersonHit,
} from "@/app/admin-panel/(modules)/events/actions";
import { DateField, TimeField } from "@/components/dashboard/date-time-picker";

interface ClubOption {
  id: string;
  acronym: string;
  name: string;
}
interface CourtOption {
  id: string;
  club_id: string;
  name: string;
}

const displayName = (p: Pick<EventPersonHit, "first_name" | "last_name">) =>
  [p.first_name, p.last_name].filter(Boolean).join(" ").trim() || "(unnamed)";

const COACH_LEVEL_LABELS: Record<string, string> = {
  head_coach: "Head",
  senior_coach: "Senior",
  coach: "Coach",
  instructor: "Instr",
  trainee: "Trainee",
};

export function PersonPicker({
  label,
  hint,
  max,
  coachesOnly,
  selected,
  onChange,
}: {
  label: string;
  hint?: string;
  max: number;
  coachesOnly?: boolean;
  selected: EventPersonHit[];
  onChange: (people: EventPersonHit[]) => void;
}) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<EventPersonHit[]>([]);
  const [total, setTotal] = useState(0);
  const [searching, setSearching] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setTimeout(async () => {
      setSearching(true);
      const res = await searchEventPeople(q.trim(), coachesOnly, 0);
      setResults(res.people ?? []);
      setTotal(res.total ?? 0);
      setSearching(false);
    }, q.trim() ? 250 : 0);
    return () => clearTimeout(t);
  }, [q, coachesOnly]);

  async function loadMore() {
    setLoadingMore(true);
    const res = await searchEventPeople(q.trim(), coachesOnly, results.length);
    setResults((r) => [...r, ...(res.people ?? [])]);
    setTotal(res.total ?? 0);
    setLoadingMore(false);
  }

  const visible = results.filter((h) => !selected.some((s) => s.id === h.id));
  const remaining = Math.max(0, total - results.length);

  const full = selected.length >= max;

  return (
    <div>
      <p className="font-body text-[11px] font-semibold text-brand-grey uppercase tracking-wider px-1 mb-1.5">
        {label}
        {hint && <span className="normal-case font-normal text-brand-grey/70"> · {hint}</span>}
      </p>
      {selected.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-2">
          {selected.map((p) => (
            <span
              key={p.id}
              className="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1.5 rounded-full
                bg-brand-burgundy/10 text-brand-burgundy font-body text-[13px]"
            >
              {displayName(p)}
              <button
                type="button"
                aria-label={`Remove ${displayName(p)}`}
                onClick={() => onChange(selected.filter((s) => s.id !== p.id))}
                className="w-5 h-5 rounded-full bg-brand-burgundy/15 flex items-center justify-center
                  active:scale-90 transition-transform"
              >
                <svg width="9" height="9" viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" strokeWidth="3" strokeLinecap="round">
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </button>
            </span>
          ))}
        </div>
      )}
      {!full && (
        <div
          ref={boxRef}
          onFocus={() => setExpanded(true)}
          onBlur={(e) => {
            if (!boxRef.current?.contains(e.relatedTarget as Node)) setExpanded(false);
          }}
          className="rounded-2xl bg-brand-off-white/70 border border-brand-grey/10 overflow-hidden"
        >
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={coachesOnly ? "Search coaches…" : "Search people…"}
            className="w-full min-h-[44px] px-4 bg-transparent
              font-body text-[15px] text-brand-navy placeholder:text-brand-grey/50
              focus:outline-none"
          />
          {expanded && (
          <div className="max-h-52 overflow-y-auto divide-y divide-brand-grey/10 border-t border-brand-grey/10">
            {searching && results.length === 0 ? (
              <p className="px-4 py-3 font-body text-[13px] text-brand-grey">Searching…</p>
            ) : visible.length === 0 ? (
              <p className="px-4 py-3 font-body text-[13px] text-brand-grey">No matches.</p>
            ) : (
              <>
                {visible.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      onChange([...selected, p]);
                      setQ("");
                    }}
                    className="w-full flex items-center justify-between px-4 py-2.5 text-left
                      font-body text-[14px] text-brand-navy hover:bg-brand-navy/5 transition-colors"
                  >
                    {displayName(p)}
                    {p.coach_level && (
                      <span className="font-body text-[11px] text-brand-grey uppercase tracking-wide">
                        {COACH_LEVEL_LABELS[p.coach_level] ?? p.coach_level}
                      </span>
                    )}
                  </button>
                ))}
                {remaining > 0 && (
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => !loadingMore && loadMore()}
                    className="w-full px-4 py-3 font-body text-[13px] font-medium text-brand-burgundy
                      hover:bg-brand-burgundy/5 transition-colors"
                  >
                    {loadingMore ? "Loading…" : `Load more · ${remaining} left`}
                  </button>
                )}
              </>
            )}
          </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function EventNew({
  clubs,
  courts,
  creatorName,
}: {
  clubs: ClubOption[];
  courts: CourtOption[];
  creatorName?: string | null;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"sheet" | "modal" | null>(null);
  const [mounted, setMounted] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const open = () => setMode(window.innerWidth >= 640 ? "modal" : "sheet");
  const close = () => setMode(null);

  const [product, setProduct] = useState("private_lesson");
  const [offering, setOffering] = useState("lessons");
  const [date, setDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [clubId, setClubId] = useState("");
  const [courtId, setCourtId] = useState<string | null>(null);
  const [coaches, setCoaches] = useState<EventPersonHit[]>([]);
  const [students, setStudents] = useState<EventPersonHit[]>([]);
  const [capacity, setCapacity] = useState(1);
  const [capacityTouched, setCapacityTouched] = useState(false);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!mode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode]);

  const meta = productMeta(product);
  const activeOffering = OFFERINGS.find((o) => o.key === offering) ?? OFFERINGS[0];
  const club = clubs.find((c) => c.id === clubId);
  const clubCourts = courts.filter((c) => c.club_id === clubId);

  // Auto-suggest capacity from students (until user overrides)
  const suggestedCapacity = useMemo(() => {
    const base = students.length || (meta?.needsCoach ? meta.capacityMin : 1);
    return Math.min(Math.max(base, meta?.capacityMin ?? 1), meta?.capacityMax ?? 99);
  }, [students.length, meta]);
  const effectiveCapacity = capacityTouched ? capacity : suggestedCapacity;

  // Live convention title preview (venue local wall time → +07:00 instant)
  const titlePreview = useMemo(() => {
    if (!date || !startTime || !club) return null;
    const iso = new Date(`${date}T${startTime}:00+07:00`).toISOString();
    if (!iso || iso === "Invalid Date") return null;
    return buildEventTitle({
      productKey: product,
      venueAcronym: club.acronym,
      coachName: coaches[0] ? displayName(coaches[0]) : undefined,
      studentName: students[0] ? displayName(students[0]) : undefined,
      capacity: effectiveCapacity,
      scheduledStart: iso,
    });
  }, [date, startTime, club, product, coaches, students, effectiveCapacity]);

  function reset() {
    setProduct("private_lesson");
    setOffering("lessons");
    setStepIdx(0);
    setDir(1);
    setDate("");
    setStartTime("");
    setEndTime("");
    setClubId("");
    setCourtId(null);
    setCoaches([]);
    setStudents([]);
    setCapacity(1);
    setCapacityTouched(false);
    setError(null);
  }

  function submit() {
    setError(null);
    start(async () => {
      const res = await createEvent({
        product,
        date,
        startTime,
        endTime,
        clubId,
        courtId,
        coachIds: coaches.map((c) => c.id),
        studentIds: students.map((s) => s.id),
        capacity: effectiveCapacity,
        courtName: clubCourts.find((c) => c.id === courtId)?.name ?? null,
      });
      if (res.error) {
        setError(res.error);
        return;
      }
      close();
      reset();
      if (res.id) router.push(`/admin-panel/events/${res.id}`);
      else router.refresh();
    });
  }

  // ---- Typeform-style stepper ----
  type Step =
    | "offering" | "product" | "schedule" | "venue"
    | "coaches" | "students" | "capacity" | "review";
  const [stepIdx, setStepIdx] = useState(0);
  const [dir, setDir] = useState(1);

  const steps: Step[] = (() => {
    const s: Step[] = ["offering", "product", "schedule", "venue"];
    if (meta?.needsCoach) s.push("coaches");
    s.push("students");
    // Capacity is only a separate question for joinable products — for
    // small-group products it equals the booked student count.
    if (meta && meta.capacityMax > 8) s.push("capacity");
    s.push("review");
    return s;
  })();
  const step = steps[Math.min(stepIdx, steps.length - 1)];
  const isLast = step === "review";

  const scheduleValid =
    !!date && !!startTime && !!endTime &&
    new Date(`${date}T${endTime}:00`) > new Date(`${date}T${startTime}:00`);
  const canNext: Record<Step, boolean> = {
    offering: true,
    product: true,
    schedule: scheduleValid,
    venue: !!clubId,
    coaches: coaches.length >= 1,
    students: students.length >= 1,
    capacity: effectiveCapacity >= (meta?.capacityMin ?? 1),
    review: false,
  };

  function go(d: number) {
    setDir(d);
    setStepIdx((i) => Math.min(Math.max(i + d, 0), steps.length - 1));
  }
  // Auto-advance for single-choice steps
  function pick(fn: () => void) {
    fn();
    setDir(1);
    setTimeout(() => setStepIdx((i) => Math.min(i + 1, steps.length - 1)), 180);
  }

  const STEP_TITLE: Record<Step, string> = {
    offering: "What are we offering?",
    product: "Which product?",
    schedule: "When is it?",
    venue: "Where?",
    coaches: "Who's coaching?",
    students: "Who's playing?",
    capacity: "How many places?",
    review: "Review",
  };

  const inputCls =
    "w-full min-h-[48px] px-4 rounded-2xl bg-brand-off-white/70 border border-brand-grey/10 " +
    "font-body text-[15px] text-brand-navy focus:outline-none focus:ring-2 focus:ring-brand-burgundy/30";

  const stepLabelCls =
    "font-body text-[11px] font-semibold text-brand-grey uppercase tracking-wider px-1 mb-1";

  const chipCls = (active: boolean) =>
    `min-h-[44px] px-3.5 rounded-2xl font-body text-[14px] transition-all active:scale-[0.97] text-left
     ${active
       ? "bg-brand-burgundy text-brand-off-white shadow-sm"
       : "bg-brand-off-white/70 text-brand-navy hover:bg-brand-navy/5"}`;

  const stepBody: Record<Step, React.ReactNode> = {
    offering: (
      <div className="grid grid-cols-1 gap-1.5">
        {OFFERINGS.map((o) => (
          <button key={o.key} type="button"
            onClick={() =>
              pick(() => {
                setOffering(o.key);
                if (!o.products.includes(product as never)) setProduct(o.products[0]);
              })
            }
            className={chipCls(offering === o.key)}
          >
            {o.label}
          </button>
        ))}
      </div>
    ),
    product: (
      <div className="grid grid-cols-1 gap-1.5">
        {activeOffering.products.map((key) => {
          const p = productMeta(key)!;
          return (
            <button key={p.key} type="button"
              onClick={() => pick(() => setProduct(p.key))}
              className={chipCls(product === p.key)}
            >
              {p.label}
            </button>
          );
        })}
      </div>
    ),
    schedule: (
      <div className="space-y-2">
        <DateField value={date} onChange={setDate} />
        <div className="grid grid-cols-2 gap-1.5">
          <div>
            <p className={stepLabelCls}>Scheduled from</p>
            <TimeField value={startTime} onChange={setStartTime} />
          </div>
          <div>
            <p className={stepLabelCls}>to</p>
            <TimeField value={endTime} onChange={setEndTime} />
          </div>
        </div>
        {date && startTime && endTime && !scheduleValid && (
          <p className="font-body text-[13px] text-red-600 px-1">End must be after start.</p>
        )}
      </div>
    ),
    venue: (
      <div className="space-y-3">
        <div className="grid grid-cols-1 gap-1.5">
          {clubs.map((c) => {
            const hasCourts = courts.some((ct) => ct.club_id === c.id);
            return (
              <button key={c.id} type="button"
                onClick={() => {
                  setClubId(c.id);
                  setCourtId(null);
                  if (!hasCourts) pick(() => undefined);
                }}
                className={`${chipCls(clubId === c.id)} flex items-center gap-2`}
              >
                <span className="font-semibold">{c.acronym}</span>
                <span className={clubId === c.id ? "text-brand-off-white/70" : "text-brand-grey/60"}>
                  {c.name}
                </span>
              </button>
            );
          })}
        </div>
        {clubCourts.length > 0 && (
          <div>
            <p className="font-body text-[11px] font-semibold text-brand-grey uppercase tracking-wider px-1 mb-1.5">
              Court <span className="normal-case font-normal text-brand-grey/70">· optional</span>
            </p>
            <div className="flex flex-wrap gap-1.5">
              {clubCourts.map((c) => (
                <button key={c.id} type="button"
                  onClick={() => setCourtId(courtId === c.id ? null : c.id)}
                  className={`min-h-[36px] px-3.5 rounded-full font-body text-[13px] transition-all
                    active:scale-[0.97]
                    ${courtId === c.id
                      ? "bg-brand-burgundy text-brand-off-white shadow-sm"
                      : "bg-brand-off-white/70 text-brand-navy hover:bg-brand-navy/5"
                    }`}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    ),
    coaches: (
      <PersonPicker label="Coaches" hint="required · max 2" max={2} coachesOnly
        selected={coaches} onChange={setCoaches} />
    ),
    students: (
      <PersonPicker
        label="Students"
        hint={`required · max ${meta?.capacityMax ?? 20}${
          product === "player_academy" ? " · first student used in title" : ""
        }`}
        max={meta?.capacityMax ?? 20} selected={students} onChange={setStudents} />
    ),
    capacity: meta ? (
      <div>
        <p className="font-body text-[13px] text-brand-grey px-1 mb-3">
          {meta.capacityMin}–{meta.capacityMax} for {meta.label}
          {!capacityTouched && students.length > 0 && " · matches student count"}
        </p>
        <div className="flex items-center justify-center gap-6">
          <button type="button" aria-label="Decrease capacity"
            onClick={() => {
              setCapacityTouched(true);
              setCapacity(Math.max(meta.capacityMin, effectiveCapacity - 1));
            }}
            className="w-14 h-14 rounded-full bg-brand-off-white/70 font-body text-2xl text-brand-navy
              active:scale-95 transition-transform"
          >−</button>
          <span className="font-heading text-4xl text-brand-navy w-14 text-center tabular-nums">
            {effectiveCapacity}
          </span>
          <button type="button" aria-label="Increase capacity"
            onClick={() => {
              setCapacityTouched(true);
              setCapacity(Math.min(meta.capacityMax, effectiveCapacity + 1));
            }}
            className="w-14 h-14 rounded-full bg-brand-off-white/70 font-body text-2xl text-brand-navy
              active:scale-95 transition-transform"
          >+</button>
        </div>
      </div>
    ) : null,
    review: (
      <div className="space-y-3">
        {titlePreview && (
          <div className="rounded-2xl bg-brand-burgundy/[0.06] border border-brand-burgundy/10 px-4 py-3">
            <p className="font-body text-[11px] font-semibold text-brand-grey uppercase tracking-wider mb-1">
              Title
            </p>
            <p className="font-body text-[15px] font-medium text-brand-navy break-words">
              {titlePreview}
            </p>
          </div>
        )}
        <div className="rounded-2xl bg-brand-off-white/70 divide-y divide-brand-grey/10 overflow-hidden">
          {[
            ["Offering", `${activeOffering.label} · ${meta?.label ?? ""}`],
            ["When", date && startTime && endTime ? `${date} · ${startTime}–${endTime}` : "—"],
            ["Venue", club ? `${club.acronym} · ${club.name}${courtId ? ` · ${clubCourts.find((c) => c.id === courtId)?.name}` : ""}` : "—"],
            ["Coaches", coaches.length ? coaches.map(displayName).join(", ") : "—"],
            ["Students", students.length ? students.map(displayName).join(", ") : "—"],
            ["Capacity", String(effectiveCapacity)],
            ["Created by", creatorName ?? "—"],
            [
              "Created time",
              new Intl.DateTimeFormat("en-GB", {
                timeZone: "Asia/Jakarta",
                day: "2-digit",
                month: "short",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
                hourCycle: "h23",
              })
                .format(new Date())
                .replace(",", " ·"),
            ],
          ].map(([k, v]) => (
            <div key={k} className="flex items-start justify-between gap-4 px-4 py-2.5">
              <span className="font-body text-[12px] text-brand-grey uppercase tracking-wide shrink-0">{k}</span>
              <span className="font-body text-[13px] text-brand-navy text-right">{v}</span>
            </div>
          ))}
        </div>
      </div>
    ),
  };

  const progress = (
    <div className="flex gap-1 px-6 pb-3">
      {steps.map((s, i) => (
        <button
          key={s}
          type="button"
          aria-label={`Step ${i + 1}`}
          onClick={() => { setDir(i > stepIdx ? 1 : -1); setStepIdx(i); }}
          className={`h-1 flex-1 rounded-full transition-colors
            ${i <= stepIdx ? "bg-brand-burgundy" : "bg-brand-grey/15"}`}
        />
      ))}
    </div>
  );

  const sheet = (
    <div className="relative overflow-hidden">
      <AnimatePresence mode="wait" custom={dir}>
        <motion.div
          key={step}
          custom={dir}
          initial={{ opacity: 0, x: 60 * dir }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -60 * dir }}
          transition={{ duration: 0.2, ease: [0.32, 0.72, 0, 1] }}
          className="sm:min-h-[340px]"
        >
          <h4 className="font-heading text-lg sm:text-xl text-brand-navy mb-4 sm:mb-5">{STEP_TITLE[step]}</h4>
          {stepBody[step]}
        </motion.div>
      </AnimatePresence>
      {error && (
        <p className="font-body text-[13px] text-red-600 bg-red-50 rounded-2xl px-4 py-3 mt-3">
          {error}
        </p>
      )}
    </div>
  );

  const submitBtn = (
    <div className="flex items-center gap-3">
      {stepIdx > 0 && (
        <button
          type="button"
          onClick={() => go(-1)}
          aria-label="Back"
          className="w-12 h-12 rounded-full bg-brand-navy/5 text-brand-navy shrink-0
            flex items-center justify-center active:scale-95 transition-all"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>
      )}
      {isLast ? (
        <button
          onClick={submit}
          disabled={pending}
          className="flex-1 py-3.5 rounded-full bg-brand-burgundy font-heading text-sm
            tracking-wide uppercase text-brand-off-white active:scale-[0.98]
            transition-transform disabled:opacity-50"
        >
          {pending ? "Creating…" : "Create event"}
        </button>
      ) : (
        <button
          onClick={() => go(1)}
          disabled={!canNext[step]}
          className="flex-1 py-3.5 rounded-full bg-brand-burgundy font-heading text-sm
            tracking-wide uppercase text-brand-off-white active:scale-[0.98]
            transition-transform disabled:opacity-40"
        >
          Next
        </button>
      )}
    </div>
  );

  return (
    <>
      <button
        onClick={open}
        className="px-4 py-2 min-h-[36px] rounded-full bg-brand-burgundy
          font-body text-[13px] font-medium text-brand-off-white
          hover:bg-brand-burgundy/90 active:scale-95 transition-all shadow-sm
          flex items-center gap-1.5 shrink-0"
      >
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
          <path d="M12 5v14M5 12h14" />
        </svg>
        New
      </button>

      {mounted &&
        createPortal(
          <AnimatePresence>
            {mode === "sheet" && (
              <>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 z-[80] bg-black/40 backdrop-blur-sm"
                  onClick={close}
                />
                <motion.div
                  initial={{ y: "100%" }}
                  animate={{ y: 0 }}
                  exit={{ y: "100%" }}
                  transition={{ type: "spring", damping: 30, stiffness: 300 }}
                  className="fixed inset-x-0 bottom-0 z-[90] bg-white rounded-t-3xl
                    max-h-[85dvh] overflow-y-auto
                    pb-[calc(env(safe-area-inset-bottom)+1rem)]"
                >
                  <div className="flex justify-center pt-3 pb-1">
                    <div className="w-10 h-1 rounded-full bg-brand-grey/20" />
                  </div>
                  {progress}
                  <div className="flex items-center justify-between px-6 py-3">
                    <h3 className="font-heading text-brand-navy text-sm tracking-wide uppercase">
                      New event
                    </h3>
                    <button
                      onClick={close}
                      aria-label="Close"
                      className="w-8 h-8 rounded-full bg-brand-navy/5 text-brand-navy
                        flex items-center justify-center active:scale-95 transition-all"
                    >
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
                        stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                        <path d="M18 6L6 18M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                  <div className="px-6">{sheet}</div>
                  <div className="px-6 pt-5">{submitBtn}</div>
                </motion.div>
              </>
            )}

            {mode === "modal" && (
              <>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 z-[80] bg-black/40 backdrop-blur-sm"
                  onClick={close}
                />
                <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 pointer-events-none">
                <motion.div
                  initial={{ opacity: 0, scale: 0.96, y: 8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: 8 }}
                  transition={{ duration: 0.18, ease: [0.32, 0.72, 0, 1] }}
                  className="w-[720px] max-w-full max-h-[85vh] overflow-y-auto
                    bg-white rounded-3xl shadow-2xl pb-6 pointer-events-auto"
                >
                  <div className="sticky top-0 bg-white z-10 pt-4">
                    {progress}
                    <div className="flex items-center justify-between px-6 py-3">
                      <h3 className="font-heading text-brand-navy text-sm tracking-wide uppercase">
                        New event
                      </h3>
                      <button
                        onClick={close}
                        aria-label="Close"
                        className="w-8 h-8 rounded-full bg-brand-navy/5 text-brand-navy
                          flex items-center justify-center active:scale-95 transition-all"
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
                          stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                          <path d="M18 6L6 18M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                  </div>
                  <div className="px-6">{sheet}</div>
                  <div className="px-6 pt-5">{submitBtn}</div>
                </motion.div>
                </div>
              </>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
}
