import { ApiError } from "./api";

export const ROLES = ["owner", "operator", "viewer"] as const;
export type Role = (typeof ROLES)[number];
export const MIN_PASSWORD = 12;

const HINTS: Record<Role, string> = {
  owner: "Everything, including webhooks and this team page",
  operator: "Trips, drivers and consent: see and change",
  viewer: "See trips and drivers, change nothing",
};
export const roleHint = (role: Role): string => HINTS[role];

const WORDS: Record<string, string> = {
  email_taken: "That email already has a Spark login.",
  user_limit: "Your company has reached its limit of active users. Switch someone off first.",
  not_yourself: "You cannot change your own role, access or password here.",
  last_owner: "A company needs at least one active owner.",
  wrong_password: "The current password is wrong.",
};

/** The server's refusal in plain words; its own text for anything unknown. */
export function teamError(error: unknown): Error | null {
  if (!error) return null;
  if (error instanceof ApiError) {
    if (error.status === 429) return new Error("Too many attempts. Wait a minute and try again.");
    if (error.status === 422) return new Error(`Check the email, the name and that the password has at least ${MIN_PASSWORD} characters.`);
    return new Error(WORDS[error.detail] ?? error.detail);
  }
  return error instanceof Error ? error : new Error("Something went wrong");
}

/** What is wrong with a password being typed, or null. An empty field is not an error yet. */
export function passwordProblem(password: string, also: { confirm?: string; current?: string } = {}): string | null {
  if (!password) return null;
  if (password.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters.`;
  if (also.confirm && also.confirm !== password) return "The two passwords do not match.";
  if (also.current && also.current === password) return "The new password must differ from the current one.";
  return null;
}

/** Role and the on/off switch belong to other people's rows; the server refuses your own (409). */
export const canEditAccess = (user: { id: number }, myId: number | undefined): boolean => myId != null && user.id !== myId;
