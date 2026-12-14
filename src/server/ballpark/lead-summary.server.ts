import { formatRange, formatUsd, type EstimateRequestNormalized } from "@/lib/ballpark";
import type { BallparkComputation, BallparkLineItem } from "@/server/ballpark/compute.server";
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

function pad(value: string, width: number): string {
  return value.length >= width ? value : value + " ".repeat(width - value.length);
}

/**
 * Monospace-friendly plain-text table: Service | Answers | Charge.
 * Mail path is text-only (no HTML multipart).
 */
export function formatServicesTable(lineItems: BallparkLineItem[]): string[] {
  if (lineItems.length === 0) return ["(none)"];

  const headers = ["Service", "Answers", "Charge"] as const;
  const rows = lineItems.map((item) => [
    item.label,
    item.detail,
    formatUsd(item.amount),
  ]);

  const widths = headers.map((header, col) =>
    Math.max(header.length, ...rows.map((row) => row[col]?.length ?? 0)),
  );

  const formatRow = (cells: string[]) =>
    cells.map((cell, i) => pad(cell, widths[i]!)).join("  ");

  const rule = widths.map((w) => "-".repeat(w)).join("  ");

  return [formatRow([...headers]), rule, ...rows.map(formatRow)];
}

/**
 * Plain-text body for internal ballpark lead email.
 * Staff need: contact, customer answers, computed internal charges (incl.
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
      ? `Bundle discount: Applies (${pct}% — ${computation.lineItems.length} services)`
      : `Bundle discount: Does not apply (single service; ${pct}% if bundled)`,
  ];
  if (computation.minimumApplied) {
    chargeLines.push("Note: project minimum raised the customer-facing range.");
  }

  const rangeLines = [
    `Shown to customer (without bundle): ${formatRange(computation.range.low, computation.range.high)}`,
    `With ${pct}% bundle discount: ${formatRange(computation.rangeWithBundle.low, computation.rangeWithBundle.high)}`,
  ];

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
    section("Customer answers (scope)", formatServicesTable(computation.lineItems)),
    "",
    section("Internal charge (from pricing)", chargeLines),
    "",
    section("Range shown to customer", rangeLines),
    "",
    section("Customer notes", [notes]),
  ];

  return blocks.join("\n");
}

export function buildLeadSubjectSuffix(computation: BallparkComputation): string {
  return formatRange(computation.range.low, computation.range.high);
}