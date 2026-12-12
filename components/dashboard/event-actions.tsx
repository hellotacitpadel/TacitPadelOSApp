"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { deleteEvent, getEventDeleteImpact, updateEvent, type EventPersonHit } from "@/app/admin-panel/(modules)/events/actions";
import { PersonPicker } from "@/components/dashboard/event-new";
import { DateField, TimeField } from "@/components/dashboard/date-time-picker";
import { SelectField, MultiSelectField } from "@/components/dashboard/select-field";
import { productMeta } from "@/lib/finance";
import { useToast } from "@/components/ui/toast";
import { callOrQueue } from "@/components/ui/offline-queue";
import AsyncButton, { type AsyncStatus } from "@/components/ui/async-button";
import SlideToConfirm from "@/components/ui/slide-to-confirm";
import HoldToFill from "@/components/ui/hold-to-fill";

const STATUSES = [
  "inbox", "pending", "confirmed", "rearrange", "payment_processing", "cancelled",
];

const idrFmt = (n: number) =>
  `Rp ${(n * 1000).toLocaleString("id-ID", { maximumFractionDigits: 0 })}`;

export interface CourtOption {
  id: string;
  name: string;
  club_acronym: string;
}

export default function EventActions({
  eventId,
  title,
  status,
  date,
  startTime,
  endTime,
  courtId,
  capacity,
  courts,
  eventType,
  initialCoaches,
  initialStudents,
  areas,
  initialAreaIds,
  organisations,
  initialOrgIds,
}: {
  eventId: string;
  title: string;
  status: string;
  date: string;
  startTime: string;
  endTime: string;
  courtId: string | null;
  capacity: number;
  courts: CourtOption[];
  eventType: string | null;
  initialCoaches: EventPersonHit[];
  initialStudents: EventPersonHit[];
  areas: { id: string; name: string }[];
  initialAreaIds: string[];
  organisations: { id: string; name: string }[];
  initialOrgIds: string[];
}) {
  const router = useRouter();
  const { info, error: toastError } = useToast();
  const deleteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [mode, setMode] = useState<"menu" | "edit" | "delete">("menu");
  const [impact, setImpact] = useState<{
    subEvents: { id: string; title: string; status: string | null }[];
    sales: { id: string; title: string; status: string | null; final_charged_price_idr: number | null }[];
    ledger: { id: string; item: string; signed_amount_idr: number | null }[];
    invoices: { id: string; title: string }[];
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<AsyncStatus>("idle");
  const [pending, startTransition] = useTransition();
  const menuRef = useRef<HTMLDivElement>(null);

  const [fStatus, setFStatus] = useState(status);
  const [fDate, setFDate] = useState(date);
  const [fStart, setFStart] = useState(startTime);
  const [fEnd, setFEnd] = useState(endTime);
  const [fCourt, setFCourt] = useState(courtId ?? "");
  const [fCapacity, setFCapacity] = useState(capacity);
  const [fNotes, setFNotes] = useState("");
  const [fCoaches, setFCoaches] = useState<EventPersonHit[]>(initialCoaches);
  const [fStudents, setFStudents] = useState<EventPersonHit[]>(initialStudents);
  const [fAreaIds, setFAreaIds] = useState<string[]>(initialAreaIds);
  const [fOrgIds, setFOrgIds] = useState<string[]>(initialOrgIds);

  const studentsMax = (eventType && productMeta(eventType)?.capacityMax) || 99;

  useEffect(() => {
    if (!menuOpen) return;
    const close = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menuOpen]);

  const close = () => { setMode("menu"); setImpact(null); setError(null); };

  async function openDelete() {
    setMode("delete");
    const res = await getEventDeleteImpact(eventId);
    if (res.impact) setImpact(res.impact);
  }

  function save() {
    setSaveStatus("loading");
    const payload = {
      id: eventId,
      status: fStatus,
      date: fDate,
      startTime: fStart,
      endTime: fEnd,
      courtId: fCourt || null,
      capacity: fCapacity,
      coachIds: fCoaches.map((c) => c.id),
      studentIds: fStudents.map((s) => s.id),
      areaIds: fAreaIds,
      orgIds: fOrgIds,
      cancellationNotes: fStatus === "cancelled" ? fNotes || null : undefined,
    };
    startTransition(async () => {
      const r = await callOrQueue("updateEvent", payload,
        () => updateEvent(eventId, {
          status: fStatus,
          date: fDate,
          startTime: fStart,
          endTime: fEnd,
          courtId: fCourt || null,
          capacity: fCapacity,
          coachIds: fCoaches.map((c) => c.id),
          studentIds: fStudents.map((s) => s.id),
          areaIds: fAreaIds,
          orgIds: fOrgIds,
          cancellationNotes: fStatus === "cancelled" ? fNotes || null : undefined,
        }));
      if (r.queued) {
        info("Offline — update queued, will sync when reconnected");
        close();
        return;
      }
      if (r.error) {
        setError(r.error);
        setSaveStatus("error");
        setTimeout(() => setSaveStatus("idle"), 600);
        return;
      }
      setSaveStatus("success");
      setTimeout(() => { close(); router.refresh(); }, 450);
    });
  }

  function remove() {
    close();
    info(`Deleting ${title}…`, {
      label: "Undo",
      onClick: () => {
        if (deleteTimer.current) clearTimeout(deleteTimer.current);
      },
    });
    deleteTimer.current = setTimeout(() => {
      startTransition(async () => {
        const r = await callOrQueue("deleteEvent", eventId, () => deleteEvent(eventId));
        if (r.queued) {
          info("Offline — delete queued, will sync when reconnected");
          router.push("/admin-panel/events");
          return;
        }
        if (r.error) {
          toastError(r.error);
          return;
        }
        router.push("/admin-panel/events");
        router.refresh();
      });
    }, 4800);
  }

  const inputCls =
    "w-full font-body text-sm text-brand-navy bg-brand-grey/[0.06] rounded-xl px-3.5 py-2.5 " +
    "border border-transparent focus:border-brand-burgundy/40 focus:bg-white outline-none transition";
  const labelCls = "font-body text-[11px] font-semibold text-brand-grey uppercase tracking-wide";

  const editForm = (
    <div
      className="grid grid-cols-1 sm:grid-cols-2 gap-4"
      onKeyDown={(e) => {
        if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") {
          e.preventDefault();
          save();
        }
      }}
    >
      <div className="sm:col-span-2">
        <p className={labelCls}>Status</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {STATUSES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setFStatus(s)}
              className={`px-3 py-1.5 rounded-full font-body text-xs capitalize transition
                ${fStatus === s
                  ? "bg-brand-burgundy text-white"
                  : "bg-brand-navy/[0.06] text-brand-navy"}`}
            >
              {s.replace(/_/g, " ")}
            </button>
          ))}
        </div>
      </div>
      <div className="sm:col-span-2">
        <p className={labelCls}>Date</p>
        <div className="mt-1.5"><DateField value={fDate} onChange={setFDate} /></div>
      </div>
      <div>
        <p className={labelCls}>Scheduled from</p>
        <div className="mt-1.5"><TimeField value={fStart} onChange={setFStart} /></div>
      </div>
      <div>
        <p className={labelCls}>to</p>
        <div className="mt-1.5"><TimeField value={fEnd} onChange={setFEnd} /></div>
      </div>
      <div>
        <p className={labelCls}>Court</p>
        <div className="mt-1.5">
          <SelectField
            value={fCourt}
            onChange={setFCourt}
            options={courts.map((c) => ({ value: c.id, label: `${c.club_acronym} · ${c.name}` }))}
          />
        </div>
      </div>
      <div>
        <p className={labelCls}>Capacity</p>
        <input
          type="number" min={0} value={fCapacity}
          onChange={(e) => setFCapacity(Number(e.target.value))}
          className={`mt-1.5 ${inputCls}`}
        />
      </div>
      <div className="sm:col-span-2">
        <PersonPicker
          label="Coaches" hint="max 2" max={2} coachesOnly
          selected={fCoaches} onChange={setFCoaches}
        />
      </div>
      <div className="sm:col-span-2">
        <PersonPicker
          label="Students" hint={`max ${studentsMax}`} max={studentsMax}
          selected={fStudents} onChange={setFStudents}
        />
      </div>
      <div className="sm:col-span-2">
        <p className={labelCls}>Areas</p>
        <div className="mt-1.5">
          <MultiSelectField
            values={fAreaIds}
            onChange={setFAreaIds}
            options={areas.map((a) => ({ value: a.id, label: a.name }))}
          />
        </div>
      </div>
      <div className="sm:col-span-2">
        <p className={labelCls}>Organisations</p>
        <div className="mt-1.5">
          <MultiSelectField
            values={fOrgIds}
            onChange={setFOrgIds}
            options={organisations.map((o) => ({ value: o.id, label: o.name }))}
          />
        </div>
      </div>
      {fStatus === "cancelled" && (
        <div className="sm:col-span-2">
          <p className={labelCls}>Cancellation notes</p>
          <textarea
            value={fNotes} onChange={(e) => setFNotes(e.target.value)} rows={2}
            className={`mt-1.5 ${inputCls} resize-none`}
          />
        </div>
      )}
    </div>
  );

  const deleteConfirm = (
    <div className="space-y-3">
      <p className="font-body text-sm text-brand-navy">
        Delete <span className="font-semibold">{title}</span>?
      </p>
      {impact ? (
        <ul className="space-y-1.5 font-body text-xs text-brand-grey">
          {impact.subEvents.length > 0 && (
            <li className="text-red-600">
              {impact.subEvents.length} sub-event{impact.subEvents.length === 1 ? "" : "s"}
              {impact.subEvents.length <= 3 &&
                ` — ${impact.subEvents.map((s) => s.title).join(", ")}`}
            </li>
          )}
          {impact.sales.length > 0 && (
            <li className="text-red-600">
              {impact.sales.length} sale{impact.sales.length === 1 ? "" : "s"}
              {impact.sales.length <= 3 &&
                ` — ${impact.sales.map((s) => s.title).join(", ")}`}
            </li>
          )}
          {impact.ledger.length > 0 && (
            <li className="text-red-600">
              {impact.ledger.length} ledger entr{impact.ledger.length === 1 ? "y" : "ies"} —{" "}
              {idrFmt(impact.ledger.reduce((sum, l) => sum + (l.signed_amount_idr ?? 0), 0))}
            </li>
          )}
          {impact.invoices.map((inv) => (
            <li key={inv.id} className="text-red-600">
              Removed from invoice — {inv.title}
            </li>
          ))}
          <li>Event links (students, coaches, clubs, orgs, areas) + audit history</li>
        </ul>
      ) : (
        <p className="font-body text-xs text-brand-grey">Checking what this affects…</p>
      )}
      <p className="font-body text-xs text-brand-grey">
        This is permanent and can&rsquo;t be undone.
      </p>
    </div>
  );

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setMenuOpen((v) => !v)}
        aria-label="Event actions"
        className="w-11 h-11 rounded-full bg-brand-navy/[0.06] text-brand-navy
          flex items-center justify-center active:scale-95 transition-all"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
          <circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" />
        </svg>
      </button>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.97 }}
            transition={{ duration: 0.12 }}
            className="absolute right-0 top-11 z-40 w-44 bg-white rounded-2xl border
              border-brand-grey/15 shadow-xl p-1.5"
          >
            <button
              onClick={() => { setMenuOpen(false); setMode("edit"); }}
              className="w-full text-left px-3 py-2 rounded-xl font-body text-[13px] text-brand-navy hover:bg-brand-navy/[0.05]"
            >
              Edit event
            </button>
            <button
              onClick={() => { setMenuOpen(false); openDelete(); }}
              className="w-full text-left px-3 py-2 rounded-xl font-body text-[13px] text-red-600 hover:bg-red-50"
            >
              Delete event
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {mode !== "menu" &&
        createPortal(
          <AnimatePresence>
          <>
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 z-[80] bg-black/40 backdrop-blur-sm"
              onClick={close}
            />
            {/* mobile sheet */}
            <motion.div
              initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 300 }}
              className="sm:hidden fixed inset-x-0 bottom-0 z-[90] bg-white rounded-t-3xl
                max-h-[85dvh] overflow-y-auto pb-[calc(env(safe-area-inset-bottom)+1rem)]"
            >
              <div className="flex justify-center pt-3 pb-1">
                <div className="w-10 h-1 rounded-full bg-brand-grey/20" />
              </div>
              <div className="flex items-center justify-between px-6 py-3">
                <h3 className="font-heading text-brand-navy text-sm tracking-wide uppercase">
                  {mode === "edit" ? "Edit event" : "Delete event"}
                </h3>
                <button onClick={close} aria-label="Close"
                  className="w-11 h-11 rounded-full bg-brand-navy/5 text-brand-navy flex items-center justify-center">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                    <path d="M18 6L6 18M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <div className="px-6">{mode === "edit" ? editForm : deleteConfirm}</div>
              <div className="px-6 pt-5">
                {error && <p className="mb-3 font-body text-xs text-red-600">{error}</p>}
                {mode === "edit" ? (
                  <AsyncButton
                    onClick={save}
                    status={saveStatus}
                    disabled={pending}
                    className="w-full py-3.5 rounded-2xl font-body font-semibold text-white
                      disabled:opacity-50 active:scale-[0.99] transition bg-brand-burgundy"
                  >
                    Save changes
                  </AsyncButton>
                ) : (
                  <HoldToFill
                    label="Hold to delete"
                    onConfirm={remove}
                    disabled={pending || !impact}
                    pending={pending}
                  />
                )}
              </div>
            </motion.div>
            {/* desktop modal */}
            <div className="hidden sm:flex fixed inset-0 z-[90] items-center justify-center p-4 pointer-events-none">
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 8 }}
                transition={{ duration: 0.18, ease: [0.32, 0.72, 0, 1] }}
                className="w-[600px] max-w-full max-h-[85vh] overflow-y-auto
                  bg-white rounded-3xl shadow-2xl p-6 pointer-events-auto"
              >
                <div className="flex items-center justify-between pb-4">
                  <h3 className="font-heading text-brand-navy text-sm tracking-wide uppercase">
                    {mode === "edit" ? "Edit event" : "Delete event"}
                  </h3>
                  <button onClick={close} aria-label="Close"
                    className="w-11 h-11 rounded-full bg-brand-navy/5 text-brand-navy flex items-center justify-center">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                      <path d="M18 6L6 18M6 6l12 12" />
                    </svg>
                  </button>
                </div>
                {mode === "edit" ? editForm : deleteConfirm}
                {error && <p className="mt-3 font-body text-xs text-red-600">{error}</p>}
                {mode === "edit" ? (
                  <AsyncButton
                    onClick={save}
                    status={saveStatus}
                    disabled={pending}
                    className="mt-5 w-full py-3.5 rounded-2xl font-body font-semibold text-white
                      disabled:opacity-50 active:scale-[0.99] transition bg-brand-burgundy"
                  >
                    Save changes
                  </AsyncButton>
                ) : (
                  <div className="mt-5">
                    <SlideToConfirm
                      label="Slide to delete"
                      onConfirm={remove}
                      disabled={pending || !impact}
                      pending={pending}
                    />
                  </div>
                )}
              </motion.div>
            </div>
          </>
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
}
