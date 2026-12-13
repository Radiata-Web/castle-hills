import { describe, expect, it } from "vite-plus/test";
import type { EstimateRequestNormalized } from "@/lib/ballpark";
import type { BallparkComputation } from "@/server/ballpark/compute.server";
import {
  buildLeadSubjectSuffix,
  formatBallparkLeadEmailBody,
} from "@/server/ballpark/lead-summary.server";

const baseRequest = {
  leadId: "550e8400-e29b-41d4-a716-446655440000",
  turnstileToken: "token",
  contact: {
    name: "Jordan Example",
    email: "jordan@example.com",
    phone: "+12145550123",
    zip: "75001",
    notes: "Gate code 1234",
  },
  project: {
    services: ["fence"] as const,
    fence: { linearFeet: 200, height: "6" as const },
  },
} satisfies EstimateRequestNormalized;

const baseComputation: BallparkComputation = {
  lineItems: [
    {
      service: "fence",
      label: "Fence staining",
      amount: 1200,
      detail: "200 ft × 6 ft = 1200 sq ft",
    },
  ],
  subtotal: 1200,
  range: { low: 1000, high: 1400, currency: "USD" },
  notices: [
    {
      code: "bundle_discount",
      message: "Bundle discount info for the customer.",
    },
  ],
  minimumApplied: false,
};

describe("formatBallparkLeadEmailBody", () => {
  it("uses labeled sections once per field and omits internal pricing", () => {
    const text = formatBallparkLeadEmailBody(baseRequest, baseComputation);

    expect(text).toContain("Contact\n-------");
    expect(text).toContain("Name: Jordan Example");
    expect(text).toContain("ZIP: 75001");
    expect(text).toContain("Scope (customer answers)");
    expect(text).toContain("Fence staining: 200 ft × 6 ft = 1200 sq ft");
    expect(text).toContain("Ballpark estimate range");
    expect(text).toContain("$1,000 – $1,400");
    expect(text).toContain("Customer notes");
    expect(text).toContain("Gate code 1234");
    expect(text).toContain("Bundle discount info for the customer.");

    expect(text).not.toContain("Subtotal");
    expect(text.match(/Lead ID:/g)?.length).toBe(1);
    expect(text).toContain("Lead ID: 550e8400-e29b-41d4-a716-446655440000");
    expect(text).not.toContain("bundle_discount");
    expect(text).not.toMatch(/\$1,200/);
  });

  it("shows (none) for empty customer notes", () => {
    const text = formatBallparkLeadEmailBody(
      {
        ...baseRequest,
        contact: { ...baseRequest.contact, notes: undefined },
      },
      baseComputation,
    );
    expect(text).toContain("Customer notes\n--------------\n(none)");
  });
});

describe("buildLeadSubjectSuffix", () => {
  it("formats the customer range", () => {
    expect(buildLeadSubjectSuffix(baseComputation)).toBe("$1,000 – $1,400");
  });
});