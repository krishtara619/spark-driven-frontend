import { ApiError } from "./api";

/** Why a user may find transporters nearby: by role, named by Spark, let in by the company, or not at all. */
export type GrantState = "owner" | "platform" | "company" | "none";

export function grantState(user: { role: string; transporter_nearby?: string | null }): GrantState {
  if (user.transporter_nearby === "platform") return "platform";
  if (user.role === "owner") return "owner";
  return user.transporter_nearby === "company" ? "company" : "none";
}

export const waLink = (number: string) => `https://wa.me/${number.replace(/\D/g, "")}`;

const WORDS: Record<string, string> = {
  nearby_not_allowed: "You do not have permission to find transporters nearby. Ask your company's owner.",
  nearby_not_enabled: "Your company does not have this permission yet. Spark has to switch it on first.",
  granted_by_platform: "Spark gave this user the permission directly, so only Spark can take it away.",
};

export function nearbyError(error: unknown): Error | null {
  if (!error) return null;
  if (error instanceof ApiError) {
    if (error.status === 429) return new Error("Too many searches. Wait a minute and try again.");
    return new Error(WORDS[error.detail] ?? error.detail);
  }
  return error instanceof Error ? error : new Error("Something went wrong");
}
