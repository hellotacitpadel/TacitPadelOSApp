"use client";

import FilterSheet, { type FilterGroup } from "@/components/dashboard/filter-sheet";

const GROUPS: FilterGroup[] = [
  {
    key: "club",
    label: "Type",
    options: [{ value: "tacit", label: "Tacit Club" }],
  },
  {
    key: "hierarchy",
    label: "Hierarchy",
    options: [
      { value: "top", label: "Top-level" },
      { value: "sub", label: "Sub-organisations" },
    ],
  },
  {
    key: "platform",
    label: "Booking Platform",
    options: [
      { value: "Courtside", label: "Courtside" },
      { value: "Ayo", label: "Ayo" },
      { value: "Reclub", label: "Reclub" },
      { value: "In-House", label: "In-House" },
      { value: "Playtomic", label: "Playtomic" },
    ],
  },
];

export default function OrganisationFilterSheet() {
  return <FilterSheet groups={GROUPS} />;
}
