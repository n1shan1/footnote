import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-16 sm:px-6">
      <h1 className="text-3xl font-bold">There&rsquo;s no document at this address</h1>
      <p className="mt-3">It may have been deleted, or it belongs to someone else.</p>
      <Link href="/library" className="button mt-6">See all documents</Link>
    </main>
  );
}
