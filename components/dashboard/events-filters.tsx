"use client";

import ExpandingSearch from "@/components/ui/expanding-search";
import FilterSheet from "@/components/dashboard/filter-sheet";
import EventsSort from "@/components/dashboard/events-sort";

const FILTER_GROUPS = [
  {
    key: "filter",
    label: "Scheduled",
    options: [
      { value: "today", label: "Today" },
      { value: "week", label: "This week" },
      { value: "month", label: "This month" },
      { value: "upcoming", label: "All upcoming" },
    ],
  },
  {
    key: "status",
    label: "Status",
    multi: true,
    options: [
      { value: "inbox", label: "Inbox" },
      { value: "rearrange", label: "Rearrange" },
      { value: "pending", label: "Pending" },
      { value: "payment_processing", label: "Payment Processing" },
      { value: "confirmed", label: "Confirmed" },
      { value: "cancelled", label: "Cancelled" },
    ],
  },
  {
    key: "kind",
    label: "Event Kind",
    options: [
      { value: "container", label: "Slot containers" },
      { value: "session", label: "Sessions" },
      { value: "enrollment", label: "Enrollments" },
      { value: "standalone", label: "Standalone" },
    ],
  },
  {
    key: "type",
    label: "Event Type",
    multi: true,
    options: [
      { value: "private_lesson", label: "Private Lesson" },
      { value: "hybrid_lesson", label: "Hybrid Lesson" },
      { value: "clinic", label: "Clinic" },
      { value: "match_with_coach", label: "Match with Coach" },
      { value: "play_with_coach", label: "Play with Coach" },
      { value: "player_academy", label: "Player Academy" },
      { value: "coaches_academy", label: "Coaches Academy" },
      { value: "overseas_club", label: "Overseas Club" },
      { value: "promo", label: "Promo" },
      { value: "padel_foundations", label: "Padel Foundations" },
      { value: "racquet_transition", label: "Racquet Transition Programmes" },
      { value: "childrens_programme", label: "Children's Programme" },
    ],
  },
  {
    key: "code",
    label: "Product",
    options: [
      { value: "pl", label: "PL — Private Lesson" },
      { value: "hl", label: "HL — Hybrid Lesson" },
      { value: "pa", label: "PA — Player Academy" },
      { value: "ca", label: "CA — Coaches Academy" },
      { value: "pc", label: "PC — Play with Coach (legacy)" },
      { value: "pwc", label: "PWC — Play with Coach" },
      { value: "mwc", label: "MWC — Match with Coach" },
      { value: "ts", label: "TS — Tacit Socials" },
      { value: "mt", label: "MT — Mini Tournaments" },
      { value: "bc", label: "BC — Beat the Coach (legacy)" },
      { value: "btc", label: "BTC — Beat the Coach" },
      { value: "pf", label: "PF — Padel Foundations" },
      { value: "rtp", label: "RTP — Racquet Transition Programmes" },
      { value: "cp", label: "CP — Children's Programme" },
    ],
  },
  {
    key: "facility",
    label: "Facility",
    options: [
      { value: "tbc", label: "TBC" },
      { value: "on_court", label: "On Court" },
      { value: "classroom", label: "Classroom" },
      { value: "gym", label: "Gym" },
    ],
  },
];

// Compact toolbar cluster: expanding search icon + sort + filter
export default function EventsFilters({ coaches = [], count = 0 }: { coaches?: string[]; count?: number }) {


  return (
    <div className="flex items-center gap-2">
            <ExpandingSearch placeholder="Search events" storageKey="events"
        scope={count ? `${count.toLocaleString("id-ID")} events` : undefined} />
      <EventsSort />
      <FilterSheet
        groups={[
          ...FILTER_GROUPS,
          ...(coaches.length
            ? [{
                key: "coach",
                label: "Coach",
                options: coaches.map((c) => ({ value: c, label: c })),
              }]
            : []),
        ]}
      />
    </div>
  );
}
