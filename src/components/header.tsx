import Link from "next/link";
import { myRole } from "@/lib/session";
import { RoleSwitch } from "./role-switch";

export async function Header() {
  const role = await myRole();
  return (
    <header className="bg-spine text-white">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-6 px-4 py-1.5 sm:px-6">
        <Link href="/library" className="inline-flex min-h-11 items-center font-bold underline-offset-4 hover:underline">Harrow & Pike Roofing</Link>
        <div className="flex flex-wrap items-center gap-x-6">
          {role === "manager" && <Link href="/admin" className="inline-flex min-h-11 items-center underline underline-offset-4">Admin</Link>}
          <RoleSwitch role={role} />
        </div>
      </div>
    </header>
  );
}
