import { describe, expect, it } from "vite-plus/test";
import type { EstimateRequestNormalized } from "@/lib/ballpark";
import type { BallparkComputation } from "@/server/ballpark/compute.server";
import {
  buildLeadSubjectSuffix,
  formatBallparkLeadEmailBody,
  formatServicesTable,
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
  rangeWithBundle: { low: 900, high: 1200, currency: "USD" },
  bundleEligible: false,
  bundleDiscountPercentLabel: "10",
  notices: [
    {
      code: "bundle_discount",
      message: "Bundle discount info for the customer.",
    },
  ],
  minimumApplied: false,
};

describe("formatServicesTable", () => {
  it("aligns Service | Answers | Charge columns", () => {
    const lines = formatServicesTable([
      {
        service: "fence",
        label: "Fence staining",
        amount: 1200,
        detail: "200 ft × 6 ft = 1200 sq ft",
      },
      {
        service: "deck",
        label: "Deck staining",
        amount: 400,
        detail: "200 sq ft",
      },
    ]);

    expect(lines[0]).toMatch(/^Service\s+Answers\s+Charge$/);
    expect(lines[1]).toMatch(/^-+\s+-+\s+-+$/);
    expect(lines[2]).toContain("Fence staining");
    expect(lines[2]).toContain("200 ft × 6 ft = 1200 sq ft");
    expect(lines[2]).toContain("$1,200");
    expect(lines[3]).toContain("Deck staining");
    expect(lines[3]).toContain("$400");

    const chargeStart = lines[0]!.indexOf("Charge");
    expect(lines[2]!.indexOf("$1,200")).toBe(chargeStart);
    expect(lines[3]!.indexOf("$400")).toBe(chargeStart);
  });
});

describe("formatBallparkLeadEmailBody", () => {
  it("includes scope table, internal charges, bundle status, and both ranges", () => {
    const text = formatBallparkLeadEmailBody(baseRequest, baseComputation);

    expect(text).toContain("Contact\n-------");
    expect(text).toContain("Name: Jordan Example");
    expect(text).toContain("ZIP: 75001");
    expect(text).toContain("Lead ID: 550e8400-e29b-41d4-a716-446655440000");
    expect(text.match(/Lead ID:/g)?.length).toBe(1);

    expect(text).toContain("Customer answers (scope)");
    expect(text).toContain("Service");
    expect(text).toContain("Answers");
    expect(text).toContain("Charge");
    expect(text).toContain("Fence staining");
    expect(text).toContain("200 ft × 6 ft = 1200 sq ft");
    expect(text).toContain("$1,200");

    expect(text).toContain("Internal charge (from pricing)");
    expect(text).toContain("Total (internal): $1,200");
    expect(text).toContain("Bundle discount: Does not apply (single service; 10% if bundled)");

    expect(text).toContain("Range shown to customer");
    expect(text).toContain("Shown to customer (without bundle): $1,000 – $1,400");
    expect(text).toContain("With 10% bundle discount: $900 – $1,200");

    expect(text).toContain("Customer notes");
    expect(text).toContain("Gate code 1234");

    expect(text).not.toContain("Disclaimer");
    expect(text).not.toContain("non-binding ballpark estimate");
    expect(text).not.toContain("Notices");
    expect(text).not.toContain("Bundle discount info for the customer");
  });

  it("labels bundle as applies when eligible", () => {
    const text = formatBallparkLeadEmailBody(baseRequest, {
      ...baseComputation,
      lineItems: [
        ...baseComputation.lineItems,
        {
          service: "deck",
          label: "Deck staining",
          amount: 400,
          detail: "200 sq ft",
        },
      ],
      subtotal: 1600,
      bundleEligible: true,
      rangeWithBundle: { low: 1300, high: 1600, currency: "USD" },
    });
    expect(text).toContain("Bundle discount: Applies (10% — 2 services)");
    expect(text).toContain("With 10% bundle discount: $1,300 – $1,600");
    expect(text).toContain("Deck staining");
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