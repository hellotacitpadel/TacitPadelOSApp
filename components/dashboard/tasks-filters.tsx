"use client";

import ExpandingSearch from "@/components/ui/expanding-search";
import FilterSheet, { type FilterGroup } from "@/components/dashboard/filter-sheet";

const GROUPS: FilterGroup[] = [
  {
    key: "view",
    label: "View",
    options: [
      { value: "active", label: "Active" },
      { value: "mine", label: "Mine" },
      { value: "overdue", label: "Overdue" },
      { value: "inbox", label: "Inbox" },
      { value: "in_progress", label: "In Progress" },
      { value: "review", label: "Review" },
      { value: "done", label: "Done" },
      { value: "all", label: "All" },
    ],
  },
];

// Compact toolbar cluster: expanding search icon + filter
export default function TasksFilters({ count = 0 }: { count?: number }) {


  return (
    <div className="flex items-center gap-2">
            <ExpandingSearch placeholder="Search tasks" storageKey="tasks"
        scope={count ? `${count.toLocaleString("id-ID")} tasks` : undefined} />
      <FilterSheet groups={GROUPS} />
    </div>
  );
}
