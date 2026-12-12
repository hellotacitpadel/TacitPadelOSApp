"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { formatScheduledDate } from "@/lib/finance";
import {
  createSale,
  updateSale,
  getEventSaleContext,
  searchSaleEvents,
  type EventSaleContext,
  type SaleEventHit,
  type SaleEventPerson,
} from "@/app/admin-panel/(modules)/sales/actions";
import { searchEventPeople, type EventPersonHit } from "@/app/admin-panel/(modules)/events/actions";
import { usePendingSales } from "@/components/ui/pending-sales";
import { useToast } from "@/components/ui/toast";
import { callOrQueue } from "@/components/ui/offline-queue";
import { DateField } from "@/components/dashboard/date-time-picker";
import { PersonPicker } from "@/components/dashboard/event-new";
import NotionIcon from "@/components/dashboard/notion-icon";
import AsyncButton from "@/components/ui/async-button";

const displayName = (p: Pick<SaleEventPerson, "first_name" | "last_name">) =>
  [p.first_name, p.last_name].filter(Boolean).join(" ").trim() || "(unnamed)";

const CHANNELS = [
  { value: "courtside", label: "Courtside" },
  { value: "bank_transfer", label: "Bank Transfer" },
  { value: "club", label: "Club" },
  { value: "ayo", label: "Ayo" },
  { value: "reclub", label: "Reclub" },
  { value: "wallet", label: "Wallet" },
];
const PAID_TO = [
  { value: "tacit", label: "Tacit" },
  { value: "club", label: "Club" },
];

type Step =
  | "event"
  | "students"
  | "amount"
  | "payment"
  | "extras"
  | "verify"
  | "review";

export interface EditSalePrefill {
  id: string;
  eventId: string;
  studentIds: string[];
  amountIdr: number;
  paymentChannel: string | null;
  paidTo: string | null;
  paymentDate: string | null; // YYYY-MM-DD
  discountReason: string | null;
  verified: boolean;
  verifier: EventPersonHit | null;
  verificationNote: string | null;
}

export default function SaleNew({
  eventId,
  eventTitle,
  label,
  editing,
  onClose,
}: {
  /** Lock the sale to this event (event detail page entry) */
  eventId?: string;
  eventTitle?: string;
  /** Trigger label — "+ New" on the sales page, "Record payment" on event detail */
  label?: string;
  /** When set the sheet opens immediately in edit mode — no trigger button */
  editing?: EditSalePrefill;
  /** Called when the editing sheet closes (dismiss or save) */
  onClose?: () => void;
}) {
  const router = useRouter();
  const { add: addPending, remove: removePending } = usePendingSales();
  const { info, error: toastError } = useToast();
  const [mode, setMode] = useState<"sheet" | "modal" | null>(null);
  const [mounted, setMounted] = useState(false);
  const [pending, start] = useTransition();
  const submittingRef = useRef(false);
  const [error, setError] = useState<string | null>(null);

  const open = () => setMode(window.innerWidth >= 640 ? "modal" : "sheet");
  const close = () => {
    setMode(null);
    onClose?.();
  };

  // Event picker
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<SaleEventHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [ctx, setCtx] = useState<EventSaleContext | null>(null);
  const [loadingCtx, setLoadingCtx] = useState(false);

  // Sale fields
  const [studentIds, setStudentIds] = useState<string[]>([]);
  const [amount, setAmount] = useState("");
  const [channel, setChannel] = useState("");
  const [paidTo, setPaidTo] = useState("");
  const [payDate, setPayDate] = useState("");
  const [discount, setDiscount] = useState("");
  const [verified, setVerified] = useState(false);
  const [verifier, setVerifier] = useState<EventPersonHit[]>([]);
  const [note, setNote] = useState("");

  const locked = !!eventId || !!editing;
  const effEventId = editing?.eventId ?? eventId;
  const steps: Step[] = [
    ...(locked ? [] : ["event" as Step]),
    "students",
    "amount",
    "payment",
    "extras",
    "verify",
    "review",
  ];
  const [stepIdx, setStepIdx] = useState(locked ? 0 : 0);
  const [dir, setDir] = useState(1);
  const step = steps[Math.min(stepIdx, steps.length - 1)];

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!mode) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode]);

  // Load context for a locked event as soon as the sheet opens (edit opens on mount)
  useEffect(() => {
    if (editing) open();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (mode && locked && !ctx && !loadingCtx) loadEvent(effEventId!);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // Prefill edit values once the event context arrives
  const [prefilled, setPrefilled] = useState(false);
  useEffect(() => {
    if (!ctx || !editing || prefilled) return;
    setPrefilled(true);
    setStudentIds(editing.studentIds);
    setAmount(String(Math.round(editing.amountIdr * 1000)));
    setChannel(editing.paymentChannel ?? "");
    setPaidTo(editing.paidTo ?? "");
    setPayDate(editing.paymentDate ?? "");
    setDiscount(editing.discountReason ?? "");
    setVerified(editing.verified);
    setVerifier(editing.verifier ? [editing.verifier] : []);
    setNote(editing.verificationNote ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctx, prefilled]);

  // Debounced event search
  useEffect(() => {
    const t = setTimeout(async () => {
      setSearching(true);
      const res = await searchSaleEvents(q.trim());
      setHits(res.events ?? []);
      setSearching(false);
    }, q.trim() ? 250 : 0);
    return () => clearTimeout(t);
  }, [q]);

  async function loadEvent(id: string) {
    setLoadingCtx(true);
    const res = await getEventSaleContext(id);
    if (res.ctx) {
      setCtx(res.ctx);
      setStudentIds(res.ctx.students.map((s) => s.id));
      if (res.ctx.pricePerStudent != null)
        setAmount(String(Math.round(res.ctx.pricePerStudent * res.ctx.students.length * 1000)));
    } else {
      setError(res.error ?? "Couldn't load the event.");
    }
    setLoadingCtx(false);
  }

  function pickEvent(h: SaleEventHit) {
    setCtx(null);
    setStudentIds([]);
    loadEvent(h.id);
    setDir(1);
    setStepIdx(1);
  }

  const code = ctx?.event.product_code?.toUpperCase();
  const dt = ctx?.event.scheduled_start
    ? formatScheduledDate(ctx.event.scheduled_start)
    : "";
  const firstStudent = ctx?.students.find((s) => s.id === studentIds[0]);
  const titlePreview = ctx
    ? code && ctx.clubAcronym && dt
      ? `${code} · ${firstStudent ? displayName(firstStudent) : "(unknown)"} · ${ctx.clubAcronym} · ${dt}`
      : ctx.event.title
    : null;

  // Duplicate guard — which event students already have a (non-cancelled) sale
  const coveredBy = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const s of ctx?.existingSales ?? []) {
      if (s.id === editing?.id) continue; // our own students stay selectable
      if (s.status === "cancelled" || s.status === "late_cancellation") continue;
      for (const pid of s.studentIds) m.set(pid, [...(m.get(pid) ?? []), s.title]);
    }
    return m;
  }, [ctx, editing?.id]);
  const coveredSelected = studentIds.filter((id) => coveredBy.has(id));
  const allCovered =
    studentIds.length > 0 && coveredSelected.length === studentIds.length;

  const amountIdr = parseFloat(amount.replace(/[^\d.]/g, "")) / 1000 || 0;
  const canNext: Record<Step, boolean> = {
    event: false,
    students: studentIds.length > 0 && !allCovered,
    amount: amountIdr > 0,
    payment: !!channel && !!paidTo,
    extras: true,
    verify: !verified || verifier.length === 1,
    review: false,
  };

  function reset() {
    setQ(""); setCtx(null); setStudentIds([]); setAmount(""); setChannel("");
    setPaidTo(""); setPayDate(""); setDiscount(""); setVerified(false);
    setVerifier([]); setNote(""); setStepIdx(0); setError(null);
  }

  function submit() {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setError(null);
    const payload = {
      eventId: ctx!.event.id,
      studentIds,
      amountIdr,
      paymentChannel: channel,
      paidTo,
      paymentDate: payDate || undefined,
      discountReasons: discount.trim() ? [discount.trim()] : undefined,
      verified,
      verifiedAt: verified ? new Date().toISOString() : undefined,
      verifierId: verifier[0]?.id,
      verificationNote: note.trim() || undefined,
    };
    if (editing) {
      start(async () => {
        const res = await updateSale({ saleId: editing.id, ...payload });
        if (res.error) { submittingRef.current = false; setError(res.error); return; }
        close();
        reset();
        router.refresh();
      });
      return;
    }
    // Optimistic create — inject a pending row, close instantly, save in background
    const tempId = `pending-${Date.now()}`;
    const now = new Date().toISOString();
    addPending({
      id: tempId,
      pending: true,
      title: titlePreview ?? "New sale",
      sale_ref: null,
      status: "pending",
      sale_type: null,
      sale_role: "revenue",
      revenue_date: payDate ? new Date(payDate).toISOString() : now,
      payment_channel: channel || null,
      paid_to: paidTo || null,
      payment_processing_status: null,
      final_charged_price_idr: amountIdr,
      icon_name: ctx!.event.icon_name,
      icon_color: ctx!.event.icon_color,
      created_at: null,
      group_sale_id: null,
      item_sale_id: null,
      tacit_pct: null,
      club_pct: null,
      coaches_fee_idr: null,
      court_rental_idr: null,
      created_by: null,
      updated_by: null,
      updated_at: null,
      payment_date: payDate || null,
      discount_reasons: discount.trim() ? [discount.trim()] : null,
      discount_explanation: null,
      payment_verified_at: verified ? now : null,
      events: [{
        id: ctx!.event.id,
        title: ctx!.event.title,
        icon_name: ctx!.event.icon_name,
        icon_color: ctx!.event.icon_color,
      }],
      areas: [],
    });
    close();
    reset();
    router.push("/admin-panel/sales");
    callOrQueue("createSale", payload, () => createSale(payload)).then((res) => {
      submittingRef.current = false;
      removePending(tempId);
      if (res.queued) info("Offline — sale queued, will sync when reconnected");
      else if (res.error) toastError(res.error);
      else router.refresh();
    });
  }

  const inputCls =
    "w-full min-h-[48px] px-4 rounded-2xl bg-brand-off-white/70 border border-brand-grey/10 " +
    "font-body text-[15px] text-brand-navy focus:outline-none focus:ring-2 focus:ring-brand-burgundy/30";
  const stepLabelCls =
    "font-body text-[11px] font-semibold text-brand-grey uppercase tracking-wider px-1 mb-1.5";
  const chipCls = (active: boolean) =>
    `min-h-[40px] px-3.5 rounded-full font-body text-[13px] transition-all active:scale-[0.97]
     ${active
       ? "bg-brand-burgundy text-brand-off-white shadow-sm"
       : "bg-white text-brand-navy border border-brand-grey/15 hover:bg-brand-navy/5"}`;
  const rowLabel = "font-body text-[12px] text-brand-grey uppercase tracking-wide";

  const progress = (
    <div className="flex items-center gap-1.5 px-6 pt-2">
      {steps.map((s, i) => (
        <span
          key={s}
          className={`h-1 flex-1 rounded-full transition-colors ${
            i <= stepIdx ? "bg-brand-burgundy" : "bg-brand-grey/15"
          }`}
        />
      ))}
    </div>
  );

  const stepBody: Record<Step, React.ReactNode> = {
    event: (
      <div>
        <p className="font-body text-[13px] text-brand-grey px-1 mb-3">
          Which event is this sale for? The sale links to it automatically.
        </p>
        <div className="relative">
          <svg
            className="absolute left-4 top-1/2 -translate-y-1/2 text-brand-grey/50 pointer-events-none"
            width="16" height="16" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2" strokeLinecap="round"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="M21 21l-4.35-4.35" />
          </svg>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search events — title, venue, name…"
            autoFocus
            className={`${inputCls} pl-11`}
          />
          <AnimatePresence>
            {searching && (
              <motion.span
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute right-4 top-1/2 -translate-y-1/2"
              >
                <span className="block w-4 h-4 rounded-full border-2 border-brand-grey/25
                  border-t-brand-burgundy animate-spin" />
              </motion.span>
            )}
          </AnimatePresence>
        </div>
        <p className={`${stepLabelCls} mt-3`}>
          {q.trim() ? `Matches${hits.length ? ` · ${hits.length}` : ""}` : "Recent events"}
        </p>
        <motion.div
          layout
          className="rounded-2xl bg-brand-off-white/70 divide-y divide-brand-grey/10
            overflow-hidden max-h-72 overflow-y-auto"
        >
          <AnimatePresence initial={false} mode="popLayout">
            {hits.length === 0 && !searching ? (
              <motion.p
                key="empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="px-4 py-6 text-center font-body text-[13px] text-brand-grey"
              >
                No events match{q.trim() ? ` “${q.trim()}”` : ""}.
              </motion.p>
            ) : (
              hits.map((h, i) => (
                <motion.button
                  layout
                  key={h.id}
                  type="button"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, transition: { duration: 0.1 } }}
                  transition={{
                    duration: 0.22,
                    delay: i * 0.03,
                    ease: [0.32, 0.72, 0, 1],
                  }}
                  onClick={() => pickEvent(h)}
                  className="w-full flex items-center gap-2.5 px-4 py-3 text-left
                    hover:bg-brand-navy/5 active:bg-brand-navy/10 transition-colors"
                >
                  <NotionIcon name={h.icon_name} color={h.icon_color} size={16} />
                  <span className="flex-1 min-w-0">
                    <span className="block font-body text-[14px] text-brand-navy truncate">
                      {h.title}
                    </span>
                    {h.scheduled_start && (
                      <span className="block font-body text-[12px] text-brand-grey/70">
                        {formatScheduledDate(h.scheduled_start)}
                      </span>
                    )}
                  </span>
                  <span className="flex flex-col items-end gap-0.5 shrink-0">
                    {h.status && (
                      <span className="font-body text-[11px] capitalize text-brand-grey">
                        {h.status.replace(/_/g, " ")}
                      </span>
                    )}
                    {h.saleCount > 0 && (
                      <span className="font-body text-[10px] font-medium px-1.5 py-0.5 rounded-md
                        bg-brand-burgundy/10 text-brand-burgundy">
                        {h.saleCount} sale{h.saleCount > 1 ? "s" : ""}
                      </span>
                    )}
                  </span>
                </motion.button>
              ))
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    ),
    students: (
      <div className="space-y-3">
        {/* Locked event context */}
        {loadingCtx ? (
          <p className="px-1 font-body text-[13px] text-brand-grey">Loading event…</p>
        ) : ctx && (
          <div className="rounded-2xl bg-brand-burgundy/[0.06] border border-brand-burgundy/10 px-4 py-3">
            <p className="font-body text-[11px] font-semibold text-brand-grey uppercase tracking-wider mb-1">
              Event
            </p>
            <p className="font-body text-[15px] font-medium text-brand-navy flex items-center gap-2 break-words">
              <NotionIcon name={ctx.event.icon_name} color={ctx.event.icon_color} size={16} />
              {ctx.event.title}
            </p>
            {ctx.existingSales.length > 0 && (
              <div className="mt-1.5 space-y-0.5">
                {ctx.existingSales.map((s) => (
                  <p key={s.id}
                    className="font-body text-[12px] text-brand-burgundy truncate flex items-baseline gap-1.5">
                    <span className="shrink-0">↳</span>
                    <span className="truncate">{s.title}</span>
                    <span className="font-body text-[11px] capitalize text-brand-grey/70 shrink-0">
                      {s.status?.replace(/_/g, " ")}
                    </span>
                  </p>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="rounded-2xl bg-brand-off-white/70 px-4 py-2.5">
          {ctx && ctx.students.length > 0 ? (
            <>
              <div className="flex flex-wrap gap-1.5">
                {ctx.students.map((s) => {
                  const on = studentIds.includes(s.id);
                  const covered = coveredBy.has(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      title={covered ? `Already sold: ${coveredBy.get(s.id)![0]}` : undefined}
                      onClick={() =>
                        setStudentIds((cur) =>
                          on ? cur.filter((x) => x !== s.id) : [...cur, s.id]
                        )
                      }
                      className={`${chipCls(on)} flex items-center gap-1.5`}
                    >
                      {displayName(s)}
                      {covered && (
                        <svg
                          width="11" height="11" viewBox="0 0 24 24" fill="none"
                          stroke="currentColor" strokeWidth="3" strokeLinecap="round"
                          strokeLinejoin="round"
                          className={on ? "text-brand-yellow" : "text-brand-green"}
                        >
                          <path d="M20 6L9 17l-5-5" />
                        </svg>
                      )}
                    </button>
                  );
                })}
              </div>
              <AnimatePresence>
                {coveredSelected.length > 0 && (
                  <motion.p
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden font-body text-[12px] text-brand-burgundy pt-2"
                  >
                    {coveredSelected
                      .map((id) => displayName(ctx.students.find((s) => s.id === id)!))
                      .join(", ")}{" "}
                    already {coveredSelected.length === 1 ? "has" : "have"} a sale for
                    this event ({[...new Set(coveredSelected.flatMap((id) => coveredBy.get(id)!))].join(", ")}).
                    {allCovered ? " Pick different students to continue." : ""}
                  </motion.p>
                )}
              </AnimatePresence>
            </>
          ) : (
            <p className="font-body text-[13px] text-brand-grey">
              This event has no students to charge.
            </p>
          )}
        </div>
      </div>
    ),
    amount: (
      <div className="space-y-3">
        <div className={`${inputCls} flex items-center gap-2`}>
          <span className="font-body text-[14px] text-brand-grey/70 shrink-0">Rp</span>
          <input
            inputMode="numeric"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0"
            autoFocus
            className="flex-1 min-w-0 bg-transparent font-body text-[15px] text-brand-navy
              focus:outline-none tabular-nums"
          />
        </div>
        {ctx?.pricePerStudent != null && (
          <p className="font-body text-[13px] text-brand-grey px-1">
            {studentIds.length} × list price{" "}
            <span className="font-medium text-brand-navy">
              {`Rp ${(ctx.pricePerStudent * 1000).toLocaleString("id-ID")}`}
            </span>
            {" = "}
            {`Rp ${(ctx.pricePerStudent * studentIds.length * 1000).toLocaleString("id-ID")}`}
          </p>
        )}
      </div>
    ),
    payment: (
      <div className="rounded-2xl bg-brand-off-white/70 divide-y divide-brand-grey/10 overflow-hidden">
        <div className="px-4 py-2.5">
          <p className={`${rowLabel} mb-1.5`}>Payment channel</p>
          <div className="flex flex-wrap gap-1.5">
            {CHANNELS.map((c) => (
              <button key={c.value} type="button"
                onClick={() => setChannel(c.value)} className={chipCls(channel === c.value)}>
                {c.label}
              </button>
            ))}
          </div>
        </div>
        <div className="px-4 py-2.5">
          <p className={`${rowLabel} mb-1.5`}>Paid to</p>
          <div className="flex flex-wrap gap-1.5">
            {PAID_TO.map((p) => (
              <button key={p.value} type="button"
                onClick={() => setPaidTo(p.value)} className={chipCls(paidTo === p.value)}>
                {p.label}
              </button>
            ))}
          </div>
          {paidTo === "club" && (
            <p className="font-body text-[11px] text-brand-grey/70 mt-1.5 px-1">
              Club-collected revenue splits 80% Tacit / 20% club.
            </p>
          )}
        </div>
      </div>
    ),
    extras: (
      <div className="rounded-2xl bg-brand-off-white/70 divide-y divide-brand-grey/10 overflow-hidden">
        <div className="px-4 py-2.5">
          <p className={`${rowLabel} mb-1.5`}>
            Payment date
            <span className="normal-case font-normal text-brand-grey/70"> · optional</span>
          </p>
          <DateField value={payDate} onChange={setPayDate} />
        </div>
        <div className="px-4 py-2.5">
          <p className={`${rowLabel} mb-1.5`}>
            Discount reason
            <span className="normal-case font-normal text-brand-grey/70"> · optional</span>
          </p>
          <input
            value={discount}
            onChange={(e) => setDiscount(e.target.value)}
            placeholder="e.g. Early Bird, Tacit Tribe"
            className={inputCls}
          />
        </div>
      </div>
    ),
    verify: (
      <div className="rounded-2xl bg-brand-off-white/70 px-4 py-2.5">
        <div className="flex items-center justify-between">
          <p className={rowLabel}>Payment verified</p>
          <button
            type="button"
            onClick={() => setVerified((v) => !v)}
            aria-label="Toggle payment verified"
            className={`relative w-10 h-[24px] rounded-full transition-colors
              ${verified ? "bg-brand-burgundy" : "bg-brand-grey/25"}`}
          >
            <span
              className={`absolute left-[3px] top-[3px] w-[18px] h-[18px] rounded-full
                bg-white shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]
                ${verified ? "translate-x-[16px]" : ""}`}
            />
          </button>
        </div>
        <p className="font-body text-[11px] text-brand-grey/70 mt-1">
          {verified
            ? "Sale is confirmed and a ledger entry is created."
            : "Saved as a draft — confirm once payment lands."}
        </p>
        <AnimatePresence>
          {verified && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="pt-3 space-y-3">
                <PersonPicker
                  label="Verified by"
                  hint="required"
                  max={1}
                  selected={verifier}
                  onChange={setVerifier}
                />
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Verification note (optional)"
                  className={inputCls}
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    ),
    review: (
      <div className="space-y-3">
        <div className="rounded-2xl bg-brand-burgundy/[0.06] border border-brand-burgundy/10 px-4 py-3">
          <p className="font-body text-[11px] font-semibold text-brand-grey uppercase tracking-wider mb-1">
            Title
          </p>
          <p className="font-body text-[15px] font-medium text-brand-navy flex items-center gap-2 break-words">
            <NotionIcon name="barcode" color="brown" size={16} />
            {titlePreview ?? "—"}
          </p>
        </div>
        <div className="rounded-2xl bg-brand-off-white/70 divide-y divide-brand-grey/10 overflow-hidden">
          {[
            ["Event", ctx?.event.title],
            [
              "Students",
              ctx?.students
                .filter((s) => studentIds.includes(s.id))
                .map(displayName)
                .join(", "),
            ],
            ["Amount", amountIdr > 0 ? `Rp ${(amountIdr * 1000).toLocaleString("id-ID")}` : "—"],
            ["Channel", CHANNELS.find((c) => c.value === channel)?.label],
            ["Paid to", PAID_TO.find((p) => p.value === paidTo)?.label],
            ["Payment date", payDate || "—"],
            ["Discount", discount.trim() || "—"],
            [
              "Status",
              verified
                ? `Confirmed — verified by ${verifier[0] ? displayName(verifier[0]) : "?"}`
                : "Draft — pending payment",
            ],
          ].map(([k, v]) => (
            <div key={k as string} className="px-4 py-2.5 flex items-baseline gap-3">
              <span className={`${rowLabel} w-28 shrink-0`}>{k}</span>
              <span className="font-body text-[14px] text-brand-navy min-w-0 break-words">
                {v || "—"}
              </span>
            </div>
          ))}
        </div>
        {verified && (
          <p className="font-body text-[12px] text-brand-grey px-1">
            A Balance Sheet ledger entry is created automatically with this sale.
          </p>
        )}
      </div>
    ),
  };

  const STEP_TITLE: Record<Step, string> = {
    event: "Which event?",
    students: "Who paid?",
    amount: "How much was charged?",
    payment: "How was it paid?",
    extras: "Any extras?",
    verify: "Payment verified?",
    review: "Review",
  };

  const sheet = (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={step}
        initial={{ opacity: 0, x: dir * 40 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: dir * -40 }}
        transition={{ duration: 0.22, ease: [0.32, 0.72, 0, 1] }}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || (e.target as HTMLElement).tagName !== "INPUT") return;
          e.preventDefault();
          if (step === "review") submit();
          else if (canNext[step]) {
            setDir(1);
            setStepIdx((i) => Math.min(i + 1, steps.length - 1));
          }
        }}
      >
        <h4 className="font-heading text-brand-navy text-base mb-4">{STEP_TITLE[step]}</h4>
        {stepBody[step]}
        {error && (
          <p className="font-body text-[13px] text-red-600 mt-3 px-1">{error}</p>
        )}
      </motion.div>
    </AnimatePresence>
  );

  const submitBtn = (
    <div className="flex items-center gap-3">
      {stepIdx > 0 && (
        <button
          type="button"
          onClick={() => { setDir(-1); setStepIdx((i) => i - 1); }}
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
      {step === "review" ? (
        <AsyncButton
          onClick={submit}
          status={pending ? "loading" : "idle"}
          disabled={pending}
          className="flex-1 py-3.5 rounded-full bg-brand-burgundy font-heading text-sm
            tracking-wide uppercase text-brand-off-white active:scale-[0.98]
            transition-transform disabled:opacity-50"
        >
          {editing
            ? "Save changes"
            : verified
              ? "Confirm sale"
              : "Create draft sale"}
        </AsyncButton>
      ) : (
        <button
          onClick={() => { setDir(1); setStepIdx((i) => Math.min(i + 1, steps.length - 1)); }}
          disabled={!canNext[step]}
          title={!canNext[step] ? "Complete this step to continue" : undefined}
          className="flex-1 py-3.5 rounded-full bg-brand-burgundy font-heading text-sm
            tracking-wide uppercase text-brand-off-white active:scale-[0.98]
            transition-transform disabled:opacity-40"
        >
          Next
        </button>
      )}
    </div>
  );

  const header = (
    <div className="flex items-center justify-between px-6 py-3">
      <div>
        <h3 className="font-heading text-brand-navy text-sm tracking-wide uppercase">
          {editing ? "Edit sale" : "New sale"}
        </h3>
        <p className="font-body text-[11px] text-brand-grey mt-0.5">
          {locked && eventTitle ? eventTitle : "Revenue · linked to an event"}
        </p>
      </div>
      <button
        onClick={close}
        aria-label="Close"
        className="w-11 h-11 rounded-full bg-brand-navy/5 text-brand-navy
          flex items-center justify-center active:scale-95 transition-all"
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
          <path d="M18 6L6 18M6 6l12 12" />
        </svg>
      </button>
    </div>
  );

  return (
    <>
      {!editing && (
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
          {label ?? "New"}
        </button>
      )}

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
                  {header}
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
                    className="w-[560px] max-w-full max-h-[85vh] overflow-y-auto
                      bg-white rounded-3xl shadow-2xl pb-6 pointer-events-auto"
                  >
                    <div className="sticky top-0 bg-white z-10 pt-4">
                      {progress}
                      {header}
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
