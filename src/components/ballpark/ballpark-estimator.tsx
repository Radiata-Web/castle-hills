"use client";

import { memo, useEffect, useReducer, useRef, useState } from "react";
import { ContactStep, type ContactFormOutput } from "@/components/ballpark/contact-step";
import {
  EMPTY_DRAFT,
  buildProjectSummary,
  draftToProject,
  type BallparkDraft,
} from "@/components/ballpark/draft";
import {
  INITIAL_FLOW,
  estimatorReducer,
  isContactVisible,
  isSubmitting,
} from "@/components/ballpark/estimator-flow";
import { EstimatorAside } from "@/components/ballpark/estimator-aside";
import {
  FIRST_ITEM_BY_SERVICE,
  enabledQuestions,
  type QuestionnaireStepId,
} from "@/components/ballpark/questions";
import { ProjectQuestionnaire } from "@/components/ballpark/project-questionnaire";
import { ProgressBar } from "@/components/ballpark/progress-bar";
import { ResultPanel } from "@/components/ballpark/result-panel";
import { TurnstileField } from "@/components/turnstile-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { EstimateSuccess, ServiceId } from "@/lib/ballpark";
import { PHONE_DISPLAY } from "@/lib/site";
import { TURNSTILE_ACTIONS } from "@/lib/turnstile-sitekey";

function newLeadId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return "00000000-0000-4000-8000-000000000000";
}

type ContactAndTurnstileProps = {
  contact: ContactFormOutput | null;
  honeypot: string;
  onHoneypotChange: (value: string) => void;
  submitting: boolean;
  turnstileToken: string | null;
  turnstileReset: number;
  turnstileHint: string | null;
  errorMessage: string | null;
  fieldErrors: Record<string, string>;
  contactVisible: boolean;
  progressCurrent: number;
  progressTotal: number;
  onToken: (token: string | null) => void;
  onWidgetError: (message: string) => void;
  onBack: () => void;
  onSubmit: (values: ContactFormOutput) => void;
};

/** Isolated from draft/questionnaire state so hidden contact doesn't re-render on every keystroke. */
const ContactAndTurnstile = memo(function ContactAndTurnstile({
  contact,
  honeypot,
  onHoneypotChange,
  submitting,
  turnstileToken,
  turnstileReset,
  turnstileHint,
  errorMessage,
  fieldErrors,
  contactVisible,
  progressCurrent,
  progressTotal,
  onToken,
  onWidgetError,
  onBack,
  onSubmit,
}: ContactAndTurnstileProps) {
  return (
    <div className={contactVisible ? "space-y-4" : "hidden"}>
      <ProgressBar current={progressCurrent} total={progressTotal} />
      {errorMessage ? (
        <Alert variant="destructive">
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      ) : null}
      {Object.keys(fieldErrors).length > 0 ? (
        <Alert variant="destructive">
          <AlertDescription>{Object.values(fieldErrors).join(" ")}</AlertDescription>
        </Alert>
      ) : null}
      <ContactStep
        defaultValues={contact ?? undefined}
        honeypot={honeypot}
        onHoneypotChange={onHoneypotChange}
        submitting={submitting}
        canSubmit={Boolean(turnstileToken)}
        verificationSlot={
          <>
            <TurnstileField
              action={TURNSTILE_ACTIONS.ballparkEstimate}
              resetSignal={turnstileReset}
              onToken={onToken}
              onWidgetError={onWidgetError}
            />
            {turnstileHint ? (
              <p className="mt-3 text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
                {turnstileHint}
              </p>
            ) : null}
          </>
        }
        onBack={onBack}
        onSubmit={onSubmit}
      />
    </div>
  );
});

export function BallparkEstimator() {
  const [flow, dispatch] = useReducer(estimatorReducer, INITIAL_FLOW);
  const [draft, setDraft] = useState<BallparkDraft>(EMPTY_DRAFT);
  const [item, setItem] = useState<QuestionnaireStepId>("services");
  const [errors, setErrors] = useState<Partial<Record<QuestionnaireStepId, string>>>({});
  const [contact, setContact] = useState<ContactFormOutput | null>(null);
  const [honeypot, setHoneypot] = useState("");
  const [leadId] = useState(newLeadId);
  const [result, setResult] = useState<EstimateSuccess | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [turnstileHint, setTurnstileHint] = useState<string | null>(null);

  const cardRef = useRef<HTMLElement>(null);
  const contactHeadingSynced = useRef(false);
  const resultHeadingSynced = useRef(false);
  /** Ignore dialog onOpenChange(false) when Add service closed it. */
  const skipUpsellDismissRef = useRef(false);
  /** Keep + onOpenChange can both fire; only one confirm POST. */
  const confirmStartedRef = useRef(false);
  /** Quiet confirm waiting for a fresh Turnstile token after reset. */
  const pendingConfirmRef = useRef(false);
  const flowRef = useRef(flow);
  flowRef.current = flow;
  const contactRef = useRef(contact);
  contactRef.current = contact;
  const turnstileTokenRef = useRef(turnstileToken);
  turnstileTokenRef.current = turnstileToken;
  const draftRef = useRef(draft);
  draftRef.current = draft;

  const submitRef = useRef<
    (
      contactValues: ContactFormOutput,
      token: string,
      intent: "estimate" | "confirm",
    ) => Promise<void>
  >(async () => {});

  useEffect(() => {
    try {
      sessionStorage.removeItem("ch-ballpark-draft");
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    if (!cardRef.current) return;
    const top = cardRef.current.getBoundingClientRect().top;
    if (top < 0) {
      cardRef.current.scrollIntoView({ block: "start" });
    }
  }, [item, flow.phase]);

  useEffect(() => {
    if (flow.phase === "contact" && !contactHeadingSynced.current) {
      contactHeadingSynced.current = true;
      const el = cardRef.current?.querySelector<HTMLElement>("h2");
      el?.focus();
    }
    if (flow.phase !== "contact") contactHeadingSynced.current = false;
  }, [flow.phase]);

  useEffect(() => {
    if (flow.phase === "result" && result && !resultHeadingSynced.current) {
      resultHeadingSynced.current = true;
      const el = cardRef.current?.querySelector<HTMLElement>("h2");
      el?.focus();
    }
    if (flow.phase !== "result") {
      resultHeadingSynced.current = false;
    }
  }, [flow.phase, result]);

  // Under-min upsell: wait for a fresh Turnstile token before opening (tokens are single-use).
  useEffect(() => {
    if (
      flow.phase !== "result" ||
      flow.staffNotified ||
      flow.upsell !== "none" ||
      flow.confirmSelection ||
      !result ||
      !turnstileToken ||
      !result.notices.some((n) => n.code === "project_minimum")
    ) {
      return;
    }
    const timer = window.setTimeout(() => dispatch({ type: "OPEN_UPSELL" }), 400);
    return () => window.clearTimeout(timer);
  }, [
    flow.phase,
    flow.staffNotified,
    flow.upsell,
    flow.confirmSelection,
    result,
    turnstileToken,
  ]);

  // Keep/dismiss confirm that started before the widget reminted a token.
  useEffect(() => {
    if (!pendingConfirmRef.current || !turnstileToken || !contactRef.current) return;
    pendingConfirmRef.current = false;
    void submitRef.current(contactRef.current, turnstileToken, "confirm");
  }, [turnstileToken]);

  async function submit(
    contactValues: ContactFormOutput,
    token: string,
    intent: "estimate" | "confirm",
  ) {
    const quiet = intent === "confirm" && flowRef.current.phase === "result" && result != null;
    dispatch({ type: "SUBMIT_START", intent, quiet });
    setErrorMessage(null);
    setFieldErrors({});

    try {
      const project = draftToProject(draftRef.current);
      const res = await fetch("/api/v1/estimate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          turnstileToken: token,
          leadId,
          website: honeypot || undefined,
          contact: {
            name: contactValues.name,
            email: contactValues.email,
            phone: contactValues.phone,
            zip: contactValues.zip,
            notes: contactValues.notes || undefined,
          },
          project,
          ...(intent === "confirm" ? { confirmSelection: true } : {}),
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as EstimateSuccess & {
        error?: string;
        fieldErrors?: Record<string, string>;
      };

      setTurnstileToken(null);
      setTurnstileReset((n) => n + 1);

      if (res.ok && payload.status === "ok") {
        const underMinimum = payload.notices.some((n) => n.code === "project_minimum");
        confirmStartedRef.current = false;
        pendingConfirmRef.current = false;
        setResult(payload);
        dispatch({ type: "SUBMIT_OK", underMinimum, intent });
        return;
      }

      if (intent === "confirm") {
        confirmStartedRef.current = false;
        pendingConfirmRef.current = false;
        dispatch({ type: "SUBMIT_FAIL", recovery: "contact", intent });
        setErrorMessage(
          res.status === 429
            ? "Too many tries in a short time. Please wait a minute and try again."
            : "Please complete verification so we can save your ballpark for the team.",
        );
        return;
      }

      if (res.status === 403) {
        setErrorMessage("We couldn't verify this request. Please try again.");
        dispatch({ type: "SUBMIT_FAIL", recovery: "contact", intent });
        return;
      }
      if (res.status === 429) {
        setErrorMessage("Too many tries in a short time. Please wait a minute and try again.");
        dispatch({ type: "SUBMIT_FAIL", recovery: "contact", intent });
        return;
      }
      if (res.status === 400 && payload.fieldErrors) {
        setFieldErrors(payload.fieldErrors);
        const projectError = Object.keys(payload.fieldErrors).some((k) =>
          k.startsWith("project."),
        );
        setErrorMessage("Please check the highlighted fields and try again.");
        dispatch({
          type: "SUBMIT_FAIL",
          recovery: projectError ? "project" : "contact",
          intent,
        });
        return;
      }
      if (res.status === 503 && payload.error === "pricing_unavailable") {
        setErrorMessage(
          `Online pricing isn't available right now. Call ${PHONE_DISPLAY} and we'll help right away.`,
        );
        dispatch({ type: "SUBMIT_FAIL", recovery: "error", intent });
        return;
      }

      setErrorMessage(
        `Something went wrong on our end. Call ${PHONE_DISPLAY} and we'll help right away.`,
      );
      dispatch({ type: "SUBMIT_FAIL", recovery: "error", intent });
    } catch {
      setTurnstileToken(null);
      setTurnstileReset((n) => n + 1);
      if (intent === "confirm") {
        confirmStartedRef.current = false;
        pendingConfirmRef.current = false;
        dispatch({ type: "SUBMIT_FAIL", recovery: "contact", intent });
        setErrorMessage("Please complete verification so we can save your ballpark for the team.");
        return;
      }
      setErrorMessage(
        `Something went wrong on our end. Call ${PHONE_DISPLAY} and we'll help right away.`,
      );
      dispatch({ type: "SUBMIT_FAIL", recovery: "error", intent });
    }
  }
  submitRef.current = submit;

  function beginConfirm() {
    const current = flowRef.current;
    if (!contactRef.current || current.staffNotified || confirmStartedRef.current) return;
    if (current.upsell !== "open") return;
    confirmStartedRef.current = true;
    dispatch({ type: "KEEP_OR_DISMISS_UPSELL" });
    const token = turnstileTokenRef.current;
    if (token) {
      void submitRef.current(contactRef.current, token, "confirm");
      return;
    }
    // Token still reminting after the estimate POST — wait instead of bouncing to contact.
    pendingConfirmRef.current = true;
    dispatch({ type: "SUBMIT_START", intent: "confirm", quiet: true });
  }

  function handleContactSubmit(values: ContactFormOutput) {
    setContact(values);
    const token = turnstileTokenRef.current;
    if (!token) {
      setErrorMessage("Please complete the human verification challenge.");
      return;
    }
    void submitRef.current(
      values,
      token,
      flowRef.current.confirmSelection ? "confirm" : "estimate",
    );
  }

  function handleProjectComplete() {
    if (contactRef.current) {
      const token = turnstileTokenRef.current;
      if (!token) {
        dispatch({ type: "GOTO_CONTACT" });
        setErrorMessage("Please complete the human verification challenge.");
        return;
      }
      void submitRef.current(contactRef.current, token, "estimate");
      return;
    }
    dispatch({ type: "GOTO_CONTACT" });
  }

  function handleAddService(service: ServiceId) {
    skipUpsellDismissRef.current = true;
    confirmStartedRef.current = false;
    pendingConfirmRef.current = false;
    const nextServices = draft.services.includes(service)
      ? draft.services
      : [...draft.services, service];
    setDraft({ ...draft, services: nextServices });
    setItem(FIRST_ITEM_BY_SERVICE[service]);
    dispatch({ type: "ADD_SERVICE" });
  }

  function handleMinimumOpenChange(open: boolean) {
    if (!open) {
      if (!skipUpsellDismissRef.current) beginConfirm();
      skipUpsellDismissRef.current = false;
    }
  }

  function handleKeepMinimum() {
    beginConfirm();
  }

  const contactBackRef = useRef(() => {});
  contactBackRef.current = () => {
    confirmStartedRef.current = false;
    pendingConfirmRef.current = false;
    const enabled = enabledQuestions(draftRef.current.services);
    setItem(enabled[enabled.length - 1]?.name ?? "services");
    dispatch({ type: "GOTO_PROJECT" });
  };
  const onContactBack = useRef(() => contactBackRef.current()).current;

  const handleContactSubmitRef = useRef(handleContactSubmit);
  handleContactSubmitRef.current = handleContactSubmit;
  const onContactSubmit = useRef((values: ContactFormOutput) => {
    handleContactSubmitRef.current(values);
  }).current;

  const onTurnstileToken = useRef((token: string | null) => {
    setTurnstileToken(token);
    if (token) setTurnstileHint(null);
  }).current;

  const onTurnstileError = useRef((message: string) => {
    setTurnstileHint(message);
  }).current;

  const enabledCount = enabledQuestions(draft.services).length;
  const contactProgressCurrent = enabledCount + 1;
  const contactProgressTotal = enabledCount + 1;
  const contactVisible = isContactVisible(flow);
  const submitting = isSubmitting(flow);

  return (
    <div className="space-y-6">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-12 items-start">
        <section
          ref={cardRef}
          aria-label="Ballpark estimate questions"
          className="rounded-2xl bg-card border border-transparent shadow-[0_1px_2px_oklch(0_0_0/0.06),0_8px_24px_-8px_oklch(0_0_0/0.12)] p-5 sm:p-8"
        >
          {flow.phase === "project" ? (
            <ProjectQuestionnaire
              draft={draft}
              onDraftChange={setDraft}
              item={item}
              onItemChange={setItem}
              errors={errors}
              onErrorsChange={setErrors}
              onComplete={handleProjectComplete}
            />
          ) : null}

          {flow.contactMounted ? (
            <ContactAndTurnstile
              contact={contact}
              honeypot={honeypot}
              onHoneypotChange={setHoneypot}
              submitting={submitting}
              turnstileToken={turnstileToken}
              turnstileReset={turnstileReset}
              turnstileHint={turnstileHint}
              errorMessage={
                contactVisible || flow.upsell === "confirming" ? errorMessage : null
              }
              fieldErrors={contactVisible ? fieldErrors : {}}
              contactVisible={contactVisible}
              progressCurrent={contactProgressCurrent}
              progressTotal={contactProgressTotal}
              onToken={onTurnstileToken}
              onWidgetError={onTurnstileError}
              onBack={onContactBack}
              onSubmit={onContactSubmit}
            />
          ) : null}

          {flow.phase === "result" && result ? (
            <ResultPanel
              result={result}
              summary={buildProjectSummary(draft)}
              minimumOpen={flow.upsell === "open"}
              onMinimumOpenChange={handleMinimumOpenChange}
              onAddService={handleAddService}
              onKeepMinimum={handleKeepMinimum}
              onEdit={() => {
                confirmStartedRef.current = false;
                pendingConfirmRef.current = false;
                setItem("services");
                dispatch({ type: "GOTO_PROJECT" });
              }}
            />
          ) : null}

          {flow.phase === "error" ? (
            <div className="space-y-4">
              <Alert variant="destructive">
                <AlertDescription>{errorMessage}</AlertDescription>
              </Alert>
              <button
                type="button"
                className="text-sm font-medium text-primary underline underline-offset-4"
                onClick={() => dispatch({ type: "RETRY_FROM_ERROR", hasContact: Boolean(contact) })}
              >
                Try again
              </button>
            </div>
          ) : null}
        </section>

        <EstimatorAside />
      </div>

      <p className="text-sm text-zinc-500 text-pretty">
        Ballpark ranges are for planning only. Final pricing follows a free in-person visit.
      </p>
    </div>
  );
}
