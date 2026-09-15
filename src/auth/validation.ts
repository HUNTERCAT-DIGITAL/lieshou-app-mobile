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

/** 后端 errorCode → 用户可读文案（未知码透传 message） */
export function describeAuthError(e: unknown): string {
  const code = (e as { code?: string } | null | undefined)?.code;
  switch (code) {
    case 'USERNAME_TAKEN':
    case 'PHONE_TAKEN':
      return '该手机号已注册，可直接登录';
    case 'REGISTER_CODE_REQUIRED':
      return '请先获取验证码';
    case 'INVALID_CODE':
      return '验证码错误或已过期';
    case 'SEND_TOO_FREQUENT':
      return '发送过于频繁，请稍后再试';
    case 'WEAK_PASSWORD':
      return '密码至少 8 位且包含字母和数字';
    case 'TENANT_NOT_FOUND':
      return '租户不存在，请联系管理员';
    default:
      return e instanceof Error && e.message ? e.message : '操作失败，请重试';
  }
}
