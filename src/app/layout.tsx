import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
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
  title: { default: "Harrow & Pike staff documents", template: "%s | Harrow & Pike staff documents" },
  description: "Company policies and manuals in one place, with every paragraph traced to its page and section.",
};
export const viewport: Viewport = { themeColor: "#dde6df" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={atkinson.variable}>
      <body className="flex min-h-svh flex-col font-sans text-[1.0625rem] antialiased">
        {children}
        <footer className="mx-auto w-full max-w-6xl px-4 py-8 text-sm text-muted sm:px-6">
          <p><strong className="font-semibold text-ink">Concept project.</strong> Harrow & Pike Roofing and its documents are invented. Files you upload are private to you and deleted after a day.</p>
        </footer>
      </body>
    </html>
  );
}
