/**
 * Client logic for the /toolbox/ pages. Local only: no upload, no storage.
 */

const el = (tag: string, text?: string, className?: string): HTMLElement => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
};

const copyText = async (text: string): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    area.remove();
    return ok;
  }
};

const startOfToday = (): number => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today.getTime();
};

const parseDate = (value: string): number | null => {
  if (!value) return null;
  const time = new Date(`${value}T00:00:00`).getTime();
  return Number.isFinite(time) ? time : null;
};

const daysBetween = (target: number): number => Math.round((target - startOfToday()) / 86400000);

function initExpiryReminder(root: HTMLElement) {
  const button = root.querySelector<HTMLButtonElement>('[data-action="check"]');
  const out = root.querySelector<HTMLElement>('#er-result');
  if (!button || !out) return;

  button.addEventListener('click', () => {
    const medical = parseDate(root.querySelector<HTMLInputElement>('#er-medical')?.value ?? '');
    const cdl = parseDate(root.querySelector<HTMLInputElement>('#er-cdl')?.value ?? '');
    const mvr = parseDate(root.querySelector<HTMLInputElement>('#er-mvr')?.value ?? '');
    const windowDays = Number(root.querySelector<HTMLSelectElement>('#er-window')?.value ?? '60') || 60;

    const items: { label: string; target: number }[] = [];
    if (medical !== null) items.push({ label: "Medical examiner's certificate", target: medical });
    if (cdl !== null) items.push({ label: "Commercial driver's licence", target: cdl });
    if (mvr !== null) items.push({ label: 'Next MVR review', target: mvr + 365 * 86400000 });

    out.replaceChildren();
    if (!items.length) {
      out.append(el('p', 'Enter at least one date to check.', 'tb-score'));
      return;
    }

    const rows = items
      .map((item) => ({ ...item, days: daysBetween(item.target) }))
      .sort((a, b) => a.days - b.days);

    const expired = rows.filter((row) => row.days < 0).length;
    const due = rows.filter((row) => row.days >= 0 && row.days <= windowDays).length;
    out.append(el('p', `${expired} expired, ${due} due within ${windowDays} days.`, 'tb-score'));

    const table = el('table') as HTMLTableElement;
    const thead = el('thead') as HTMLTableHeadElement;
    const head = el('tr') as HTMLTableRowElement;
    for (const label of ['Document', 'Status', 'Days']) {
      const th = el('th', label);
      th.scope = 'col';
      head.append(th);
    }
    thead.append(head);
    const tbody = el('tbody') as HTMLTableBodyElement;
    for (const row of rows) {
      const tr = el('tr') as HTMLTableRowElement;
      const name = el('th', row.label);
      name.scope = 'row';
      const status = row.days < 0 ? 'Expired' : row.days <= windowDays ? 'Due soon' : 'Current';
      tr.append(name, el('td', status), el('td', String(row.days)));
      tbody.append(tr);
    }
    table.append(thead, tbody);
    out.append(table);
    out.append(el('p', 'Self-check only. Dates are not stored and the page does not write to storage.', 'tb-note'));
  });
}

const DQF_ITEMS: Record<string, string> = {
  application: 'Signed employment application with date',
  mvr: 'Motor vehicle record, current for the review cycle',
  medical: "Medical examiner's certificate on file",
  licence: "Copy of the commercial driver's licence",
  roadtest: 'Road test certificate or documented equivalent',
  annual: 'Dated annual review note',
  history: 'Employment history covering the required period',
  signature: 'Driver signature on the required forms',
};

function initDqfChecklist(root: HTMLElement) {
  const button = root.querySelector<HTMLButtonElement>('[data-action="check"]');
  const out = root.querySelector<HTMLElement>('#dq-result');
  if (!button || !out) return;

  button.addEventListener('click', () => {
    const missing: string[] = [];
    root.querySelectorAll<HTMLInputElement>('[data-dqf-item]').forEach((box) => {
      if (!box.checked) missing.push(DQF_ITEMS[box.dataset.dqfItem ?? ''] ?? box.dataset.dqfItem ?? '');
    });

    out.replaceChildren();
    out.append(el('p', `${missing.length} item(s) not marked as on file.`, 'tb-score'));
    if (!missing.length) {
      out.append(el('p', 'Every item is marked on file. Open the file and confirm the documents are current and signed.'));
    } else {
      const list = el('ul') as HTMLUListElement;
      for (const item of missing) list.append(el('li', item));
      out.append(list);
    }
    out.append(el('p', 'A missing mark is a recordkeeping prompt, not a determination that a driver is disqualified.', 'tb-note'));
  });
}

const RETENTION: Record<string, { period: string; condition: string }> = {
  dqf: {
    period: 'Duration of employment plus three years',
    condition: 'The clock starts when employment ends.',
  },
  medical: {
    period: 'Current certificate on file, retained with the DQF',
    condition: 'Keep the latest certificate on file while employed, plus the DQF tail period.',
  },
  mvr: {
    period: 'Typically three years from the review date',
    condition: 'The clock starts on the date the review is completed.',
  },
  roadtest: {
    period: 'Duration of employment plus three years',
    condition: 'The clock starts when employment ends.',
  },
  application: {
    period: 'Duration of employment plus three years',
    condition: 'The clock starts when employment ends.',
  },
};

function initRetentionCheck(root: HTMLElement) {
  const button = root.querySelector<HTMLButtonElement>('[data-action="lookup"]');
  const out = root.querySelector<HTMLElement>('#rc-result');
  if (!button || !out) return;

  button.addEventListener('click', () => {
    const key = root.querySelector<HTMLSelectElement>('#rc-type')?.value ?? 'dqf';
    const label = root.querySelector<HTMLSelectElement>('#rc-type')?.selectedOptions[0]?.textContent ?? key;
    const entry = RETENTION[key] ?? RETENTION.dqf;

    out.replaceChildren();
    out.append(el('p', `${label}: ${entry.period}.`, 'tb-score'));
    out.append(el('p', entry.condition));
    out.append(el('p', 'Planning estimate only. Confirm the current regulation, any legal hold and your internal retention policy before deleting records.', 'tb-note'));
  });
}

const TEMPLATE: Record<string, string> = {
  driver: 'Company driver',
  owner: 'Owner-operator',
};

const SECTIONS: { title: string; fields: string[] }[] = [
  { title: 'Identity and licence', fields: ['Legal name', 'Licence number', 'Endorsements', 'Licence expiry'] },
  { title: 'Employment', fields: ['Signed application and date', 'Employment history', 'Driver signature'] },
  { title: 'Medical', fields: ['Certificate date', 'Examiner term', 'Certificate expiry'] },
  { title: 'Driving record', fields: ['MVR date', 'Review date', 'Reviewer'] },
  { title: 'Road test', fields: ['Certificate date', 'Examiner', 'Result'] },
  { title: 'Annual review', fields: ['Review year', 'Reviewer', 'Review note'] },
];

function initTemplate(root: HTMLElement) {
  const button = root.querySelector<HTMLButtonElement>('[data-action="build"]');
  const copy = root.querySelector<HTMLButtonElement>('[data-action="copy"]');
  const out = root.querySelector<HTMLElement>('#dt-result');
  const subject = root.querySelector<HTMLSelectElement>('#dt-subject');
  if (!button || !out) return;

  let templateText = '';

  button.addEventListener('click', () => {
    const key = subject?.value ?? 'driver';
    const sections = [...SECTIONS];
    if (key === 'owner') {
      sections.push({ title: 'Lease and carrier', fields: ['Lease start and end', 'Carrier legal name', 'Operating authority note', 'Who maintains the DQF'] });
    }

    out.replaceChildren();
    out.append(el('p', `${TEMPLATE[key] ?? 'Driver'} DQF template: ${sections.length} sections.`, 'tb-score'));
    const lines: string[] = [`DQF template — ${TEMPLATE[key] ?? 'Driver'}`];
    for (const section of sections) {
      out.append(el('p', section.title, 'tb-out__title'));
      const list = el('ul') as HTMLUListElement;
      for (const field of section.fields) list.append(el('li', field));
      out.append(list);
      lines.push(`${section.title}: ${section.fields.join(', ')}`);
    }
    out.append(el('p', 'Starter checklist only. It does not create a compliant file or replace the signed documents.', 'tb-note'));
    templateText = lines.join('\n');
    if (copy) copy.hidden = false;
  });

  copy?.addEventListener('click', async () => {
    const ok = await copyText(templateText);
    copy.textContent = ok ? 'Copied' : 'Copy failed';
    window.setTimeout(() => {
      copy.textContent = 'Copy template';
    }, 1600);
  });
}

const root = document.querySelector<HTMLElement>('[data-tb-tool]');
if (root) {
  const tool = root.dataset.tbTool;
  if (tool === 'expiry-reminder') initExpiryReminder(root);
  if (tool === 'dqf-checklist') initDqfChecklist(root);
  if (tool === 'retention-check') initRetentionCheck(root);
  if (tool === 'dqf-template') initTemplate(root);
}
