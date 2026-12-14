import { formatRange, formatUsd, type EstimateRequestNormalized } from "@/lib/ballpark";
import type { BallparkComputation, BallparkLineItem } from "@/server/ballpark/compute.server";
import { parsePhoneNumber } from "libphonenumber-js";

export const __CH_SERVER_ONLY__ = "ch-ballpark-server-only";

function section(heading: string, bullets: string[]): string {
  const body =
    bullets.length > 0
      ? bullets.map((line) => (line.startsWith("- ") ? line : `- ${line}`)).join("\n")
      : "- (none)";
  return `${heading}\n${body}`;
}

function formatPhoneForEmail(phoneE164: string): string {
  try {
    return parsePhoneNumber(phoneE164).formatNational();
  } catch {
    return phoneE164;
  }
}

/**
 * One bullet per selected service: label, answers, and internal charge.
 * Mail path is text-only (no HTML multipart).
 */
export function formatSelectionBullets(lineItems: BallparkLineItem[]): string[] {
  if (lineItems.length === 0) return ["(none)"];
  return lineItems.map(
    (item) => `${item.label}: ${item.detail} (charge: ${formatUsd(item.amount)})`,
  );
}

/**
 * Plain-text body for internal ballpark lead email.
 * Staff need: contact, selections, computed internal charges (incl.
 * bundle eligibility), and ranges with/without bundle vs what was shown.
 */
export function formatBallparkLeadEmailBody(
  request: EstimateRequestNormalized,
  computation: BallparkComputation,
): string {
  const { contact, leadId } = request;
  const pct = computation.bundleDiscountPercentLabel;

  const chargeLines = [
    `Total (internal): ${formatUsd(computation.subtotal)}`,
    computation.bundleEligible
      ? `Bundle discount: Applies (${pct}%: ${computation.lineItems.length} services)`
      : `Bundle discount: Does not apply (single service; ${pct}% if bundled)`,
  ];
  if (computation.minimumApplied) {
    chargeLines.push("Note: project minimum raised the customer-facing range.");
  }

  const rangeLines = [
    `Without bundle: ${formatRange(computation.range.low, computation.range.high)}`,
    `With ${pct}% bundle discount: ${formatRange(computation.rangeWithBundle.low, computation.rangeWithBundle.high)}`,
  ];

  const notes = contact.notes?.trim() || "(none)";

  const blocks = [
    "Castle Hills: ballpark estimate lead",
    "",
    section("Contact", [
      `Name: ${contact.name}`,
      `Email: ${contact.email}`,
      `Phone: ${formatPhoneForEmail(contact.phone)}`,
      `ZIP: ${contact.zip}`,
      `Lead ID: ${leadId}`,
    ]),
    "",
    section("Selections", formatSelectionBullets(computation.lineItems)),
    "",
    section("Internal charge (from rates)", chargeLines),
    "",
    section("Range shown", rangeLines),
    "",
    section("Notes", [notes]),
  ];

  return blocks.join("\n");
}

export function buildLeadSubjectSuffix(computation: BallparkComputation): string {
  return formatRange(computation.range.low, computation.range.high);
}
