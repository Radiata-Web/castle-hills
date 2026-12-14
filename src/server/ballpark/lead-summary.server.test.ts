import { describe, expect, it } from "vite-plus/test";
import type { EstimateRequestNormalized } from "@/lib/ballpark";
import type { BallparkComputation } from "@/server/ballpark/compute.server";
import {
  buildLeadSubjectSuffix,
  formatBallparkLeadEmailBody,
  formatSelectionBullets,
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

describe("formatSelectionBullets", () => {
  it("formats each service as Label: answers (charge: $)", () => {
    const lines = formatSelectionBullets([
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

    expect(lines).toEqual([
      "Fence staining: 200 ft × 6 ft = 1200 sq ft (charge: $1,200)",
      "Deck staining: 200 sq ft (charge: $400)",
    ]);
  });
});

describe("formatBallparkLeadEmailBody", () => {
  it("uses headings with bullet lines, colons, and no table/em dashes", () => {
    const text = formatBallparkLeadEmailBody(baseRequest, baseComputation);

    expect(text).toContain("Castle Hills: ballpark estimate lead");
    expect(text).not.toContain("Castle Hills —");
    expect(text).not.toContain("—");
    expect(text).not.toMatch(/\n-{3,}/);

    expect(text).toContain("Contact\n- Name: Jordan Example");
    expect(text).toContain("- Email: jordan@example.com");
    expect(text).toContain("- ZIP: 75001");
    expect(text).toContain("- Lead ID: 550e8400-e29b-41d4-a716-446655440000");
    expect(text.match(/Lead ID:/g)?.length).toBe(1);

    expect(text).toContain("Selections");
    expect(text).toContain(
      "- Fence staining: 200 ft × 6 ft = 1200 sq ft (charge: $1,200)",
    );
    expect(text).not.toContain("Service");
    expect(text).not.toMatch(/^Service\s+Answers\s+Charge$/m);

    expect(text).toContain("Internal charge (from rates)");
    expect(text).toContain("- Total (internal): $1,200");
    expect(text).toContain(
      "- Bundle discount: Does not apply (single service; 10% if bundled)",
    );

    expect(text).toContain("Range shown");
    expect(text).toContain("- Without bundle: $1,000 – $1,400");
    expect(text).toContain("- With 10% bundle discount: $900 – $1,200");

    expect(text).toContain("Notes\n- Gate code 1234");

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
    expect(text).toContain("- Bundle discount: Applies (10%: 2 services)");
    expect(text).toContain("- With 10% bundle discount: $1,300 – $1,600");
    expect(text).toContain("- Deck staining: 200 sq ft (charge: $400)");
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
    expect(text).toContain("Notes\n- (none)");
  });
});

describe("buildLeadSubjectSuffix", () => {
  it("formats the customer range", () => {
    expect(buildLeadSubjectSuffix(baseComputation)).toBe("$1,000 – $1,400");
  });
});
