import { describe, expect, it } from "vite-plus/test";
import {
  INITIAL_FLOW,
  estimatorReducer,
  type EstimatorFlow,
} from "@/components/ballpark/estimator-flow";

function reduce(events: Parameters<typeof estimatorReducer>[1][], start = INITIAL_FLOW) {
  return events.reduce<EstimatorFlow>((state, event) => estimatorReducer(state, event), start);
}

describe("estimatorReducer under-minimum notify flow", () => {
  it("defers staff notify on under-minimum, then notifies only after keep/confirm", () => {
    const afterEstimate = reduce([
      { type: "SUBMIT_START", intent: "estimate" },
      { type: "SUBMIT_OK", underMinimum: true, intent: "estimate" },
      { type: "OPEN_UPSELL" },
    ]);
    expect(afterEstimate).toMatchObject({
      phase: "result",
      upsell: "open",
      staffNotified: false,
      confirmSelection: false,
    });

    const afterKeep = reduce([{ type: "KEEP_OR_DISMISS_UPSELL" }], afterEstimate);
    expect(afterKeep).toMatchObject({
      upsell: "none",
      confirmSelection: true,
      staffNotified: false,
    });

    const afterConfirm = reduce(
      [
        { type: "SUBMIT_START", intent: "confirm", quiet: true },
        { type: "SUBMIT_OK", underMinimum: true, intent: "confirm" },
      ],
      afterKeep,
    );
    expect(afterConfirm).toMatchObject({
      phase: "result",
      upsell: "none",
      confirmSelection: false,
      staffNotified: true,
    });
  });

  it("add-service abandons upsell without marking staff notified", () => {
    const afterAdd = reduce([
      { type: "SUBMIT_START", intent: "estimate" },
      { type: "SUBMIT_OK", underMinimum: true, intent: "estimate" },
      { type: "OPEN_UPSELL" },
      { type: "ADD_SERVICE" },
    ]);
    expect(afterAdd).toMatchObject({
      phase: "project",
      upsell: "none",
      confirmSelection: false,
      staffNotified: false,
    });
  });

  it("marks staff notified immediately when the estimate is above minimum", () => {
    const after = reduce([
      { type: "SUBMIT_START", intent: "estimate" },
      { type: "SUBMIT_OK", underMinimum: false, intent: "estimate" },
    ]);
    expect(after).toMatchObject({
      phase: "result",
      upsell: "none",
      staffNotified: true,
    });
    expect(estimatorReducer(after, { type: "OPEN_UPSELL" }).upsell).toBe("none");
  });
});
