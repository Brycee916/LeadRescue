import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/plus-jakarta-sans";
import "./globals.css";

export const metadata: Metadata = {
  title: "LeadRescue — Missed-Call Lead Capture & Consent-Aware Follow-Up for Plumbers",
  description:
    "Capture missed plumbing calls, verify affirmative SMS consent, follow up professionally, and organize every lead in one simple shared inbox.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-background font-sans text-foreground">
        {children}
      </body>
    </html>
  );
}
