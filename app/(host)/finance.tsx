import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  FlatList,
  Platform,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BankAccountCard } from '@/components/host/bank-account-card';
import { HostHeader, HOST_HEADER_HEIGHT } from '@/components/host/host-header';
import { IbanReminder } from '@/components/host/iban-reminder';
import { PayoutRow } from '@/components/host/payout-row';
import { SkeletonBlock } from '@/components/skeleton-block';
import { Spinner } from '@/components/spinner';
import { ThemedText } from '@/components/themed-text';
import { Colors, Spacing, fontFamilyFor } from '@/constants/theme';
import { useAuthState } from '@/data/auth-state';
import {
  getHostEarnings,
  getHostPayouts,
  type ApiHostEarnings,
  type ApiHostPayout,
} from '@/lib/api';
import { formatSar } from '@/lib/format';
import { useLocale, useT } from '@/lib/i18n';

const TEXT_PRIMARY = '#000000';
const TEXT_SECONDARY = '#6B7280';

type Locale = 'ar' | 'en';

export default function HostFinance() {
  const t = useT();
  const { locale } = useLocale();
  const { token } = useAuthState();
  const isRTL = locale === 'ar';
  const align = 'left' as const;
  const wd = isRTL ? ('rtl' as const) : ('ltr' as const);
  const insets = useSafeAreaInsets();
  const headerHeight = insets.top + HOST_HEADER_HEIGHT;

  const [earnings, setEarnings] = useState<ApiHostEarnings | null>(null);
  const [ops, setOps] = useState<ApiHostPayout[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const loadEarnings = useCallback(async () => {
    setEarnings(await getHostEarnings());
  }, []);

  const loadOps = useCallback(async (p: number, replace: boolean) => {
    const res = await getHostPayouts({ page: p });
    setOps((prev) => (replace ? res.items : [...prev, ...res.items]));
    setPage(res.pagination.page);
    setHasMore(res.pagination.has_more);
    setLoaded(true);
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!token) return;
      loadEarnings().catch(() => {});
      loadOps(1, true).catch(() => {});
    }, [token, loadEarnings, loadOps]),
  );

  const onRefresh = useCallback(async () => {
    if (!token) return;
    setRefreshing(true);
    try {
      await Promise.all([loadEarnings(), loadOps(1, true)]);
    } catch {
      // keep current data on a failed refresh
    } finally {
      setRefreshing(false);
    }
  }, [token, loadEarnings, loadOps]);

  const onEndReached = useCallback(() => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    loadOps(page + 1, false)
      .catch(() => {})
      .finally(() => setLoadingMore(false));
  }, [loadingMore, hasMore, page, loadOps]);

  const ListHeader = (
    <View style={styles.headerBlock}>
      {earnings ? (
        <View style={styles.summary}>
          <View style={styles.hero}>
            <ThemedText
              style={[styles.heroLabel, { fontFamily: fontFamilyFor('medium', locale), textAlign: align, writingDirection: wd }]}>
              {t({ ar: 'إجمالي الأرباح', en: 'Total earnings' })}
            </ThemedText>
            <ThemedText
              style={[styles.heroValue, { fontFamily: fontFamilyFor('bold', locale), textAlign: align }]}>
              {formatSar(earnings.total)}
            </ThemedText>
            <ThemedText
              style={[styles.heroSub, { fontFamily: fontFamilyFor('regular', locale), textAlign: align, writingDirection: wd }]}>
              {t({
                ar: `من ${earnings.bookings_count} حجز مؤكد`,
                en: `from ${earnings.bookings_count} confirmed bookings`,
              })}
            </ThemedText>
          </View>

          <View style={styles.gridRow}>
            <SummaryTile
              label={t({ ar: 'تم تحويله', en: 'Paid out' })}
              value={formatSar(earnings.paid)}
              accent="#15803D"
              locale={locale}
            />
            <SummaryTile
              label={t({ ar: 'قيد التحويل', en: 'On its way' })}
              value={formatSar(earnings.processing)}
              accent="#1D4ED8"
              locale={locale}
            />
          </View>
          <View style={styles.gridRow}>
            <SummaryTile
              label={t({ ar: 'قادم', en: 'Upcoming' })}
              value={formatSar(earnings.upcoming)}
              accent="#B45309"
              locale={locale}
            />
            <SummaryTile
              label={t({ ar: 'إقامات جارية', en: 'Current stays' })}
              value={formatSar(earnings.awaiting_completion)}
              accent="#4B5563"
              locale={locale}
            />
          </View>
        </View>
      ) : (
        <View style={styles.summary}>
          <SkeletonBlock style={styles.heroSkel} />
          <View style={styles.gridRow}>
            <SkeletonBlock style={styles.tileSkel} />
            <SkeletonBlock style={styles.tileSkel} />
          </View>
        </View>
      )}

      <IbanReminder />
      <BankAccountCard />

      <ThemedText
        style={[styles.opsHeading, { fontFamily: fontFamilyFor('bold', locale), textAlign: align, writingDirection: wd }]}>
        {t({ ar: 'العمليات المالية', en: 'Financial operations' })}
      </ThemedText>
    </View>
  );

  const ListEmpty = !loaded ? (
    <View style={{ gap: Spacing[3] }}>
      <SkeletonBlock style={styles.rowSkel} />
      <SkeletonBlock style={styles.rowSkel} />
      <SkeletonBlock style={styles.rowSkel} />
    </View>
  ) : (
    <View style={styles.emptyWrap}>
      <ThemedText
        style={[styles.emptyText, { fontFamily: fontFamilyFor('regular', locale), textAlign: 'center' }]}>
        {t({
          ar: 'لا أرباح بعد — استقبل أول حجز لترى أرباحك هنا.',
          en: 'No earnings yet — take your first booking to see payouts here.',
        })}
      </ThemedText>
    </View>
  );

  return (
    <View style={styles.container}>
      <HostHeader title={t({ ar: 'الماليات', en: 'Finance' })} />

      <FlatList
        data={ops}
        keyExtractor={(item) => item.booking_id}
        renderItem={({ item }) => <PayoutRow payout={item} />}
        ListHeaderComponent={ListHeader}
        ItemSeparatorComponent={() => <View style={{ height: Spacing[3] }} />}
        ListEmptyComponent={ListEmpty}
        ListFooterComponent={
          loadingMore ? (
            <View style={styles.footer}>
              <Spinner size={20} color={Colors.light.coral} trackColor="rgba(0,0,0,0.1)" />
            </View>
          ) : undefined
        }
        onEndReached={onEndReached}
        onEndReachedThreshold={0.4}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Colors.light.coral}
            colors={[Colors.light.coral]}
            progressViewOffset={Platform.OS === 'android' ? headerHeight : 0}
          />
        }
        contentInset={Platform.OS === 'ios' ? { top: headerHeight } : undefined}
        contentOffset={Platform.OS === 'ios' ? { x: 0, y: -headerHeight } : undefined}
        scrollIndicatorInsets={Platform.OS === 'ios' ? { top: headerHeight } : undefined}
        contentContainerStyle={[
          styles.scroll,
          {
            paddingTop:
              Platform.OS === 'android' ? headerHeight + Spacing[4] : Spacing[4],
            paddingBottom: insets.bottom + Spacing[16],
          },
        ]}
      />
    </View>
  );
}

function SummaryTile({
  label,
  value,
  accent,
  locale,
}: {
  label: string;
  value: string;
  accent: string;
  locale: Locale;
}) {
  const isRTL = locale === 'ar';
  return (
    <View style={styles.tile}>
      <ThemedText
        numberOfLines={1}
        style={[styles.tileLabel, { fontFamily: fontFamilyFor('regular', locale), textAlign: 'left', writingDirection: isRTL ? 'rtl' : 'ltr' }]}>
        {label}
      </ThemedText>
      <ThemedText
        numberOfLines={1}
        style={[styles.tileValue, { color: accent, fontFamily: fontFamilyFor('bold', locale), textAlign: 'left' }]}>
        {value}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.light.background },
  scroll: { paddingHorizontal: Spacing[5], flexGrow: 1 },
  headerBlock: { gap: Spacing[4], paddingBottom: Spacing[4] },
  summary: { gap: Spacing[3] },

  hero: {
    backgroundColor: '#000000',
    borderRadius: 24,
    borderCurve: 'continuous',
    padding: Spacing[5],
    gap: Spacing[1],
  },
  heroLabel: { fontSize: 14, lineHeight: 19, color: 'rgba(255,255,255,0.7)' },
  heroValue: { fontSize: 34, lineHeight: 42, color: '#FFFFFF' },
  heroSub: { fontSize: 13, lineHeight: 18, color: 'rgba(255,255,255,0.7)', marginTop: 2 },

  gridRow: { flexDirection: 'row', gap: Spacing[3] },
  tile: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderCurve: 'continuous',
    borderWidth: 0.5,
    borderColor: '#F0F0F0',
    padding: Spacing[4],
    gap: Spacing[1],
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 16,
    elevation: 2,
  },
  tileLabel: { fontSize: 12, lineHeight: 16, color: TEXT_SECONDARY },
  tileValue: { fontSize: 18, lineHeight: 24, color: TEXT_PRIMARY },

  opsHeading: { fontSize: 17, lineHeight: 23, color: TEXT_PRIMARY, marginTop: Spacing[1] },

  emptyWrap: { alignItems: 'center', justifyContent: 'center', paddingVertical: Spacing[8] },
  emptyText: { fontSize: 14, lineHeight: 21, color: Colors.light.textMuted },

  footer: { paddingVertical: Spacing[4], alignItems: 'center' },

  heroSkel: { height: 132, borderRadius: 24 },
  tileSkel: { flex: 1, height: 84, borderRadius: 18 },
  rowSkel: { height: 76, borderRadius: 18 },
});
