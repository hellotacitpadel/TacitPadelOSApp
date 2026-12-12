import NotFoundScreen from "@/components/ui/not-found-screen";

export default function NotFound() {
  return (
    <NotFoundScreen
      subject="event"
      backHref="/admin-panel/events"
      backLabel="Back to Events"
    />
  );
}
