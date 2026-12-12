import NotFoundScreen from "@/components/ui/not-found-screen";

export default function NotFound() {
  return (
    <NotFoundScreen
      subject="employee"
      backHref="/admin-panel/employees"
      backLabel="Back to Employees"
    />
  );
}
