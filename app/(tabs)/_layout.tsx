import { Redirect, Tabs, type Href } from 'expo-router';

import { CustomTabBar } from '@/components/custom-tab-bar';
import { AccountIcon } from '@/components/icons/account-icon';
import { OCCASIONS_APP_ENABLED } from '@/constants/features';
import { CalendarIcon } from '@/components/icons/calendar-icon';
import { HeartIcon } from '@/components/icons/heart-icon';
import { SearchIcon } from '@/components/icons/search-icon';
import { useT } from '@/lib/i18n';
import { STR } from '@/lib/strings';

export default function TabLayout() {
  const t = useT();

  // Booking app is hidden while the occasions app is on — every path that
  // lands here (launch, sign-out, old deep links) goes to the occasions shell.
  if (OCCASIONS_APP_ENABLED) return <Redirect href={'/(occasions)/home' as Href} />;

  return (
    <Tabs
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{ headerShown: false }}>
      <Tabs.Screen
        name="index"
        options={{
          title: t(STR.tabs.explore),
          tabBarIcon: ({ color }) => <SearchIcon size={22} color={color as string} />,
        }}
      />
      <Tabs.Screen
        name="likes"
        options={{
          title: t(STR.tabs.likes),
          tabBarIcon: ({ color, focused }) => (
            <HeartIcon size={22} stroke={color as string} fill={focused ? (color as string) : 'none'} />
          ),
        }}
      />
      <Tabs.Screen
        name="bookings"
        options={{
          title: t(STR.tabs.bookings),
          tabBarIcon: ({ color }) => <CalendarIcon size={22} color={color as string} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t(STR.tabs.profile),
          tabBarIcon: ({ color }) => <AccountIcon size={22} color={color as string} />,
        }}
      />
    </Tabs>
  );
}
