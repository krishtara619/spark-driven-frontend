import { ApiError } from "./api";
import { MIN_PASSWORD } from "./team";

export type Company = { slug: string; name: string };
type Body = { detail?: { code?: string; companies?: Company[]; transporter_id?: number | null; driver_id?: number } };

const detail = (e: unknown) => (e instanceof ApiError ? (e.body as Body | undefined)?.detail : undefined);
const code = (e: unknown): string => detail(e)?.code ?? (e instanceof ApiError ? e.detail : "");

/** The companies to pick from when one number is registered with several (409), else null. */
export function companiesToChoose(e: unknown): Company[] | null {
  const d = detail(e);
  return e instanceof ApiError && e.status === 409 && d?.code === "choose_company" && d.companies?.length ? d.companies : null;
}

export function existingTransporterId(e: unknown): number | null {
  const d = detail(e);
  return d?.code === "transporter_exists" && typeof d.transporter_id === "number" ? d.transporter_id : null;
}

const WORDS: Record<string, string> = {
  bad_login: "The number, password or code is wrong.",
  choose_company: "This number works with more than one company. Choose one.",
  whatsapp_not_configured: "Codes by WhatsApp are not set up here. Sign in with your password.",
  otp_not_sent: "The code could not be sent. Try again in a moment.",
  wrong_password: "The current password is wrong.",
  bad_number: "That is not a valid mobile number.",
  transporter_exists: "This number is already registered as a transporter.",
  bad_transporter: "That transporter no longer exists. Pick another.",
  driver_exists: "This number is already registered as a driver.",
  driver_disabled: "This driver is disabled. Ask the company to enable the driver.",
};

/** The server's refusal in plain words; its own text for anything unknown. */
export function transporterError(error: unknown): Error | null {
  if (!error) return null;
  if (error instanceof ApiError) {
    if (error.status === 429) return new Error("Too many attempts. Wait a minute and try again.");
    if (error.status === 422 && !WORDS[code(error)]) return new Error(`Check the number, the name and that the password has at least ${MIN_PASSWORD} characters.`);
    return new Error(WORDS[code(error)] ?? error.detail);
  }
  return error instanceof Error ? error : new Error("Something went wrong");
}

export const isOtp = (text: string) => /^\d{6}$/.test(text);
