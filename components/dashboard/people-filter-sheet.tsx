"use client";

import FilterSheet, { type FilterGroup } from "@/components/dashboard/filter-sheet";

const GROUPS: FilterGroup[] = [
  {
    key: "type",
    label: "Person Type",
    options: [
      { value: "Person", label: "Person" },
      { value: "AI", label: "AI Personas" },
    ],
  },
  {
    key: "level",
    label: "Coach Level",
    options: [
      { value: "head_coach", label: "Head Coach" },
      { value: "senior_coach", label: "Senior Coach" },
      { value: "coach", label: "Coach" },
      { value: "instructor", label: "Instructor" },
      { value: "trainee", label: "Trainee" },
    ],
  },
  {
    key: "interest",
    label: "Interests",
    options: [
      { value: "Private Lessons", label: "Private Lessons" },
      { value: "Clinic & Play", label: "Clinic & Play" },
      { value: "Player Academy", label: "Player Academy" },
      { value: "Coaches Academy", label: "Coaches Academy" },
      { value: "Community Academy", label: "Community Academy" },
    ],
  },
  {
    key: "account",
    label: "Account",
    options: [
      { value: "yes", label: "Signed up" },
      { value: "no", label: "No account" },
    ],
  },
];

export default function PeopleFilterSheet() {
  return <FilterSheet groups={GROUPS} />;
}
