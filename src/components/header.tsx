import Link from "next/link";
import { signOut } from "@/lib/auth-actions";
import { whoIsHere } from "@/lib/session";

const item = "inline-flex min-h-11 items-center underline underline-offset-4 hover:decoration-2";

export async function Header() {
  const company = (await whoIsHere())?.company;
  return (
    <header className="bg-spine text-white">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-6 px-4 py-1.5 sm:px-6">
        <Link href={company ? "/library" : "/"} className="inline-flex min-h-11 min-w-0 items-center font-bold break-words underline-offset-4 hover:underline">{company?.name ?? "Footnote"}</Link>
        {company && (
          <nav aria-label="Account" className="flex flex-wrap items-center gap-x-5">
            {company.manager && <Link href="/admin" className={item}>Unanswered</Link>}
            <Link href="/account" className={item}>{company.manager ? "Plan and people" : "Account"}</Link>
            <form action={signOut}><button className={item}>Sign out</button></form>
          </nav>
        )}
      </div>
    </header>
  );
}
