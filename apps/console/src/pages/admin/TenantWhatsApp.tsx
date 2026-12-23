import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CircleCheck, MessageCircle } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";

import { Button, Card, ConfirmButton, ErrorNote, Field, Input, MobileInput, PasswordInput, Select, SkeletonLines, Switch } from "../../components/ui";
import { api, unwrap } from "../../lib/api";
import { dateTime } from "../../lib/format";
import { PHONE_ID, sendProblem, TEMPLATE, whatsappError } from "../../lib/whatsapp";
import { WhatsAppTemplates } from "./WhatsAppTemplates";

const BLANK = { phone_number_id: "", business_account_id: "", access_token: "", otp_template: "", link_template: "", lang: "en", link_in: "button" as "button" | "body", codes: false };

type Body = Omit<typeof BLANK, "access_token" | "business_account_id"> & { access_token: string | null; business_account_id: string | null };

/** The main owner's calls for a company (HLD §24), or the signed-in owner's calls for his own (HLD §28). */
function calls(tenantId?: number) {
  if (tenantId == null) {
    return {
      key: ["whatsapp", "own"],
      read: () => unwrap(api.GET("/api/v1/console/whatsapp")),
      save: (body: Body) => unwrap(api.PUT("/api/v1/console/whatsapp", { body })),
      remove: () => unwrap(api.DELETE("/api/v1/console/whatsapp")),
      test: (number: string) => unwrap(api.POST("/api/v1/console/whatsapp/test", { body: { number } })),
    };
  }
  const at = { params: { path: { tenant_id: tenantId } } };
  return {
    key: ["admin", "tenant", tenantId, "whatsapp"],
    read: () => unwrap(api.GET("/api/v1/tenants/{tenant_id}/whatsapp", at)),
    save: (body: Body) => unwrap(api.PUT("/api/v1/tenants/{tenant_id}/whatsapp", { ...at, body })),
    remove: () => unwrap(api.DELETE("/api/v1/tenants/{tenant_id}/whatsapp", at)),
    test: (number: string) => unwrap(api.POST("/api/v1/tenants/{tenant_id}/whatsapp/test", { ...at, body: { number } })),
  };
}

/** A company's own WhatsApp sender. Without `tenantId` it is the signed-in owner's own company. The API decides who may. */
export function TenantWhatsApp({ tenantId }: { tenantId?: number }) {
  const qc = useQueryClient();
  const { key, ...call } = calls(tenantId);
  const saved = useQuery({ queryKey: key, queryFn: call.read });
  const [form, setForm] = useState(BLANK);
  const [number, setNumber] = useState("");
  const s = saved.data;
  useEffect(() => {
    if (s) setForm({ phone_number_id: s.phone_number_id ?? "", business_account_id: s.business_account_id ?? "", access_token: "", otp_template: s.otp_template, link_template: s.link_template, lang: s.lang, link_in: s.link_in === "body" ? "body" : "button", codes: s.codes });
  }, [s]);
  const set = <K extends keyof typeof BLANK>(k: K, v: (typeof BLANK)[K]) => setForm((f) => ({ ...f, [k]: v }));

  const save = useMutation({
    mutationFn: () => call.save({ ...form, access_token: form.access_token.trim() || null, business_account_id: form.business_account_id || null }),
    onSuccess: (out) => {
      qc.setQueryData(key, out);
      test.reset();
    },
  });
  const remove = useMutation({
    mutationFn: call.remove,
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
  });
  const test = useMutation({
    mutationFn: () => call.test(number.trim()),
  });

  if (saved.isPending) {
    return (
      <Card title="WhatsApp sender">
        <SkeletonLines lines={4} />
      </Card>
    );
  }
  if (saved.isError || !s) return <ErrorNote error={saved.error} />;

  const needsToken = !s.token_saved;
  const ready = PHONE_ID.test(form.phone_number_id) && TEMPLATE.test(form.otp_template) && TEMPLATE.test(form.link_template) && (!needsToken || form.access_token.trim().length >= 20);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };
  const sendTest = (e: FormEvent) => {
    e.preventDefault();
    test.mutate();
  };
  const problem = sendProblem(test.data?.error);

  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          <MessageCircle className="size-4 text-brand" />
          WhatsApp sender
        </span>
      }
      actions={s.saved && <ConfirmButton label="Remove" confirm="Confirm: codes and links stop going from this number" pending={remove.isPending} onConfirm={() => remove.mutate()} />}
    >
      <p className="mb-4 text-sm text-muted">
        {s.saved
          ? `Saved ${s.updated_at ? dateTime(s.updated_at) : ""}. Login codes and driver links of this company go out from this number.`
          : "Nothing saved yet. Paste the details of the company's own WhatsApp Business number."}
      </p>
      {s.saved && needsToken && <p className="mb-4 rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-300">The saved token can no longer be opened. Paste it again and save.</p>}

      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Phone number ID" hint="Meta → WhatsApp → API setup. Digits only; not the phone number itself.">
          <Input required inputMode="numeric" pattern="\d{5,32}" maxLength={32} value={form.phone_number_id} onChange={(e) => set("phone_number_id", e.target.value.trim())} />
        </Field>
        <Field label="Access token" hint={s.token_saved ? "One is saved and is never shown. Leave empty to keep it." : "The permanent system-user token."}>
          <PasswordInput required={needsToken} autoComplete="off" maxLength={2000} placeholder={s.token_saved ? "••••••••  saved" : ""} value={form.access_token} onChange={(e) => set("access_token", e.target.value)} />
        </Field>
        <Field label="WhatsApp Business Account ID" hint="Meta → WhatsApp → API setup, beside the phone number ID. Needed only to check and create templates.">
          <Input inputMode="numeric" pattern="\d{5,32}" maxLength={32} value={form.business_account_id} onChange={(e) => set("business_account_id", e.target.value.trim())} />
        </Field>
        <Field label="Login code template" hint="Authentication template with a copy-code button.">
          <Input required pattern="[a-z0-9_]{1,64}" maxLength={64} value={form.otp_template} onChange={(e) => set("otp_template", e.target.value.trim())} />
        </Field>
        <Field label="Driver link template" hint="Utility template: company, vehicle, and the link.">
          <Input required pattern="[a-z0-9_]{1,64}" maxLength={64} value={form.link_template} onChange={(e) => set("link_template", e.target.value.trim())} />
        </Field>
        <Field label="Template language" hint="As in Meta: en, en_US, hi">
          <Input required pattern="[a-z]{2,3}(_[A-Z]{2})?" maxLength={6} value={form.lang} onChange={(e) => set("lang", e.target.value.trim())} />
        </Field>
        <Field label="The link sits in">
          <Select value={form.link_in} onChange={(e) => set("link_in", e.target.value === "body" ? "body" : "button")}>
            <option value="button">The template's button</option>
            <option value="body">The message text</option>
          </Select>
        </Field>
        <div className="sm:col-span-2">
          <Switch on={form.codes} label="Ask for a WhatsApp code at sign-in" onChange={(on) => set("codes", on)} />
          <p className="text-xs text-muted">On: a driver joins only with the code sent to his number, and a transporter can sign in by code. Test a send below before you switch this on.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <Button type="submit" disabled={!ready || save.isPending}>
            {save.isPending ? "Saving…" : "Save"}
          </Button>
          {save.isSuccess && <span className="text-sm text-brand">Saved.</span>}
        </div>
      </form>
      <div className="mt-3">
        <ErrorNote error={whatsappError(save.error) ?? whatsappError(remove.error)} />
      </div>

      {s.saved && s.token_saved && (
        <form onSubmit={sendTest} className="mt-4 grid items-end gap-3 border-t border-line pt-4 sm:grid-cols-[1fr_auto]">
          <Field label="Send a test code to" hint="Uses the saved details. A real message goes out, with a code that opens nothing.">
            <MobileInput required value={number} onChange={(e) => setNumber(e.target.value)} />
          </Field>
          <Button type="submit" tone="ghost" disabled={test.isPending || number.trim().length < 8}>
            {test.isPending ? "Sending…" : "Send test"}
          </Button>
          <div className="sm:col-span-2">
            {test.data?.sent && (
              <p className="flex items-center gap-2 text-sm text-brand">
                <CircleCheck className="size-4" />
                Meta accepted it. Check that phone.
              </p>
            )}
            <ErrorNote error={problem ? new Error(problem) : whatsappError(test.error)} />
          </div>
        </form>
      )}
      {s.saved && s.token_saved && <WhatsAppTemplates tenantId={tenantId} hasAccount={!!s.business_account_id} />}
    </Card>
  );
}
