import { endpoints, registerRequestSchema } from '@kvnann/gastroflow-contracts';
import { resolveLocale } from '@kvnann/gastroflow-i18n';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';
import { Button } from '@/components/button';
import { ErrorText } from '@/components/error-text';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { errorMessage, validate } from '@/features/auth/auth-errors';
import { useSession } from '@/features/session/use-session';
import { api } from '@/lib/api';
import { text } from '@/theme';

export default function RegisterScreen() {
  const { t, i18n } = useTranslation(['auth', 'common']);
  const { signIn } = useSession();
  const router = useRouter();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<string, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submit = async (): Promise<void> => {
    setError(null);
    const parsed = validate(t, registerRequestSchema, {
      firstName,
      lastName,
      email,
      password,
      locale: resolveLocale(i18n.language),
    });
    setFieldErrors(parsed.ok ? {} : parsed.errors);
    if (!parsed.ok) return;

    setSubmitting(true);
    try {
      await signIn(await api.call(endpoints.auth.register, { body: parsed.data }));
    } catch (caught) {
      setError(errorMessage(t, caught));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen>
      <Text style={text.title} accessibilityRole="header">
        {t('auth:register.title')}
      </Text>
      <TextField
        label={t('auth:register.firstName')}
        value={firstName}
        onChangeText={setFirstName}
        error={fieldErrors.firstName}
        textContentType="givenName"
        autoComplete="given-name"
        testID="register-first-name"
      />
      <TextField
        label={t('auth:register.lastName')}
        value={lastName}
        onChangeText={setLastName}
        error={fieldErrors.lastName}
        textContentType="familyName"
        autoComplete="family-name"
        testID="register-last-name"
      />
      <TextField
        label={t('auth:register.email')}
        value={email}
        onChangeText={setEmail}
        error={fieldErrors.email}
        keyboardType="email-address"
        textContentType="emailAddress"
        autoComplete="email"
        autoCapitalize="none"
        autoCorrect={false}
        testID="register-email"
      />
      <TextField
        label={t('auth:register.password')}
        value={password}
        onChangeText={setPassword}
        error={fieldErrors.password}
        secureTextEntry
        textContentType="newPassword"
        autoComplete="new-password"
        autoCapitalize="none"
        autoCorrect={false}
        testID="register-password"
      />
      <ErrorText message={error} testID="register-error" />
      <Button
        label={t('auth:register.submit')}
        loading={submitting}
        onPress={() => void submit()}
        testID="register-submit"
      />
      <Button
        label={t('auth:register.hasAccount')}
        variant="link"
        onPress={() => {
          router.replace('/login');
        }}
        testID="register-login"
      />
    </Screen>
  );
}
