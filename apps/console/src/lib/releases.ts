import { ApiError } from "./api";

export const MAX_APK_MB = 40;
export const APK_TYPE = "application/vnd.android.package-archive";

const WORDS: Record<string, string> = {
  not_an_apk: "This is not an Android app file. Upload the .apk that the build made.",
  wrong_app: "This file is a different app, not the Spark driver app.",
  version_not_higher: "This build number is not higher than the last one. Build again with a higher -PappVersionCode.",
};

/** The server's refusal in plain words; its own text for anything unknown. */
export function releaseError(error: unknown): Error | null {
  if (!error) return null;
  if (error instanceof ApiError) {
    if (error.status === 413) return new Error(`The file is larger than ${MAX_APK_MB} MB.`);
    return new Error(WORDS[error.detail] ?? error.detail);
  }
  return error instanceof Error ? error : new Error("Something went wrong");
}

/** What is wrong with the chosen file, checked before anything is sent; null when it can go. */
export function fileProblem(file: { name: string; size: number } | null): string | null {
  if (!file) return "Choose the .apk file first.";
  if (!file.name.toLowerCase().endsWith(".apk")) return "Choose a file that ends in .apk.";
  if (file.size === 0) return "This file is empty.";
  if (file.size > MAX_APK_MB * 1024 * 1024) return `The file is larger than ${MAX_APK_MB} MB.`;
  return null;
}

export const megabytes = (bytes: number): string => `${(bytes / 1024 / 1024).toFixed(1)} MB`;
