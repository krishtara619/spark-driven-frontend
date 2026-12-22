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

export const PHONE_ID = /^\d{5,32}$/;
export const TEMPLATE = /^[a-z0-9_]{1,64}$/;
