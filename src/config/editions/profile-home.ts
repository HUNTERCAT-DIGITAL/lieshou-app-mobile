/**
 * 个人驾驶舱（L3 个人域）装配槽的 props 契约.
 *
 * 为什么单独一个文件：`extra.ts` 会被客户仓 deploy:prepare **整份覆盖**，
 * 契约声明在里面等于让生成侧重新定义一份（见 extra.ts 头部「禁止客户仓重新定义」）。
 * 故契约落在不被 prepare 覆盖的中性文件。契约只在此定义：
 * 注入侧（prepare 生成的 extra.ts）必须从此 import，不得重新定义。
 */
import type { CurrentUser } from "@lieshoucloud/contract-types/business/auth";

export interface ProfileHomeProps {
  user?: CurrentUser;
  brandName: string;
  companyName?: string;
  version: string;
  editionId: string;
  onLogout: () => void;
}
