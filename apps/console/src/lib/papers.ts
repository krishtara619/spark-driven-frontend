import type { TripPapers } from "./api";

type Party = { name?: string | null; code?: string | null; number?: string | null; email?: string | null } | null | undefined;

const party = (p: Party) => [p?.name, p?.code, p?.number, p?.email].filter(Boolean).join(" · ");
const amount = (n: number | null | undefined) => (n == null ? "" : new Intl.NumberFormat("en-IN", { maximumFractionDigits: 3 }).format(n));

/** "unloading_pincode" and "soNumber" as a person would write them. */
export const fieldName = (key: string): string => {
  const words = key.replace(/([a-z\d])([A-Z])/g, "$1 $2").replace(/[_\s]+/g, " ").trim().toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/** The trip's paperwork as [label, value], only what was filled in. */
export function paperRows(d: TripPapers | null | undefined): [string, string][] {
  if (!d) return [];
  const rows: [string, string][] = [
    ["Driver name", d.driver_name ?? ""],
    ["LR number", d.lr_number ?? ""],
    ["Trip type", d.trip_type ?? ""],
    ["Round trip", d.is_round_trip == null ? "" : d.is_round_trip ? "Yes" : "No"],
    ["Consignor", party(d.consignor)],
    ["Consignee", party(d.consignee)],
    ["Transporter", party(d.transporter)],
    ["Bill to", party(d.bill_to)],
    ["Gross weight", amount(d.gross_weight)],
    ["Net weight", amount(d.net_weight)],
    ["Freight value", d.freight_value == null ? "" : `${d.currency ?? ""} ${amount(d.freight_value)}`.trim()],
    ...Object.entries(d.custom ?? {}).map(([k, v]): [string, string] => [fieldName(k), v ?? ""]),
  ];
  return rows.filter(([, v]) => v !== "");
}

const INVOICE_PARTS = [
  ["SO", "so_number"],
  ["PO", "po_number"],
  ["E-way bill", "eway_bill_no"],
] as const;

export const invoiceRows = (d: TripPapers | null | undefined): { title: string; parts: string }[] =>
  (d?.invoices ?? []).map((i) => ({
    title: i.invoice_number || "No invoice number",
    parts: [...INVOICE_PARTS.flatMap(([label, key]) => (i[key] ? [`${label} ${i[key]}`] : [])), ...(i.value == null ? [] : [amount(i.value)])].join(" · "),
  }));

export type PaperForm = { driver_name: string; lr_number: string; consignee: string; invoice_number: string };

/** What the New trip form sends; nothing typed sends nothing. */
export function papersBody(f: PaperForm): TripPapers | null {
  const v = (s: string) => s.trim();
  const body: TripPapers = {
    ...(v(f.driver_name) && { driver_name: v(f.driver_name) }),
    ...(v(f.lr_number) && { lr_number: v(f.lr_number) }),
    ...(v(f.consignee) && { consignee: { name: v(f.consignee) } }),
    ...(v(f.invoice_number) && { invoices: [{ invoice_number: v(f.invoice_number) }] }),
  };
  return Object.keys(body).length ? body : null;
}
