/**
 * Lightweight US phone check for client forms — digit count / NANP shape only.
 * Server still normalizes with libphonenumber (see `us-phone.server.ts`).
 */
export function isPlausibleUsPhone(value: string): boolean {
  const digits = value.replace(/\D/g, "");
  if (digits.length === 10) return digits[0] !== "0" && digits[0] !== "1";
  if (digits.length === 11 && digits[0] === "1") {
    return digits[1] !== "0" && digits[1] !== "1";
  }
  return false;
}
