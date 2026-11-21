import { Tabs } from 'expo-router';

import { CustomTabBar } from '@/components/custom-tab-bar';
import { AccountIcon } from '@/components/icons/account-icon';
import { CalendarIcon } from '@/components/icons/calendar-icon';
import { HomeIcon } from '@/components/icons/home-icon';
import { useT } from '@/lib/i18n';
import { STR } from '@/lib/strings';

// The occasions app shell: Home · My orders · My account.
export default function OccasionsTabLayout() {
  const t = useT();

  return (
    <Tabs
      tabBar={(props) => <CustomTabBar {...props} variant="fade" />}
      screenOptions={{ headerShown: false }}>
      <Tabs.Screen
        name="home"
        options={{
          title: t(STR.tabs.home),
          tabBarIcon: ({ color }) => <HomeIcon size={22} color={color as string} />,
        }}
      />
      <Tabs.Screen
        name="orders"
        options={{
          title: t(STR.tabs.orders),
          tabBarIcon: ({ color }) => <CalendarIcon size={22} color={color as string} />,
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: t(STR.tabs.account),
          tabBarIcon: ({ color }) => <AccountIcon size={22} color={color as string} />,
        }}
      />
    </Tabs>
  );
}
