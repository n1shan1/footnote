import { fromHex } from "@/lib/bytes";
import { session, whoIsHere } from "@/lib/session";

const TYPES: Record<string, string> = {
  pdf: "application/pdf", md: "text/plain; charset=utf-8",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

/** The original file. Row-level security decides who can open it. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!(await whoIsHere())?.company) return Response.redirect(new URL(`/sign-in?next=${encodeURIComponent(`/documents/${id}`)}`, request.url));
  const { data } = /^[0-9a-f-]{36}$/.test(id)
    ? await (await session()).from("document").select("filename, kind, document_file(bytes)").eq("id", id).maybeSingle().throwOnError()
    : { data: null };
  if (!data?.document_file) return new Response("There's no file at this address.", { status: 404 });
  return new Response(fromHex(data.document_file.bytes), {
    headers: {
      "Content-Type": TYPES[data.kind],
      // Word files can't be shown in a browser, so they download.
      "Content-Disposition": `${data.kind === "docx" ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(data.filename).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16)}`)}`,
      "Cache-Control": "private, no-store",
    },
  });
}
