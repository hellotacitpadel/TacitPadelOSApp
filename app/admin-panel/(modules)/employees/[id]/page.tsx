import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/dashboard";
import { BackLink, Card, ListRow, Row } from "@/components/dashboard/detail";
import NotionIcon from "@/components/dashboard/notion-icon";

const dateFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", year: "numeric",
});
const monthFmt = new Intl.DateTimeFormat("en-GB", {
  month: "short", year: "numeric",
});
const idr = (n: number | null) =>
  n == null ? null : `Rp ${(n * 1000).toLocaleString("id-ID")}`;
const pct = (n: number | null) => (n == null ? null : `${(n * 100).toFixed(n * 100 % 1 ? 1 : 0)}%`);

const kindPill: Record<string, string> = {
  payroll: "bg-brand-burgundy/10 text-brand-burgundy",
  dividend_split: "bg-brand-yellow/20 text-brand-navy",
};

const DOC_LABELS: Record<string, string> = {
  ktp: "KTP",
  npwp: "NPWP",
  passport: "Passport",
  kartu_keluarga: "Kartu Keluarga",
  bpjs_kesehatan: "BPJS Kesehatan",
  bpjs_ketenagakerjaan: "BPJS Ketenagakerjaan",
};

interface Profile {
  id: string;
  name: string;
  employee_role: string | null;
  person_id: string | null;
  join_date: string | null;
  title_role: string | null;
  coach_level_label: string | null;
  coaching_band_pct: number | null;
  pl_pct: number | null;
  pa_pct: number | null;
  ca_pct: number | null;
  dividend_split_pct: number | null;
  marital_status: string | null;
  number_of_dependants: number | null;
  bank: string | null;
  bank_account_number: string | null;
  documents: Record<string, { name: string; url: string | null }[]> | null;
  icon_name: string | null;
  icon_color: string | null;
}

interface Payment {
  id: string;
  name: string;
  kind: string;
  pay_period: string | null;
  amount_idr: number | null;
  dividend_split_pct: number | null;
  ledger_id: string | null;
}

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
}

export default async function EmployeeDetailPage(
  props: {
    params: Promise<{ id: string }>;
  }
) {
  const params = await props.params;
  const { supabase } = await requireRole("supervisor");

  const { data: profileData } = await supabase
    .from("employee_profiles")
    .select("*")
    .eq("id", params.id)
    .single();
  const profile = profileData as Profile | null;
  if (!profile) notFound();

  const { data: paymentData } = await supabase
    .from("employee_payments")
    .select("id, name, kind, pay_period, amount_idr, dividend_split_pct, ledger_id")
    .eq("employee_profile_id", profile.id)
    .order("pay_period", { ascending: false, nullsFirst: false });
  const payments = (paymentData ?? []) as Payment[];

  const payroll = payments.filter((p) => p.kind === "payroll");
  const dividends = payments.filter((p) => p.kind === "dividend_split");
  const payrollTotal = payroll.reduce((s, p) => s + (p.amount_idr ?? 0), 0);
  const dividendTotal = dividends.reduce((s, p) => s + (p.amount_idr ?? 0), 0);

  const docs = Object.entries(profile.documents ?? {}).filter(([, files]) => files?.length);
  const bands = [
    ["Coaching band", profile.coaching_band_pct],
    ["PL", profile.pl_pct],
    ["PA", profile.pa_pct],
    ["CA", profile.ca_pct],
    ["Dividend split", profile.dividend_split_pct],
  ].filter(([, v]) => v != null) as [string, number][];

  const paymentRow = (p: Payment) => (
    <ListRow
      key={p.id}
      href={p.ledger_id ? `/admin-panel/ledger/${p.ledger_id}` : undefined}
      title={p.name}
      sub={
        [
          p.pay_period ? monthFmt.format(new Date(p.pay_period)) : null,
          p.dividend_split_pct != null ? pct(p.dividend_split_pct) : null,
        ].filter(Boolean).join(" · ") || undefined
      }
      right={
        <>
          <span className="font-body text-[13px] font-semibold text-brand-navy tabular-nums">
            {idr(p.amount_idr) ?? "—"}
          </span>
          <span className={`font-body text-[11px] px-2.5 py-1 rounded-full capitalize ${kindPill[p.kind] ?? "bg-brand-grey/10 text-brand-grey"}`}>
            {p.kind.replace(/_/g, " ")}
          </span>
        </>
      }
    />
  );

  return (
    <div className="space-y-5">
      <div>
        <BackLink href="/admin-panel/employees">Employees</BackLink>
        <div className="flex items-center gap-3 flex-wrap">
          <span className={`w-11 h-11 rounded-full flex items-center justify-center font-body text-[15px] font-semibold shrink-0
            ${profile.employee_role === "coach" ? "bg-brand-green/10 text-brand-green"
              : profile.employee_role === "staff" ? "bg-brand-burgundy/10 text-brand-burgundy"
              : "bg-brand-grey/10 text-brand-grey"}`}>
            {profile.icon_name
              ? <NotionIcon name={profile.icon_name} color={profile.icon_color} size={20} />
              : initials(profile.name)}
          </span>
          <div className="min-w-0">
            <h3 className="font-heading text-xl text-brand-navy">{profile.name}</h3>
            <p className="font-body text-[13px] text-brand-grey">
              {[profile.title_role, profile.coach_level_label].filter(Boolean).join(" · ")}
            </p>
          </div>
          {profile.employee_role && (
            <span className={`font-body text-[11px] px-2.5 py-1 rounded-full capitalize
              ${profile.employee_role === "coach" ? "bg-brand-green/10 text-brand-green"
                : "bg-brand-burgundy/10 text-brand-burgundy"}`}>
              {profile.employee_role}
            </span>
          )}
        </div>
      </div>

      {(profile.title_role || profile.join_date || profile.person_id) && (
        <Card title="Employment">
          {profile.title_role && <Row label="Title/Role">{profile.title_role}</Row>}
          {profile.coach_level_label && <Row label="Coach level">{profile.coach_level_label}</Row>}
          {profile.join_date && <Row label="Joined">{dateFmt.format(new Date(profile.join_date))}</Row>}
          {profile.person_id && (
            <Row label="Person">
              <Link
                href={`/admin-panel/people/${profile.person_id}`}
                className="font-body text-[13px] text-brand-burgundy underline underline-offset-2"
              >
                View person record
              </Link>
            </Row>
          )}
        </Card>
      )}

      {bands.length > 0 && (
        <Card title="Compensation">
          {bands.map(([l, v]) => (
            <Row key={l} label={l}>{pct(v)}</Row>
          ))}
        </Card>
      )}

      {(profile.marital_status || profile.number_of_dependants != null || profile.bank) && (
        <Card title="Personal &amp; Banking">
          {profile.marital_status && <Row label="Marital status">{profile.marital_status}</Row>}
          {profile.number_of_dependants != null && <Row label="Dependants">{profile.number_of_dependants}</Row>}
          {profile.bank && <Row label="Bank">{profile.bank}</Row>}
          {profile.bank_account_number && <Row label="Account">{profile.bank_account_number}</Row>}
        </Card>
      )}

      {docs.length > 0 && (
        <Card title="Documents">
          {docs.map(([key, files]) => (
            <Row key={key} label={DOC_LABELS[key] ?? key}>
              <span className="space-x-2">
                {files.map((f, i) =>
                  f.url ? (
                    <a
                      key={i}
                      href={f.url}
                      target="_blank"
                      rel="noreferrer"
                      className="font-body text-[13px] text-brand-burgundy underline underline-offset-2"
                    >
                      {f.name}
                    </a>
                  ) : (
                    <span key={i} className="font-body text-[13px]">{f.name}</span>
                  )
                )}
              </span>
            </Row>
          ))}
        </Card>
      )}

      {payroll.length > 0 && (
        <Card title={`Payroll (${payroll.length})`}>
          <Row label="Total paid">
            <span className="font-semibold">{idr(payrollTotal)}</span>
          </Row>
          {payroll.map(paymentRow)}
        </Card>
      )}

      {dividends.length > 0 && (
        <Card title={`Dividend Splits (${dividends.length})`}>
          <Row label="Total paid">
            <span className="font-semibold">{idr(dividendTotal)}</span>
          </Row>
          {dividends.map(paymentRow)}
        </Card>
      )}
    </div>
  );
}
