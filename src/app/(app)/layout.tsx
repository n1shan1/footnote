import { after } from "next/server";
import { Header } from "@/components/header";
import { syncAccount } from "@/lib/billing";
import { billingReady } from "@/lib/razorpay";
import { whoIsHere } from "@/lib/session";

/** The app itself. The landing page and the sign-in pages have their own headers. */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const company = (await whoIsHere())?.company;
  // A paid month is over, and no message from Razorpay said what happened. Ask, without making anyone wait.
  if (company?.renewalDue && billingReady()) after(() => syncAccount(company.id));
  return <><Header />{children}</>;
}
