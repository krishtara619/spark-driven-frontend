import type { Schemas } from "@spark/api";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";

import { Button, Card, ErrorNote, Field, Input } from "../components/ui";
import { api, type Trip, unwrap } from "../lib/api";
import { cleanNumber } from "../lib/drivers";
import { type Place, placeBody } from "../lib/place";
import { tripChanges, tripForm } from "../lib/tripEdit";
import { PlaceFields } from "./TripNew";

/** Changes an open trip. Only what was changed is sent; the API refuses a closed trip (409). */
export function TripEdit({ trip, onDone }: { trip: Trip; onDone: () => void }) {
  const qc = useQueryClient();
  const [start] = useState(() => tripForm(trip));
  const [f, setF] = useState(start.fields);
  const [origin, setOrigin] = useState<Place>(start.origin);
  const [destination, setDestination] = useState<Place>(start.destination);
  const on = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));
  const body = tripChanges(start, { fields: { ...f, driver_number: cleanNumber(f.driver_number) }, origin, destination }, placeBody);
  const save = useMutation({
    // The generated type marks the two defaulted fields as required; the API changes only what is sent.
    mutationFn: () => unwrap(api.PATCH("/api/v1/trips/{trip_id}", { params: { path: { trip_id: trip.id } }, body: (body ?? {}) as Schemas["TripUpdate"] })),
    onSuccess: (t) => {
      qc.setQueryData(["trip", trip.id], t);
      void qc.invalidateQueries({ queryKey: ["trips"] });
      void qc.invalidateQueries({ queryKey: ["trip", trip.id] });
      onDone();
    },
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (body) save.mutate();
  };
  return (
    <form onSubmit={submit}>
      <Card title="Edit trip">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Vehicle number">
            <Input required maxLength={40} value={f.vehicle_no} onChange={on("vehicle_no")} />
          </Field>
          <Field label="Driver mobile" hint={body?.driver_number ? "The old driver's link stops working; send the link to the new number." : "10 digits, or with country code"}>
            <Input required type="tel" inputMode="tel" pattern="\+?[0-9 \-]{10,16}" value={f.driver_number} onChange={on("driver_number")} />
          </Field>
          <Field label="Driver name">
            <Input maxLength={120} value={f.driver_name} onChange={on("driver_name")} />
          </Field>
          <Field label="LR number">
            <Input maxLength={40} value={f.lr_number} onChange={on("lr_number")} />
          </Field>
        </div>
        <PlaceFields title="Loading place" example="Panipat plant" place={origin} onChange={setOrigin} />
        <PlaceFields title="Unloading place" example="Kolkata port" place={destination} onChange={setDestination} />
        <div className="mt-6 space-y-3">
          <ErrorNote error={save.error} />
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" tone="ghost" onClick={onDone}>
              Cancel
            </Button>
            <Button type="submit" disabled={!body || save.isPending}>
              {save.isPending ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </div>
      </Card>
    </form>
  );
}
