"use client";

import ExpandingSearch from "@/components/ui/expanding-search";
import FilterSheet from "@/components/dashboard/filter-sheet";
import SalesSort from "@/components/dashboard/sales-sort";
import { SalesViewMenu } from "@/components/dashboard/sales-directory";

const FILTER_GROUPS = [
  {
    key: "status",
    label: "Status",
    options: [
      { value: "confirmed", label: "Confirmed" },
      { value: "cancelled", label: "Cancelled" },
      { value: "late_cancellation", label: "Late Cancellation" },
      { value: "no_show", label: "No Show" },
    ],
  },
  {
    key: "role",
    label: "Sale Role",
    options: [
      { value: "revenue", label: "Revenue" },
      { value: "cost", label: "Cost" },
      { value: "wallet", label: "Wallet" },
    ],
  },
  {
    key: "type",
    label: "Sale Type",
    options: [
      { value: "private_lesson", label: "Private Lesson" },
      { value: "hybrid_lesson", label: "Hybrid Lesson" },
      { value: "clinic", label: "Clinic" },
      { value: "match_with_coach", label: "Match with Coach" },
      { value: "play_with_coach", label: "Play with Coach" },
      { value: "player_academy", label: "Player Academy" },
      { value: "coaches_academy", label: "Coaches Academy" },
      { value: "tacit_socials", label: "Tacit Socials" },
      { value: "mini_tournaments", label: "Mini Tournaments" },
      { value: "beat_the_coach", label: "Beat the Coach" },
      { value: "overseas_club", label: "Overseas Club" },
    ],
  },
  {
    key: "channel",
    label: "Payment Channel",
    options: [
      { value: "bank_transfer", label: "Bank Transfer" },
      { value: "courtside", label: "Courtside" },
      { value: "club", label: "Club" },
      { value: "ayo", label: "Ayo" },
      { value: "reclub", label: "Reclub" },
      { value: "wallet", label: "Wallet" },
      { value: "cost", label: "Cost" },
    ],
  },
  {
    key: "paidto",
    label: "Paid To",
    options: [
      { value: "tacit", label: "Tacit" },
      { value: "club", label: "Club" },
      { value: "na_cost_sale", label: "N/A (cost sale)" },
    ],
  },
  {
    key: "processing",
    label: "Processing",
    options: [
      { value: "processed", label: "Processed" },
      { value: "processing", label: "Processing" },
      { value: "ready_to_process", label: "Ready to process" },
      { value: "pending", label: "Pending" },
      { value: "exception", label: "Exception" },
      { value: "failed", label: "Failed" },
      { value: "draft", label: "Draft" },
    ],
  },
];

// Compact toolbar cluster: expanding search icon + sort + filter + view menu
export default function SalesFilters({ count = 0 }: { count?: number }) {


  return (
    <div className="flex items-center gap-2">
            <ExpandingSearch placeholder="Search sales" storageKey="sales"
        scope={count ? `${count.toLocaleString("id-ID")} sales` : undefined} />
      <SalesSort />
      <FilterSheet groups={FILTER_GROUPS} />
      <SalesViewMenu />
    </div>
  );
}
