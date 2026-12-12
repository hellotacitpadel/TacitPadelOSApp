// Renders a Notion page icon: named icon + Notion color, or emoji passthrough.
// icon_name/icon_color come from the Notion page icon backfilled into each table.

export const notionColors: Record<string, string> = {
  default: "#787774",
  gray: "#787774",
  brown: "#9F6B53",
  orange: "#D9730D",
  yellow: "#CB912F",
  green: "#448361",
  blue: "#337EA9",
  purple: "#9065B0",
  pink: "#C14C8A",
  red: "#D44C47",
};

const notionPaths: Record<string, string> = {
  baseball:
    "M12 21a9 9 0 100-18 9 9 0 000 18zM5.2 5.2c3.2 3.2 3.2 10.4 0 13.6M18.8 5.2c-3.2 3.2-3.2 10.4 0 13.6",
  graduate:
    "M5 13.18v4L12 21l7-3.82v-4L12 17l-7-3.82zM12 3L1 9l11 6 9-4.91V17h2V9L12 3z",
  calendar:
    "M9 2h2v3H9V2zm4 0h2v3h-2V2zM5 5h14a2 2 0 012 2v12a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2zM4.6 9h14.8v1.7H4.6V9z",
  gift: "M9 2.6a2.6 2.6 0 100 5.2 2.6 2.6 0 000-5.2zm6 0a2.6 2.6 0 100 5.2 2.6 2.6 0 000-5.2zM4 8.4h16V12H4V8.4zM4 12h16v8a1.5 1.5 0 01-1.5 1.5h-13A1.5 1.5 0 014 20v-8zM11.25 8.4h1.5v13.1h-1.5V8.4z",
  barcode:
    "M3 5h1.5v14H3V5zm3.5 0h2.5v14H6.5V5zm4 0h1v14h-1V5zm2.5 0h3v14h-3V5zm4.5 0H19v14h-1.5V5zm3 0H22v14h-1.5V5z",
  "cash-register":
    "M9 2h6v5H9V2zM4 7h3v2h10V7h3a1 1 0 011 1v12a1 1 0 01-1 1H4a1 1 0 01-1-1V8a1 1 0 011-1zM6 11h12v3H6v-3zM6 15h2.5v2H6v-2zM10.75 15h2.5v2h-2.5v-2zM15.5 15H18v2h-2.5v-2zM6 18h12v2H6v-2z",
  upward: "M12 19V5M5 12l7-7 7 7",
  downward: "M12 5v14M5 12l7 7 7-7",
  "new-document": "M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8zM14 2v6h6M12 18v-6M9 15h6",
  "upload-document": "M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8zM14 2v6h6M12 18v-6M9 15l3-3 3 3",
  person:
    "M12 3a4 4 0 110 8 4 4 0 010-8zM4 20c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5a1 1 0 01-1 1H5a1 1 0 01-1-1z",
  building:
    "M4 2h16a1 1 0 011 1v18a1 1 0 01-1 1H4a1 1 0 01-1-1V3a1 1 0 011-1zm4 4h2v3H8V6zm6 0h2v3h-2V6zM8 12h2v3H8v-3zm6 0h2v3h-2v-3zM10 16h4v5h-4v-5z",
  puzzle:
    "M4 7h3a1 1 0 001-1V5a2 2 0 014 0v1a1 1 0 001 1h3a1 1 0 011 1v3a1 1 0 001 1h1a2 2 0 010 4h-1a1 1 0 00-1 1v3a1 1 0 01-1 1h-3a1 1 0 01-1-1v-1a2 2 0 00-4 0v1a1 1 0 01-1 1H4a1 1 0 01-1-1v-3a1 1 0 011-1h1a2 2 0 000-4H4a1 1 0 01-1-1V8a1 1 0 011-1z",
};

// Icons rendered solid (fill) instead of stroked — Notion relation glyphs
const filledIcons = new Set(["puzzle", "person", "building", "graduate", "gift", "calendar", "barcode", "cash-register"]);

// Multi-part icons: filled base + white detail strokes (Notion's ball glyphs)
const composedIcons: Record<string, { base: string; cuts: string[] }> = {
  baseball: {
    base: "M12 22a10 10 0 100-20 10 10 0 000 20z",
    cuts: [
      "M5.2 5.2c3.2 3.2 3.2 10.4 0 13.6",
      "M18.8 5.2c-3.2 3.2-3.2 10.4 0 13.6",
    ],
  },
};

export default function NotionIcon({
  name,
  color,
  size = 15,
  className = "",
  chip = false,
  fallback,
}: {
  name: string | null;
  color: string | null;
  size?: number;
  className?: string;
  chip?: boolean;
  // Named fallback icon shown when `name` is null or unrecognised —
  // keeps row layouts aligned for records without a Notion page icon.
  fallback?: string;
}) {
  // Fall back only when the original logic would render null:
  // no name, or a long unrecognised name (file path/URL).
  const rendersNull = !name || (!notionPaths[name] && name.length > 8);
  const resolved = rendersNull && fallback ? fallback : name;
  if (!resolved) return null;
  // A fallback isn't the record's real icon — keep it neutral grey,
  // ignoring whatever icon_color the row happens to carry.
  const hex =
    rendersNull && fallback ? notionColors.default : notionColors[color ?? ""] ?? notionColors.default;

  // Emoji or external/file URL stored in icon_name — render as text
  if (!/^[a-z0-9-]+$/i.test(resolved) || !notionPaths[resolved]) {
    if (resolved.length <= 8) {
      return (
        <span className={className} style={{ fontSize: size, lineHeight: 1 }}>
          {resolved}
        </span>
      );
    }
    return null;
  }

  const filled = filledIcons.has(resolved);
  const composed = composedIcons[resolved];
  const svg = (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? hex : "none"}
      stroke={filled ? "none" : hex}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {composed ? (
        <>
          <path d={composed.base} fill={hex} stroke="none" />
          {composed.cuts.map((d, i) => (
            <path key={i} d={d} fill="none" stroke="#ffffff" strokeWidth="1.8" />
          ))}
        </>
      ) : (
        <path d={notionPaths[resolved]} fillRule={filled ? "evenodd" : undefined} />
      )}
    </svg>
  );

  if (chip) {
    return (
      <span
        className={`inline-flex items-center justify-center rounded-[5px] shrink-0 ${className}`}
        style={{ width: size + 8, height: size + 8, backgroundColor: `${hex}22` }}
      >
        {svg}
      </span>
    );
  }
  return <span className={`inline-flex ${className}`}>{svg}</span>;
}
