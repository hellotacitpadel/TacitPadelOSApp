// Wraps the first case-insensitive match of `query` in a <mark>
export default function Highlight({
  text,
  query,
}: {
  text: string;
  query?: string | null;
}) {
  const q = query?.trim().toLowerCase();
  if (!q) return <>{text}</>;
  const idx = text.toLowerCase().indexOf(q);
  if (idx < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="bg-brand-yellow/40 text-inherit rounded-[3px] px-px">
        {text.slice(idx, idx + q.length)}
      </mark>
      {text.slice(idx + q.length)}
    </>
  );
}
