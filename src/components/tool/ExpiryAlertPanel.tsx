import { useMemo, useState } from 'react';
import { formatHumanDate } from '../../lib/calc/date';
import { fleetTopEntries } from '../../lib/calc/expiry';
import type { DriverRecord } from '../../lib/storage/schema';

interface Props {
  drivers: DriverRecord[];
  today: string;
  savedRulesVersion: string | null;
  currentRulesVersion: string;
}

const MAX_ACTION_ITEMS = 8;

function urgencyText(days: number): string {
  if (days < 0) {
    const abs = Math.abs(days);
    return `Overdue by ${abs} day${abs === 1 ? '' : 's'}`;
  }
  if (days === 0) return 'Due today';
  return `Due in ${days} day${days === 1 ? '' : 's'}`;
}

// F3-6 旅程钩子：30/60 天预警置顶（与 FleetSummary top3 速览差异化——
// 这里按 overdue / due_30 / due_60 分组计数，并全量列出需要行动的 overdue + due_30 项）
// + FMCSA 规则版本提示（真实对比保存时的 rulesVersion 与当前 RULES_VERSION）。
export default function ExpiryAlertPanel({
  drivers,
  today,
  savedRulesVersion,
  currentRulesVersion,
}: Props) {
  const [rulesDismissed, setRulesDismissed] = useState(false);
  const entries = useMemo(
    () => (today ? fleetTopEntries(drivers, today, 100) : []),
    [drivers, today],
  );

  const overdue = entries.filter((entry) => entry.item.status === 'overdue');
  const due30 = entries.filter((entry) => entry.item.status === 'due_30');
  const due60 = entries.filter((entry) => entry.item.status === 'due_60');
  // fleetTopEntries 已按剩余天数升序，overdue 全为负数 → 拼接后依然全局有序。
  const urgent = [...overdue, ...due30];
  const actionItems = urgent.slice(0, MAX_ACTION_ITEMS);

  const showRulesNotice = Boolean(
    savedRulesVersion && savedRulesVersion !== currentRulesVersion && !rulesDismissed,
  );

  if (!showRulesNotice && entries.length === 0) return null;

  return (
    <section className="alert-panel">
      {showRulesNotice ? (
        <div className="banner banner--info" role="status">
          <p>
            Your saved file used FMCSA rules {savedRulesVersion}. This page now uses{' '}
            {currentRulesVersion}. Your dates are unchanged — review any new requirements.
          </p>
          <div className="banner-actions">
            <button
              type="button"
              className="btn btn--ghost btn--small"
              onClick={() => setRulesDismissed(true)}
            >
              Dismiss
            </button>
          </div>
        </div>
      ) : null}

      {entries.length > 0 ? (
        <div className="alert-panel-body">
          <h3 id="alert-panel-title">Expiry alerts · next 60 days</h3>
          <p className="alert-chips">
            <span className="stamp stamp--overdue">{overdue.length} overdue</span>
            <span className="stamp stamp--due_30">{due30.length} due in 30 days</span>
            <span className="stamp stamp--due_60">{due60.length} due in 60 days</span>
          </p>
          {actionItems.length > 0 ? (
            <ul className="fleet-list">
              {actionItems.map((entry) => {
                const index = drivers.findIndex((driver) => driver.uuid === entry.driverId);
                const label = entry.driverLabel.trim() || `Driver ${index + 1}`;
                return (
                  <li className="fleet-row" key={`${entry.driverId}-${entry.item.ruleId}`}>
                    <div className="fleet-row-main">
                      <span className="fleet-driver">{label}</span>
                      <span className="fleet-doc">{entry.item.label}</span>
                      <span className="citation">{entry.item.citation}</span>
                    </div>
                    <div className="fleet-due">
                      <span>{formatHumanDate(entry.item.dueOn as string)}</span>
                      <span className={`stamp stamp--${entry.item.status}`}>
                        <span className="stamp-icon" aria-hidden="true">
                          ▲
                        </span>
                        {urgencyText(entry.item.daysRemaining as number)}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="alert-note">Nothing overdue or due within 30 days.</p>
          )}
          {urgent.length > actionItems.length ? (
            <p className="alert-note">
              and {urgent.length - actionItems.length} more urgent item
              {urgent.length - actionItems.length === 1 ? '' : 's'} — see each driver below.
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
