import NotFoundScreen from "@/components/ui/not-found-screen";

export default function NotFound() {
  return (
    <NotFoundScreen
      subject="contact"
      backHref="/admin-panel/crm"
      backLabel="Back to CRM"
    />
  );
}
