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
  title: { default: "Document chat: answers from your own documents, with the source", template: "%s | Harrow & Pike staff documents" },
  description: "Staff ask in plain words and get an answer with the exact paragraph it came from. If your documents don’t say, it says so. Try it without signing up.",
};
export const viewport: Viewport = { themeColor: "#dde6df" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={atkinson.variable}>
      <body className="flex min-h-svh flex-col font-sans text-[1.0625rem] antialiased">
        {children}
        <footer className="mx-auto w-full max-w-6xl px-4 py-8 text-sm text-muted sm:px-6">
          <p><strong className="font-semibold text-ink">Concept project.</strong> Harrow & Pike Roofing and its documents are invented. Your uploads and questions are private to you and deleted within 25 hours. To write an answer, the app may send your question and the closest passages to an AI provider, Anthropic. Don&rsquo;t upload anything confidential.</p>
        </footer>
      </body>
    </html>
  );
}
