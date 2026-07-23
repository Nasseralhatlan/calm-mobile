import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { PhaseChip, phaseTimeLabel } from '@/components/booking-phase-chip';
import { PressableScale } from '@/components/pressable-scale';
import { ThemedText } from '@/components/themed-text';
import { bookingStatusView } from '@/data/booking-status';
import { setSelectedHostBooking } from '@/data/selected-host-booking';
import { bookingPhase } from '@/lib/booking-time';
import { formatSar } from '@/lib/format';
import { pickLang, useLocale, useT } from '@/lib/i18n';
import type { ApiHostBookingItem } from '@/lib/api';
import { Spacing, fontFamilyFor } from '@/constants/theme';

const TEXT_PRIMARY = '#000000';
const TEXT_SECONDARY = '#6B7280';
const DIVIDER = '#F0F0F0';

function formatRange(startISO: string, endISO: string, locale: 'ar' | 'en'): string {
  const a = new Date(`${startISO}T00:00:00`);
  const b = new Date(`${endISO}T00:00:00`);
  // Built defensively — some JS engines (Hermes) throw on rich Arabic locale
  // strings; fall back to en-US rather than crash.
  const opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' };
  let fmt: Intl.DateTimeFormat;
  try {
    fmt = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-SA-u-ca-gregory' : 'en-US', opts);
  } catch {
    fmt = new Intl.DateTimeFormat('en-US', opts);
  }
  if (startISO === endISO) return fmt.format(a);
  return `${fmt.format(a)} – ${fmt.format(b)}`;
}

export function HostBookingCard({ booking }: { booking: ApiHostBookingItem }) {
  const { locale } = useLocale();
  const t = useT();
  const router = useRouter();
  const isRTL = locale === 'ar';
  const rowDir = 'row' as const;
  const align = 'left' as const;
  const wd = isRTL ? ('rtl' as const) : ('ltr' as const);

  const place = booking.place;
  const status = bookingStatusView(booking.status);
  const phase = bookingPhase(booking);
  const phaseTime = phase === 'other' ? null : phaseTimeLabel(booking, phase, t, locale);
  const placeTitle =
    (place ? pickLang(place.title_ar, place.title_en, place.title) : '') ||
    t({ ar: 'حجز', en: 'Booking' });
  // Assigned unit (multi-unit places only) — a small badge by the title.
  const unit = booking.unit;

  const openDetails = () => {
    setSelectedHostBooking(booking);
    router.push('/host-booking-info');
  };

  return (
    <PressableScale
      scaleTo={0.99}
      haptic="forward"
      onPress={openDetails}
      style={[styles.card, { flexDirection: rowDir }]}
    >
      <Image
        source={{ uri: place?.cover_photo_url ?? undefined }}
        style={styles.thumb}
        contentFit="cover"
        transition={250}
      />
      <View style={styles.body}>
        <View style={[styles.topRow, { flexDirection: rowDir }]}>
          <View style={[styles.titleWrap, { flexDirection: rowDir }]}>
            <ThemedText
              numberOfLines={1}
              style={[styles.title, { fontFamily: fontFamilyFor('bold', locale), textAlign: align, writingDirection: wd }]}>
              {placeTitle}
            </ThemedText>
            {unit ? (
              <View style={styles.unitBadge}>
                <ThemedText
                  numberOfLines={1}
                  style={[styles.unitBadgeText, { fontFamily: fontFamilyFor('bold', locale) }]}>
                  {unit.name}
                </ThemedText>
              </View>
            ) : null}
          </View>
          <View style={styles.statusCol}>
            <View style={[styles.statusRow, { flexDirection: rowDir }]}>
              <View style={[styles.statusChip, { backgroundColor: status.bg }]}>
                <ThemedText style={[styles.statusChipText, { color: status.fg, fontFamily: fontFamilyFor('bold', locale) }]}>
                  {t(status.label)}
                </ThemedText>
              </View>
              {phase === 'ongoing' ? (
                <PhaseChip phase="ongoing" label={t({ ar: 'جارٍ الآن', en: 'Ongoing' })} locale={locale} />
              ) : phase === 'upcoming' ? (
                <PhaseChip phase="upcoming" label={t({ ar: 'قادم', en: 'Upcoming' })} locale={locale} />
              ) : null}
            </View>
            {phaseTime ? (
              <ThemedText
                numberOfLines={1}
                style={[styles.phaseTime, { fontFamily: fontFamilyFor('medium', locale) }]}>
                {phaseTime}
              </ThemedText>
            ) : null}
          </View>
        </View>

        <View style={[styles.bottomRow, { flexDirection: rowDir }]}>
          <ThemedText
            numberOfLines={1}
            style={[styles.meta, { fontFamily: fontFamilyFor('medium', locale), textAlign: align }]}>
            {formatRange(booking.start_date, booking.end_date, locale)}
          </ThemedText>
          <ThemedText style={[styles.price, { fontFamily: fontFamilyFor('bold', locale) }]}>
            {formatSar(booking.pricing.total)}
          </ThemedText>
        </View>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderCurve: 'continuous',
    borderWidth: 0.5,
    borderColor: DIVIDER,
    padding: Spacing[2] + 2,
    alignItems: 'center',
    gap: Spacing[3],
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 18,
    elevation: 3,
  },
  thumb: {
    width: 84,
    height: 84,
    borderRadius: 14,
    borderCurve: 'continuous',
    backgroundColor: '#F3F4F6',
  },
  body: { flex: 1, gap: Spacing[1] + 2, paddingVertical: 2 },
  topRow: { alignItems: 'flex-start', gap: Spacing[2] },
  titleWrap: { flex: 1, alignItems: 'center', gap: 6 },
  statusCol: { alignItems: 'flex-end', gap: 3 },
  statusRow: { alignItems: 'center', gap: 6 },
  phaseTime: { fontSize: 11, lineHeight: 15, color: TEXT_SECONDARY },
  title: { flexShrink: 1, fontSize: 15, lineHeight: 20, color: TEXT_PRIMARY },
  unitBadge: {
    flexShrink: 0,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderCurve: 'continuous',
    backgroundColor: '#F3F4F6',
  },
  unitBadgeText: { fontSize: 10, lineHeight: 14, color: TEXT_SECONDARY },
  meta: { fontSize: 12, lineHeight: 16, color: TEXT_SECONDARY },
  bottomRow: { marginTop: Spacing[1], alignItems: 'center', justifyContent: 'space-between', gap: Spacing[2] },
  price: { fontSize: 15, lineHeight: 20, color: TEXT_PRIMARY },
  statusChip: { paddingHorizontal: Spacing[2] + 2, paddingVertical: 3, borderRadius: 999 },
  statusChipText: { fontSize: 10, lineHeight: 13 },
});
