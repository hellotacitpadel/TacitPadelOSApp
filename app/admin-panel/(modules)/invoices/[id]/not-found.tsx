import NotFoundScreen from "@/components/ui/not-found-screen";

export default function NotFound() {
  return (
    <NotFoundScreen
      subject="invoice"
      backHref="/admin-panel/invoices"
      backLabel="Back to Invoices"
    />
  );
}
