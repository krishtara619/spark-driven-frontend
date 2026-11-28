import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router";

import { Button, Card, ErrorNote, Field, Input } from "../components/ui";
import { api, unwrap } from "../lib/api";

const EMPTY = { vehicle_no: "", truck_ref: "", driver_number: "", external_ref: "", label: "", lat: "", lon: "", radius_m: "1000" };

export function TripNew() {
  const [f, setF] = useState(EMPTY);
  const qc = useQueryClient();
  const nav = useNavigate();
  const on = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));
  const hasDest = f.lat !== "" || f.lon !== "";

  const create = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST("/api/v1/trips", {
          body: {
            vehicle_no: f.vehicle_no.trim().toUpperCase().replace(/\s+/g, ""),
            truck_ref: f.truck_ref.trim(),
            driver_number: f.driver_number.replace(/[^\d+]/g, ""),
            external_ref: f.external_ref.trim() || null,
            destination: hasDest ? { lat: Number(f.lat), lon: Number(f.lon), radius_m: Number(f.radius_m) || 1000, label: f.label.trim() || null } : null,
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
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Vehicle number">
              <Input required maxLength={40} placeholder="RJ09GF7749" value={f.vehicle_no} onChange={on("vehicle_no")} />
            </Field>
            <Field label="Truck reference">
              <Input required maxLength={80} placeholder="ERP truck id" value={f.truck_ref} onChange={on("truck_ref")} />
            </Field>
            <Field label="Driver mobile" hint="10 digits, or with country code">
              <Input required type="tel" inputMode="tel" pattern="\+?[0-9 \-]{10,16}" value={f.driver_number} onChange={on("driver_number")} />
            </Field>
            <Field label="External reference" hint="Optional: your system's id">
              <Input maxLength={80} value={f.external_ref} onChange={on("external_ref")} />
            </Field>
          </div>
          <fieldset className="mt-6 space-y-4">
            <legend className="text-sm font-semibold">Destination geofence</legend>
            <Field label="Name">
              <Input maxLength={80} placeholder="Kolkata port" value={f.label} onChange={on("label")} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Latitude">
                <Input type="number" step="any" min={-90} max={90} required={hasDest} value={f.lat} onChange={on("lat")} />
              </Field>
              <Field label="Longitude">
                <Input type="number" step="any" min={-180} max={180} required={hasDest} value={f.lon} onChange={on("lon")} />
              </Field>
              <Field label="Radius (m)">
                <Input type="number" min={50} max={20000} value={f.radius_m} onChange={on("radius_m")} />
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
