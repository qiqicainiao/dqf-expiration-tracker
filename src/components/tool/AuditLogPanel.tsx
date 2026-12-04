import { useMemo } from 'react';
import type { AuditLogEntry } from '../../lib/storage/schema';

interface Props {
  entries: AuditLogEntry[];
}

const MAX_VISIBLE = 8;

function relativeTime(iso: string, now: number): string {
  const time = Date.parse(iso);
  if (!Number.isFinite(time)) return 'recently';
  const diffMs = Math.max(0, now - time);
  if (diffMs < 60_000) return 'just now';
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} d ago`;
  return new Date(time).toLocaleDateString();
}

// F3-6 功能⑥：历史更新日志展示。数据来自 store.auditLog（本地，保存成功才写入）。
export default function AuditLogPanel({ entries }: Props) {
  const visible = useMemo(() => entries.slice(0, MAX_VISIBLE), [entries]);
  if (visible.length === 0) return null;
  const now = Date.now();

  return (
    <section className="audit-log" aria-labelledby="audit-log-title">
      <h3 id="audit-log-title">Update history</h3>
      <p className="audit-log-note">
        Latest {visible.length} change{visible.length === 1 ? '' : 's'} in this browser
        {entries.length > visible.length ? ` · ${entries.length} total` : ''}. Stored locally,
        never uploaded.
      </p>
      <ul className="audit-log-list">
        {visible.map((entry) => (
          <li className="audit-log-row" key={entry.uuid}>
            <span className="audit-log-time">{relativeTime(entry.timestamp, now)}</span>
            <span className="audit-log-summary">{entry.summary}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
