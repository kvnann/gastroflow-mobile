import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { AppHeader } from '@/components/app-header';
import { FloatingTabBar, type TabItem } from '@/components/floating-tab-bar';

export default function TabsLayout() {
  const { t } = useTranslation(['nav']);
  // Keep this order in step with the Tabs.Screen entries below.
  const tabs: TabItem[] = [
    { name: 'index', title: t('nav:overview'), icon: 'home-outline', iconActive: 'home' },
    { name: 'plan', title: t('nav:shifts'), icon: 'calendar-outline', iconActive: 'calendar' },
    { name: 'profile', title: t('nav:account'), icon: 'person-outline', iconActive: 'person' },
  ];
  return (
    <Tabs
      screenOptions={{ header: () => <AppHeader /> }}
      tabBar={({ state, navigateToTab }) => (
        <FloatingTabBar tabs={tabs} state={state} navigateToTab={navigateToTab} />
      )}
    >
      {tabs.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            // Overview and Account draw their own top inside the scrolling content.
            headerShown: tab.name === 'plan',
            ...(tab.name === 'plan' ? { header: () => <AppHeader store /> } : {}),
          }}
        />
      ))}
    </Tabs>
  );
}
