import { requireRole } from "@/lib/dashboard";
import ModulePage from "@/components/dashboard/module-page";

export default async function FinancialsPage() {
  await requireRole("supervisor");

  return (
    <ModulePage
      title="Financials"
      subtitle="Revenue, payouts, and financial reporting."
      icon="chart"
      emptyText="Financial data will appear here once transactions are recorded."
    />
  );
}
