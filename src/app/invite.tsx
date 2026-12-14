import { ApiError, endpoints, type InvitationPreview } from '@kvnann/gastroflow-contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Text, View } from 'react-native';
import { Button } from '@/components/button';
import { ErrorText } from '@/components/error-text';
import { Screen } from '@/components/screen';
import { errorMessage } from '@/features/auth/auth-errors';
import { useAppContext } from '@/features/context/context-provider';
import { membershipsQuery } from '@/features/context/use-memberships';
import { finishJoin } from '@/features/invitations/finish-join';
import { parseInviteToken } from '@/features/invitations/pending-invitation';
import { useSession } from '@/features/session/use-session';
import { api } from '@/lib/api';
import { pendingInvitation } from '@/lib/pending-invitation';
import { colors, text } from '@/theme';

type Router = ReturnType<typeof useRouter>;

/** Goes home without leaving the used invitation in the back stack. */
function leaveInvite(router: Router): void {
  if (router.canDismiss()) router.dismissAll();
  router.replace('/');
}

function isNotValid(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    (error.code === 'NOT_FOUND' || error.code === 'TOKEN_INVALID' || error.code === 'CONFLICT')
  );
}

function isExpiredError(error: unknown): boolean {
  return error instanceof ApiError && error.code === 'TOKEN_EXPIRED';
}

function Summary({ preview }: { preview: InvitationPreview }) {
  const { t } = useTranslation('invitations');
  return (
    <View>
      <Text style={text.body} testID="invite-summary">
        {t('accept.summary', {
          inviterName: preview.inviterName,
          businessName: preview.businessName,
        })}
      </Text>
      <Text style={text.label} testID="invite-email">
        {t('accept.forEmail', { email: preview.emailMasked })}
      </Text>
    </View>
  );
}

function Notice({ message, testID }: { message: string; testID: string }) {
  const router = useRouter();
  const { t } = useTranslation('app');
  return (
    <Screen>
      <Text style={text.body} testID={testID}>
        {message}
      </Text>
      <Button
        label={t('invite.continue')}
        onPress={() => {
          leaveInvite(router);
        }}
        testID="invite-continue"
      />
    </Screen>
  );
}

/** Signed-in view; selects the joined business in the app-wide context. */
function Accept({ token, preview }: { token: string; preview: InvitationPreview }) {
  const { t } = useTranslation(['invitations', 'app']);
  const router = useRouter();
  const queryClient = useQueryClient();
  const { signOut } = useSession();
  const { select } = useAppContext();

  const accept = useMutation({
    mutationFn: () => api.call(endpoints.invitations.accept, { body: { token } }),
    onError: (error) => {
      // A kept token would bring the user back here after every sign-in, to the same dead end.
      if (
        (error instanceof ApiError && error.code === 'INVITATION_EMAIL_MISMATCH') ||
        isNotValid(error) ||
        isExpiredError(error)
      ) {
        void pendingInvitation.clear();
      }
    },
    onSuccess: async (joined) => {
      await pendingInvitation.clear();
      const store = joined.stores.find((candidate) => candidate.status === 'active');
      await finishJoin({
        // The context is resolved against the memberships, so they must include the new business first.
        refresh: () => queryClient.query({ ...membershipsQuery, staleTime: 0 }),
        select: async () => {
          if (store) await select(joined.business.id, store.id);
        },
        goHome: () => {
          leaveInvite(router);
        },
      });
    },
  });

  if (accept.error instanceof ApiError && accept.error.code === 'INVITATION_EMAIL_MISMATCH') {
    return (
      <Screen>
        <ErrorText
          message={t('invitations:accept.wrongAccount', { email: preview.emailMasked })}
          testID="invite-mismatch"
        />
        <Button
          label={t('invitations:accept.switchAccount')}
          onPress={() => {
            // Signing out forgets the pending invitation, so it is stored again afterwards.
            void signOut().then(() => pendingInvitation.save(token));
          }}
          testID="invite-switch-account"
        />
        <Button
          label={t('app:invite.continue')}
          variant="link"
          onPress={() => {
            leaveInvite(router);
          }}
          testID="invite-continue"
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <Summary preview={preview} />
      <ErrorText
        message={accept.isError ? errorMessage(t, accept.error) : null}
        testID="invite-error"
      />
      <Button
        label={t('invitations:accept.action')}
        loading={accept.isPending}
        onPress={() => {
          if (accept.isPending) return;
          accept.mutate();
        }}
        testID="invite-join"
      />
      {accept.isError ? (
        <Button
          label={t('app:invite.continue')}
          variant="link"
          onPress={() => {
            leaveInvite(router);
          }}
          testID="invite-continue"
        />
      ) : null}
    </Screen>
  );
}

/** Signed-out view: the token is kept while the user signs in or registers. */
function SignInFirst({ token, preview }: { token: string; preview: InvitationPreview }) {
  const { t } = useTranslation('invitations');
  const router = useRouter();
  const go = (path: '/login' | '/register') => () => {
    void pendingInvitation.save(token).then(() => {
      router.push(path);
    });
  };
  return (
    <Screen>
      <Summary preview={preview} />
      <Text style={text.body}>{t('accept.signInFirst')}</Text>
      <Button label={t('accept.logIn')} onPress={go('/login')} testID="invite-login" />
      <Button
        label={t('accept.register')}
        variant="secondary"
        onPress={go('/register')}
        testID="invite-register"
      />
    </Screen>
  );
}

function Loading() {
  const { t } = useTranslation('common');
  return (
    <Screen>
      <ActivityIndicator color={colors.primary} accessibilityLabel={t('loading')} />
    </Screen>
  );
}

/** Invitation link target: `gastroflow://invite?token=…`. Only the token parameter is read. */
export default function InviteScreen() {
  const { t } = useTranslation(['invitations', 'common']);
  const { state, retry } = useSession();
  const params = useLocalSearchParams<{ token?: string | string[] }>();
  const token = parseInviteToken(params.token);

  const preview = useQuery({
    queryKey: ['invitations', 'preview', token],
    queryFn: () => api.call(endpoints.invitations.preview, { query: { token: token ?? '' } }),
    enabled: token !== null,
    retry: false,
  });

  const terminal =
    token !== null &&
    ((preview.isError && (isNotValid(preview.error) || isExpiredError(preview.error))) ||
      preview.data?.expired === true);
  useEffect(() => {
    // A token that can never succeed must not send the next sign-in back here.
    if (terminal) void pendingInvitation.clear();
  }, [terminal]);

  if (token === null || (preview.isError && isNotValid(preview.error))) {
    return <Notice message={t('invitations:accept.notFound')} testID="invite-not-found" />;
  }
  if (preview.isError && isExpiredError(preview.error)) {
    return <Notice message={t('invitations:accept.expired')} testID="invite-expired" />;
  }
  if (preview.isError) {
    return (
      <Screen>
        <ErrorText message={errorMessage(t, preview.error)} testID="invite-error" />
        <Button
          label={t('common:retry')}
          variant="secondary"
          onPress={() => void preview.refetch()}
          testID="invite-retry"
        />
      </Screen>
    );
  }
  if (!preview.data) return <Loading />;
  if (preview.data.expired) {
    return <Notice message={t('invitations:accept.expired')} testID="invite-expired" />;
  }
  if (state.status === 'offline') {
    return (
      <Screen>
        <Text style={text.body}>{t('common:offline.description')}</Text>
        <Button label={t('common:retry')} onPress={() => void retry()} testID="invite-retry" />
      </Screen>
    );
  }
  if (state.status !== 'authenticated') {
    return <SignInFirst token={token} preview={preview.data} />;
  }
  return <Accept token={token} preview={preview.data} />;
}
