/** 登录/注册后的落点：客户业务 tab 首个，否则主框架 */
import type { Href } from 'expo-router';

import { EXTRA_TABS } from '../config/editions/extra';

export function homeHref(): Href {
  return (EXTRA_TABS[0]?.href as Href) ?? '/(main)';
}
