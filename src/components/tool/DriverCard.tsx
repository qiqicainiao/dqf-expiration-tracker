import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  DriverFormSchema,
  driverFromForm,
  driverToFormValues,
  type DriverFormValues,
  type DriverRecord,
} from '../../lib/storage/schema';
import type { ExpiryItem } from '../../lib/calc/expiry';
import DocumentDateField from './DocumentDateField';
import DriverResultCard from './DriverResultCard';

interface Props {
  driver: DriverRecord;
  index: number;
  items: ExpiryItem[];
  isDraft?: boolean;
  onChange: (driver: DriverRecord) => void;
  onRemove?: () => void;
  onSaveDraft?: (driver: DriverRecord) => boolean;
  onClearDraft?: () => void;
  onNotify?: (message: string) => void;
}

export default function DriverCard({
  driver,
  index,
  items,
  isDraft = false,
  onChange,
  onRemove,
  onSaveDraft,
  onClearDraft,
  onNotify,
}: Props) {
  const form = useForm<DriverFormValues>({
    resolver: zodResolver(DriverFormSchema),
    mode: 'onBlur',
    defaultValues: driverToFormValues(driver),
  });

  const initialRef = useRef(driver);
  const onChangeRef = useRef(onChange);
  // 提交成功但还没渲染出结果的那一次 run 句柄。ok 由结果卡渲染后收尾（见 run-gate.ts），
  // 这里只暂存。StrictMode 下 effect 会跑两次，第二次 ref 已空 → 不会重复发。
  const pendingRunRef = useRef<{
    ok: () => void;
    fail: (errorCode?: 'input_invalid' | 'timeout' | 'upstream_5xx' | 'quota' | 'auth' | 'unknown') => void;
  } | null>(null);
  // 一次使用还没结束时锁住这张卡：双击 / Enter+click 会各触发一次 submit，
  // 每次都会 window.VR.run() 发一条 run_start，最终只有一条能配对 run_done，
  // 完成率的分母就被自己的重复点击放大了。
  const submittingRef = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const [resultTicket, setResultTicket] = useState(0);
  useEffect(() => {
    initialRef.current = driver;
  }, [driver]);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    const subscription = form.watch((values) => {
      const next = driverFromForm(values as DriverFormValues, initialRef.current);
      onChangeRef.current(next);
    });
    return () => subscription.unsubscribe();
  }, [form]);

  const isCdlDriver = form.watch('isCdlDriver');
  const errors = form.formState.errors as unknown as {
    documents?: {
      message?: string;
      medical?: { issuedOn?: { message?: string }; expiresOn?: { message?: string } };
      mvr?: { lastPulledOn?: { message?: string } };
      cdl?: { expiresOn?: { message?: string } };
      annual_review?: { completedOn?: { message?: string } };
      road_test?: { completedOn?: { message?: string } };
      employment_verification?: { verifiedOn?: { message?: string } };
    };
  };

  const documentsMessage = errors.documents?.message;

  const releaseSubmit = () => {
    submittingRef.current = false;
    setSubmitting(false);
  };

  // 上一次 run 没有等到结果卡收尾（例如结果条数为 0）就再也没有机会结束时，
  // 必须先配一条 run_done 再开新 run，否则历史 run_start 会永久悬空。
  const settlePending = () => {
    const run = pendingRunRef.current;
    if (!run) return;
    pendingRunRef.current = null;
    run.fail('unknown');
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    // 同一次使用的结果还没出来，这次点击/回车不是第二次使用。
    if (submittingRef.current) {
      event.preventDefault();
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    settlePending();
    // 2026-12-23：本地校验失败不算一次使用 —— run 只在校验通过后创建。
    // 旧实现先 window.VR.run()，空表单/缺日期提交会留下 run_start + run_done(fail,input_invalid)，
    // 把「用户没填完」记成「工具失败」（规范要求本地校验失败不上报）。
    void form.handleSubmit(
      (values) => {
        const run = window.VR.run('dqf-tracker', 'text_short');
        // 信号 3：用户点了提交/回车（SDK 3.1.0 起 input 与 submit 分开上报）
        run.submit();
        try {
          const next = driverFromForm(values, initialRef.current);
          onChange(next);
          if (isDraft) {
            const saved = onSaveDraft?.(next) === true;
            if (!saved) {
              run.fail('quota');
              releaseSubmit();
              return;
            }
            // 草稿卡保存后会被父组件卸载（draft → drivers），这张卡的 DriverResultCard
            // 不会再跑 effect。结果在点击保存前已经渲染在这张卡上，所以在这里收尾，
            // 否则每次保存示例都会留下一条没有 run_done 的 run_start。
            run.ok();
            releaseSubmit();
            return;
          }
          onNotify?.('Driver saved in this browser.');
          // 不在这里发 ok：保存成功不等于用户看到结果。交给结果卡渲染后的 effect。
          pendingRunRef.current = run;
          setResultTicket((ticket) => ticket + 1);
        } catch {
          run.fail('unknown');
          releaseSubmit();
        }
      },
      () => {
        // 本地校验失败：不产生 run，只释放锁。
        releaseSubmit();
      },
    )(event);
  };

  const handleResultRendered = () => {
    const run = pendingRunRef.current;
    if (!run) return;
    pendingRunRef.current = null;
    run.ok();
    releaseSubmit();
  };

  // 兜底：提交成功但没有任何可展示条目时，结果卡不会回调，锁必须在这里释放。
  // （表单 schema 要求至少一个日期，正常路径走不到；留着是为了不会永久锁死按钮。）
  useEffect(() => {
    if (resultTicket <= 0) return;
    if (items.length > 0) return;
    settlePending();
    releaseSubmit();
    // settlePending/releaseSubmit 都是稳定的 ref/setState 操作，不需要进依赖。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resultTicket, items.length]);

  const driverName = driver.label.trim() || `Driver ${index + 1}`;

  return (
    <article className={`driver-card${isDraft ? ' driver-card--draft' : ''}`} id={`driver-${driver.uuid}`}>
      <div className="driver-card-head">
        <div className="driver-card-identity">
          <span className="driver-tab">
            {isDraft ? 'Example draft' : `Driver file ${index + 1}`}
          </span>
          <div className="label-field">
            <label htmlFor={`label-${driver.uuid}`}>Driver name or nickname (optional)</label>
            <input
              id={`label-${driver.uuid}`}
              type="text"
              className="field-input"
              maxLength={30}
              placeholder={`Driver ${index + 1}`}
              autoComplete="off"
              {...form.register('label')}
            />
          </div>
        </div>
        <label className="cdl-row" htmlFor={`cdl-toggle-${driver.uuid}`}>
          <input
            id={`cdl-toggle-${driver.uuid}`}
            type="checkbox"
            {...form.register('isCdlDriver')}
          />
          CDL driver
        </label>
      </div>

      <p className="field-hint cdl-note">
        {isCdlDriver
          ? 'CDL expiration is included because this driver holds a CDL.'
          : 'Turn this off if this driver does not hold a CDL. A saved CDL date is kept but not calculated.'}
      </p>

      <form onSubmit={handleSubmit} noValidate>
        <div className="field-grid">
          <fieldset className="field-group">
            <legend className="visually-hidden">Medical examiner's certificate dates</legend>
            <h4>Medical examiner's certificate</h4>
            <DocumentDateField
              id={`medical-issued-${driver.uuid}`}
              label="Issue date"
              registration={form.register('documents.medical.issuedOn')}
              error={errors.documents?.medical?.issuedOn?.message}
              hint="Used only to estimate 24 months when no expiration date is entered."
            />
            <DocumentDateField
              id={`medical-expires-${driver.uuid}`}
              label="Expiration date"
              registration={form.register('documents.medical.expiresOn')}
              error={errors.documents?.medical?.expiresOn?.message}
              hint="Prefer the date printed on the certificate."
            />
          </fieldset>

          <fieldset className="field-group">
            <legend className="visually-hidden">MVR date</legend>
            <h4>MVR pull</h4>
            <DocumentDateField
              id={`mvr-${driver.uuid}`}
              label="Last pulled on"
              registration={form.register('documents.mvr.lastPulledOn')}
              error={errors.documents?.mvr?.lastPulledOn?.message}
              hint="The next MVR date is estimated at 12 months after this date."
            />
          </fieldset>

          {isCdlDriver ? (
            <fieldset className="field-group">
              <legend className="visually-hidden">CDL expiration date</legend>
              <h4>CDL expiration</h4>
              <DocumentDateField
                id={`cdl-${driver.uuid}`}
                label="Expiration date"
                registration={form.register('documents.cdl.expiresOn')}
                error={errors.documents?.cdl?.expiresOn?.message}
                hint="Use the expiration date on the license. No fixed federal cycle is assumed."
              />
            </fieldset>
          ) : null}

          <fieldset className="field-group">
            <legend className="visually-hidden">Annual review date</legend>
            <h4>Annual review</h4>
            <DocumentDateField
              id={`annual-${driver.uuid}`}
              label="Review completed on"
              registration={form.register('documents.annual_review.completedOn')}
              error={errors.documents?.annual_review?.completedOn?.message}
              hint="The next review is estimated at 12 months after this date."
            />
          </fieldset>

          <fieldset className="field-group">
            <legend className="visually-hidden">Road test date</legend>
            <h4>Road test</h4>
            <DocumentDateField
              id={`road-${driver.uuid}`}
              label="Completed on"
              registration={form.register('documents.road_test.completedOn')}
              error={errors.documents?.road_test?.completedOn?.message}
              hint="One-time document: shown as on file, not as a recurring due date."
            />
          </fieldset>

          <fieldset className="field-group">
            <legend className="visually-hidden">Employment verification date</legend>
            <h4>Employment verification</h4>
            <DocumentDateField
              id={`ev-${driver.uuid}`}
              label="Verified on"
              registration={form.register('documents.employment_verification.verifiedOn')}
              error={errors.documents?.employment_verification?.verifiedOn?.message}
              hint="One-time document: shown as on file, not as a recurring due date."
            />
          </fieldset>
        </div>

        {documentsMessage ? (
          <p className="field-error form-error" role="alert">
            {documentsMessage}
          </p>
        ) : null}

        <div className="driver-card-actions">
          <button
            type="submit"
            className="btn btn--small"
            disabled={submitting}
            aria-busy={submitting || form.formState.isSubmitting ? 'true' : undefined}
            data-loading={submitting || form.formState.isSubmitting ? 'true' : undefined}
          >
            {isDraft ? 'Save these dates' : 'Save driver'}
          </button>
          {isDraft ? (
            <button type="button" className="btn btn--ghost btn--small" onClick={onClearDraft}>
              Clear example
            </button>
          ) : (
            <button type="button" className="btn btn--ghost btn--small" onClick={onRemove}>
              Remove driver
            </button>
          )}
          <p className="note">
            {isDraft
              ? 'Example dates from the link are not saved until you click Save these dates.'
              : 'Changes save automatically in this browser 300 ms after you stop typing.'}
          </p>
        </div>
      </form>

      <DriverResultCard
        items={items}
        driverName={driverName}
        renderTicket={resultTicket}
        onResultRendered={handleResultRendered}
      />
    </article>
  );
}
