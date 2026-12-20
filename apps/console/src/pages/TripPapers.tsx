import { Card } from "../components/ui";
import type { Trip } from "../lib/api";
import { dateTime } from "../lib/format";
import { invoiceRows, paperRows } from "../lib/papers";

export function PapersCard({ trip }: { trip: Trip }) {
  const rows = paperRows(trip.details);
  const invoices = invoiceRows(trip.details);
  if (!rows.length && !invoices.length) return null;
  return (
    <Card title="Load details">
      <dl className="grid grid-cols-2 gap-y-2 text-sm">
        {rows.map(([label, value], i) => (
          <div key={`${label}-${i}`} className="col-span-2 grid grid-cols-subgrid">
            <dt className="text-muted">{label}</dt>
            <dd className="min-w-0 break-words">{value}</dd>
          </div>
        ))}
      </dl>
      {invoices.length > 0 && (
        <div className="mt-4 border-t border-line pt-3">
          <p className="mb-2 text-xs font-medium text-muted uppercase">Invoices ({invoices.length})</p>
          <ul className="max-h-60 space-y-2 overflow-y-auto text-sm">
            {invoices.map((inv, i) => (
              <li key={i} className="break-words">
                <span className="font-medium">{inv.title}</span>
                {inv.parts && <span className="block text-xs text-muted">{inv.parts}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

export function ClosureNote({ trip }: { trip: Trip }) {
  const c = trip.closure;
  if (!c?.comment && !c?.ended_at) return null;
  return (
    <p className="rounded-xl border border-line bg-surface px-4 py-3 text-sm break-words">
      <span className="font-medium">Closing note: </span>
      {c.comment || "none"}
      {c.ended_at && <span className="block text-xs text-muted">Ended {dateTime(c.ended_at)}, as told by whoever closed it</span>}
    </p>
  );
}
