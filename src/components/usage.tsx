import { formatNumber } from "@/lib/plans";

/** How much of a limit is used. */
export function Usage({ label, used, limit }: { label: string; used: number; limit: number }) {
  const full = used >= limit;
  return (
    <div>
      <p className="flex justify-between gap-3 text-sm"><span>{label}</span><span className={full ? "font-semibold text-alarm" : "text-muted"}>{formatNumber(used)} of {formatNumber(limit)}</span></p>
      <div aria-hidden="true" className="mt-1 h-2 overflow-hidden rounded-sm bg-rule"><div className={`h-full ${full ? "bg-alarm" : "bg-spine"}`} style={{ width: `${Math.min(100, (used / limit) * 100)}%` }} /></div>
    </div>
  );
}
