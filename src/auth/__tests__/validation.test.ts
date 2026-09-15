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

describe('describeAuthError（后端 errorCode → 中文文案）', () => {
  it('USERNAME_TAKEN / PHONE_TAKEN → 引导去登录', () => {
    const e = Object.assign(new Error('用户名已被占用'), { code: 'USERNAME_TAKEN' });
    expect(describeAuthError(e)).toBe('该手机号已注册，可直接登录');
  });
  it('WEAK_PASSWORD → 密码口径文案', () => {
    const e = Object.assign(new Error('密码至少 8 位且包含字母和数字'), { code: 'WEAK_PASSWORD' });
    expect(describeAuthError(e)).toBe('密码至少 8 位且包含字母和数字');
  });
  it('未知错误 → 透传 message', () => expect(describeAuthError(new Error('boom'))).toBe('boom'));
  it('非 Error → 兜底文案', () => expect(describeAuthError(null)).toBe('操作失败，请重试'));
});
