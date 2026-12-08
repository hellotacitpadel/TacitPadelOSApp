import { NextResponse } from "next/server";
import dns from "dns/promises";

// Resolves a domain's MX records to guess the right webmail URL.
// Used by the "Open Mail App" button on the email confirmation screen.
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const domain = (searchParams.get("domain") ?? "").toLowerCase().trim();

  if (!domain || !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain)) {
    return NextResponse.json({ url: null }, { status: 400 });
  }

  let url = `https://mail.${domain}`;

  try {
    const records = await dns.resolveMx(domain);
    const exchanges = records
      .map((r) => r.exchange.toLowerCase())
      .join(" ");

    if (exchanges.includes("google"))
      url = `https://mail.google.com/a/${domain}`;
    else if (exchanges.includes("outlook") || exchanges.includes("protection"))
      url = "https://outlook.office.com";
    else if (exchanges.includes("zoho")) url = "https://mail.zoho.com";
    else if (exchanges.includes("proton")) url = "https://mail.proton.me";
    else if (exchanges.includes("yandex")) url = "https://mail.yandex.com";
  } catch {
    // MX lookup failed — keep mail.{domain} fallback
  }

  return NextResponse.json({ url });
}
