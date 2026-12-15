import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Search, X } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";

import { Button, Card, cx, EmptyState, ErrorNote, Field, Input, Pager, Reveal, rowIn, SkeletonRows } from "../../components/ui";
import { api, unwrap } from "../../lib/api";
import { dateTime } from "../../lib/format";

const PAGE_SIZE = 25;
const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);

export function AdminTenants() {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const page = Number(params.get("page") ?? 1) || 1;
  const [text, setText] = useState(q);
  const [adding, setAdding] = useState(false);
  const nav = useNavigate();

  useEffect(() => {
    const id = setTimeout(() => {
      if (text.trim() === q) return;
      setParams(text.trim() ? { q: text.trim() } : {}, { replace: true });
    }, 300);
    return () => clearTimeout(id);
  }, [text, q, setParams]);

  const tenants = useQuery({
    queryKey: ["admin", "tenants", { q, page }],
    queryFn: () => unwrap(api.GET("/api/v1/tenants", { params: { query: { q: q || undefined, page, page_size: PAGE_SIZE } } })),
    placeholderData: keepPreviousData,
  });
  const rows = tenants.data?.items ?? [];

  return (
    <div className="stagger space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-xl font-bold">Tenants</h1>
        <Button onClick={() => setAdding((a) => !a)} tone={adding ? "ghost" : "primary"}>
          {adding ? <X className="size-4" /> : <Plus className="size-4" />}
          {adding ? "Cancel" : "New tenant"}
        </Button>
      </div>
      <Reveal open={adding}>
        <NewTenant onDone={(id) => nav(`/admin/tenants/${id}`)} />
      </Reveal>
      <Card>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
          <Input className="pl-9" placeholder="Name or slug" value={text} onChange={(e) => setText(e.target.value)} aria-label="Search tenants" />
        </div>
        <div className="mt-4">
          <ErrorNote error={tenants.error} />
          {tenants.isPending ? (
            <SkeletonRows />
          ) : rows.length === 0 ? (
            <EmptyState animation="radar" title="No tenants match" hint="Try another name or slug." />
          ) : (
            <ul className={cx("divide-y divide-line", tenants.isPlaceholderData && "opacity-60")}>
              {rows.map((t, i) => (
                <li key={t.id} style={rowIn(i)} className="row-in">
                  <Link to={`/admin/tenants/${t.id}`} className="flex items-center gap-3 rounded-lg py-3 transition-colors hover:bg-surface sm:px-2">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{t.name}</span>
                      <span className="block truncate text-xs text-muted">
                        {t.slug} · #{t.id} · since {dateTime(t.created_at)}
                      </span>
                    </span>
                    <span className="hidden text-xs text-muted sm:block">
                      {t.rate_limit_per_min === 0 ? "no rate limit" : t.rate_limit_per_min ? `${t.rate_limit_per_min}/min` : "default limit"}
                    </span>
                    <ActiveBadge active={t.is_active} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {tenants.data && <Pager page={page} pageSize={PAGE_SIZE} total={tenants.data.total} onPage={(p) => setParams({ ...(q ? { q } : {}), page: String(p) })} />}
        </div>
      </Card>
    </div>
  );
}

export function ActiveBadge({ active }: { active: boolean }) {
  return (
    <span
      className={cx(
        "rounded-full px-2 py-0.5 text-xs font-semibold",
        active ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" : "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300",
      )}
    >
      {active ? "active" : "off"}
    </span>
  );
}

function NewTenant({ onDone }: { onDone: (id: number) => void }) {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [limit, setLimit] = useState("");
  const create = useMutation({
    mutationFn: () =>
      unwrap(api.POST("/api/v1/tenants", { body: { name: name.trim(), slug, rate_limit_per_min: limit === "" ? null : Number(limit) } })),
    onSuccess: (t) => {
      void qc.invalidateQueries({ queryKey: ["admin", "tenants"] });
      onDone(t.id);
    },
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    create.mutate();
  };
  return (
    <form onSubmit={submit}>
      <Card title="New tenant">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Name">
            <Input
              required
              maxLength={160}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (!slugTouched) setSlug(slugify(e.target.value));
              }}
              autoFocus
            />
          </Field>
          <Field label="Slug" hint="a-z, 0-9 and dashes; cannot change later">
            <Input
              required
              pattern="[a-z0-9\-]{3,60}"
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value);
              }}
            />
          </Field>
          <Field label="Rate limit / min" hint="Empty = platform default, 0 = unlimited">
            <Input type="number" min={0} value={limit} onChange={(e) => setLimit(e.target.value)} />
          </Field>
        </div>
        <div className="mt-4 flex items-center justify-end gap-3">
          <ErrorNote error={create.error} />
          <Button type="submit" disabled={create.isPending}>
            {create.isPending ? "Creating…" : "Create tenant"}
          </Button>
        </div>
      </Card>
    </form>
  );
}
