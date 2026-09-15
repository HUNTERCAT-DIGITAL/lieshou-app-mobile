import { EXTRA_TABS } from '../../config/editions/extra';
import { homeHref } from '../home';

describe('homeHref', () => {
  it('返回客户业务 tab 首个；无业务 tab 时回落主框架 /(main)', () => {
    // 期望值由 extra.ts（prepare 注入）独立推出，不写死：能抓住"落点写死/返回别的值"的回归
    expect(homeHref()).toBe(EXTRA_TABS[0]?.href ?? '/(main)');
  });

  it('无业务 tab（EXTRA_TABS 空）→ 回落 /(main)', () => {
    // 用 jest 的模块 mock 造空业务 tab 场景，验证兜底分支真的可达
    jest.isolateModules(() => {
      jest.doMock('../../config/editions/extra', () => ({ EXTRA_TABS: [] }));
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { homeHref: isolated } = require('../home') as typeof import('../home');
      expect(isolated()).toBe('/(main)');
    });
  });
});
