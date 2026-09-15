import { homeHref } from '../home';

describe('homeHref', () => {
  it('返回 Href（客户业务 tab 首个或主框架 /(main)）', () => {
    const href = homeHref();
    expect(typeof href === 'string' || typeof href === 'object').toBe(true);
  });
});
