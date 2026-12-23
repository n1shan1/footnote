import { Header } from "@/components/header";

/** The app itself. The landing page has its own header. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <><Header />{children}</>;
}
