import type { ClientTab } from '../../config/editions/extra';
import { EXTRA_TABS } from '../../config/editions/extra';
import { homeHref } from '../home';

/** extra.ts 的值由 prepare 注入、随客户变（提交态为空数组），故用模块 mock 造确定性场景 */
function homeHrefWith(tabs: ClientTab[]) {
  jest.resetModules();
  jest.doMock('../../config/editions/extra', () => ({ EXTRA_TABS: tabs }));
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const isolated = require('../home') as { homeHref: () => string };
  const href = isolated.homeHref();
  jest.dontMock('../../config/editions/extra');
  return href;
}

const tab = (href: string): ClientTab => ({ key: href, title: href, icon: 'x', href });

describe('homeHref', () => {
  it('非空注入态：取首个 tab（不是最后一个）', () => {
    expect(homeHrefWith([tab('/a'), tab('/b')])).toBe('/a');
  });

  it('空注入态：回落 /(main)', () => {
    expect(homeHrefWith([])).toBe('/(main)');
  });

  it('接线：无参调用读真实 extra.ts', () => {
    expect(homeHref()).toBe(EXTRA_TABS[0]?.href ?? '/(main)');
  });
});
