/**
 * Kernel 语义错误 —— 输入本身不合契约，不是校验违规。
 *
 * 边界（必须明说，不得混淆）：
 *   - Violation（types/plan.ts）= spec/profile 结构合法但计划被拒 ——
 *     经 ValidationResult 返回，调用方读 violations 数组；
 *   - KernelError     = 输入不满足 kernel 入口契约 —— 直接抛出。
 *
 * 首个使用者：B-5（defaultProfileId 必填，Vision 裁定 2027-01-02，
 * 任务 task-friday-beta1-contract-shapes §3-B-5）—— validateAndCompile
 * 入口守卫 NO_DEFAULT_PROFILE。
 */
export class KernelError extends Error {
  readonly code: string;

  constructor(code: string, message?: string) {
    super(message ?? `claw-workflow kernel error: ${code}`);
    this.name = 'KernelError';
    this.code = code;
  }
}