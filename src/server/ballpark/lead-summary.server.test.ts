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
  it("includes scope, internal charges, and customer range without fluff", () => {
    const text = formatBallparkLeadEmailBody(baseRequest, baseComputation);

    expect(text).toContain("Contact\n-------");
    expect(text).toContain("Name: Jordan Example");
    expect(text).toContain("ZIP: 75001");
    expect(text).toContain("Lead ID: 550e8400-e29b-41d4-a716-446655440000");
    expect(text.match(/Lead ID:/g)?.length).toBe(1);

    expect(text).toContain("Customer answers (scope)");
    expect(text).toContain("Fence staining: 200 ft × 6 ft = 1200 sq ft");

    expect(text).toContain("Internal charge (from pricing)");
    expect(text).toContain("Fence staining: $1,200");
    expect(text).toContain("Total (internal): $1,200");

    expect(text).toContain("Range shown to customer");
    expect(text).toContain("$1,000 – $1,400");

    expect(text).toContain("Customer notes");
    expect(text).toContain("Gate code 1234");

    expect(text).not.toContain("Disclaimer");
    expect(text).not.toContain("non-binding ballpark estimate");
    expect(text).not.toContain("Notices");
    expect(text).not.toContain("Bundle discount");
    expect(text).not.toContain("bundle_discount");
    expect(text).not.toContain("(469) 225-8434");
  });

  it("notes when the project minimum raised the customer range", () => {
    const text = formatBallparkLeadEmailBody(baseRequest, {
      ...baseComputation,
      minimumApplied: true,
      range: { low: 1000, high: 1000, currency: "USD" },
    });
    expect(text).toContain("project minimum raised the customer-facing range");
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