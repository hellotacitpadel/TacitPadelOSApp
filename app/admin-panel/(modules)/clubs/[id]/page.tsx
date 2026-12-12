import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/dashboard";
import { BackLink, Card, Row } from "@/components/dashboard/detail";

const pct = (n: number) => `${Math.round(n * 100)}%`;
const idr = (n: number) => `Rp ${(n * 1000).toLocaleString("id-ID")}`;

export default async function ClubDetailPage(
  props: {
    params: Promise<{ id: string }>;
  }
) {
  const params = await props.params;
  const { supabase } = await requireRole("admin");

  const { data: club } = await supabase
    .from("clubs")
    .select("id, acronym, name, organisation_id, ca_split_units")
    .eq("id", params.id)
    .maybeSingle();
  if (!club) notFound();

  const [
    { data: courts },
    { data: org },
  ] = await Promise.all([
    supabase.from("courts").select("id, name").eq("club_id", params.id).order("name"),
    club.organisation_id
      ? supabase.from("organisations").select("*").eq("id", club.organisation_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const place = (org?.place ?? null) as { name?: string; lat?: number; lon?: number } | null;
  const revenue = (org?.revenue_share ?? {}) as Record<
    string,
    { combined?: boolean; tacit?: number; club?: number; third_party?: number }
  >;
  // Club-wide split — the per-product values are identical, so show it once
  const share = Object.values(revenue)[0];
  const mapQuery =
    place?.lat && place?.lon
      ? `${place.lat},${place.lon}`
      : place?.name || org?.address || null;

  const acronymSize =
    (club.acronym?.length ?? 0) <= 3 ? "text-lg" : club.acronym!.length <= 6 ? "text-sm" : "text-xs";

  return (
    <div className="space-y-5">
      {/* Back + header */}
      <div>
        <BackLink href="/admin-panel/clubs">Clubs</BackLink>
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-brand-burgundy/10 flex items-center justify-center shrink-0">
            <span className={`font-heading ${acronymSize} font-bold text-brand-burgundy`}>
              {club.acronym || "—"}
            </span>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-heading text-lg sm:text-xl text-brand-navy">
                {club.name || "Unnamed club"}
              </h3>
              {club.ca_split_units && (
                <span className="font-body text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded bg-brand-yellow/20 text-brand-burgundy">
                  CA Split
                </span>
              )}
            </div>
            {org && (
              <Link
                href={`/admin-panel/organisations/${org.id}`}
                className="font-body text-sm text-brand-grey hover:text-brand-burgundy transition-colors"
              >
                {org.name}
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Contact */}
      {org && (org.email || org.phone || org.instagram || org.website || org.booking_platform_url) && (
        <Card title="Contact">
          {org.email && <Row label="Email">{org.email}</Row>}
          {org.phone && <Row label="Phone">{org.phone}</Row>}
          {org.instagram && <Row label="Instagram">@{org.instagram.replace(/^@/, "")}</Row>}
          {org.website && (
            <Row label="Website">
              <a href={org.website} target="_blank" rel="noreferrer" className="text-brand-burgundy underline underline-offset-2">
                {org.website.replace(/^https?:\/\//, "")}
              </a>
            </Row>
          )}
          {org.booking_platform_url && (
            <Row label="Booking">
              <a href={org.booking_platform_url} target="_blank" rel="noreferrer" className="text-brand-burgundy underline underline-offset-2">
                {org.booking_platform_url.replace(/^https?:\/\//, "")}
              </a>
            </Row>
          )}
        </Card>
      )}

      {/* Location */}
      {org && (org.address || place || org.neighbourhoods?.length || org.business_hours) && (
        <Card title="Location">
          {org.address && <Row label="Address">{org.address}</Row>}
          {place?.name && place.name !== org.address && <Row label="Place">{place.name}</Row>}
          {mapQuery && (
            <div className="p-3 sm:p-4">
              <iframe
                title={`Map — ${place?.name || club.name || "club"}`}
                src={`https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&z=15&output=embed`}
                className="w-full h-44 sm:h-52 rounded-xl border border-black/5"
                loading="lazy"
              />
            </div>
          )}
          {org.neighbourhoods?.length > 0 && <Row label="Area">{org.neighbourhoods.join(", ")}</Row>}
          {org.business_hours && <Row label="Hours">{org.business_hours}</Row>}
        </Card>
      )}

      {/* Courts */}
      {(courts?.length ?? 0) > 0 && (
        <Card title={`Courts (${courts!.length})`}>
          {courts!.map((c) => (
            <div key={c.id} className="px-4 sm:px-5 py-2.5 flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-brand-green/10 flex items-center justify-center shrink-0">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" strokeWidth="2" className="text-brand-green">
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="M12 5v14M3 12h18" />
                </svg>
              </div>
              <span className="font-body text-sm text-brand-navy">{c.name}</span>
            </div>
          ))}
        </Card>
      )}
      {org?.court_details && (
        <Card title="Court Details">
          <Row label="Notes">{org.court_details}</Row>
        </Card>
      )}

      {/* Commercial terms */}
      {org && (share || org.court_rate_standard_idr != null || org.booking_platforms?.length) && (
        <Card title="Commercial Terms">
          {org.court_rate_standard_idr != null && (
            <Row label="Court rate">{idr(org.court_rate_standard_idr)} /hr</Row>
          )}
          {org.booking_platforms?.length > 0 && (
            <Row label="Platforms">{org.booking_platforms.join(", ")}</Row>
          )}
          {share && (
            <Row label="Revenue share">
              {[share.tacit != null && `Tacit ${pct(share.tacit)}`, share.club != null && `Club ${pct(share.club)}`, share.third_party ? `3P ${pct(share.third_party)}` : null]
                .filter(Boolean).join(" · ")}
            </Row>
          )}
        </Card>
      )}

    </div>
  );
}
