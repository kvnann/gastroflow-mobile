import { Screen } from '@/components/screen';
import { NotificationSettings } from '@/features/notifications/notification-settings';

export default function NotificationSettingsScreen() {
  return (
    <Screen edges={['bottom', 'left', 'right']} alignTop>
      <NotificationSettings />
    </Screen>
  );
}
