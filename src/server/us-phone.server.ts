import { isValidPhoneNumber, parsePhoneNumber } from "libphonenumber-js";

export const __CH_SERVER_ONLY__ = "ch-ballpark-server-only";

/** Normalize a US phone to E.164; null when libphonenumber rejects it. */
export function normalizeUsPhoneE164(value: string): string | null {
  if (!isValidPhoneNumber(value, { defaultCountry: "US" })) return null;
  return parsePhoneNumber(value, { defaultCountry: "US" }).number.toString();
}
