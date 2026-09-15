/**
 * 门户页（端自身骨架 · 未登录首页）.
 * 品牌 + 平台简介 → 「登 录」→ 登录页。用户旅程：欢迎 → 门户 → 登录 → 内容 → 登出 → 登录。
 */
import { useRouter } from 'expo-router';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '@lieshoucloud/ui-native/rn';

import { getEdition } from '../src/config/editions';

export default function PortalPage() {
  const router = useRouter();
  const theme = useTheme();
  const edition = getEdition();

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.background }]}>
      <View style={styles.hero}>
        <View style={[styles.icon, { backgroundColor: `${theme.colors.primary}18` }]}>
          <Image source={require('../assets/logo-grid.png')} style={styles.icon} resizeMode="contain" />
        </View>
        <Text style={[styles.title, { color: theme.colors.onSurface }]}>{edition.brandName}</Text>
        {edition.slogan && (
          <Text style={[styles.slogan, { color: theme.colors.outline }]}>{edition.slogan}</Text>
        )}
      </View>

      <View style={[styles.card, { backgroundColor: theme.colors.surface }]}>
        <Text style={[styles.featureTitle, { color: theme.colors.onSurface }]}>平台能力</Text>
        {(edition.portal?.features ?? DEFAULT_FEATURES).map((f, i) => (
          <FeatureRow key={i} icon={DEFAULT_FEATURE_ICONS[i] ?? 'check'} text={f.title} sub={f.desc} color={theme.colors.primary} />
        ))}
      </View>

      <Pressable
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: theme.colors.primary },
          pressed && styles.pressed,
        ]}
        onPress={() => router.replace('/login')}
      >
        <Text style={[styles.buttonText, { color: theme.colors.onPrimary }]}>登 录</Text>
      </Pressable>
      <Pressable
        style={({ pressed }) => [styles.link, pressed && styles.pressed]}
        onPress={() => router.replace('/welcome')}
      >
        <Text style={[styles.linkText, { color: theme.colors.outline }]}>返回欢迎页</Text>
      </Pressable>
    </SafeAreaView>
  );
}

function FeatureRow({
  icon,
  text,
  sub,
  color,
}: {
  icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  text: string;
  sub?: string;
  color: string;
}) {
  const theme = useTheme();
  return (
    <View style={styles.featureRow}>
      <MaterialCommunityIcons name={icon} size={20} color={color} />
      <View style={styles.featureTextWrap}>
        <Text style={[styles.featureText, { color: theme.colors.onSurfaceVariant }]}>{text}</Text>
        {sub ? <Text style={[styles.featureSub, { color: theme.colors.outline }]}>{sub}</Text> : null}
      </View>
    </View>
  );
}

/** 缺省功能卡图标（与 DEFAULT_FEATURES 顺序对应；客户注入的 features 不保证条数/语义一致，超出回 'check'） */
const DEFAULT_FEATURE_ICONS: Array<React.ComponentProps<typeof MaterialCommunityIcons>['name']> = [
  'clipboard-check-outline', // 待办审批
  'view-dashboard-outline', // 工作台
  'account-group-outline', // 通讯录
  'bell-outline', // 消息通知
];

/** 缺省功能（generic 无 portal 注入时兜底 · 通用平台能力） */
const DEFAULT_FEATURES: { title: string; desc: string }[] = [
  { title: '待办审批', desc: '流程在线流转 · 全程留痕' },
  { title: '工作台', desc: '按角色聚合业务入口' },
  { title: '通讯录', desc: '组织架构与成员协同' },
  { title: '消息通知', desc: '关键事项即时送达' },
];

const styles = StyleSheet.create({
  safe: { flex: 1, padding: 24 },
  hero: { alignItems: 'center', paddingVertical: 36 },
  icon: {
    width: 76,
    height: 76,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: { fontSize: 26, fontWeight: '700' },
  slogan: { fontSize: 14, marginTop: 8 },
  card: {
    borderRadius: 16,
    padding: 18,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  featureTitle: { fontSize: 15, fontWeight: '700', marginBottom: 12 },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
  },
  featureText: { fontSize: 14, flex: 1 },
  featureTextWrap: { flex: 1 },
  featureSub: { fontSize: 12, marginTop: 2 },
  button: {
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { fontSize: 16, fontWeight: '700', letterSpacing: 4 },
  link: { alignItems: 'center', paddingVertical: 14 },
  linkText: { fontSize: 13 },
  pressed: { opacity: 0.8 },
});
