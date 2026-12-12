import NotFoundScreen from "@/components/ui/not-found-screen";

export default function NotFound() {
  return (
    <NotFoundScreen
      subject="area"
      backHref="/admin-panel/areas"
      backLabel="Back to Areas"
    />
  );
}
