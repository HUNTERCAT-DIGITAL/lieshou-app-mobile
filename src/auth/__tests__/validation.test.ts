import { describeAuthError, isStrongPassword, validateRegisterForm } from '../validation';

const ok = {
  phone: '13800000000',
  code: '123456',
  nickname: '小猎',
  password: 'abcd1234',
  agreed: true,
};

describe('isStrongPassword（与后端 UserService 口径一致：≥8 位 + 字母 + 数字）', () => {
  it('8 位含字母数字 → true', () => expect(isStrongPassword('abcd1234')).toBe(true));
  it('7 位 → false', () => expect(isStrongPassword('abcd123')).toBe(false));
  it('8 位纯数字 → false', () => expect(isStrongPassword('12345678')).toBe(false));
  it('8 位纯字母 → false', () => expect(isStrongPassword('abcdefgh')).toBe(false));
});

describe('validateRegisterForm', () => {
  it('全部合规 → null', () => expect(validateRegisterForm(ok)).toBeNull());
  it('手机号非法 → 提示', () =>
    expect(validateRegisterForm({ ...ok, phone: '1380000' })).toBe('请输入正确的手机号'));
  it('验证码非 6 位 → 提示', () =>
    expect(validateRegisterForm({ ...ok, code: '12' })).toBe('请输入 6 位验证码'));
  it('昵称为空 → 提示', () => expect(validateRegisterForm({ ...ok, nickname: '   ' })).toBe('请输入昵称'));
  it('昵称超 20 字 → 提示', () =>
    expect(validateRegisterForm({ ...ok, nickname: 'x'.repeat(21) })).toBe('昵称最多 20 个字符'));
  it('弱密码 → 提示', () =>
    expect(validateRegisterForm({ ...ok, password: '12345678' })).toBe('密码至少 8 位且包含字母和数字'));
  it('未勾协议 → 提示', () =>
    expect(validateRegisterForm({ ...ok, agreed: false })).toBe('请先阅读并同意用户协议'));
});

describe('describeAuthError（真码藏在 message 或 e.code）', () => {
  it('message 是裸码（注册链路实际形态）：USERNAME_TAKEN → 引导去登录', () => {
    const e = Object.assign(new Error('USERNAME_TAKEN'), { code: 'INVALID_CREDENTIALS' });
    expect(describeAuthError(e)).toBe('该手机号已注册，可直接登录');
  });
  it('PHONE_TAKEN 同样映射（不能只测 USERNAME_TAKEN）', () => {
    const e = Object.assign(new Error('PHONE_TAKEN'), { code: 'INVALID_CREDENTIALS' });
    expect(describeAuthError(e)).toBe('该手机号已注册，可直接登录');
  });
  it('WEAK_PASSWORD → 密码口径文案', () => {
    const e = Object.assign(new Error('WEAK_PASSWORD'), { code: 'INVALID_CREDENTIALS' });
    expect(describeAuthError(e)).toBe('密码至少 8 位且包含字母和数字');
  });
  it('「上游业务错误：<码>」形态也能抓出码', () => {
    const e = Object.assign(new Error('上游业务错误：SEND_TOO_FREQUENT'), { code: 'SERVICE_UNAVAILABLE' });
    expect(describeAuthError(e)).toBe('发送过于频繁，请稍后再试');
  });
  it('CODE_MISMATCH / CODE_EXPIRED 走验证码文案', () => {
    expect(describeAuthError(new Error('CODE_MISMATCH'))).toBe('验证码错误或已过期');
    expect(describeAuthError(new Error('CODE_EXPIRED'))).toBe('验证码已过期，请重新获取');
  });
  it('message 无码时退到 e.code（如 REGISTER_CODE_REQUIRED 直接作为 error 返回）', () => {
    const e = Object.assign(new Error('发送失败'), { code: 'REGISTER_CODE_REQUIRED' });
    expect(describeAuthError(e)).toBe('请先获取验证码');
  });
  it('未知错误 → 透传 message', () => expect(describeAuthError(new Error('boom'))).toBe('boom'));
  it('非 Error → 兜底文案', () => expect(describeAuthError(null)).toBe('操作失败，请重试'));
});

describe('validateRegisterForm 的校验顺序（多违规时给出第一条）', () => {
  it('手机号 + 验证码 + 密码都违规 → 报手机号', () => {
    expect(validateRegisterForm({ ...ok, phone: '1', code: '1', password: '1' })).toBe('请输入正确的手机号');
  });
  it('手机号合规但验证码 + 密码违规 → 报验证码', () => {
    expect(validateRegisterForm({ ...ok, code: '1', password: '1' })).toBe('请输入 6 位验证码');
  });
  it('昵称与密码都违规 → 先报昵称（昵称校验在密码之前）', () => {
    expect(validateRegisterForm({ ...ok, nickname: '', password: '1' })).toBe('请输入昵称');
  });
  it('只有协议未勾 → 报协议（顺序最后）', () => {
    expect(validateRegisterForm({ ...ok, agreed: false })).toBe('请先阅读并同意用户协议');
  });
});
