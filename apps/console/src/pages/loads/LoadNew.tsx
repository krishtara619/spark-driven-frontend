import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, LocateFixed, Map as MapIcon, X } from "lucide-react";
import { type FormEvent, lazy, Suspense, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";

import { TransporterPicker } from "../../components/TransporterPicker";
import { Button, Card, ErrorNote, Field, Input, MobileInput, Reveal, Segmented, Select, Skeleton, Switch } from "../../components/ui";
import { api, type StateName, unwrap } from "../../lib/api";
import { cleanNumber, km, parseLatLon } from "../../lib/drivers";
import { loadError, loadPlaceBody, type LoadPlace, localInput, NO_PLACE, stateOfPincode, STATES, toIso } from "../../lib/loads";

const DriverMap = lazy(() => import("../../components/DriverMap"));
const HOUR = 3_600_000;
const BASIS = [
  { value: "per_ton", label: "Per ton" },
  { value: "full_truck", label: "Full vehicle" },
];
type Suggestion = { id: number; name: string; why: string };

const start = () => ({
  material: "",
  weight_t: "",
  vehicle_type: "",
  vehicles: "1",
  loading_at: localInput(new Date(Date.now() + 24 * HOUR)),
  quote_by: localInput(new Date(Date.now() + 3 * HOUR)),
  note: "",
  contact_name: "",
  contact_number: "",
  external_ref: "",
});

export function LoadNew() {
  const [f, setF] = useState(start);
  const [basis, setBasis] = useState("per_ton");
  const [from, setFrom] = useState(NO_PLACE);
  const [to, setTo] = useState(NO_PLACE);
  const [openToAll, setOpenToAll] = useState(false);
  const [left, setLeft] = useState<ReadonlySet<number>>(new Set());      // suggested, but unticked
  const [added, setAdded] = useState<{ id: number; name: string }[]>([]);
  const [missing, setMissing] = useState<string | null>(null);
  const suggestions = useSuggestions(from.at, to.at);
  const qc = useQueryClient();
  const nav = useNavigate();
  const on = (k: keyof ReturnType<typeof start>) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));

  const asked = [...new Set([...suggestions.items.filter((s) => !left.has(s.id)), ...added].map((t) => t.id))];
  const create = useMutation({
    mutationFn: (ends: { origin: NonNullable<ReturnType<typeof loadPlaceBody>>; destination: NonNullable<ReturnType<typeof loadPlaceBody>> }) =>
      unwrap(
        api.POST("/api/v1/loads", {
          body: {
            ...ends,
            material: f.material.trim(),
            weight_t: Number(f.weight_t),
            vehicle_type: f.vehicle_type.trim() || null,
            vehicles: Number(f.vehicles),
            loading_at: toIso(f.loading_at),
            basis: basis as "per_ton" | "full_truck",
            quote_by: toIso(f.quote_by),
            note: f.note.trim() || null,
            contact: f.contact_number.trim() ? { number: cleanNumber(f.contact_number), name: f.contact_name.trim() || null } : null,
            external_ref: f.external_ref.trim() || null,
            open_to_all: openToAll,
            transporter_ids: asked,
          },
        }),
      ),
    onSuccess: (load) => {
      void qc.invalidateQueries({ queryKey: ["loads"] });
      nav(`/loads/${load.id}`, { replace: true });
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const origin = loadPlaceBody(from);
    const destination = loadPlaceBody(to);
    if (!origin || !destination) return setMissing(`Set the ${origin ? "unloading" : "loading"} place on the map, or paste its coordinates.`);
    if (asked.length === 0 && !openToAll) return setMissing("Choose at least one transporter, or open the load to all of them.");
    setMissing(null);
    create.mutate({ origin, destination });
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link to="/loads" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="size-4" />
        Loads
      </Link>
      <h1 className="text-xl font-bold">New load</h1>
      <form onSubmit={submit} className="space-y-4">
        <PlaceCard title="1. Loading place" example="Karnal" place={from} onChange={setFrom} />
        <PlaceCard title="2. Unloading place" example="Mundra" place={to} onChange={setTo} />

        <Card title="3. What and when">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Material">
              <Input required maxLength={80} placeholder="Rice" value={f.material} onChange={on("material")} />
            </Field>
            <Field label="Weight in one vehicle (tons)">
              <Input required type="number" inputMode="decimal" step="any" min={0.01} max={1000} value={f.weight_t} onChange={on("weight_t")} />
            </Field>
            <Field label="Number of vehicles">
              <Input required type="number" inputMode="numeric" min={1} max={20} value={f.vehicles} onChange={on("vehicles")} />
            </Field>
            <Field label="Vehicle type" hint="Optional">
              <Input maxLength={60} placeholder="22 wheel trailer" value={f.vehicle_type} onChange={on("vehicle_type")} />
            </Field>
            <Field label="Loading time">
              <Input required type="datetime-local" value={f.loading_at} onChange={on("loading_at")} />
            </Field>
            <Field label="Last time to give a rate">
              <Input required type="datetime-local" max={f.loading_at} value={f.quote_by} onChange={on("quote_by")} />
            </Field>
            <div className="space-y-1">
              <span className="block text-sm font-medium">Rate is asked</span>
              <div className="flex">
                <Segmented label="Rate is asked" value={basis} options={BASIS} onChange={setBasis} />
              </div>
            </div>
            <Field label="Your reference" hint="Optional: order or invoice number">
              <Input maxLength={80} value={f.external_ref} onChange={on("external_ref")} />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Note for transporters" hint="Optional. Every transporter you ask reads it.">
                <Input maxLength={300} value={f.note} onChange={on("note")} />
              </Field>
            </div>
            <Field label="Contact at loading" hint="Only the transporter you confirm sees it">
              <Input maxLength={80} placeholder="Name" value={f.contact_name} onChange={on("contact_name")} />
            </Field>
            <Field label="Contact mobile" hint="Optional">
              <MobileInput value={f.contact_number} required={!!f.contact_name.trim()} onChange={on("contact_number")} />
            </Field>
          </div>
        </Card>

        <Card title={`4. Whom to ask (${asked.length})`}>
          <div className="space-y-3">
            {!from.at && <p className="text-sm text-muted">Set the loading place first: transporters with a free truck nearby are suggested here.</p>}
            {from.at && suggestions.loading && <Skeleton className="h-10 w-full" />}
            {from.at && !suggestions.loading && suggestions.items.length === 0 && (
              <p className="text-sm text-muted">No free truck nearby and nobody has run this route yet. Add transporters yourself.</p>
            )}
            <ErrorNote error={loadError(suggestions.error)} />
            <ul className="divide-y divide-line">
              {suggestions.items.map((s) => (
                <li key={s.id}>
                  <label className="flex min-h-12 cursor-pointer items-center gap-3 py-2">
                    <input
                      type="checkbox"
                      className="size-5 shrink-0 accent-brand"
                      checked={!left.has(s.id)}
                      onChange={() => setLeft((was) => new Set(was.has(s.id) ? [...was].filter((i) => i !== s.id) : [...was, s.id]))}
                    />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{s.name}</span>
                      <span className="block text-xs text-muted">{s.why}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            {added.length > 0 && (
              <ul className="flex flex-wrap gap-2">
                {added.map((t) => (
                  <li key={t.id} className="flex items-center gap-1 rounded-full border border-line bg-surface py-1 pr-1 pl-3 text-sm">
                    {t.name}
                    <button type="button" aria-label={`Remove ${t.name}`} className="rounded-full p-1 text-muted hover:text-ink" onClick={() => setAdded((a) => a.filter((x) => x.id !== t.id))}>
                      <X className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <TransporterPicker value={null} onChange={(t) => t && setAdded((a) => (a.some((x) => x.id === t.id) ? a : [...a, t]))} />
            <Switch on={openToAll} onChange={setOpenToAll} label="Open to all my transporters: anyone of them may find it and give a rate" />
          </div>
        </Card>

        <p className="text-xs text-muted">
          Transporters see the area, pincode, distance, material, weight and loading time. The address and contact go only to the one you confirm. Nobody sees another's rate.
        </p>
        <ErrorNote error={missing ? new Error(missing) : loadError(create.error)} />
        <div className="flex justify-end gap-2">
          <Link to="/loads">
            <Button type="button" tone="ghost">Cancel</Button>
          </Link>
          <Button type="submit" disabled={create.isPending}>{create.isPending ? "Sending…" : "Ask for rates"}</Button>
        </div>
      </form>
    </div>
  );
}

type At = LoadPlace["at"];

/** Asked again only when a place has stood still for a moment: coordinates are typed digit by digit. */
function useSuggestions(from: At, to: At) {
  const [at, setAt] = useState<{ from: At; to: At }>({ from, to });
  useEffect(() => {
    const id = setTimeout(() => setAt({ from, to }), 600);
    return () => clearTimeout(id);
  }, [from, to]);
  const found = useQuery({
    queryKey: ["load-suggestions", at],
    enabled: at.from !== null,
    queryFn: () =>
      unwrap(api.GET("/api/v1/loads/suggestions", { params: { query: { lat: at.from!.lat, lon: at.from!.lon, to_lat: at.to?.lat, to_lon: at.to?.lon } } })),
  });
  const items: Suggestion[] = (from ? (found.data?.items ?? []) : []).map((s) => ({
    id: s.id,
    name: s.name,
    why: [
      s.truck_km != null && `${s.free_trucks} free ${s.free_trucks === 1 ? "truck" : "trucks"}, nearest ${km(s.truck_km)} away`,
      s.going_to?.length && `wants to go to ${s.going_to.join(", ")}`,
      s.trips > 0 && `ran this route ${s.trips} ${s.trips === 1 ? "time" : "times"}`,
    ].filter(Boolean).join(" · "),
  }));
  return { items, loading: found.isLoading, error: found.error };
}

function PlaceCard({ title, example, place, onChange }: { title: string; example: string; place: LoadPlace; onChange: (p: LoadPlace) => void }) {
  const [map, setMap] = useState(false);
  const [coords, setCoords] = useState("");
  const [locating, setLocating] = useState<"busy" | "refused" | "unsupported" | null>(null);
  const useMine = () => {
    if (!("geolocation" in navigator)) return setLocating("unsupported");
    setLocating("busy");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const at = { lat: Number(p.coords.latitude.toFixed(5)), lon: Number(p.coords.longitude.toFixed(5)) };
        setLocating(null);
        setCoords(`${at.lat}, ${at.lon}`);
        onChange({ ...place, at });
      },
      () => setLocating("refused"),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    );
  };
  const change = (patch: Partial<LoadPlace>) => onChange({ ...place, ...patch });
  const pincode = (pin: string) => change({ pincode: pin, state: stateOfPincode(pin.trim()) ?? place.state });
  return (
    <Card title={title}>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Area or city">
          <Input required maxLength={80} placeholder={example} value={place.area} onChange={(e) => change({ area: e.target.value })} />
        </Field>
        <Field label="Pincode">
          <Input maxLength={10} inputMode="numeric" pattern="[A-Za-z0-9][A-Za-z0-9 \-]{2,9}" value={place.pincode} onChange={(e) => pincode(e.target.value)} />
        </Field>
        <Field label="State">
          <Select required value={place.state} onChange={(e) => change({ state: e.target.value as StateName | "" })}>
            <option value="">Choose</option>
            {STATES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
        </Field>
        <div className="sm:col-span-3">
          <Field label="Full address" hint="Optional. Hidden until you confirm a transporter.">
            <Input maxLength={300} value={place.address} onChange={(e) => change({ address: e.target.value })} />
          </Field>
        </div>
        <div className="space-y-1 sm:col-span-3">
          <span className="block text-sm font-medium">Position</span>
          <div className="flex flex-wrap gap-2">
            <div className="min-w-40 flex-1">
              <Input
                aria-label={`${title}: coordinates`}
                placeholder="Paste 29.68, 76.99"
                value={coords}
                aria-invalid={coords !== "" && !place.at}
                onChange={(e) => {
                  setCoords(e.target.value);
                  setLocating(null);
                  change({ at: parseLatLon(e.target.value) });
                }}
              />
            </div>
            <Button type="button" tone="ghost" className="shrink-0" disabled={locating === "busy"} onClick={useMine}>
              <LocateFixed className="size-4" />
              {locating === "busy" ? "Finding you…" : "My location"}
            </Button>
            <Button type="button" tone="ghost" className="shrink-0" aria-expanded={map} onClick={() => setMap((m) => !m)}>
              <MapIcon className="size-4" />
              {map ? "Hide map" : "Pick on map"}
            </Button>
          </div>
          {(locating === "refused" || locating === "unsupported") && (
            <span role="alert" className="block text-xs text-red-600 dark:text-red-400">
              {locating === "refused" ? "Location was not shared. Allow it for this site in the browser, or pick on the map." : "This browser cannot share its location. Pick on the map."}
            </span>
          )}
          <span className="block text-xs text-muted">{place.at ? "Position set. The trip starts and ends within 1 km of it." : "Needed for the distance and for nearby trucks."}</span>
        </div>
      </div>
      <Reveal open={map}>
        <div className="pt-4">
          <Suspense fallback={<Skeleton className="h-72 w-full" />}>
            <DriverMap
              center={place.at}
              radiusKm={1}
              pins={[]}
              selected={null}
              onSelect={() => undefined}
              onPick={(lat, lon) => {
                setCoords(`${lat}, ${lon}`);
                change({ at: { lat, lon } });
              }}
            />
          </Suspense>
        </div>
      </Reveal>
    </Card>
  );
}
