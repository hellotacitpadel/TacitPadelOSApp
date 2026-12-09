import { requireRole } from "@/lib/dashboard";
import ModulePage from "@/components/dashboard/module-page";
import PricingFrameworks from "@/components/dashboard/pricing-frameworks";

export default async function PricingPage() {
  const { supabase } = await requireRole("supervisor");

  const { data: frameworks } = await supabase
    .from("pricing")
    .select(
      "id, period, status, effective_start, effective_end, approved_at, approved_by, change_note, framework_version, pricing_items(product, price_idr)"
    )
    .order("effective_start", { ascending: false, nullsFirst: false });

  const frameworks_ = (frameworks ?? []).map((f) => ({
    id: f.id,
    period: f.period,
    status: f.status,
    effective_start: f.effective_start,
    effective_end: f.effective_end,
    approved_at: f.approved_at,
    approved_by: f.approved_by,
    change_note: f.change_note,
    framework_version: f.framework_version,
    items: (f.pricing_items ?? []) as { product: string; price_idr: number }[],
  }));

  return (
    <ModulePage
      title="Pricing"
      subtitle="Versioned rate cards — Rp per person."
      icon="tag"
      emptyText="No pricing frameworks yet."
    >
      <PricingFrameworks frameworks={frameworks_} />
    </ModulePage>
  );
}
