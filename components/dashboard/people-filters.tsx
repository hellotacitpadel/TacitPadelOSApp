"use client";

import ExpandingSearch from "@/components/ui/expanding-search";
import PeopleFilterSheet from "@/components/dashboard/people-filter-sheet";
import PeopleSort from "@/components/dashboard/people-sort";
import { PeopleViewMenu } from "@/components/dashboard/people-directory";

// Compact toolbar cluster: expanding search icon + sort + filter + view
export default function PeopleFilters({ count = 0 }: { count?: number }) {
  return (
    <div className="flex items-center gap-2">
      <ExpandingSearch placeholder="Search people" storageKey="people"
        scope={count ? `${count.toLocaleString("id-ID")} people` : undefined} />
      <PeopleSort />
      <PeopleFilterSheet />
      <PeopleViewMenu />
    </div>
  );
}
