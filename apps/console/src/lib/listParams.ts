import { useSearchParams } from "react-router";

/** List state in the URL, so a view can be bookmarked and survives Back. Any change but the page itself goes to page 1. */
export function useListParams() {
  const [params, setParams] = useSearchParams();
  const set = (next: Record<string, string | number>) => {
    const merged = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) {
      if (v === "" || v === 1) merged.delete(k);
      else merged.set(k, String(v));
    }
    if (!("page" in next)) merged.delete("page");
    setParams(merged, { replace: true });
  };
  return { get: (k: string, otherwise = "") => params.get(k) ?? otherwise, page: Number(params.get("page") ?? 1) || 1, set };
}
