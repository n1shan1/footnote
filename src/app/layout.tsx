import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { dataUse } from "@/lib/data-use";
import "./globals.css";

// Made by the Braille Institute to keep similar letters easy to tell apart, which suits people reading manuals.
const atkinson = localFont({
  src: [
    { path: "../fonts/AtkinsonHyperlegibleNext_400Regular.ttf", weight: "400" },
    { path: "../fonts/AtkinsonHyperlegibleNext_600SemiBold.ttf", weight: "600" },
    { path: "../fonts/AtkinsonHyperlegibleNext_700Bold.ttf", weight: "700" },
  ],
  variable: "--font-atkinson",
});

export const metadata: Metadata = {
  title: { default: "Footnote: answers from your own documents, with the source", template: "%s | Footnote" },
  description: "Staff ask in plain words and get an answer with the exact paragraph it came from. If your documents don’t say, it says so. Start free.",
};
export const viewport: Viewport = { themeColor: "#dde6df" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={atkinson.variable} data-scroll-behavior="smooth">
      <body className="flex min-h-svh flex-col font-sans text-[1.0625rem] antialiased">
        {children}
        <footer className="mx-auto w-full max-w-6xl px-4 py-8 text-sm text-muted sm:px-6">
          <p>Only people you invite can see your documents and questions. They stay until you delete them. {dataUse()} Don&rsquo;t upload anything personal or confidential. The sample company, Harrow & Pike Roofing, is invented.</p>
        </footer>
      </body>
    </html>
  );
}
