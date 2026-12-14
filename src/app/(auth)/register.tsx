import { endpoints, registerRequestSchema } from '@kvnann/gastroflow-contracts';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, type TextInputInstance } from 'react-native';
import { Button } from '@/components/button';
import { ErrorText } from '@/components/error-text';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { errorMessage, validate } from '@/features/auth/auth-errors';
import { useSession } from '@/features/session/use-session';
import { api } from '@/lib/api';
import { currentLocale } from '@/lib/i18n';
import { text } from '@/theme';

export default function RegisterScreen() {
  const { t } = useTranslation(['auth', 'common']);
  const { signIn, dismissExpiredNotice } = useSession();
  const router = useRouter();
  const lastNameRef = useRef<TextInputInstance>(null);
  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<string, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submit = async (): Promise<void> => {
    if (submitting) return;
    setError(null);
    const parsed = validate(t, registerRequestSchema, {
      firstName,
      lastName,
      email,
      password,
      locale: currentLocale(),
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
        returnKeyType="next"
        onSubmitEditing={() => lastNameRef.current?.focus()}
        submitBehavior="submit"
        testID="register-first-name"
      />
      <TextField
        ref={lastNameRef}
        label={t('auth:register.lastName')}
        value={lastName}
        onChangeText={setLastName}
        error={fieldErrors.lastName}
        textContentType="familyName"
        autoComplete="family-name"
        returnKeyType="next"
        onSubmitEditing={() => emailRef.current?.focus()}
        submitBehavior="submit"
        testID="register-last-name"
      />
      <TextField
        ref={emailRef}
        label={t('auth:register.email')}
        value={email}
        onChangeText={setEmail}
        error={fieldErrors.email}
        keyboardType="email-address"
        textContentType="emailAddress"
        autoComplete="email"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
        submitBehavior="submit"
        testID="register-email"
      />
      <TextField
        ref={passwordRef}
        label={t('auth:register.password')}
        value={password}
        onChangeText={setPassword}
        error={fieldErrors.password}
        secureTextEntry
        textContentType="newPassword"
        autoComplete="new-password"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="go"
        onSubmitEditing={() => void submit()}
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
          dismissExpiredNotice();
          router.replace('/login');
        }}
        testID="register-login"
      />
    </Screen>
  );
}
