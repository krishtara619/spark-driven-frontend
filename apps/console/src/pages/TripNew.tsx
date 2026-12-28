import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";

import { Button, Card, ErrorNote, Field, Input, MobileInput, VehicleInput } from "../components/ui";
import { api, unwrap } from "../lib/api";
import { useCan } from "../lib/auth";
import { papersBody } from "../lib/papers";
import { hasPlace, type Place, placeBody } from "../lib/place";
import { tripFromDriver } from "../lib/tripFromDriver";

const EMPTY = { vehicle_no: "", truck_ref: "", driver_number: "", external_ref: "", driver_name: "", lr_number: "", consignee: "", invoice_number: "" };
const NO_PLACE: Place = { label: "", lat: "", lon: "", radius_m: "1000" };

export function TripNew() {
  const [f, setF] = useState(EMPTY);
  const [origin, setOrigin] = useState(NO_PLACE);
  const [destination, setDestination] = useState(NO_PLACE);
  const qc = useQueryClient();
  const nav = useNavigate();
  const on = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));

  const driverId = Number(useSearchParams()[0].get("driver"));
  const mayReadDrivers = useCan("drivers:read");
  const driver = useQuery({
    queryKey: ["driver", driverId],
    queryFn: () => unwrap(api.GET("/api/v1/drivers/{driver_id}", { params: { path: { driver_id: driverId } } })),
    enabled: Number.isInteger(driverId) && driverId > 0 && mayReadDrivers,
    retry: false,
  });
  const from = driver.data;
  useEffect(() => {
    if (from) setF((s) => ({ ...s, ...tripFromDriver(from) }));
  }, [from]);

  const create = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST("/api/v1/trips", {
          body: {
            vehicle_no: f.vehicle_no.trim().toUpperCase().replace(/\s+/g, ""),
            truck_ref: f.truck_ref.trim(),
            driver_number: f.driver_number.replace(/[^\d+]/g, ""),
            external_ref: f.external_ref.trim() || null,
            origin: placeBody(origin),
            destination: placeBody(destination),
            details: papersBody(f),
          },
        }),
      ),
    onSuccess: (trip) => {
      void qc.invalidateQueries({ queryKey: ["trips"] });
      nav(`/trips/${trip.id}`, { replace: true });
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    create.mutate();
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link to="/trips" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="size-4" />
        Trips
      </Link>
      <form onSubmit={submit}>
        <Card title="New trip">
          {from && <p className="mb-4 text-sm text-muted">Filled from the driver {from.name}. Change anything before you open the trip.</p>}
          {driver.isError && <p className="mb-4 text-sm text-muted">The driver's details could not be read; fill them in below.</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Vehicle number">
              <VehicleInput required placeholder="RJ09GF7749" value={f.vehicle_no} onChange={on("vehicle_no")} />
            </Field>
            <Field label="Truck reference">
              <Input required maxLength={80} placeholder="ERP truck id" value={f.truck_ref} onChange={on("truck_ref")} />
            </Field>
            <Field label="Driver mobile" hint="10 digits, or with country code">
              <MobileInput required value={f.driver_number} onChange={on("driver_number")} />
            </Field>
            <Field label="External reference" hint="Optional: your system's id">
              <Input maxLength={80} value={f.external_ref} onChange={on("external_ref")} />
            </Field>
          </div>
          <PlaceFields title="Loading place (optional)" example="Panipat plant" place={origin} onChange={setOrigin} />
          <PlaceFields title="Unloading place (optional)" example="Kolkata port" place={destination} onChange={setDestination} />
          <fieldset className="mt-6">
            <legend className="mb-4 text-sm font-semibold">Load details (optional)</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Driver name">
                <Input maxLength={120} value={f.driver_name} onChange={on("driver_name")} />
              </Field>
              <Field label="LR number">
                <Input maxLength={40} value={f.lr_number} onChange={on("lr_number")} />
              </Field>
              <Field label="Consignee">
                <Input maxLength={160} value={f.consignee} onChange={on("consignee")} />
              </Field>
              <Field label="Invoice number">
                <Input maxLength={60} value={f.invoice_number} onChange={on("invoice_number")} />
              </Field>
            </div>
          </fieldset>
          <div className="mt-6 space-y-3">
            <ErrorNote error={create.error} />
            <div className="flex justify-end gap-2">
              <Link to="/trips">
                <Button type="button" tone="ghost">Cancel</Button>
              </Link>
              <Button type="submit" disabled={create.isPending}>
                {create.isPending ? "Opening…" : "Open trip"}
              </Button>
            </div>
          </div>
        </Card>
      </form>
    </div>
  );
}

export function PlaceFields({ title, example, place, onChange }: { title: string; example: string; place: Place; onChange: (p: Place) => void }) {
  const on = (k: keyof Place) => (e: { target: { value: string } }) => onChange({ ...place, [k]: e.target.value });
  const needed = hasPlace(place);
  return (
    <fieldset className="mt-6 space-y-4">
      <legend className="text-sm font-semibold">{title}</legend>
      <Field label="Name">
        <Input maxLength={80} placeholder={example} value={place.label} onChange={on("label")} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Latitude">
          <Input type="number" step="any" min={-90} max={90} required={needed} value={place.lat} onChange={on("lat")} />
        </Field>
        <Field label="Longitude">
          <Input type="number" step="any" min={-180} max={180} required={needed} value={place.lon} onChange={on("lon")} />
        </Field>
        <Field label="Radius (m)">
          <Input type="number" min={50} max={20000} value={place.radius_m} onChange={on("radius_m")} />
        </Field>
      </div>
    </fieldset>
  );
}
