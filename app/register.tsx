/**
 * 注册页（手机号 + 验证码 · 注册即登录）.
 * username 静默取手机号（后端契约要求 username 且在租户内唯一）；租户取 edition.tenantCode。
 */
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuthStore, useSendCode } from '@lieshoucloud/core-web';
import { useTheme } from '@lieshoucloud/ui-native/rn';

import { describeAuthError, validateRegisterForm } from '../src/auth/validation';
import { getEdition } from '../src/config/editions';
import { homeHref } from '../src/navigation/home';

export default function RegisterPage() {
  const router = useRouter();
  const theme = useTheme();
  const edition = getEdition();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const register = useAuthStore((s) => s.register);
  const [tenantCode] = useState(edition.tenantCode ?? 'default');
  const code = useSendCode({ channel: 'SMS', purpose: 'REGISTER' });

  const [phone, setPhone] = useState('');
  const [smsCode, setSmsCode] = useState('');
  const [nickname, setNickname] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    if (isAuthenticated) router.replace(homeHref());
  }, [router, isAuthenticated]);

  // 发码错误同步（hook 内部 setError → 下一次 render 才可见，不能在 await 之后直接读）
  useEffect(() => {
    if (code.error) setError(code.error);
  }, [code.error]);

  useEffect(() => {
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const show = Keyboard.addListener(showEvt, (e) => setKeyboardHeight(e.endCoordinates.height));
    const hide = Keyboard.addListener(hideEvt, () => setKeyboardHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  async function handleSendCode(): Promise<void> {
    if (!/^1\d{10}$/.test(phone.trim())) {
      setError('请输入正确的手机号');
      return;
    }
    setError('');
    await code.send(phone.trim());
  }

  async function handleRegister(): Promise<void> {
    const invalid = validateRegisterForm({ phone, code: smsCode, nickname, password, agreed });
    if (invalid) {
      setError(invalid);
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await register({
        username: phone.trim(),
        displayName: nickname.trim(),
        password,
        channel: 'SMS',
        target: phone.trim(),
        code: smsCode.trim(),
        tenantCode: tenantCode.trim() || undefined,
      });
      router.replace(homeHref());
    } catch (e) {
      // 网络/超时类错误由 transport 保证已是中文（contract-api 抛 ApiError('NETWORK_ERROR'|'TIMEOUT')，
      // message 形如「网络请求失败，请检查网络后重试（…）」）→ describeAuthError 的默认分支透传即可，无需额外分支。
      setError(describeAuthError(e));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={[styles.safe, { backgroundColor: theme.colors.primary }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.brand}>
        <Image source={require('../assets/logo-grid.png')} style={styles.brandIcon} resizeMode="contain" />
        <Text style={styles.brandTitle}>{edition.brandName}</Text>
        <Text style={styles.brandSlogan}>注册账号</Text>
      </View>

      <ScrollView
        style={[styles.formArea, { backgroundColor: theme.colors.surface }]}
        contentContainerStyle={[styles.formContent, { paddingBottom: keyboardHeight + 24 }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.field}>
          <MaterialCommunityIcons name="cellphone" size={20} color={theme.colors.outline} />
          <TextInput
            style={[styles.input, { color: theme.colors.onSurface }]}
            placeholder="手机号"
            placeholderTextColor={theme.colors.outline}
            keyboardType="phone-pad"
            maxLength={11}
            value={phone}
            onChangeText={setPhone}
            editable={!submitting}
          />
        </View>

        <View style={styles.field}>
          <MaterialCommunityIcons name="shield-key-outline" size={20} color={theme.colors.outline} />
          <TextInput
            style={[styles.input, { color: theme.colors.onSurface }]}
            placeholder="6 位验证码"
            placeholderTextColor={theme.colors.outline}
            keyboardType="number-pad"
            maxLength={6}
            value={smsCode}
            onChangeText={setSmsCode}
            editable={!submitting}
          />
          <Pressable onPress={() => void handleSendCode()} disabled={code.seconds > 0 || code.sending || submitting} hitSlop={8}>
            <Text style={{ color: code.seconds > 0 ? theme.colors.outline : theme.colors.primary, fontWeight: '600' }}>
              {code.seconds > 0 ? `${code.seconds}s 后重发` : code.sending ? '发送中…' : '获取验证码'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.field}>
          <MaterialCommunityIcons name="account-outline" size={20} color={theme.colors.outline} />
          <TextInput
            style={[styles.input, { color: theme.colors.onSurface }]}
            placeholder="昵称（如：小猎）"
            placeholderTextColor={theme.colors.outline}
            maxLength={20}
            value={nickname}
            onChangeText={setNickname}
            editable={!submitting}
          />
        </View>

        <View style={styles.field}>
          <MaterialCommunityIcons name="lock-outline" size={20} color={theme.colors.outline} />
          <TextInput
            style={[styles.input, { color: theme.colors.onSurface }]}
            placeholder="密码（至少 8 位，含字母和数字）"
            placeholderTextColor={theme.colors.outline}
            secureTextEntry={!showPassword}
            value={password}
            onChangeText={setPassword}
            editable={!submitting}
          />
          <Pressable onPress={() => setShowPassword((v) => !v)} hitSlop={8}>
            <MaterialCommunityIcons
              name={showPassword ? 'eye-off-outline' : 'eye-outline'}
              size={20}
              color={theme.colors.outline}
            />
          </Pressable>
        </View>

        <Pressable style={styles.agreeRow} onPress={() => setAgreed((v) => !v)} disabled={submitting}>
          <MaterialCommunityIcons
            name={agreed ? 'checkbox-marked' : 'checkbox-blank-outline'}
            size={20}
            color={agreed ? theme.colors.primary : theme.colors.outline}
          />
          <Text style={[styles.agreeText, { color: theme.colors.outline }]}>我已阅读并同意《用户协议》与《隐私政策》</Text>
        </Pressable>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: theme.colors.primary },
            (submitting || !agreed) && styles.buttonDisabled,
            pressed && styles.buttonPressed,
          ]}
          onPress={() => void handleRegister()}
          disabled={submitting || !agreed}
        >
          {submitting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>注 册</Text>
          )}
        </Pressable>

        <Pressable style={styles.link} onPress={() => router.replace('/login')} hitSlop={8}>
          <Text style={[styles.linkText, { color: theme.colors.primary }]}>已有账号？去登录</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  brand: { alignItems: 'center', paddingTop: 56, paddingBottom: 36, paddingHorizontal: 24 },
  brandIcon: { width: 64, height: 64, borderRadius: 20, marginBottom: 14 },
  brandTitle: { fontSize: 24, fontWeight: '700', color: '#fff' },
  brandSlogan: { fontSize: 13, color: 'rgba(255,255,255,0.85)', marginTop: 8 },
  formArea: { flex: 1, borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  formContent: { padding: 24, paddingTop: 28 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#f5f6f8',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 52,
    marginBottom: 14,
  },
  input: { flex: 1, fontSize: 15, height: '100%' },
  agreeRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 },
  agreeText: { fontSize: 12, flex: 1 },
  error: { color: '#d4380d', fontSize: 13, marginBottom: 12 },
  button: { height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  buttonDisabled: { opacity: 0.5 },
  buttonPressed: { opacity: 0.85 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700', letterSpacing: 4 },
  link: { alignItems: 'center', paddingVertical: 16 },
  linkText: { fontSize: 13, fontWeight: '600' },
});
