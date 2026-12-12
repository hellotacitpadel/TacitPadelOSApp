import Link from "next/link";
import { requireRole } from "@/lib/dashboard";
import ModulePage from "@/components/dashboard/module-page";
import EmployeesFilters from "@/components/dashboard/employees-filters";
import EmployeesSections from "@/components/dashboard/employees-sections";
import EmployeesDirectory, {
  type DirectoryEmployee,
} from "@/components/dashboard/employees-directory";

interface ProfileRow {
  id: string;
  name: string;
  employee_role: string | null;
  title_role: string | null;
  coach_level_label: string | null;
  join_date: string | null;
  bank: string | null;
  person_id: string | null;
  icon_name: string | null;
  icon_color: string | null;
  created_at: string;
}

interface PaymentRow {
  id: string;
  kind: string;
  employee_profile_id: string | null;
  pay_period: string | null;
  amount_idr: number | null;
}

export default async function EmployeesPage(
  props: {
    searchParams: Promise<{
      q?: string;
      role?: string;
      sort?: string;
      page?: string;
    }>;
  }
) {
  const searchParams = await props.searchParams;
  const { supabase } = await requireRole("supervisor");

  const q = (searchParams.q ?? "").replace(/[(),'";\\%_""]/g, "").trim();
  const role = searchParams.role ?? "";
  const sort = searchParams.sort ?? "name";

  const [{ data: profileData }, { data: paymentData }] = await Promise.all([
    supabase
      .from("employee_profiles")
      .select(
        "id, name, employee_role, title_role, coach_level_label, join_date, bank, person_id, icon_name, icon_color, created_at"
      ),
    supabase
      .from("employee_payments")
      .select("id, kind, employee_profile_id, pay_period, amount_idr")
      .order("pay_period", { ascending: false })
      .limit(5000),
  ]);
  const all = (profileData ?? []) as ProfileRow[];
  const payments = (paymentData ?? []) as PaymentRow[];

  const paymentCountByProfile = new Map<string, number>();
  for (const p of payments) {
    if (!p.employee_profile_id) continue;
    paymentCountByProfile.set(
      p.employee_profile_id,
      (paymentCountByProfile.get(p.employee_profile_id) ?? 0) + 1
    );
  }

  // ---- Analytics ----
  const monthKey = new Date().toISOString().slice(0, 7);
  const payrollThisMonth = payments.filter(
    (p) => p.kind === "payroll" && p.pay_period?.startsWith(monthKey)
  );
  const roleCount = (r: string | null) => all.filter((x) => x.employee_role === r).length;
  const roleBreakdown = ["coach", "staff", "untyped"]
    .map((r) => ({
      label: r,
      count: r === "untyped" ? roleCount(null) : roleCount(r),
    }))
    .filter((b) => b.count > 0);
  const kindBreakdown = ["payroll", "dividend_split"]
    .map((k) => ({ label: k, count: payments.filter((p) => p.kind === k).length }))
    .filter((b) => b.count > 0);
  const payrollBreakdown = [
    ...new Set(
      payments.filter((p) => p.kind === "payroll" && p.pay_period).map((p) => p.pay_period!.slice(0, 7))
    ),
  ]
    .map((per) => ({
      label: per,
      count: payments
        .filter((p) => p.kind === "payroll" && p.pay_period?.startsWith(per))
        .reduce((sum, p) => sum + (p.amount_idr ?? 0), 0),
    }))
    .filter((b) => b.count > 0)
    .sort((a, b) => b.label.localeCompare(a.label))
    .slice(0, 12);
  const payrollTotal = payrollBreakdown.reduce((s, b) => s + b.count, 0);

  // ---- Filters ----
  let rows = all;
  if (role === "untyped") rows = rows.filter((e) => !e.employee_role);
  else if (role) rows = rows.filter((e) => e.employee_role === role);
  if (q) {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    rows = rows.filter((e) =>
      words.every((w) =>
        [e.name, e.title_role, e.coach_level_label]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(w)
      )
    );
  }

  // ---- Sort ----
  rows = [...rows].sort((a, b) => {
    if (sort === "joined")
      return (b.join_date ?? "").localeCompare(a.join_date ?? "");
    if (sort === "newest")
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    if (sort === "payments")
      return (
        (paymentCountByProfile.get(b.id) ?? 0) -
        (paymentCountByProfile.get(a.id) ?? 0)
      );
    return a.name.localeCompare(b.name); // name (default)
  });

  const pageRows: DirectoryEmployee[] = rows.map((e) => ({
    id: e.id,
    name: e.name,
    employee_role: e.employee_role,
    title_role: e.title_role,
    coach_level_label: e.coach_level_label,
    join_date: e.join_date,
    bank: e.bank,
    payment_count: paymentCountByProfile.get(e.id) ?? 0,
    icon_name: e.icon_name,
    icon_color: e.icon_color,
  }));

  return (
    <ModulePage
      title="Employees"
      subtitle="Staff profiles, compensation bands, and payment history."
      icon="badge"
      emptyText="No employees yet."
    >
      <EmployeesSections
        stats={[
          { key: "total", label: "Total", value: all.length },
          { key: "coach", label: "Coaches", value: roleCount("coach") },
          { key: "staff", label: "Staff", value: roleCount("staff") },
          { key: "untyped", label: "Untyped", value: roleCount(null), sub: "needs tagging" },
          { key: "payroll", label: "Payroll this month", value: payrollThisMonth.length },
        ]}
        roleBreakdown={roleBreakdown}
        kindBreakdown={kindBreakdown}
        payrollBreakdown={payrollBreakdown}
        payrollTotal={payrollTotal}
        total={all.length}
      >
        <EmployeesFilters role={role} q={q} />

        {role && (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-body text-xs text-brand-grey">Filtered:</span>
            <span className="font-body text-xs px-2.5 py-1 rounded-full capitalize
              bg-brand-burgundy/10 text-brand-burgundy">
              {role}
            </span>
            <Link
              href="/admin-panel/employees"
              className="font-body text-xs text-brand-burgundy underline underline-offset-2"
            >
              clear
            </Link>
          </div>
        )}

        {pageRows.length > 0 ? (
          <EmployeesDirectory employees={pageRows} q={q} />
        ) : (
          <div className="bg-white rounded-2xl border border-brand-grey/10 p-10 text-center">
            <p className="font-body text-brand-grey text-sm">
              No employees match
              {q && <span className="font-medium text-brand-navy"> “{q}”</span>}
              {role && <span> in {role}</span>}
            </p>
          </div>
        )}
      </EmployeesSections>
    </ModulePage>
  );
}
