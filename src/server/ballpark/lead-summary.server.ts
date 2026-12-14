import { formatRange, formatUsd, type EstimateRequestNormalized } from "@/lib/ballpark";
import type { BallparkComputation } from "@/server/ballpark/compute.server";
import { parsePhoneNumber } from "libphonenumber-js";

export const __CH_SERVER_ONLY__ = "ch-ballpark-server-only";

function section(heading: string, bodyLines: string[]): string {
  const underline = "-".repeat(heading.length);
  const body = bodyLines.length > 0 ? bodyLines.join("\n") : "(none)";
  return `${heading}\n${underline}\n${body}`;
}

function formatPhoneForEmail(phoneE164: string): string {
  try {
    return parsePhoneNumber(phoneE164).formatNational();
  } catch {
    return phoneE164;
  }
}

/**
 * Plain-text body for internal ballpark lead email.
 * Staff need: contact, customer answers, computed internal charges, and the
 * exact range shown on the results step — nothing else.
 */
export function formatBallparkLeadEmailBody(
  request: EstimateRequestNormalized,
  computation: BallparkComputation,
): string {
  const { contact, leadId } = request;

  const scopeLines = computation.lineItems.map((item) => `  • ${item.label}: ${item.detail}`);

  const chargeLines = computation.lineItems.map(
    (item) => `  • ${item.label}: ${formatUsd(item.amount)}`,
  );
  chargeLines.push(`  Total (internal): ${formatUsd(computation.subtotal)}`);
  if (computation.minimumApplied) {
    chargeLines.push("  Note: project minimum raised the customer-facing range.");
  }

  const notes = contact.notes?.trim() || "(none)";

  const blocks = [
    "Castle Hills — ballpark estimate lead",
    "",
    section("Contact", [
      `Name: ${contact.name}`,
      `Email: ${contact.email}`,
      `Phone: ${formatPhoneForEmail(contact.phone)}`,
      `ZIP: ${contact.zip}`,
      `Lead ID: ${leadId}`,
    ]),
    "",
    section("Customer answers (scope)", scopeLines),
    "",
    section("Internal charge (from pricing)", chargeLines),
    "",
    section("Range shown to customer", [
      formatRange(computation.range.low, computation.range.high),
    ]),
    "",
    section("Customer notes", [notes]),
  ];

  return blocks.join("\n");
}

export function buildLeadSubjectSuffix(computation: BallparkComputation): string {
  return formatRange(computation.range.low, computation.range.high);
}