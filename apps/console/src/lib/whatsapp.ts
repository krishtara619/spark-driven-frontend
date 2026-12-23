import { ApiError } from "./api";

/** Meta's answer to a send, in plain words. Codes: developers.facebook.com → WhatsApp Cloud API → error codes. */
const SEND: Record<string, string> = {
  meta_190: "Meta refused the access token: it is wrong or has expired. Paste a fresh permanent token.",
  meta_10: "The token has no permission for this number. It needs whatsapp_business_messaging.",
  meta_200: "The token has no permission for this number. It needs whatsapp_business_messaging.",
  meta_100: "Meta did not accept the request. Check the phone number ID, and that the template has exactly the parts this page describes.",
  meta_132000: "The template's variables do not match: the code template needs one body variable and a copy-code button.",
  meta_132001: "Meta has no template of that name in that language. Check the name, the language, and that it is approved.",
  meta_132015: "That template is paused by Meta for low quality.",
  meta_132016: "That template is disabled by Meta.",
  meta_131026: "That number cannot get the message: it is not on WhatsApp, or has not accepted the latest terms.",
  meta_131030: "This number is not in the allowed list of a test account. Add it in Meta, or use the live number.",
  meta_131042: "Meta stopped the send: there is a payment problem on the WhatsApp Business account.",
  meta_131047: "More than 24 hours since this person wrote: only a template may be sent.",
  meta_131048: "Meta is holding back sends from this number as spam.",
  meta_131056: "Too many messages to this number in a short time. Wait a minute.",
  meta_130429: "Meta's rate limit was reached. Wait a minute.",
  timeout: "Meta did not answer in time. Try again.",
  network: "Meta could not be reached. Try again.",
};

export const sendProblem = (code: string | null | undefined): string | null =>
  code ? (SEND[code] ?? `Meta refused the message (${code.replace(/^meta_/, "code ")}).`) : null;

const SAVE: Record<string, string> = {
  token_required: "Paste the access token: none is saved yet.",
  not_saved: "Save the details first; if they are saved, the token must be pasted again.",
  bad_number: "That is not a mobile number.",
};

export function whatsappError(error: unknown): Error | null {
  if (!error) return null;
  if (error instanceof ApiError) {
    if (error.status === 429) return new Error("Too many tests. Wait a minute and try again.");
    if (SAVE[error.detail]) return new Error(SAVE[error.detail]);
    if (error.status === 422) return new Error("Check the values: the phone number ID is digits only, template names are small letters, digits and _.");
    return new Error(error.detail);
  }
  return error instanceof Error ? error : new Error("Something went wrong");
}

export type TemplateKind = "otp" | "link";
type Tone = "good" | "wait" | "bad" | "none";

const REASON: Record<string, string> = {
  abusive_content: "Meta found the wording abusive.",
  incorrect_category: "Meta says the category is wrong for this wording.",
  invalid_format: "Meta did not accept the format: check variables and sample values.",
  promotional: "Meta read it as marketing, not as a utility message.",
  scam: "Meta flagged the wording as a scam.",
  tag_content_mismatch: "The wording is not in the language the template names.",
  category_not_available: "This category is not available for the account.",
};

/** Meta's template status in plain words. */
export function templateState(status: string, reason?: string | null): { label: string; tone: Tone; hint: string | null } {
  switch (status) {
    case "approved":
      return { label: "Approved", tone: "good", hint: null };
    case "pending":
    case "in_appeal":
      return { label: status === "pending" ? "Pending review" : "In appeal", tone: "wait", hint: "Meta is reviewing it. This takes minutes to a day; press Check status later." };
    case "rejected":
      return { label: "Rejected", tone: "bad", hint: `${(reason && REASON[reason]) ?? "Meta rejected it."} Fix or re-create it in Meta's WhatsApp Manager, or save a new template name here and create again.` };
    case "paused":
    case "disabled":
    case "limit_exceeded":
      return { label: status === "paused" ? "Paused" : status === "disabled" ? "Disabled" : "Limit reached", tone: "bad", hint: "Meta has stopped this template. Open WhatsApp Manager to see why." };
    case "missing":
      return { label: "Not created", tone: "none", hint: "Meta has no template of this name in this language." };
    default:
      return { label: status.replace(/_/g, " "), tone: "none", hint: null };
  }
}

const TEMPLATE_REFUSED: Record<string, string> = {
  not_saved: "Save the sender details first.",
  business_account_required: "Save the WhatsApp Business Account ID first.",
  template_exists: "Meta already has a template of this name in this language. Press Check status.",
  language_not_supported: "Spark has the link message only in English and Hindi. Create it in Meta's WhatsApp Manager for this language.",
  meta_190: "Meta refused the access token: it is wrong or has expired.",
  meta_10: "The token may not manage templates. It needs the whatsapp_business_management permission.",
  meta_200: "The token may not manage templates. It needs the whatsapp_business_management permission.",
  meta_100: "Meta did not accept the request. Check the WhatsApp Business Account ID and the template name.",
  meta_80008: "Meta's limit on template calls was reached. Try again in an hour.",
  timeout: "Meta did not answer in time. Try again.",
  network: "Meta could not be reached. Try again.",
};

export function templateError(error: unknown): Error | null {
  if (!error) return null;
  if (error instanceof ApiError) {
    if (error.status === 429) return new Error("Too many checks. Wait a minute and try again.");
    return new Error(TEMPLATE_REFUSED[error.detail] ?? (error.detail.startsWith("meta_") ? `Meta refused it (${error.detail.replace("meta_", "code ")}).` : error.detail));
  }
  return error instanceof Error ? error : new Error("Something went wrong");
}

export const PHONE_ID = /^\d{5,32}$/;
export const TEMPLATE = /^[a-z0-9_]{1,64}$/;
