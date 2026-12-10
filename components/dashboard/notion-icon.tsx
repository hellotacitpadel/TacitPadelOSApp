// Renders a Notion page icon: named icon + Notion color, or emoji passthrough.
// icon_name/icon_color come from the Notion page icon backfilled into each table.

const notionColors: Record<string, string> = {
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
    "M12 2L2 7l10 5 10-5-10-5zM6 9.5V14l6 3 6-3V9.5M22 7v5",
  calendar:
    "M8 2v4M16 2v4M3 10h18M5 6h14a2 2 0 012 2v12a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2z",
  gift: "M20 12v10H4V12M2 7h20v5H2zM12 22V7M12 7H7.5a2.5 2.5 0 010-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 000-5C13 2 12 7 12 7z",
  barcode: "M3 5v14M7.5 5v14M12 5v9M12 17v2M16.5 5v14M21 5v14",
  upward: "M12 19V5M5 12l7-7 7 7",
  downward: "M12 5v14M5 12l7 7 7-7",
  "new-document": "M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8zM14 2v6h6M12 18v-6M9 15h6",
  "upload-document": "M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8zM14 2v6h6M12 18v-6M9 15l3-3 3 3",
};

export default function NotionIcon({
  name,
  color,
  size = 15,
  className = "",
  chip = false,
}: {
  name: string | null;
  color: string | null;
  size?: number;
  className?: string;
  chip?: boolean;
}) {
  if (!name) return null;
  const hex = notionColors[color ?? ""] ?? notionColors.default;

  // Emoji or external/file URL stored in icon_name — render as text
  if (!/^[a-z0-9-]+$/i.test(name) || !notionPaths[name]) {
    if (name.length <= 8) {
      return (
        <span className={className} style={{ fontSize: size, lineHeight: 1 }}>
          {name}
        </span>
      );
    }
    return null;
  }

  const svg = (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={hex}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={notionPaths[name]} />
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
