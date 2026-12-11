"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  OFFERINGS,
  buildEventTitle,
  formatScheduledDate,
  productMeta,
} from "@/lib/finance";
import {
  createAcademyEvent,
  createEvent,
  defaultAcademyCoaches,
  searchEventPeople,
  type EventPersonHit,
} from "@/app/admin-panel/(modules)/events/actions";
import { DateField, TimeField } from "@/components/dashboard/date-time-picker";
import { SelectField } from "@/components/dashboard/select-field";
import NotionIcon from "@/components/dashboard/notion-icon";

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
  head_coach: "Head Coach",
  senior_coach: "Senior Coach",
  coach: "Coach",
  instructor: "Instructor",
  trainee: "Trainee Coach",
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
              {p.coach_level && (
                <span className="text-brand-burgundy/60 text-[11px]">
                  {COACH_LEVEL_LABELS[p.coach_level] ?? p.coach_level}
                </span>
              )}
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
  const [acadYear, setAcadYear] = useState("");
  const [acadMon, setAcadMon] = useState("");
  const [muAcademy, setMuAcademy] = useState<"" | "pa" | "ca">("");
  const [groupSlot, setGroupSlot] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [clubId, setClubId] = useState("");
  const [courtIds, setCourtIds] = useState<string[]>([]);
  const [coaches, setCoaches] = useState<EventPersonHit[]>([]);
  const [students, setStudents] = useState<EventPersonHit[]>([]);
  const [capacity, setCapacity] = useState(1);
  const [capacityTouched, setCapacityTouched] = useState(false);
  const coachDefaulted = useRef(false);
  // Per-child overrides (PA auto-created events)
  interface ChildSched { date: string; startTime: string; endTime: string }
  // A group session is its own event: schedule + assigned coach + attendees + court
  interface GsSpec extends ChildSched {
    coaches: EventPersonHit[];
    students: EventPersonHit[];
    courtId: string | null;
    clubId: string | null;
  }
  // Individual sessions get their own venue/coach/court too
  interface IndSpec extends ChildSched {
    clubId: string | null;
    coach: EventPersonHit | null;
    courtId: string | null;
  }
  const [gsEdits, setGsEdits] = useState<Record<number, GsSpec>>({});
  const [indEdits, setIndEdits] = useState<Record<string, IndSpec>>({});
  const [childEdit, setChildEdit] = useState<
    { kind: "gs"; idx: number } | { kind: "ind"; personId: string } | null
  >(null);
  const [childDraft, setChildDraft] = useState<GsSpec>({
    date: "", startTime: "", endTime: "", coaches: [], students: [], courtId: null, clubId: null,
  });
  const [childErr, setChildErr] = useState<string | null>(null);

  useEffect(() => setMounted(true), []);

  // PA parents default to the Head Coaches (Nick Brown, Jose de la Riva) — still editable
  useEffect(() => {
    if (product === "player_academy" && mode && !coachDefaulted.current) {
      coachDefaulted.current = true;
      defaultAcademyCoaches().then((res) => {
        if (res.people?.length) setCoaches(res.people);
      });
    }
  }, [product, mode]);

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
  const coachMin = meta?.coachMin ?? (meta?.needsCoach ? 1 : 0);
  const coachMax = meta?.coachMax ?? 2;
  const courtCount = meta?.courtCount ?? 1;
  // Academy month = year + month dropdowns (WIB-relative year range)
  const acadYearOptions = useMemo(() => {
    const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Jakarta" }));
    return Array.from({ length: 4 }, (_, i) => {
      const y = String(now.getFullYear() + i);
      return { value: y, label: y };
    });
  }, []);
  const acadMonthOptions = useMemo(
    () => Array.from({ length: 12 }, (_, i) => ({
      value: String(i + 1).padStart(2, "0"),
      label: new Date(2000, i, 1).toLocaleString("en-GB", { month: "long" }),
    })),
    [],
  );
  const acadMonth = acadYear && acadMon ? `${acadYear}-${acadMon}` : "";
  // PA group slots map to fixed 90-min session times (WIB)
  const GROUP_SLOTS: { slot: string; start: string; end: string }[] = [
    { slot: "AM1", start: "06:00", end: "07:30" },
    { slot: "AM2", start: "07:30", end: "09:00" },
    { slot: "AM3", start: "09:00", end: "10:30" },
    { slot: "AM4", start: "10:30", end: "12:00" },
    { slot: "PM1", start: "16:00", end: "17:30" },
    { slot: "PM2", start: "17:30", end: "19:00" },
    { slot: "PM3", start: "19:00", end: "20:30" },
    { slot: "PM4", start: "20:30", end: "22:00" },
  ];
  // Tacit's own venues first, then everything else alphabetically
  const sortedClubs = useMemo(() => {
    const pinned = (a: string) => (a.startsWith("ELP") ? 0 : a === "MVP" || a === "WEP" ? 1 : 2);
    return [...clubs].sort(
      (a, b) => pinned(a.acronym) - pinned(b.acronym) || a.acronym.localeCompare(b.acronym),
    );
  }, [clubs]);
  // Player Academy runs only at Academy-status venues
  const isMakeup = product === "makeup_session";
  const usesSlots = product === "player_academy" || (isMakeup && muAcademy === "pa");
  // Make-ups serve a missed cohort — PA make-ups cap at the cohort size (4)
  const studentsMax = isMakeup ? (muAcademy === "pa" ? 4 : 10) : meta?.capacityMax ?? 20;
  const productLabel =
    isMakeup && muAcademy
      ? `${muAcademy === "ca" ? "Coaches" : "Player"} Academy Make-up Session`
      : meta?.label;
  const venueOptions = useMemo(
    () => product === "player_academy" || (isMakeup && muAcademy === "pa")
      ? sortedClubs.filter((c) => c.acronym === "ELP-F" || c.acronym === "WEP")
      : sortedClubs,
    [sortedClubs, product, isMakeup, muAcademy],
  );
  // Auto-suggest capacity from students (until user overrides)
  const suggestedCapacity = useMemo(() => {
    const base = students.length || (meta?.needsCoach ? meta.capacityMin : 1);
    return Math.min(Math.max(base, 1), meta?.capacityMax ?? 99);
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
      academyMonth: acadMonth || undefined,
      groupSlot: groupSlot || undefined,
      makeupAcademy: isMakeup && muAcademy ? (muAcademy === "ca" ? "CA" : "PA") : undefined,
    });
  }, [date, startTime, club, product, coaches, students, effectiveCapacity, acadMonth, groupSlot, isMakeup, muAcademy]);

  // Default GS i: first date + 7i days at slot time, first coach, full cohort
  const gsDefault = (i: number): GsSpec => {
    const [y, m, d] = date.split("-").map(Number);
    const base = new Date(Date.UTC(y, m - 1, d));
    base.setUTCDate(base.getUTCDate() + i * 7);
    return {
      date: base.toISOString().slice(0, 10),
      startTime,
      endTime,
      coaches: coaches.slice(0, 1),
      students,
      courtId: courtIds[0] ?? null,
      clubId,
    };
  };

  // Preview of the events createAcademyEvent will spawn (PA only)
  const academyChildren = useMemo(() => {
    if (product !== "player_academy" || !date || !startTime || !club || !groupSlot)
      return null;
    const first = new Date(`${date}T${startTime}:00+07:00`);
    if (!Number.isFinite(first.getTime())) return null;
    const gs = Array.from({ length: 4 }, (_, i) => {
      const spec = gsEdits[i] ?? gsDefault(i);
      const iso = new Date(`${spec.date}T${spec.startTime}:00+07:00`);
      const gsDate = Number.isFinite(iso.getTime())
        ? formatScheduledDate(iso.toISOString()).replace(/ \d{2}:\d{2}$/, "")
        : spec.date;
      return { spec, title: `PA · ${club.acronym} · ${gsDate} · ${groupSlot} · GS${i + 1}`, edited: !!gsEdits[i] };
    });
    const ind = students.map((s) => {
      const spec = indEdits[s.id] ?? null;
      const indClub = spec?.clubId ? clubs.find((c) => c.id === spec.clubId) ?? club : club;
      return {
        personId: s.id,
        title: `PA · ${indClub.acronym} · ${displayName(s)}`,
        sched: spec,
      };
    });
    return { gs, ind };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product, date, startTime, endTime, club, clubs, groupSlot, students, coaches, courtIds, indEdits, gsEdits]);

  function reset() {
    setProduct("private_lesson");
    setOffering("lessons");
    setStepIdx(0);
    setDir(1);
    setDate("");
    setAcadYear("");
    setAcadMon("");
    setMuAcademy("");
    setGroupSlot("");
    setStartTime("");
    setEndTime("");
    setClubId("");
    setCourtIds([]);
    setCoaches([]);
    setStudents([]);
    setCapacity(1);
    setCapacityTouched(false);
    coachDefaulted.current = false;
    setGsEdits({});
    setIndEdits({});
    setChildEdit(null);
    setError(null);
  }

  function submit() {
    setError(null);
    start(async () => {
      const res = isAcademy
        ? await createAcademyEvent({
            product: product as "player_academy" | "coaches_academy",
            academyMonth: acadMonth,
            groupSlot: groupSlot || undefined,
            clubId,
            courtId: courtIds[0] ?? null,
            courtName: courtIds.length
              ? courtIds.map((id) => clubCourts.find((c) => c.id === id)?.name).filter(Boolean).join(" + ")
              : null,
            date,
            startTime,
            endTime,
            coachIds: coaches.map((c) => c.id),
            studentIds: students.map((s) => s.id),
            groupSessions: product === "player_academy"
              ? [0, 1, 2, 3].map((i) => {
                  const s = gsEdits[i] ?? gsDefault(i);
                  return {
                    date: s.date,
                    startTime: s.startTime,
                    endTime: s.endTime,
                    coachIds: s.coaches.map((c) => c.id),
                    studentIds: s.students.map((p) => p.id),
                    courtId: s.courtId,
                  };
                })
              : undefined,
            individuals: product === "player_academy"
              ? students.map((s) => {
                  const spec = indEdits[s.id];
                  return {
                    personId: s.id,
                    schedule: spec?.date && spec.startTime && spec.endTime
                      ? { date: spec.date, startTime: spec.startTime, endTime: spec.endTime }
                      : null,
                    clubId: spec?.clubId ?? null,
                    coachIds: spec?.coach ? [spec.coach.id] : coaches[0] ? [coaches[0].id] : [],
                    courtId: spec?.courtId ?? null,
                  };
                })
              : undefined,
          })
        : await createEvent({
        product,
        date,
        startTime,
        endTime,
        clubId,
        courtId: courtIds[0] ?? null,
        coachIds: coaches.map((c) => c.id),
        studentIds: students.map((s) => s.id),
        capacity: effectiveCapacity,
        courtName: courtIds.length
          ? courtIds.map((id) => clubCourts.find((c) => c.id === id)?.name).filter(Boolean).join(" + ")
          : null,
        academyMonth: acadMonth || undefined,
        makeupAcademy: isMakeup ? muAcademy || undefined : undefined,
        groupSlot: usesSlots ? groupSlot || undefined : undefined,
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
    | "offering" | "product" | "muacademy" | "month" | "slot" | "schedule" | "venue"
    | "coaches" | "students" | "capacity" | "review";
  const [stepIdx, setStepIdx] = useState(0);
  const [dir, setDir] = useState(1);

  const isAcademy = meta?.key === "player_academy" || meta?.key === "coaches_academy";
  const steps: Step[] = (() => {
    const s: Step[] = ["offering", "product"];
    if (isAcademy) s.push("month");
    if (isMakeup) s.push("muacademy");
    if (usesSlots) s.push("slot");
    s.push("schedule", "venue");
    if (meta?.needsCoach) s.push("coaches");
    s.push("students");
    // Capacity is only a separate question for large-format products — for
    // small-group products and make-ups it equals the booked student count.
    if (meta && meta.capacityMax > 8 && !isMakeup) s.push("capacity");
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
    muacademy: !!muAcademy,
    month: !!acadMonth,
    slot: !!groupSlot,
    schedule: scheduleValid,
    venue: !!clubId,
    coaches: coaches.length >= coachMin,
    students: students.length >= (meta?.capacityMin ?? 1),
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
    muacademy: "Which academy?",
    month: "Which academy month?",
    slot: "Which group slot?",
    schedule: isAcademy ? "First group session?" : "When is it?",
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
    muacademy: (
      <div className="grid grid-cols-1 gap-1.5">
        {(
          [
            ["pa", "Player Academy"],
            ["ca", "Coaches Academy"],
          ] as const
        ).map(([k, label]) => (
          <button key={k} type="button"
            onClick={() => pick(() => {
              setMuAcademy(k);
              setClubId("");
              setCourtIds([]);
              setGroupSlot("");
              if (k === "ca") setEndTime("");
            })}
            className={chipCls(muAcademy === k)}
          >
            {label}
          </button>
        ))}
      </div>
    ),
    month: (
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-1.5">
          <div>
            <p className={stepLabelCls}>Year</p>
            <SelectField
              value={acadYear}
              options={acadYearOptions}
              onChange={setAcadYear}
              placeholder="Year"
            />
          </div>
          <div>
            <p className={stepLabelCls}>Month</p>
            <SelectField
              value={acadMon}
              options={acadMonthOptions}
              onChange={setAcadMon}
              placeholder="Month"
            />
          </div>
        </div>
      </div>
    ),
    slot: (
      <div>
        <p className="font-body text-[13px] text-brand-grey px-1 mb-3">
          Group sessions run weekly at the slot&rsquo;s fixed time.
        </p>
        <div className="grid grid-cols-4 gap-1.5">
          {GROUP_SLOTS.map((s) => (
            <button key={s.slot} type="button"
              onClick={() => {
                setGroupSlot(s.slot);
                setStartTime(s.start);
                setEndTime(s.end);
              }}
              className={chipCls(groupSlot === s.slot)}
            >
              {s.slot}
              <span className={`block text-[11px] mt-0.5 ${groupSlot === s.slot ? "text-brand-off-white/70" : "text-brand-grey/60"}`}>
                {s.start}–{s.end}
              </span>
            </button>
          ))}
        </div>
      </div>
    ),
    schedule: (
      <div className="space-y-2">
        <DateField value={date} onChange={setDate} />
        {usesSlots ? (
          <p className="font-body text-[13px] text-brand-grey px-1">
            {isMakeup
              ? `At ${groupSlot} · ${startTime}–${endTime} WIB — the slot sets the session time.`
              : `Weekly at ${groupSlot} · ${startTime}–${endTime} WIB — the slot sets the session time. GS1–GS4 run on this weekday for four weeks.`}
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-1.5">
            <div>
              <p className={stepLabelCls}>Scheduled from</p>
              <TimeField value={startTime} onChange={(v) => {
                setStartTime(v);
                if (v && !endTime && meta?.defaultDurationMin) {
                  const [h, m] = v.split(":").map(Number);
                  const total = h * 60 + m + meta.defaultDurationMin;
                  setEndTime(`${String(Math.floor(total / 60) % 24).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`);
                }
              }} />
            </div>
            <div>
              <p className={stepLabelCls}>to</p>
              <TimeField value={endTime} onChange={setEndTime} />
            </div>
          </div>
        )}
        {date && startTime && endTime && !scheduleValid && (
          <p className="font-body text-[13px] text-red-600 px-1">End must be after start.</p>
        )}
      </div>
    ),
    venue: (
      <div className="space-y-3">
        <SelectField
          value={clubId}
          options={venueOptions.map((c) => ({ value: c.id, label: `${c.name} (${c.acronym})` }))}
          onChange={(v) => { setClubId(v); setCourtIds([]); }}
          placeholder="Select a venue"
          searchable
        />
        {clubCourts.length > 0 && !isAcademy && (
          <div>
            <p className="font-body text-[11px] font-semibold text-brand-grey uppercase tracking-wider px-1 mb-1.5">
              Court{courtCount > 1 ? "s" : ""}{" "}
              <span className="normal-case font-normal text-brand-grey/70">
                · optional{courtCount > 1 ? ` · uses ${courtCount}` : ""}
              </span>
            </p>
            <div className="flex flex-wrap gap-1.5">
              {clubCourts.map((c) => {
                const on = courtIds.includes(c.id);
                return (
                  <button key={c.id} type="button"
                    onClick={() =>
                      setCourtIds((cur) =>
                        on ? cur.filter((x) => x !== c.id)
                          : courtCount === 1 ? [c.id]
                          : cur.length < courtCount ? [...cur, c.id] : cur,
                      )
                    }
                    className={`min-h-[36px] px-3.5 rounded-full font-body text-[13px] transition-all
                      active:scale-[0.97]
                      ${on
                        ? "bg-brand-burgundy text-brand-off-white shadow-sm"
                        : "bg-brand-off-white/70 text-brand-navy hover:bg-brand-navy/5"
                      }`}
                  >
                    {c.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    ),
    coaches: (
      <PersonPicker
        label="Coaches"
        hint={`required · ${coachMin === coachMax
          ? coachMax === 1 ? "1 coach" : `${coachMax} coaches`
          : `min ${coachMin} · max ${coachMax}`}`}
        max={coachMax} coachesOnly
        selected={coaches} onChange={setCoaches} />
    ),
    students: (
      <PersonPicker
        label="Students"
        hint={`required · ${(meta?.capacityMin ?? 1) > 1
          ? `min ${meta?.capacityMin} · max ${studentsMax}`
          : `max ${studentsMax}`}`}
        max={studentsMax} selected={students} onChange={setStudents} />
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
            <p className="font-body text-[15px] font-medium text-brand-navy break-words flex items-center gap-2">
              <NotionIcon name={meta?.iconName ?? null} color={meta?.iconColor ?? null} size={16} />
              {titlePreview}
            </p>
          </div>
        )}
        <div className="rounded-2xl bg-brand-off-white/70 divide-y divide-brand-grey/10 overflow-hidden">
          {[
            ["Offering", `${activeOffering.label} · ${meta?.label ?? ""}`],
            ...(isMakeup ? [["Make-up for", muAcademy === "ca" ? "Coaches Academy" : "Player Academy"]] : []),
            ...(acadMonth ? [["Academy month", `${acadMonthOptions.find((m) => m.value === acadMon)?.label ?? acadMon} ${acadYear}`]] : []),
            ...(groupSlot ? [["Group slot", groupSlot]] : []),
            ["When", date && startTime && endTime ? `${date} · ${startTime}–${endTime}` : "—"],
            ["Venue", club ? `${club.acronym} · ${club.name}${courtIds.length ? ` · ${courtIds.map((id) => clubCourts.find((c) => c.id === id)?.name).filter(Boolean).join(" + ")}` : ""}` : "—"],
            ["Coaches", coaches.length ? coaches.map(displayName).join(", ") : "—"],
            ["Students", students.length ? students.map(displayName).join(", ") : "—"],
            ["Capacity", isAcademy || isMakeup
              ? `${students.length} of ${studentsMax}`
              : String(effectiveCapacity)],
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
        {academyChildren && (
          <div className="rounded-2xl bg-brand-off-white/70 border border-brand-grey/10 px-4 py-3">
            <p className="font-body text-[11px] font-semibold text-brand-grey uppercase tracking-wider mb-2">
              Created automatically
            </p>
            <p className="font-body text-[12px] font-medium text-brand-navy mb-1">
              Group sessions · weekly · tap to adjust
            </p>
            <ul className="space-y-1.5 mb-3">
              {academyChildren.gs.map((g, i) => (
                <li key={g.title}>
                  <button
                    type="button"
                    onClick={() => {
                      setChildDraft(gsEdits[i] ?? gsDefault(i));
                      setChildErr(null);
                      setChildEdit({ kind: "gs", idx: i });
                    }}
                    className="w-full text-left font-body text-[13px] text-brand-navy
                      flex items-center gap-2.5 rounded-xl bg-white/70 px-3 py-2.5 min-h-[44px]
                      border border-brand-grey/10
                      hover:bg-brand-navy/5 active:bg-brand-navy/10 active:scale-[0.99]
                      transition-all"
                  >
                    <span className="shrink-0"><NotionIcon name="baseball" color="blue" size={16} /></span>
                    <span className="flex-1 min-w-0">
                      <span className="block truncate font-medium">{g.title}</span>
                      <span className="block text-[12px] text-brand-grey/70">
                        {g.spec.startTime}–{g.spec.endTime}
                        {g.spec.coaches[0] && ` · ${displayName(g.spec.coaches[0])}`}
                        {g.spec.courtId && ` · ${clubCourts.find((c) => c.id === g.spec.courtId)?.name ?? ""}`}
                        {g.edited && " · edited"}
                      </span>
                    </span>
                    <svg width="8" height="14" viewBox="0 0 8 14" fill="none"
                      stroke="currentColor" strokeWidth="2" strokeLinecap="round"
                      className="shrink-0 text-brand-grey/40">
                      <path d="M1 1l6 6-6 6" />
                    </svg>
                  </button>
                </li>
              ))}
            </ul>
            <p className="font-body text-[12px] font-medium text-brand-navy mb-1">
              Individual sessions · tap to schedule
            </p>
            <ul className="space-y-1.5">
              {academyChildren.ind.map((s) => (
                <li key={s.personId}>
                  <button
                    type="button"
                    onClick={() => {
                      setChildDraft({
                        date: s.sched?.date ?? "",
                        startTime: s.sched?.startTime ?? "",
                        endTime: s.sched?.endTime ?? "",
                        clubId: s.sched?.clubId ?? clubId,
                        coaches: s.sched?.coach ? [s.sched.coach] : coaches.slice(0, 1),
                        students: [],
                        courtId: s.sched?.courtId ?? null,
                      });
                      setChildErr(null);
                      setChildEdit({ kind: "ind", personId: s.personId });
                    }}
                    className="w-full text-left font-body text-[13px] text-brand-navy
                      flex items-center gap-2.5 rounded-xl bg-white/70 px-3 py-2.5 min-h-[44px]
                      border border-brand-grey/10
                      hover:bg-brand-navy/5 active:bg-brand-navy/10 active:scale-[0.99]
                      transition-all"
                  >
                    <span className="shrink-0"><NotionIcon name="graduate" color="blue" size={16} /></span>
                    <span className="flex-1 min-w-0">
                      <span className="block truncate font-medium">{s.title}</span>
                      <span className="block text-[12px] text-brand-grey/70">
                        {s.sched?.date ? `${s.sched.date} ${s.sched.startTime}–${s.sched.endTime}` : "unscheduled"}
                        {(s.sched?.coach ?? coaches[0]) && ` · ${displayName(s.sched?.coach ?? coaches[0])}`}
                        {s.sched?.courtId && ` · ${courts.find((c) => c.id === s.sched?.courtId)?.name ?? ""}`}
                      </span>
                    </span>
                    <svg width="8" height="14" viewBox="0 0 8 14" fill="none"
                      stroke="currentColor" strokeWidth="2" strokeLinecap="round"
                      className="shrink-0 text-brand-grey/40">
                      <path d="M1 1l6 6-6 6" />
                    </svg>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {product === "coaches_academy" && (
          <p className="font-body text-[12px] text-brand-grey px-1">
            Creates the cohort container only — unit sessions are added manually.
          </p>
        )}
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
                    <div>
                      <h3 className="font-heading text-brand-navy text-sm tracking-wide uppercase">
                        {isAcademy ? "New parent event" : "New event"}
                      </h3>
                      <p className="font-body text-[11px] text-brand-grey mt-0.5">
                        {activeOffering.label} · {productLabel}
                      </p>
                    </div>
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
                      <div>
                        <h3 className="font-heading text-brand-navy text-sm tracking-wide uppercase">
                          {isAcademy ? "New parent event" : "New event"}
                        </h3>
                        <p className="font-body text-[11px] text-brand-grey mt-0.5">
                          {activeOffering.label} · {productLabel}
                        </p>
                      </div>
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

            {childEdit && (
              <>
                <div
                  className="fixed inset-0 z-[100] bg-black/40"
                  onClick={() => setChildEdit(null)}
                />
                <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 pointer-events-none">
                  <div className="w-[420px] max-w-full bg-white rounded-3xl shadow-2xl p-5 pointer-events-auto
                    max-h-[85dvh] overflow-y-auto">
                    <h4 className="font-heading text-brand-navy text-sm tracking-wide uppercase mb-1">
                      {childEdit.kind === "gs"
                        ? `Group session GS${childEdit.idx + 1}`
                        : "Individual session"}
                    </h4>
                    <p className="font-body text-[12px] text-brand-grey mb-4">
                      {childEdit.kind === "gs"
                        ? "Adjust when this session runs."
                        : "Leave blank to keep it unscheduled."}
                    </p>
                    {(() => {
                      const iso = new Date(`${childDraft.date}T${childDraft.startTime || "00:00"}:00+07:00`);
                      const gsDate = Number.isFinite(iso.getTime())
                        ? formatScheduledDate(iso.toISOString()).replace(/ \d{2}:\d{2}$/, "")
                        : childDraft.date;
                      const indAcr =
                        clubs.find((c) => c.id === childDraft.clubId)?.acronym ?? club?.acronym;
                      const childTitle =
                        childEdit.kind === "gs"
                          ? `PA · ${club?.acronym} · ${gsDate} · ${groupSlot} · GS${childEdit.idx + 1}`
                          : `PA · ${indAcr} · ${(() => {
                              const p = students.find(
                                (s) => s.id === (childEdit as { personId: string }).personId,
                              );
                              return p ? displayName(p) : "—";
                            })()}`;
                      const rowLabel =
                        "font-body text-[12px] text-brand-grey uppercase tracking-wide";
                      const rowCls = "px-4 py-2.5";
                      return (
                        <div className="space-y-3">
                          <div className="rounded-2xl bg-brand-burgundy/[0.06] border border-brand-burgundy/10 px-4 py-3">
                            <p className="font-body text-[11px] font-semibold text-brand-grey uppercase tracking-wider mb-1">
                              Title
                            </p>
                            <p className="font-body text-[15px] font-medium text-brand-navy break-words flex items-center gap-2">
                              <NotionIcon
                                name={childEdit.kind === "gs" ? "baseball" : "graduate"}
                                color="blue"
                                size={16}
                              />
                              {childTitle}
                            </p>
                          </div>
                          <div className="rounded-2xl bg-brand-off-white/70 divide-y divide-brand-grey/10 overflow-hidden">
                            <div className={rowCls}>
                              <p className={`${rowLabel} mb-1.5`}>Date</p>
                              <DateField
                                value={childDraft.date}
                                onChange={(v) => setChildDraft((d) => ({ ...d, date: v }))}
                              />
                            </div>
                            <div className={rowCls}>
                              <p className={`${rowLabel} mb-1.5`}>When</p>
                              <div className="grid grid-cols-2 gap-1.5">
                                <TimeField
                                  value={childDraft.startTime}
                                  onChange={(v) => setChildDraft((d) => ({ ...d, startTime: v }))}
                                />
                                <TimeField
                                  value={childDraft.endTime}
                                  onChange={(v) => setChildDraft((d) => ({ ...d, endTime: v }))}
                                />
                              </div>
                            </div>
                            {childEdit.kind === "ind" && (
                              <>
                                <div className={rowCls}>
                                  <p className={`${rowLabel} mb-1.5`}>Venue</p>
                                  <SelectField
                                    value={childDraft.clubId ?? ""}
                                    onChange={(v) =>
                                      setChildDraft((d) => ({ ...d, clubId: v || null, courtId: null }))
                                    }
                                    options={venueOptions.map((c) => ({
                                      value: c.id,
                                      label: `${c.name} (${c.acronym})`,
                                    }))}
                                    placeholder="Pick a venue"
                                  />
                                </div>
                                <div className={rowCls}>
                                  <PersonPicker
                                    label="Coach"
                                    hint="required · 1 coach"
                                    max={1}
                                    coachesOnly
                                    selected={childDraft.coaches}
                                    onChange={(p) => setChildDraft((d) => ({ ...d, coaches: p }))}
                                  />
                                </div>
                                {(() => {
                                  const indCourts = courts.filter(
                                    (c) => c.club_id === (childDraft.clubId ?? clubId),
                                  );
                                  return indCourts.length > 0 && (
                                    <div className={rowCls}>
                                      <p className={`${rowLabel} mb-1.5`}>
                                        Court
                                        <span className="normal-case font-normal text-brand-grey/70"> · optional</span>
                                      </p>
                                      <div className="flex flex-wrap gap-1.5">
                                        {indCourts.map((c) => {
                                          const on = childDraft.courtId === c.id;
                                          return (
                                            <button
                                              key={c.id}
                                              type="button"
                                              onClick={() =>
                                                setChildDraft((d) => ({ ...d, courtId: on ? null : c.id }))
                                              }
                                              className={`min-h-[36px] px-3.5 rounded-full font-body text-[13px] transition-all
                                                active:scale-[0.97]
                                                ${on
                                                  ? "bg-brand-burgundy text-brand-off-white shadow-sm"
                                                  : "bg-white text-brand-navy hover:bg-brand-navy/5"
                                                }`}
                                            >
                                              {c.name}
                                            </button>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  );
                                })()}
                              </>
                            )}
                            {childEdit.kind === "gs" && (
                              <>
                                <div className={rowCls}>
                                  <PersonPicker
                                    label="Coach"
                                    hint="required · 1 coach"
                                    max={1}
                                    coachesOnly
                                    selected={childDraft.coaches}
                                    onChange={(p) => setChildDraft((d) => ({ ...d, coaches: p }))}
                                  />
                                </div>
                                <div className={rowCls}>
                                  <PersonPicker
                                    label="Students"
                                    hint={`who attended · max ${meta?.capacityMax ?? 4}`}
                                    max={meta?.capacityMax ?? 4}
                                    selected={childDraft.students}
                                    onChange={(p) => setChildDraft((d) => ({ ...d, students: p }))}
                                  />
                                </div>
                                {clubCourts.length > 0 && (
                                  <div className={rowCls}>
                                    <p className={`${rowLabel} mb-1.5`}>
                                      Court
                                      <span className="normal-case font-normal text-brand-grey/70"> · optional</span>
                                    </p>
                                    <div className="flex flex-wrap gap-1.5">
                                      {clubCourts.map((c) => {
                                        const on = childDraft.courtId === c.id;
                                        return (
                                          <button
                                            key={c.id}
                                            type="button"
                                            onClick={() =>
                                              setChildDraft((d) => ({ ...d, courtId: on ? null : c.id }))
                                            }
                                            className={`min-h-[36px] px-3.5 rounded-full font-body text-[13px] transition-all
                                              active:scale-[0.97]
                                              ${on
                                                ? "bg-brand-burgundy text-brand-off-white shadow-sm"
                                                : "bg-white text-brand-navy hover:bg-brand-navy/5"
                                              }`}
                                          >
                                            {c.name}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })()}
                    {childErr && (
                      <p className="font-body text-[13px] text-red-600 mt-3">{childErr}</p>
                    )}
                    <div className="flex gap-2 mt-5">
                      <button
                        type="button"
                        onClick={() => setChildEdit(null)}
                        className="flex-1 py-3 rounded-full bg-brand-navy/5 font-body text-[13px]
                          text-brand-navy active:scale-[0.98] transition-transform"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const { date: d, startTime: s, endTime: e } = childDraft;
                          const filled = [d, s, e].filter(Boolean).length;
                          if (childEdit.kind === "gs" && filled !== 3) {
                            setChildErr("Group sessions need a date and both times.");
                            return;
                          }
                          if (childDraft.coaches.length !== 1) {
                            setChildErr("Assign exactly one coach to the session.");
                            return;
                          }
                          if (filled === 3 && new Date(`${d}T${e}:00`) <= new Date(`${d}T${s}:00`)) {
                            setChildErr("End must be after start.");
                            return;
                          }
                          if (filled !== 0 && filled !== 3) {
                            setChildErr("Fill all fields or leave all blank.");
                            return;
                          }
                          if (childEdit.kind === "gs")
                            setGsEdits((m) => ({ ...m, [childEdit.idx]: childDraft }));
                          else
                            setIndEdits((m) => ({
                              ...m,
                              [childEdit.personId]: {
                                date: filled === 3 ? childDraft.date : "",
                                startTime: filled === 3 ? childDraft.startTime : "",
                                endTime: filled === 3 ? childDraft.endTime : "",
                                clubId: childDraft.clubId,
                                coach: childDraft.coaches[0] ?? null,
                                courtId: childDraft.courtId,
                              },
                            }));
                          setChildEdit(null);
                        }}
                        className="flex-1 py-3 rounded-full bg-brand-burgundy font-body text-[13px]
                          font-medium text-brand-off-white active:scale-[0.98] transition-transform"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                </div>
              </>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
}
