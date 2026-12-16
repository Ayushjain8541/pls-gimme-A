import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import "./folio.css";
import "./practice.css";
import "./stationery.css";
import "katex/dist/katex.min.css";
import { AppShell } from "@/components/AppShell";
import { settle } from "@/components/folio/timing";

const sans = localFont({
  src: "./fonts/dm-sans.woff2",
  variable: "--sans",
  weight: "100 1000",
});
const serif = localFont({
  src: "./fonts/source-serif-4.woff2",
  variable: "--serif",
  weight: "200 900",
});
const ink = localFont({
  src: "./fonts/caveat.woff2",
  variable: "--ink-font",
  weight: "400 700",
});
const mono = localFont({ src: "./fonts/plex.woff2", variable: "--plex" });

export const metadata: Metadata = {
  title: "GimmeA · Past papers",
  description:
    "Practise past papers one question at a time. Your work stays on this computer.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      style={
        {
          "--folio-duration": `${settle.duration}s`,
          "--folio-ease": `cubic-bezier(${settle.ease.join(", ")})`,
        } as React.CSSProperties
      }
      className={`${sans.variable} ${serif.variable} ${ink.variable} ${mono.variable}`}
    >
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
