"use client";

import ExpandingSearch from "@/components/ui/expanding-search";
import PeopleFilterSheet from "@/components/dashboard/people-filter-sheet";
import PeopleSort from "@/components/dashboard/people-sort";

// Compact toolbar cluster: expanding search icon + sort + filter
export default function PeopleFilters() {


  return (
    <div className="flex items-center gap-2">
            <ExpandingSearch placeholder="Search people" storageKey="people" />
      <PeopleSort />
      <PeopleFilterSheet />
    </div>
  );
}
