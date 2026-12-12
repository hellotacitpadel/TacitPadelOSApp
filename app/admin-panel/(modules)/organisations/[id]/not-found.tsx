import NotFoundScreen from "@/components/ui/not-found-screen";

export default function NotFound() {
  return (
    <NotFoundScreen
      subject="organisation"
      backHref="/admin-panel/organisations"
      backLabel="Back to Organisations"
    />
  );
}
