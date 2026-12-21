import {
  ApiError,
  endpoints,
  loginRequestSchema,
  totpCodeSchema,
} from '@kvnann/gastroflow-contracts';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Text, type TextInputInstance } from 'react-native';
import { z } from 'zod';
import { Button } from '@/components/button';
import { ErrorText } from '@/components/error-text';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { errorMessage, validate } from '@/features/auth/auth-errors';
import { useSession } from '@/features/session/use-session';
import { api } from '@/lib/api';
import { text } from '@/theme';

const credentialsSchema = loginRequestSchema.pick({ email: true, password: true });
const totpSchema = z.object({ totpCode: totpCodeSchema });

export default function LoginScreen() {
  const { t } = useTranslation(['auth', 'common', 'app']);
  const { state, signIn, dismissExpiredNotice } = useSession();
  const passwordRef = useRef<TextInputInstance>(null);
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [needsCode, setNeedsCode] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<string, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const expired = state.status === 'anonymous' && state.expired === true;

  useEffect(() => {
    // The form is swapped in place, so a screen reader would otherwise stay on the vanished fields.
    if (needsCode) AccessibilityInfo.announceForAccessibility(t('auth:totp.prompt'));
  }, [needsCode, t]);

  const submit = async (): Promise<void> => {
    if (submitting) return;
    dismissExpiredNotice();
    setError(null);
    const credentials = validate(t, credentialsSchema, { email, password });
    const code = needsCode ? validate(t, totpSchema, { totpCode }) : null;
    const errors = {
      ...(credentials.ok ? {} : credentials.errors),
      ...(code === null || code.ok ? {} : code.errors),
    };
    setFieldErrors(errors);
    if (!credentials.ok || (code !== null && !code.ok)) return;

    setSubmitting(true);
    try {
      const body = needsCode ? { ...credentials.data, totpCode } : credentials.data;
      await signIn(await api.call(endpoints.auth.login, { body }));
    } catch (caught) {
      if (caught instanceof ApiError && caught.code === 'TOTP_REQUIRED' && !needsCode) {
        setNeedsCode(true);
      } else {
        setError(errorMessage(t, caught));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const backToCredentials = (): void => {
    setNeedsCode(false);
    setTotpCode('');
    setPassword('');
    setError(null);
    setFieldErrors({});
  };

  if (needsCode) {
    return (
      <Screen>
        <Text style={text.title} accessibilityRole="header">
          {t('auth:login.title')}
        </Text>
        <Text style={text.body}>{t('auth:totp.prompt')}</Text>
        <TextField
          label={t('auth:totp.label')}
          value={totpCode}
          onChangeText={setTotpCode}
          error={fieldErrors.totpCode}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          maxLength={6}
          autoFocus
          returnKeyType="go"
          onSubmitEditing={() => void submit()}
          testID="login-totp"
        />
        <ErrorText message={error} testID="login-error" />
        <Button
          label={t('auth:login.submit')}
          loading={submitting}
          onPress={() => void submit()}
          testID="login-totp-submit"
        />
        <Button
          label={t('common:back')}
          variant="link"
          onPress={backToCredentials}
          testID="login-totp-back"
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <Text style={text.title} accessibilityRole="header">
        {t('auth:login.title')}
      </Text>
      <ErrorText message={expired ? t('common:sessionExpired') : null} testID="login-expired" />
      <TextField
        label={t('auth:login.email')}
        value={email}
        onChangeText={setEmail}
        error={fieldErrors.email}
        keyboardType="email-address"
        textContentType="username"
        autoComplete="email"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
        submitBehavior="submit"
        testID="login-email"
      />
      <TextField
        ref={passwordRef}
        label={t('auth:login.password')}
        value={password}
        onChangeText={setPassword}
        error={fieldErrors.password}
        secureTextEntry
        textContentType="password"
        autoComplete="current-password"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="go"
        onSubmitEditing={() => void submit()}
        testID="login-password"
      />
      <ErrorText message={error} testID="login-error" />
      <Button
        label={t('auth:login.submit')}
        loading={submitting}
        onPress={() => void submit()}
        testID="login-submit"
      />
      <Button
        label={t('auth:login.forgot')}
        variant="link"
        onPress={() => {
          router.push('/forgot-password');
        }}
        testID="login-forgot"
      />
      <Button
        label={t('auth:login.noAccount')}
        variant="link"
        onPress={() => {
          dismissExpiredNotice();
          router.push('/register');
        }}
        testID="login-register"
      />
      <Button
        label={t('app:kiosk.pairLink')}
        variant="link"
        onPress={() => {
          dismissExpiredNotice();
          router.push('/kiosk-pair');
        }}
        testID="login-kiosk"
      />
    </Screen>
  );
}
