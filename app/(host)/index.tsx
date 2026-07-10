import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HostBookingCard } from '@/components/host/host-booking-card';
import { HostHeader, HOST_HEADER_HEIGHT } from '@/components/host/host-header';
import { IbanReminder } from '@/components/host/iban-reminder';
import { PressableScale } from '@/components/pressable-scale';
import { SkeletonBlock } from '@/components/skeleton-block';
import { ThemedText } from '@/components/themed-text';
import { Colors, Spacing, fontFamilyFor } from '@/constants/theme';
import { useAuthState } from '@/data/auth-state';
import {
  getHostBookingHighlights,
  type ApiHostBookingHighlights,
} from '@/lib/api';
import { bookingPhase } from '@/lib/booking-time';
import { useLocale, useT } from '@/lib/i18n';

type HomeFilter = 'ongoing' | 'today' | 'upcoming';

const TEXT_SECONDARY = '#6B7280';

export default function HostHome() {
  const t = useT();
  const { locale } = useLocale();
  const { user, token } = useAuthState();
  const insets = useSafeAreaInsets();
  // HOST_HEADER_HEIGHT is sized for a title-only header; this screen's header
  // also has a subtitle, so add its row height (~Spacing[5]) to the clearance.
  const headerHeight = insets.top + HOST_HEADER_HEIGHT + Spacing[5];

  const [data, setData] = useState<ApiHostBookingHighlights | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<HomeFilter>('ongoing');
  const loadedOnce = useRef(false);

  const onRefresh = useCallback(async () => {
    if (!token) return;
    setRefreshing(true);
    try {
      setData(await getHostBookingHighlights());
      loadedOnce.current = true;
    } catch {
      // keep the current data on a failed refresh
    } finally {
      setRefreshing(false);
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      if (!token) return;
      let active = true;
      if (!loadedOnce.current) setLoading(true);
      // Server pre-splits confirmed bookings into ongoing / today / upcoming.
      getHostBookingHighlights()
        .then((res) => {
          if (!active) return;
          setData(res);
          loadedOnce.current = true;
        })
        .catch(() => {})
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [token]),
  );

  const firstName = user?.name ? user.name.split(' ')[0] : null;
  const greeting = firstName
    ? t({ ar: `مرحباً ${firstName}`, en: `Hi ${firstName}` })
    : t({ ar: 'لوحة التحكم', en: 'Dashboard' });

  // The server buckets by date, so a booking that checks in *today* stays in
  // "today" all day. But once its check-in time has passed it's live — promote
  // it to "ongoing" so the chip matches the card's phase pill (bookingPhase).
  const { buckets, counts } = useMemo(() => {
    if (!data) {
      return {
        buckets: { ongoing: [], today: [], upcoming: [] },
        counts: { ongoing: 0, today: 0, upcoming: 0 },
      } as const;
    }
    const nowOngoing = data.today.filter((b) => bookingPhase(b) === 'ongoing');
    const stillToday = data.today.filter((b) => bookingPhase(b) !== 'ongoing');
    const b = {
      ongoing: [...data.ongoing, ...nowOngoing],
      today: stillToday,
      upcoming: data.upcoming,
    };
    return {
      buckets: b,
      counts: {
        ongoing: b.ongoing.length,
        today: b.today.length,
        upcoming: b.upcoming.length,
      },
    };
  }, [data]);

  const recent = buckets[filter];

  const Chip = ({
    value,
    label,
    count,
  }: {
    value: HomeFilter;
    label: string;
    count?: number;
  }) => {
    const active = filter === value;
    return (
      <PressableScale
        scaleTo={0.95}
        haptic="select"
        onPress={() => setFilter(value)}
        style={active ? [styles.chip, styles.chipActive] : styles.chip}>
        <ThemedText
          style={[
            active ? styles.chipTextActive : styles.chipText,
            { fontFamily: fontFamilyFor(active ? 'bold' : 'medium', locale) },
          ]}>
          {label}
          {count != null && count > 0 ? `  ${count}` : ''}
        </ThemedText>
      </PressableScale>
    );
  };

  return (
    <View style={styles.container}>
      <HostHeader title={greeting} subtitle={t({ ar: 'لوحة تحكم المضيف', en: 'Host dashboard' })} />

      {/* Filter chips pinned below the header — stay put while the list scrolls. */}
      <View style={[styles.chipsBar, { paddingTop: headerHeight + Spacing[2] }]}>
        <View style={styles.chipsRow}>
          <Chip value="ongoing" label={t({ ar: 'جارية', en: 'Ongoing' })} count={counts.ongoing} />
          <Chip value="today" label={t({ ar: 'اليوم', en: 'Today' })} count={counts.today} />
          <Chip value="upcoming" label={t({ ar: 'القادمة', en: 'Upcoming' })} count={counts.upcoming} />
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Colors.light.coral}
            colors={[Colors.light.coral]}
          />
        }
        contentContainerStyle={[
          styles.scroll,
          {
            flexGrow: 1,
            paddingBottom: insets.bottom + Spacing[16],
          },
        ]}>
        <IbanReminder style={{ marginBottom: Spacing[3] }} />
        {loading ? (
          <View style={{ gap: Spacing[3] }}>
            <SkeletonBlock style={styles.bookingSkel} />
            <SkeletonBlock style={styles.bookingSkel} />
            <SkeletonBlock style={styles.bookingSkel} />
          </View>
        ) : recent.length > 0 ? (
          <View style={{ gap: Spacing[3] }}>
            {recent.map((b) => (
              <HostBookingCard key={b.id} booking={b} />
            ))}
          </View>
        ) : (
          <View style={styles.emptyWrap}>
            <ThemedText
              style={[styles.emptyBody, { fontFamily: fontFamilyFor('regular', locale), textAlign: 'center' }]}>
              {filter === 'ongoing'
                ? t({ ar: 'لا حجوزات جارية حالياً.', en: 'No ongoing bookings.' })
                : filter === 'today'
                  ? t({ ar: 'لا حجوزات تبدأ اليوم.', en: 'No bookings starting today.' })
                  : t({ ar: 'لا حجوزات قادمة هذا الأسبوع.', en: 'No upcoming bookings this week.' })}
            </ThemedText>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.light.background },
  scroll: { paddingHorizontal: Spacing[5], paddingTop: Spacing[3], gap: Spacing[4] },

  chipsBar: {
    paddingHorizontal: Spacing[5],
    paddingBottom: Spacing[3],
    alignItems: 'center',
    backgroundColor: Colors.light.background,
  },
  chipsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing[2],
  },
  chip: {
    paddingHorizontal: Spacing[4],
    paddingVertical: Spacing[2],
    borderRadius: 999,
    borderCurve: 'continuous',
  },
  chipActive: { backgroundColor: '#000000' },
  chipText: { fontSize: 13, lineHeight: 18, color: TEXT_SECONDARY },
  chipTextActive: { fontSize: 13, lineHeight: 18, color: '#FFFFFF' },
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyBody: { fontSize: 14, lineHeight: 21, color: Colors.light.textMuted, paddingVertical: Spacing[4] },

  bookingSkel: { height: 96, borderRadius: 20 },
});
