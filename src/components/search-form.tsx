/** The example only fits the sample documents. */
export function SearchForm({ question = "", example = false }: { question?: string; example?: boolean }) {
  return (
    <form action="/search" role="search" className="page p-5 sm:p-6">
      <label htmlFor="q" className="block text-xl font-bold">Ask the documents</label>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input id="q" name="q" type="search" required maxLength={300} defaultValue={question} placeholder={example ? "Can I start a job without a signed quote?" : undefined}
          className="min-h-12 min-w-0 flex-1 rounded border border-field bg-white px-3 placeholder:text-muted" />
        <button className="button min-h-12 px-6">Ask</button>
      </div>
    </form>
  );
}
