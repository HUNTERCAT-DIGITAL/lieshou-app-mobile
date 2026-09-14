/**
 * 我的（个人主页薄壳 · 主框架「我的」tab）.
 * 个人驾驶舱（L3 个人域）由客户包的 ProfileHome 实现承载（经 editions 注入槽装配）：
 * 身份卡 + 今日驾驶舱数据 + 个人空间导航 + 关于/版本收底；退出登录与品牌 props 由本薄壳从
 * authStore/edition 注入（客户包零 core-web 依赖）。
 * generic 无注入时回落端默认卡片。
 * 历史「检查后端连通性」诊断下移至 ProfileHome「关于本应用」区外（dev 工具）。
 */
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuthStore } from '@lieshoucloud/core-web';
import { useTheme } from '@lieshoucloud/ui-native/rn';

const CANVAS = '#f3f6fa';

import { getEdition } from '../../src/config/editions';
import { APP_VERSION } from '../../src/config/version';
import { PROFILE_HOME } from '../../src/config/editions/extra';

export default function AboutPage() {
  const router = useRouter();
  const theme = useTheme();
  const edition = getEdition();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  async function handleLogout(): Promise<void> {
    await logout();
    // 用户旅程闭环：登出 → 返回登录页
    router.replace('/login' as never);
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: CANVAS }]} edges={['bottom']}>
      {PROFILE_HOME ? (
        <PROFILE_HOME
          user={user ?? undefined}
          brandName={edition.brandName}
          companyName={edition.companyName ?? edition.slogan}
          version={APP_VERSION}
          editionId={edition.id}
          onLogout={() => void handleLogout()}
        />
      ) : (
        <View style={styles.fallback}>
          <Text style={{ color: theme.colors.onSurface, fontSize: 18 }}>{edition.brandName}</Text>
          <Text style={{ color: theme.colors.outline }}>
            {user?.username ?? '未登录'} · v{APP_VERSION}
          </Text>
          <Pressable onPress={() => void handleLogout()}>
            <Text style={{ color: theme.colors.primary }}>退出登录</Text>
          </Pressable>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  fallback: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
});
