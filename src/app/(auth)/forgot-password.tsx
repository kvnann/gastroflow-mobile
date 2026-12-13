import { ApiError, endpoints, forgotPasswordRequestSchema } from '@kvnann/gastroflow-contracts';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';
import { Button } from '@/components/button';
import { ErrorText } from '@/components/error-text';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { errorMessage, validate } from '@/features/auth/auth-errors';
import { api } from '@/lib/api';
import { text } from '@/theme';

/** Requests a reset link; every answer except rate limiting looks the same to avoid account enumeration. */
export default function ForgotPasswordScreen() {
  const { t } = useTranslation(['auth']);
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const submit = async (): Promise<void> => {
    setError(null);
    const parsed = validate(t, forgotPasswordRequestSchema, { email });
    setFieldError(parsed.ok ? undefined : parsed.errors.email);
    if (!parsed.ok) return;

    setSubmitting(true);
    try {
      await api.call(endpoints.auth.forgotPassword, { body: parsed.data });
    } catch (caught) {
      // When the request never reached the service the user must not wait for a mail.
      const unanswered =
        !(caught instanceof ApiError) || caught.status === 0 || caught.status >= 500;
      if (unanswered || caught.code === 'RATE_LIMITED') {
        setError(errorMessage(t, caught));
        setSubmitting(false);
        return;
      }
    }
    setSubmitting(false);
    setSent(true);
  };

  const back = (
    <Button
      label={t('auth:forgot.back')}
      variant="link"
      onPress={() => {
        router.replace('/login');
      }}
      testID="forgot-back"
    />
  );

  if (sent) {
    return (
      <Screen>
        <Text style={text.body} accessibilityRole="alert" testID="forgot-sent">
          {t('auth:forgot.sent')}
        </Text>
        {back}
      </Screen>
    );
  }

  return (
    <Screen>
      <Text style={text.title} accessibilityRole="header">
        {t('auth:forgot.title')}
      </Text>
      <Text style={text.body}>{t('auth:forgot.description')}</Text>
      <TextField
        label={t('auth:forgot.email')}
        value={email}
        onChangeText={setEmail}
        error={fieldError}
        keyboardType="email-address"
        textContentType="emailAddress"
        autoComplete="email"
        autoCapitalize="none"
        autoCorrect={false}
        testID="forgot-email"
      />
      <ErrorText message={error} testID="forgot-error" />
      <Button
        label={t('auth:forgot.submit')}
        loading={submitting}
        onPress={() => void submit()}
        testID="forgot-submit"
      />
      {back}
    </Screen>
  );
}
