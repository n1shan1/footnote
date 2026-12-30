import Link from "next/link";

/** The steps before the library: signing up, signing in, starting or joining a company. */
export default function DoorLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="bg-spine text-white">
        <div className="mx-auto flex w-full max-w-6xl px-4 py-1.5 sm:px-6">
          <Link href="/" className="inline-flex min-h-11 items-center font-bold underline-offset-4 hover:underline">Footnote</Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-md flex-1 px-4 py-10 sm:py-16">
        <div className="page p-6 sm:p-8">{children}</div>
      </main>
    </>
  );
}
