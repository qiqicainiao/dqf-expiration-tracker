/**
 * 「一次使用算完成」的唯一判据（dqf-tracker）。
 *
 * 历史：`run.ok()` 曾写在表单提交成功处（DriverCard.handleSubmit），含义是
 * 「已保存到 localStorage」。但保存成功 ≠ 用户拿到结果：结果卡要等父组件按新 driver
 * 重算 expiry 之后再渲染，中间任何一步抛错，完成事件已经发出去了 —— 完成率虚高，
 * 而「保存成功但白屏」这类真实故障在数据里永远看不见。
 *
 * 现在 ok 由 DriverResultCard 在 effect 里发（commit 之后，结果卡真的进了 DOM），
 * 本函数只回答「这次渲染有没有可以算作结果的条目」：
 *   · 0 条：点了保存但没填任何能算出日期的字段 → 没有结果可看，不计完成，也不记失败
 *     （它既不是成功也不是错误，是一半的路）；
 *   · ≥1 条：结果卡至少渲染出一条到期判断 → 计完成。
 */
export function shouldCompleteRun(resultCount: number): boolean {
  return Number.isFinite(resultCount) && resultCount > 0;
}
