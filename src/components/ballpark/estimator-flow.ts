/**
 * Ballpark estimator UI flow — phase + under-minimum staff-notify as one machine.
 * Keeps "email only when selection is final" transitions explicit.
 */

export type FlowPhase = "project" | "contact" | "submitting" | "result" | "error";

/** Why contact/submit is running — estimate vs finalize-after-Keep. */
export type SubmitIntent = "estimate" | "confirm";

export type UpsellState =
  /** Result is above minimum, or under-min already finalized. */
  | "none"
  /** Under-min dialog is open — staff email deferred. */
  | "open"
  /** Quiet confirm in flight while result stays on screen. */
  | "confirming";

export type EstimatorFlow = {
  phase: FlowPhase;
  /** Contact + Turnstile stay mounted after first visit. */
  contactMounted: boolean;
  upsell: UpsellState;
  /** Next submit should send confirmSelection. */
  confirmSelection: boolean;
  /** Staff already notified for the current result (blocks duplicate Keep). */
  staffNotified: boolean;
};

export type EstimatorEvent =
  | { type: "GOTO_PROJECT" }
  | { type: "GOTO_CONTACT"; confirmSelection?: boolean; clearErrorFocus?: boolean }
  | { type: "SUBMIT_START"; intent: SubmitIntent; quiet?: boolean }
  | {
      type: "SUBMIT_OK";
      /** True when the public result includes project_minimum. */
      underMinimum: boolean;
      intent: SubmitIntent;
    }
  | { type: "SUBMIT_FAIL"; recovery: "contact" | "project" | "error"; intent: SubmitIntent }
  | { type: "OPEN_UPSELL" }
  | { type: "ADD_SERVICE" }
  | { type: "KEEP_OR_DISMISS_UPSELL" }
  | { type: "RETRY_FROM_ERROR"; hasContact: boolean };

export const INITIAL_FLOW: EstimatorFlow = {
  phase: "project",
  contactMounted: false,
  upsell: "none",
  confirmSelection: false,
  staffNotified: false,
};

export function estimatorReducer(state: EstimatorFlow, event: EstimatorEvent): EstimatorFlow {
  switch (event.type) {
    case "GOTO_PROJECT":
      return {
        ...state,
        phase: "project",
        upsell: "none",
        confirmSelection: false,
      };

    case "GOTO_CONTACT":
      return {
        ...state,
        phase: "contact",
        contactMounted: true,
        upsell: "none",
        confirmSelection: event.confirmSelection ?? state.confirmSelection,
      };

    case "SUBMIT_START": {
      const quiet = Boolean(event.quiet && state.phase === "result");
      return {
        ...state,
        phase: quiet ? "result" : "submitting",
        contactMounted: true,
        confirmSelection: event.intent === "confirm",
        upsell: event.intent === "confirm" && quiet ? "confirming" : state.upsell,
      };
    }

    case "SUBMIT_OK": {
      if (event.intent === "confirm") {
        return {
          ...state,
          phase: "result",
          upsell: "none",
          confirmSelection: false,
          staffNotified: true,
        };
      }
      // Fresh estimate — staff notified by server only when not under minimum.
      return {
        ...state,
        phase: "result",
        upsell: "none",
        confirmSelection: false,
        staffNotified: !event.underMinimum,
      };
    }

    case "SUBMIT_FAIL": {
      if (event.intent === "confirm") {
        return {
          ...state,
          phase: "contact",
          contactMounted: true,
          upsell: "none",
          confirmSelection: true,
          staffNotified: false,
        };
      }
      return {
        ...state,
        phase: event.recovery,
        contactMounted: event.recovery === "contact" || state.contactMounted,
        upsell: "none",
        confirmSelection: false,
      };
    }

    case "OPEN_UPSELL":
      if (state.phase !== "result" || state.staffNotified) return state;
      return { ...state, upsell: "open" };

    case "ADD_SERVICE":
      return {
        ...state,
        phase: "project",
        upsell: "none",
        confirmSelection: false,
        // Under-min result was never emailed; next estimate submit is a new selection.
        staffNotified: false,
      };

    case "KEEP_OR_DISMISS_UPSELL":
      if (state.upsell !== "open" || state.staffNotified) {
        return { ...state, upsell: "none" };
      }
      // Caller starts confirm submit or routes to contact for Turnstile.
      return { ...state, upsell: "none", confirmSelection: true };

    case "RETRY_FROM_ERROR":
      return {
        ...state,
        phase: event.hasContact ? "contact" : "project",
        contactMounted: event.hasContact || state.contactMounted,
        upsell: "none",
        confirmSelection: false,
      };

    default:
      return state;
  }
}

export function isContactVisible(flow: EstimatorFlow): boolean {
  return flow.phase === "contact" || flow.phase === "submitting";
}

export function isSubmitting(flow: EstimatorFlow): boolean {
  return flow.phase === "submitting" || flow.upsell === "confirming";
}
