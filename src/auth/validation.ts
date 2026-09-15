/** 注册表单纯校验 + 认证错误码文案（无 RN 依赖，便于单测） */

export const PHONE_RE = /^1\d{10}$/;
export const CODE_RE = /^\d{6}$/;
export const NICKNAME_MAX = 20;

export interface RegisterFormValues {
  phone: string;
  code: string;
  nickname: string;
  password: string;
  agreed: boolean;
}

/** 与后端 framework-service/UserService 一致：≥8 位且含字母与数字（WEAK_PASSWORD） */
export function isStrongPassword(password: string): boolean {
  return password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password);
}

/** 返回第一条错误文案；null = 通过 */
export function validateRegisterForm(v: RegisterFormValues): string | null {
  if (!PHONE_RE.test(v.phone.trim())) return '请输入正确的手机号';
  if (!CODE_RE.test(v.code.trim())) return '请输入 6 位验证码';
  const nickname = v.nickname.trim();
  if (!nickname) return '请输入昵称';
  if (nickname.length > NICKNAME_MAX) return `昵称最多 ${NICKNAME_MAX} 个字符`;
  if (!isStrongPassword(v.password)) return '密码至少 8 位且包含字母和数字';
  if (!v.agreed) return '请先阅读并同意用户协议';
  return null;
}

/** 后端错误 → 用户可读文案。
 *  ⚠️ 关键事实（实测 + 源码核对）：注册/登录链路上游业务错误会被包成
 *  `{"error":"INVALID_CREDENTIALS","message":"<真码>"}`（framework-auth AuthService 用
 *  `new BadCredentialsException(e.errorCode(), e)`，auth-services AuthController 再统一成
 *  INVALID_CREDENTIALS）→ **真码只出现在 `message` 里**，`e.code` 恒为包装码。
 *  故与 admin-web 的 `src/utils/loginErrorMessage.ts` 同款：先从 message 抓大写码 token，再退 e.code。 */
const AUTH_CODE_MESSAGES: Record<string, string> = {
  // 注册/建号（framework-service/UserService）
  USERNAME_TAKEN: '该手机号已注册，可直接登录',
  PHONE_TAKEN: '该手机号已注册，可直接登录',
  WEAK_PASSWORD: '密码至少 8 位且包含字母和数字',
  TENANT_NOT_FOUND: '租户不存在，请联系管理员',
  REGISTER_CODE_REQUIRED: '请先获取验证码',
  // 验证码（framework-service/VerificationService：真码是 CODE_*，文档注解里的 INVALID_CODE 是残留）
  CODE_NOT_FOUND: '验证码错误或已过期',
  CODE_MISMATCH: '验证码错误或已过期',
  CODE_EXPIRED: '验证码已过期，请重新获取',
  INVALID_CODE: '验证码错误或已过期',
  // 限频
  SEND_TOO_FREQUENT: '发送过于频繁，请稍后再试',
  RATE_LIMITED: '操作过于频繁，请稍后再试',
};

/** 真码可能藏在 message（裸码或「上游业务错误：<码>」），命中映射表优先，其次 e.code */
function resolveAuthCode(e: unknown): string {
  const message = e instanceof Error ? e.message : '';
  const tokens = message ? message.match(/\b[A-Z][A-Z0-9_]{3,}\b/g) : null;
  const known = tokens?.find((code) => code in AUTH_CODE_MESSAGES);
  return known ?? (e as { code?: string } | null | undefined)?.code ?? '';
}

export function describeAuthError(e: unknown): string {
  const mapped = AUTH_CODE_MESSAGES[resolveAuthCode(e)];
  if (mapped) return mapped;
  return e instanceof Error && e.message ? e.message : '操作失败，请重试';
}
