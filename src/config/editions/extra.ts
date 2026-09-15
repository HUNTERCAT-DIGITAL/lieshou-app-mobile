/**
 * 客户仓注入槽位（客户聚合仓模式 · 2026-09）.
 *
 * 独立仓库（无客户仓）：占位（空数组），行为与通用版完全一致；
 * 客户仓 deploy:prepare 会覆盖本文件注入 PORTAL / EXTRA_TABS / EXTRA_HIDDEN / BRAND / API_BASE / TENANT_CODE / PRIMARY_COLOR / PROFILE_HOME / INDUSTRY_INIT。
 *
 * 类型契约：ClientTab / BrandConfig 来自 @lieshoucloud/core-web；EditionPortal 来自 contract-types；
 * ProfileHomeProps 来自 ./profile-home；ApiClient 来自 contract-api（共享，禁止客户仓重新定义）。
 */
import type { ComponentType } from "react";
import type { ClientTab, BrandConfig } from "@lieshoucloud/core-web";
import type { ApiClient } from "@lieshoucloud/contract-api";
import type { EditionPortal } from "@lieshoucloud/contract-types";
import type { ProfileHomeProps } from "./profile-home";

export type { ClientTab, BrandConfig };

/** 门户页内容占位（客户仓 prepare 注入 PORTAL；generic 回落端默认） */
export const PORTAL: EditionPortal | undefined = undefined;

export const EXTRA_TABS: ClientTab[] = [];

/** 非 tab 路由（布局层 href:null 隐藏） */
export const EXTRA_HIDDEN: string[] = [];

export const BRAND: BrandConfig = {
  name: "猎手云",
  title: "猎手云",
  subtitle: "数字化平台 · 移动端",
};

/** API 基址（generic 走 env / _layout 默认） */
export const API_BASE: string | undefined = undefined;

/** 客户默认租户（客户仓 prepare 注入；generic 走 genericEdition 缺省） */
export const TENANT_CODE: string | undefined = undefined;

/** 品牌主色（generic 猎手云主色） */
export const PRIMARY_COLOR: string = "#1677ff";

/** 个人驾驶舱：客户仓 prepare 注入实现；generic 回落端默认卡片 */
export const PROFILE_HOME: ComponentType<ProfileHomeProps> | undefined = undefined;

/** 行业能力初始化（客户仓 prepare 注入实现，传输层接线/能力注册由实现内部自理；generic 槽位为 undefined，调用侧自动跳过） */
export const INDUSTRY_INIT: ((api: ApiClient) => void) | undefined = undefined;
