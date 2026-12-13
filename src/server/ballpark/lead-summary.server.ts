import {
  BALLPARK_DISCLAIMER,
  formatRange,
  SERVICE_LABELS,
  type EstimateRequestNormalized,
} from "@/lib/ballpark";
import { PHONE_DISPLAY, SITE_URL } from "@/lib/site";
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
 * Plain-text body for internal ballpark lead email. Matches what the customer
 * saw on the results step (range + notice messages) plus contact and scope.
 * No rates, subtotals, or per-line dollar amounts.
 */
export function formatBallparkLeadEmailBody(
  request: EstimateRequestNormalized,
  computation: BallparkComputation,
): string {
  const { contact, project, leadId } = request;
  const serviceSummary = project.services.map((id) => SERVICE_LABELS[id]).join("; ");

  const scopeLines = computation.lineItems.map((item) => `  • ${item.label}: ${item.detail}`);

  const noticeLines =
    computation.notices.length > 0
      ? computation.notices.map((n) => `  • ${n.message}`)
      : ["  • (none)"];

  const notes = contact.notes?.trim() || "(none)";

  const blocks = [
    "Castle Hills — ballpark estimate lead",
    "",
    section("Contact", [
      `Name: ${contact.name}`,
      `Email: ${contact.email}`,
      `Phone: ${formatPhoneForEmail(contact.phone)}`,
      `ZIP: ${contact.zip}`,
    ]),
    "",
    section("Project summary", [`Lead ID: ${leadId}`, `Services: ${serviceSummary}`]),
    "",
    section("Scope (customer answers)", scopeLines),
    "",
    section("Ballpark estimate range (shown to customer)", [
      formatRange(computation.range.low, computation.range.high),
    ]),
    "",
    section("Customer notes", [notes]),
    "",
    section("Notices (shown to customer)", noticeLines),
    "",
    section("Disclaimer (shown to customer)", [BALLPARK_DISCLAIMER]),
    "",
    `Castle Hills Stain & Restoration — ${PHONE_DISPLAY} — ${SITE_URL}`,
  ];

  return blocks.join("\n");
}

export function buildLeadSubjectSuffix(computation: BallparkComputation): string {
  return formatRange(computation.range.low, computation.range.high);
}