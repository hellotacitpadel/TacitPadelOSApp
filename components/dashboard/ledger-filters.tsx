"use client";

import ExpandingSearch from "@/components/ui/expanding-search";
import FilterSheet from "@/components/dashboard/filter-sheet";
import LedgerSort from "@/components/dashboard/ledger-sort";
import { LedgerViewMenu } from "@/components/dashboard/ledger-directory";

const FILTER_GROUPS = [
  {
    key: "status",
    label: "Payment Status",
    options: [
      { value: "paid", label: "Paid" },
      { value: "reconciled", label: "Reconciled" },
      { value: "unpaid", label: "Unpaid" },
      { value: "deferred", label: "Deferred" },
    ],
  },
  {
    key: "direction",
    label: "Direction",
    options: [
      { value: "incoming", label: "Incoming" },
      { value: "outgoing", label: "Outgoing" },
    ],
  },
  {
    key: "rectype",
    label: "Record Type",
    options: [
      { value: "transaction", label: "Transaction" },
      { value: "forecast", label: "Forecast" },
      { value: "container", label: "Container" },
    ],
  },
  {
    key: "audit",
    label: "Audit Status",
    options: [
      { value: "not_started", label: "Not started" },
      { value: "in_progress", label: "In progress" },
      { value: "blocked", label: "Blocked" },
      { value: "checked", label: "Checked" },
    ],
  },
  {
    key: "category",
    label: "Budget Category",
    options: [
      { value: "Revenue", label: "Revenue" },
      { value: "Salaries", label: "Salaries" },
      { value: "Court Rent", label: "Court Rent" },
      { value: "Vendor", label: "Vendor" },
      { value: "Expenses", label: "Expenses" },
      { value: "Software", label: "Software" },
      { value: "Subscriptions", label: "Subscriptions" },
      { value: "Transport", label: "Transport" },
      { value: "Travel", label: "Travel" },
      { value: "Fees", label: "Fees" },
      { value: "Partner Settlement", label: "Partner Settlement" },
      { value: "Supplies", label: "Supplies" },
      { value: "Personal", label: "Personal" },
    ],
  },
  {
    key: "fx",
    label: "FX Currency",
    options: [
      { value: "idr", label: "IDR" },
      { value: "gbp", label: "GBP" },
      { value: "usd", label: "USD" },
      { value: "eur", label: "EUR" },
      { value: "inr", label: "INR" },
      { value: "sgd", label: "SGD" },
      { value: "aed", label: "AED" },
    ],
  },
];

// Compact toolbar cluster: expanding search icon + sort + filter
export default function LedgerFilters({ count = 0 }: { count?: number }) {


  return (
    <div className="flex items-center gap-2">
            <ExpandingSearch placeholder="Search ledger" storageKey="ledger"
        scope={count ? `${count.toLocaleString("id-ID")} entries` : undefined} />
      <LedgerSort />
      <FilterSheet groups={FILTER_GROUPS} />
      <LedgerViewMenu />
    </div>
  );
}
