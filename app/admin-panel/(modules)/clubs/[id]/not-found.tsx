import NotFoundScreen from "@/components/ui/not-found-screen";

export default function NotFound() {
  return (
    <NotFoundScreen
      subject="club"
      backHref="/admin-panel/clubs"
      backLabel="Back to Clubs"
    />
  );
}
