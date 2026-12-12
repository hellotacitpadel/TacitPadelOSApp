"use client";

import ExpandingSearch from "@/components/ui/expanding-search";
import FilterSheet, { type FilterGroup } from "@/components/dashboard/filter-sheet";
import ClubsSort from "@/components/dashboard/clubs-sort";
import { ClubsViewMenu } from "@/components/dashboard/clubs-directory";

const FLAG_GROUP: FilterGroup = {
  key: "flag",
  label: "Attributes",
  options: [
    { value: "courts", label: "Has courts" },
    { value: "events", label: "Has events" },
    { value: "ca_split", label: "CA split units" },
    { value: "linked_org", label: "Linked to organisation" },
  ],
};

// Compact toolbar cluster: expanding search icon + sort + filter
export default function ClubsFilters({
  count = 0,
  organisations,
}: {
  count?: number;
  organisations: { value: string; label: string }[];
}) {
  const groups: FilterGroup[] = [
    {
      key: "org",
      label: "Organisation",
      options: [
        { value: "none", label: "No organisation" },
        ...organisations,
      ],
    },
    FLAG_GROUP,
  ];

  return (
    <div className="flex items-center gap-2">
      <ExpandingSearch placeholder="Search clubs" storageKey="clubs"
        scope={count ? `${count.toLocaleString("id-ID")} clubs` : undefined} />
      <ClubsSort />
      <FilterSheet groups={groups} />
      <ClubsViewMenu />
    </div>
  );
}
