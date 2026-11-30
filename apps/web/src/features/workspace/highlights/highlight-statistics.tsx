import type { ReactNode } from "react";
import { useLocale } from "../../../shared/messages.ts";
import { TradeSideBadge } from "../../../shared/ui/direction-badge.tsx";
import { InstrumentLabel } from "../../../shared/ui/instrument-label.tsx";
import { Panel } from "../../../shared/ui/layout.tsx";
import { MetricBar } from "../../../shared/ui/metric-bar.tsx";
import { METRIC_TONE } from "../../../shared/ui/metric-constants.ts";
import { PlanPlaybookLink } from "../../plans/editor/plan-playbook.tsx";
import { highlightFrequencies } from "./highlight-frequencies.ts";
import { useHighlightMessages } from "./messages.ts";
import type { HighlightRecord } from "./types.ts";

export function HighlightStatistics({
  rows,
}: {
  rows: readonly HighlightRecord[];
}) {
  const { t, format } = useLocale();
  const h = useHighlightMessages();
  const data = highlightFrequencies(rows, format.money);

  function display<Value extends string>(
    items: readonly { value: Value | undefined; count: number }[],
    label: (value: Value) => ReactNode = (value) => value,
  ) {
    return items.map(({ value, count }) => ({
      key: value === undefined ? "unknown" : "value-" + value,
      name: value === undefined ? h.frequencyUnknown : label(value),
      count,
      unknown: value === undefined,
    }));
  }

  const groups = [
    {
      label: t.symbol,
      items: display(data.symbols, (symbol) => (
        <InstrumentLabel symbol={symbol} />
      )),
    },
    {
      label: h.market,
      items: display(data.markets, (market) => h.markets[market]),
    },
    { label: h.timeframe, items: display(data.timeframes) },
    { label: h.style, items: display(data.styles) },
    {
      label: t.side,
      items: display(data.directions, (side) => <TradeSideBadge side={side} />),
    },
    { label: h.model, items: display(data.models) },
    {
      label: h.playbook,
      items: display(data.playbooks, (id) => (
        <PlanPlaybookLink reference={{ id }} />
      )),
    },
    { label: h.type, items: display(data.types, (type) => h.types[type]) },
    { label: h.rr, items: display(data.ratios) },
  ];

  return (
    <Panel title={h.frequencyTitle}>
      <div className="highlight-frequencies">
        {groups.map(({ label, items }) => (
          <section
            className="highlight-frequency"
            aria-label={label}
            key={label}
          >
            <h3>{label}</h3>
            <dl>
              {items.map(({ key, name, count, unknown }) => (
                <div key={key} className={unknown ? "subdued" : undefined}>
                  <dt>{name}</dt>
                  <dd>{format.integer.format(count)}</dd>
                  <dd
                    className="highlight-frequency-progress"
                    aria-hidden="true"
                  >
                    <MetricBar
                      segments={[
                        {
                          tone: unknown
                            ? METRIC_TONE.MUTED
                            : METRIC_TONE.ACCENT,
                          ratio: count / rows.length,
                        },
                      ]}
                    />
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </Panel>
  );
}
