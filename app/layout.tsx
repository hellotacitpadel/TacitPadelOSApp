import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Tacit Padel OS",
  description: "Player booking, coach operations, payments, and academy management.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="font-body antialiased">{children}</body>
    </html>
  );
}
