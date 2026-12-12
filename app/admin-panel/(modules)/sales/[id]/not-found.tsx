import NotFoundScreen from "@/components/ui/not-found-screen";

export default function NotFound() {
  return (
    <NotFoundScreen
      subject="sale"
      backHref="/admin-panel/sales"
      backLabel="Back to Sales"
    />
  );
}
