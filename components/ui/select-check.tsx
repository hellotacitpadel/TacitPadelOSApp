// iOS-style selection circle — empty ring → filled burgundy check.
export default function SelectCheck({ checked }: { checked: boolean }) {
  return (
    <span
      className={`w-[22px] h-[22px] rounded-full flex items-center justify-center
        shrink-0 transition-colors duration-150 ${
          checked
            ? "bg-brand-burgundy border-2 border-brand-burgundy"
            : "border-2 border-brand-grey/35 bg-white"
        }`}
    >
      {checked && (
        <svg
          width="11" height="11" viewBox="0 0 24 24" fill="none"
          stroke="white" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"
        >
          <path d="M20 6L9 17l-5-5" />
        </svg>
      )}
    </span>
  );
}
