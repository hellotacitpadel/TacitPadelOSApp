// ============================================================
// Finance / event-workflow helpers
// Ported from payment-v1-worker (naming conventions, slot logic,
// product metadata). Pure functions — safe for client + server.
// ============================================================

export type ProductKey =
  | "private_lesson"
  | "open_lesson"
  | "hybrid_lesson"
  | "play_with_coach"
  | "match_with_coach"
  | "clinic"
  | "player_academy"
  | "coaches_academy"
  | "beat_the_coach"
  | "tacit_socials"
  | "mini_tournaments";

export interface ProductMeta {
  key: ProductKey;
  label: string;
  /** product_code enum value (null = no title-prefix code) */
  code: "pl" | "ol" | "hl" | "pa" | "ca" | "ts" | "mt" | "pc" | "bc" | "pf" | "la" | null;
  /** Prefix used in the title convention */
  titleCode: string;
  /** Requires 1–2 coaches */
  needsCoach: boolean;
  /** Shows "1:N" capacity token in the title */
  ratio: boolean;
  /** Capacity bounds per priceFieldFor (null = unconstrained) */
  capacityMin: number;
  capacityMax: number;
}

export const PRODUCTS: ProductMeta[] = [
  { key: "private_lesson", label: "Private Lesson", code: "pl", titleCode: "PL", needsCoach: true, ratio: true, capacityMin: 1, capacityMax: 4 },
  { key: "open_lesson", label: "Open Lessons", code: "ol", titleCode: "OL", needsCoach: true, ratio: true, capacityMin: 2, capacityMax: 4 },
  { key: "hybrid_lesson", label: "Hybrid Lessons", code: "hl", titleCode: "HL", needsCoach: true, ratio: true, capacityMin: 5, capacityMax: 8 },
  { key: "play_with_coach", label: "Play with Coach", code: "pc", titleCode: "PwC", needsCoach: true, ratio: false, capacityMin: 1, capacityMax: 4 },
  { key: "match_with_coach", label: "Match with Coach", code: null, titleCode: "MwC", needsCoach: true, ratio: false, capacityMin: 1, capacityMax: 4 },
  { key: "clinic", label: "Clinic", code: null, titleCode: "CL", needsCoach: false, ratio: false, capacityMin: 1, capacityMax: 99 },
  { key: "player_academy", label: "Player Academy", code: "pa", titleCode: "PA", needsCoach: false, ratio: false, capacityMin: 1, capacityMax: 99 },
  { key: "coaches_academy", label: "Coaches Academy", code: "ca", titleCode: "CA", needsCoach: false, ratio: false, capacityMin: 1, capacityMax: 99 },
  { key: "beat_the_coach", label: "Beat the Coach", code: "bc", titleCode: "BtC", needsCoach: true, ratio: false, capacityMin: 1, capacityMax: 8 },
  { key: "tacit_socials", label: "Tacit Socials", code: "ts", titleCode: "TS", needsCoach: false, ratio: false, capacityMin: 1, capacityMax: 99 },
  { key: "mini_tournaments", label: "Mini Tournaments", code: "mt", titleCode: "MT", needsCoach: false, ratio: false, capacityMin: 1, capacityMax: 99 },
];

export const productMeta = (key: string): ProductMeta | undefined =>
  PRODUCTS.find((p) => p.key === key);

/** Notion "Offering" formula grouping — two-level pick: Offering → Product. */
export interface Offering {
  key: string;
  label: string;
  products: ProductKey[];
}

export const OFFERINGS: Offering[] = [
  {
    key: "lessons",
    label: "Lessons",
    products: ["private_lesson", "open_lesson", "hybrid_lesson"],
  },
  {
    key: "social_events",
    label: "Social & Events",
    products: ["tacit_socials", "mini_tournaments", "play_with_coach", "beat_the_coach"],
  },
  {
    key: "academies",
    label: "Academies",
    products: ["coaches_academy", "player_academy"],
  },
  {
    key: "legacy",
    label: "Legacy",
    products: ["clinic", "match_with_coach"],
  },
];

export const offeringOf = (productKey: string): Offering | undefined =>
  OFFERINGS.find((o) => o.products.includes(productKey as ProductKey));

const MONTH_ABBR = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** `DDMonYY HH:MM` in venue wall time (Asia/Jakarta), matching the worker's convention. */
export function formatScheduledDate(isoDate: string): string {
  try {
    const local = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Jakarta",
      year: "2-digit",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(isoDate));
    const get = (t: string) => local.find((p) => p.type === t)?.value ?? "";
    const monthIdx = parseInt(get("month"), 10) - 1;
    return `${get("day")}${MONTH_ABBR[monthIdx]}${get("year")} ${get("hour")}:${get("minute")}`;
  } catch {
    return "";
  }
}

/** Build the convention Event title. Venue = club acronym, coach = display name. */
export function buildEventTitle(opts: {
  productKey: string;
  venueAcronym: string;
  coachName?: string;
  studentName?: string;
  capacity: number;
  scheduledStart: string; // ISO
}): string {
  const meta = productMeta(opts.productKey);
  if (!meta) return "";
  const venue = opts.venueAcronym || "???";
  const dt = formatScheduledDate(opts.scheduledStart);
  const coach = opts.coachName || "(unknown)";
  const join = (...parts: string[]) => parts.filter(Boolean).join(" · ");

  if (meta.ratio) {
    // PL / OL / HL
    return join(meta.titleCode, `1:${opts.capacity}`, coach, venue, dt);
  }
  if (meta.needsCoach) {
    // PwC / MwC / BtC
    return join(meta.titleCode, coach, venue, dt);
  }
  if (meta.key === "player_academy") {
    return join(meta.titleCode, venue, opts.studentName ?? "");
  }
  // CL / CA / TS / MT
  return join(meta.titleCode, venue, dt);
}

const dateTail = ` · \\d{2}[A-Z][a-z]{2}\\d{2} \\d{2}:\\d{2}$`;

/** Convention check — mirrors the worker's isConventionTitle. */
export function isConventionTitle(title: string, productKey: string): boolean {
  const meta = productMeta(productKey);
  if (!meta) return true;
  const venue = `[A-Z]{2,}(-[A-Z])?`;
  if (meta.ratio)
    return new RegExp(`^${meta.titleCode} · 1:\\d+ · .+ · ${venue}${dateTail}`).test(title);
  if (meta.needsCoach)
    return new RegExp(`^${meta.titleCode} · .+ · ${venue}${dateTail}`).test(title);
  return new RegExp(`^${meta.titleCode} · ${venue}${dateTail}`).test(title);
}

/** 90-minute group slot from the Jakarta start time. */
export function timeSlotFor(isoDate: string): string | null {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Jakarta",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(isoDate));
    const hh = parseInt(parts.find((p) => p.type === "hour")?.value ?? "", 10);
    const mm = parseInt(parts.find((p) => p.type === "minute")?.value ?? "", 10);
    const mins = hh * 60 + mm;
    if (mins < 7 * 60 + 30) return "am1";
    if (mins < 9 * 60) return "am2";
    if (mins < 10 * 60 + 30) return "am3";
    if (mins < 12 * 60) return "am4";
    if (mins < 17 * 60 + 30) return "pm1";
    if (mins < 19 * 60) return "pm2";
    if (mins < 20 * 60 + 30) return "pm3";
    return "pm4";
  } catch {
    return null;
  }
}
