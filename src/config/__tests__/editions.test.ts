/** 版别装配：租户码优先取 EXPO_PUBLIC_TENANT_CODE（demo/CI 覆盖），其次 extra.ts，最后 generic */
import { getEdition } from '../editions';

const ORIG = process.env.EXPO_PUBLIC_TENANT_CODE;
afterEach(() => {
  process.env.EXPO_PUBLIC_TENANT_CODE = ORIG;
});

describe('getEdition.tenantCode', () => {
  it('EXPO_PUBLIC_TENANT_CODE 非空 → 覆盖 extra.ts / generic', () => {
    process.env.EXPO_PUBLIC_TENANT_CODE = 'default';
    expect(getEdition().tenantCode).toBe('default');
  });

  it('未设时回落既有链路（extra.ts → generic）', () => {
    delete process.env.EXPO_PUBLIC_TENANT_CODE;
    expect(typeof getEdition().tenantCode).toBe('string');
  });
});
