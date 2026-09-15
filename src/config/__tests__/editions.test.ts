/** 版别装配：租户码优先取 EXPO_PUBLIC_TENANT_CODE（demo/CI 覆盖），其次 extra.ts，最后 generic */
import { getEdition } from '../editions';
import { TENANT_CODE } from '../editions/extra';

const ORIG = process.env.EXPO_PUBLIC_TENANT_CODE;
afterEach(() => {
  // 注意：Node 上 `process.env.X = undefined` 会写成字符串 "undefined"，必须用 delete 还原
  if (ORIG === undefined) delete process.env.EXPO_PUBLIC_TENANT_CODE;
  else process.env.EXPO_PUBLIC_TENANT_CODE = ORIG;
});

describe('getEdition.tenantCode', () => {
  it('env 非空 → 覆盖 extra.ts / generic（哨兵值 ≠ generic 的 default，可区分层级）', () => {
    process.env.EXPO_PUBLIC_TENANT_CODE = 'tenant-sentinel';
    expect(getEdition().tenantCode).toBe('tenant-sentinel');
  });

  it('未设 → 回落 extra.ts 的注入值（不硬编码，随 prepare 生成物变化）', () => {
    delete process.env.EXPO_PUBLIC_TENANT_CODE;
    expect(getEdition().tenantCode).toBe(TENANT_CODE);
  });

  it('纯空白 env → 回落（覆盖 .trim() 分支）', () => {
    process.env.EXPO_PUBLIC_TENANT_CODE = '   ';
    expect(getEdition().tenantCode).toBe(TENANT_CODE);
  });
});
