import NotFoundScreen from "@/components/ui/not-found-screen";

export default function NotFound() {
  return (
    <NotFoundScreen
      subject="person"
      backHref="/admin-panel/people"
      backLabel="Back to People"
    />
  );
}
