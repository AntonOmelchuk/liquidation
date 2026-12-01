import { ICON_ACTION } from "../../../shared/ui/constants.ts";
import { IconAction } from "../../../shared/ui/icon-action.tsx";
import { PLAN_ACTION } from "@liquidation/domain/plans/constants";
import { TRASH_KIND } from "@liquidation/domain/journal/trash/constants";
import { DeleteRecord } from "../../trash/delete-record.tsx";
import { planExecution } from "@liquidation/domain/plans/plan-execution";
import { getPlanVoiding } from "@liquidation/domain/plans/plan-lifecycle";
import {
  isLegacyPlanReview,
  isStructuredPlanReview,
} from "@liquidation/domain/plans/plan-review";
import { useEffect, useId, useRef, useState } from "react";
import { PAGE_HASHES, PAGE_VIEW } from "../../../app/constants.ts";
import { planHref } from "../../../app/page.ts";
import { ScreenshotGallery } from "../../../shared/screenshots/screenshot-gallery.tsx";
import { InstrumentIcons } from "../../../shared/ui/instrument-picker.tsx";
import { Panel } from "../../../shared/ui/layout.tsx";
import { useJournal } from "../../journal/data/store.ts";
import { usePlaybookMessages } from "../../playbooks/messages.ts";
import { PlanPlaybookLink } from "../editor/plan-playbook.tsx";
import {
  PlanAnalysis,
  PlanSetupDetails,
} from "../editor/plan-setup-fields.tsx";
import { usePlanMessages } from "../messages.ts";
import { PlanUnavailable } from "../plan-unavailable.tsx";
import { ActivityForm, PlanActivity } from "./plan-activity.tsx";
import { PlanNarrativeLabel, PlanSpan, PlanStatusChip } from "./plan-facts.tsx";
import { PlanLinkedTrades } from "./plan-linked-trades.tsx";
import { PlanReviewFacts } from "./plan-review-facts.tsx";

export function PlanDetailsPage({ id }: { id: string }) {
  const p = usePlanMessages();
  const b = usePlaybookMessages();
  const plan = useJournal((state) =>
    state.plans.find((item) => item.id === id),
  );
  const allTrades = useJournal((state) => state.trades);
  const allPositions = useJournal((state) => state.positions);
  const [action, setAction] = useState<
    typeof PLAN_ACTION.VOID | typeof PLAN_ACTION.RESTORE | null
  >(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const actionPanel = useId();

  const loaded = Boolean(plan);
  useEffect(() => {
    if (loaded && heading.current) {
      window.scrollTo(0, 0);
      heading.current.focus({ preventScroll: true });
    }
  }, [id, loaded]);

  if (!plan) return <PlanUnavailable />;

  const trades = (allTrades ?? []).filter(({ planId }) => planId === id);
  const positions = allPositions.filter(({ planId }) => planId === id);
  const { setup, originalSetup, recap, review } = plan;
  const voiding = getPlanVoiding(plan);
  const structuredReview = isStructuredPlanReview(review) ? review : undefined;
  const legacyReview = isLegacyPlanReview(review);

  return (
    <main className="plan-detail-page">
      <a className="plan-back" href={PAGE_HASHES.plans}>
        ← {p.back}
      </a>
      <div className="page-heading plan-detail-heading">
        <div>
          <h1 ref={heading} tabIndex={-1}>
            {setup.title}
          </h1>
          <div className="plan-detail-meta">
            <span className="instrument-label">
              <InstrumentIcons symbol={setup.symbol} />
              {setup.symbol}
            </span>
            <PlanNarrativeLabel setup={setup} />
            <PlanSpan setup={setup} />
            {setup.playbook && (
              <span>
                {b.link} · <PlanPlaybookLink reference={setup.playbook} />
              </span>
            )}
          </div>
        </div>
        <div className="plan-actions">
          <DeleteRecord
            kind={TRASH_KIND.PLAN}
            recordKey={plan.id}
            revision={plan.revision}
            disabled={action !== null}
            afterDelete={() => {
              window.location.hash = PAGE_HASHES.plans;
            }}
          />
          <IconAction
            icon={voiding ? ICON_ACTION.RESTORE : ICON_ACTION.VOID}
            label={voiding ? p.restorePlan : p.voidPlan}
            disabled={action !== null}
            aria-expanded={action !== null}
            aria-controls={action !== null ? actionPanel : undefined}
            onClick={() =>
              setAction(voiding ? PLAN_ACTION.RESTORE : PLAN_ACTION.VOID)
            }
          />
          <IconAction
            icon={ICON_ACTION.EDIT}
            label={p.edit}
            href={planHref(id, PLAN_ACTION.EDIT)}
          />
        </div>
      </div>
      <div className="layout">
        {action && (
          <div id={actionPanel}>
            <Panel title={p.overview}>
              <ActivityForm
                plan={plan}
                activity={action}
                finish={() => setAction(null)}
              />
            </Panel>
          </div>
        )}
        {Boolean(setup.analysis?.length) && (
          <Panel title={p.analysis}>
            <PlanAnalysis blocks={setup.analysis} />
          </Panel>
        )}
        <Panel title={p.execution} detail={<PlanStatusChip plan={plan} />}>
          <PlanSetupDetails setup={setup} analysis={false} />
          {originalSetup && (
            <details className="plan-original">
              <summary>{p.original}</summary>
              <PlanSetupDetails setup={originalSetup} />
            </details>
          )}
        </Panel>
        <PlanActivity plan={plan} />
        <Panel
          title={p.recap}
          detail={
            recap || structuredReview ? (
              <IconAction
                icon={ICON_ACTION.EDIT}
                label={p.editReview}
                href={planHref(id, PAGE_VIEW.REVIEW)}
              />
            ) : (
              <a
                className="action-link secondary"
                href={planHref(id, PAGE_VIEW.REVIEW)}
              >
                {p.addReview}
              </a>
            )
          }
        >
          {structuredReview && <PlanReviewFacts review={structuredReview} />}
          {legacyReview && (
            <p className="plan-field-hint">{p.legacyReviewHint}</p>
          )}
          {recap ? (
            <>
              {recap.text && <p className="plan-prose">{recap.text}</p>}
              <ScreenshotGallery ids={recap.screenshotIds} />
            </>
          ) : !structuredReview && !legacyReview ? (
            <p>{p.noRecap}</p>
          ) : null}
        </Panel>
        <PlanLinkedTrades
          planId={id}
          data={planExecution(plan, trades, positions)}
          trades={trades}
          positions={positions}
        />
      </div>
    </main>
  );
}
