import NotFoundScreen from "@/components/ui/not-found-screen";

export default function NotFound() {
  return (
    <NotFoundScreen
      subject="task"
      backHref="/admin-panel/tasks"
      backLabel="Back to Tasks"
    />
  );
}
