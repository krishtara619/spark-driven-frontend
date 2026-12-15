import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { useSearchParams } from "react-router";

import { Button, Card, ConfirmButton, cx, ErrorNote, Field, Input, Pager, SuccessNote } from "../../components/ui";
import { api, type Release, unwrap } from "../../lib/api";
import { dateTime } from "../../lib/format";
import { APK_TYPE, fileProblem, MAX_APK_MB, megabytes, releaseError } from "../../lib/releases";

const PAGE_SIZE = 20;

export function AdminApp() {
  const [params, setParams] = useSearchParams();
  const page = Number(params.get("page") ?? 1) || 1;
  const qc = useQueryClient();
  const [pickerKey, setPickerKey] = useState(0);
  const [file, setFile] = useState<File | null>(null);
  const [notes, setNotes] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  const rows = useQuery({
    queryKey: ["admin", "releases", page],
    queryFn: () => unwrap(api.GET("/api/v1/app/releases", { params: { query: { page, page_size: PAGE_SIZE } } })),
    placeholderData: keepPreviousData,
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin", "releases"] });

  const publish = useMutation({
    mutationFn: (apk: File) =>
      unwrap(
        api.POST("/api/v1/app/releases", {
          params: { query: { notes: notes.trim() || undefined } },
          body: apk as unknown as string,
          bodySerializer: (body) => body as unknown as Blob,
          headers: { "Content-Type": APK_TYPE },
        }),
      ),
    onSuccess: () => {
      setFile(null);
      setNotes("");
      setPickerKey((k) => k + 1);
      return refresh();
    },
  });
  const withdraw = useMutation({
    mutationFn: (id: number) => unwrap(api.DELETE("/api/v1/app/releases/{release_id}", { params: { path: { release_id: id } } })),
    onSuccess: refresh,
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const wrong = fileProblem(file);
    setProblem(wrong);
    if (!wrong && file) publish.mutate(file);
  };

  return (
    <div className="stagger space-y-4">
      <h1 className="text-xl font-bold">Driver app</h1>
      <Card title="Publish an update">
        <form onSubmit={submit} className="space-y-3">
          <p className="text-sm text-muted">
            Drivers see “Update” the next time they open the app. The version is read from the file. Build it with the same signing key and a higher
            build number than the last one, or phones will refuse it.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="App file (.apk)" hint={`Up to ${MAX_APK_MB} MB`}>
              <Input
                key={pickerKey}
                type="file"
                accept=".apk,application/vnd.android.package-archive"
                className="file:mr-3 file:rounded-md file:border-0 file:bg-brand/10 file:px-3 file:py-1 file:text-sm file:font-medium file:text-brand"
                onChange={(e) => {
                  setFile(e.target.files?.[0] ?? null);
                  setProblem(null);
                  publish.reset();
                }}
              />
            </Field>
            <Field label="What is new (optional)" hint="Shown to the driver in the update box">
              <Input value={notes} maxLength={300} onChange={(e) => setNotes(e.target.value)} placeholder="Fixes and improvements" />
            </Field>
          </div>
          <ErrorNote error={problem ? new Error(problem) : releaseError(publish.error)} />
          {publish.isSuccess && (
            <SuccessNote>
              Version {publish.data.version_name} (build {publish.data.version_code}) is published.
            </SuccessNote>
          )}
          <Button type="submit" disabled={publish.isPending}>
            {publish.isPending ? "Uploading…" : "Publish"}
          </Button>
        </form>
      </Card>

      <Card title="Releases">
        <ErrorNote error={rows.error ?? releaseError(withdraw.error)} />
        <div className="overflow-x-auto">
          <table className={cx("w-full min-w-2xl text-sm", rows.isPlaceholderData && "opacity-60")}>
            <thead className="text-left text-xs text-muted uppercase">
              <tr className="border-b border-line">
                <th className="py-2 pr-3 font-medium">Version</th>
                <th className="py-2 pr-3 font-medium">Build</th>
                <th className="py-2 pr-3 font-medium">Size</th>
                <th className="py-2 pr-3 font-medium">Published</th>
                <th className="py-2 pr-3 font-medium">Notes</th>
                <th className="py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.data?.items.map((r: Release) => (
                <tr key={r.id} className="border-b border-line align-top last:border-0">
                  <td className="py-2 pr-3 font-medium whitespace-nowrap">
                    {r.version_name}
                    {r.package.endsWith(".debug") && <span className="ml-2 rounded bg-surface px-1.5 py-0.5 text-xs font-normal text-muted">debug</span>}
                  </td>
                  <td className="py-2 pr-3">{r.version_code}</td>
                  <td className="py-2 pr-3 whitespace-nowrap">{megabytes(r.size_bytes)}</td>
                  <td className="py-2 pr-3 whitespace-nowrap">
                    {dateTime(r.created_at)}
                    <span className="block text-xs text-muted">{r.published_by}</span>
                  </td>
                  <td className="max-w-xs py-2 pr-3 break-words text-muted">{r.notes ?? "–"}</td>
                  <td className="py-2 whitespace-nowrap">
                    {r.withdrawn_at ? (
                      <span className="text-muted">Withdrawn {dateTime(r.withdrawn_at)}</span>
                    ) : (
                      <ConfirmButton label="Withdraw" confirm="Stop offering it?" pending={withdraw.isPending} onConfirm={() => withdraw.mutate(r.id)} />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.data?.items.length === 0 && <p className="py-8 text-center text-sm text-muted">No update has been published yet.</p>}
        </div>
        {rows.data && <Pager page={page} pageSize={PAGE_SIZE} total={rows.data.total} onPage={(p) => setParams({ page: String(p) }, { replace: true })} />}
      </Card>
    </div>
  );
}
