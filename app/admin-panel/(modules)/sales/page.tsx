import { requireRole } from "@/lib/dashboard";
import ModulePage from "@/components/dashboard/module-page";

export default async function SalesPage() {
  await requireRole("staff");

  return (
    <ModulePage
      title="Sales"
      subtitle="Transactions, payments, and point of sale."
      icon="sales"
      emptyText="No sales recorded yet."
    />
  );
}
