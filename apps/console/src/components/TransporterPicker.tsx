import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { useEffect, useState } from "react";

import { api, unwrap } from "../lib/api";
import { Input } from "./ui";

export type Picked = { id: number; name: string } | null;
const SHOWN = 8;

/** Search-as-you-type over the company's transporters: the server filters, so the list never has to be loaded whole. */
export function TransporterPicker({ value, onChange }: { value: Picked; onChange: (next: Picked) => void }) {
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setQ(text.trim()), 250);
    return () => clearTimeout(id);
  }, [text]);
  const found = useQuery({
    queryKey: ["transporters", "pick", q],
    queryFn: () => unwrap(api.GET("/api/v1/transporters", { params: { query: { q: q || undefined, status: "active", page: 1, page_size: SHOWN } } })),
    enabled: open,
    staleTime: 30_000,
  });

  if (value) {
    return (
      <div className="flex min-h-10 items-center gap-2 rounded-lg border border-line bg-panel px-3 text-sm">
        <span className="min-w-0 flex-1 truncate">{value.name}</span>
        <button type="button" className="rounded p-1 text-muted hover:bg-surface hover:text-ink" aria-label="Remove transporter" onClick={() => onChange(null)}>
          <X className="size-4" />
        </button>
      </div>
    );
  }
  const items = found.data?.items ?? [];
  return (
    <div className="relative" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <Input
        role="combobox"
        aria-expanded={open}
        aria-controls="transporter-options"
        placeholder="Search by name or number"
        value={text}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
        }}
      />
      {open && (
        <ul id="transporter-options" role="listbox" className="absolute z-20 mt-1 max-h-60 w-full overflow-auto rounded-lg border border-line bg-panel py-1 text-sm shadow-lift">
          {items.map((t) => (
            <li key={t.id} role="option" aria-selected={false}>
              <button
                type="button"
                className="flex w-full items-baseline justify-between gap-3 px-3 py-2 text-left hover:bg-surface"
                onClick={() => {
                  onChange({ id: t.id, name: t.name });
                  setText("");
                  setOpen(false);
                }}
              >
                <span className="truncate font-medium">{t.name}</span>
                <span className="shrink-0 text-xs text-muted">{t.number}</span>
              </button>
            </li>
          ))}
          {items.length === 0 && (
            <li className="px-3 py-2 text-muted">{found.isPending ? "Searching…" : found.isError ? "Could not load transporters" : "No transporter matches. Add one on the Transporters page."}</li>
          )}
          {found.data && found.data.total > items.length && <li className="px-3 py-1.5 text-xs text-muted">Type more to narrow {found.data.total} matches.</li>}
        </ul>
      )}
    </div>
  );
}
