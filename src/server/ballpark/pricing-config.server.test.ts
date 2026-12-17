import { describe, expect, it } from "vite-plus/test";
import {
  __resetPricingConfigCacheForTests,
  loadPricingConfig,
  type PricingConfig,
} from "@/server/ballpark/pricing-config.server";

const validPricing: PricingConfig = {
  version: 1,
  fencePerSqft: 0.85,
  deckPerSqft: 6.5,
  pergolaPerSqft: 6.5,
  garageSingleEach: 500,
  garageDoubleEach: 1200,
  frontDoorOneSideEach: 500,
  frontDoorBothSidesEach: 1000,
  shutterFirstFloorPair: 300,
  shutterSecondFloorPair: 450,
  projectMinimum: 1000,
  bundleDiscountPercent: 10,
  rangeLowFactor: 0.9,
  rangeHighFactor: 1.15,
  roundTo: 50,
};

describe("loadPricingConfig", () => {
  it("accepts a JSON string (e.g. serialized config)", () => {
    __resetPricingConfigCacheForTests();
    const cfg = loadPricingConfig({
      BALLPARK_PRICING_JSON: JSON.stringify(validPricing),
    });
    expect(cfg).toEqual(validPricing);
  });

  it("accepts an already-parsed object (dashboard json binding) without throwing", () => {
    __resetPricingConfigCacheForTests();
    // Dashboard / Workers API json bindings inject objects — `.trim()` would throw.
    const cfg = loadPricingConfig({
      BALLPARK_PRICING_JSON: { ...validPricing },
    });
    expect(cfg).toEqual(validPricing);
  });

  it("returns null for missing or empty values", () => {
    __resetPricingConfigCacheForTests();
    expect(loadPricingConfig({})).toBeNull();
    expect(loadPricingConfig({ BALLPARK_PRICING_JSON: "  " })).toBeNull();
  });
});
