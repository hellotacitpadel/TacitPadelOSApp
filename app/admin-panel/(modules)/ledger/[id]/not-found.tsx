import NotFoundScreen from "@/components/ui/not-found-screen";

export default function NotFound() {
  return (
    <NotFoundScreen
      subject="entry"
      backHref="/admin-panel/ledger"
      backLabel="Back to Ledger"
    />
  );
}
