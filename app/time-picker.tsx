import DateTimePicker, {
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PressableScale } from '@/components/pressable-scale';
import { ThemedText } from '@/components/themed-text';
import { Spacing, fontFamilyFor } from '@/constants/theme';
import { getTimePicker } from '@/data/time-picker-dialog';
import { useLocale, useT } from '@/lib/i18n';

const TEXT_PRIMARY = '#000000';

// "HH:MM" ↔ Date (an arbitrary day; only hours/minutes matter).
function parseTime(hhmm: string | null): Date {
  const [h, m] = (hhmm ?? '12:00').split(':').map((n) => parseInt(n, 10));
  return new Date(2000, 0, 1, Number.isFinite(h) ? h : 12, Number.isFinite(m) ? m : 0);
}
function formatHHMM(d: Date): string {
  const h = String(d.getHours()).padStart(2, '0');
  const m = String(d.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export default function TimePickerScreen() {
  const router = useRouter();
  const t = useT();
  const { locale } = useLocale();
  const cfg = getTimePicker();

  const [date, setDate] = useState<Date>(parseTime(cfg?.value ?? null));

  const onChange = (_event: DateTimePickerEvent, selected?: Date) => {
    if (selected) setDate(selected);
  };

  const done = () => {
    router.back();
    requestAnimationFrame(() => cfg?.onPick(formatHHMM(date)));
  };

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />

      <ThemedText
        style={[styles.title, { fontFamily: fontFamilyFor('bold', locale), textAlign: 'center' }]}>
        {cfg?.title ?? t({ ar: 'اختر الوقت', en: 'Pick a time' })}
      </ThemedText>

      <View style={styles.pickerWrap}>
        <DateTimePicker
          value={date}
          mode="time"
          display="spinner"
          minuteInterval={30}
          // Force light UI + dark text so the wheel isn't invisible on a
          // dark-mode device (same fix as the date picker).
          themeVariant="light"
          textColor={TEXT_PRIMARY}
          onChange={onChange}
        />
      </View>

      <PressableScale onPress={done} scaleTo={0.98} haptic="forward" style={styles.btn}>
        <ThemedText style={[styles.btnText, { fontFamily: fontFamilyFor('bold', locale) }]}>
          {t({ ar: 'تم', en: 'Done' })}
        </ThemedText>
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: Spacing[5],
    paddingTop: Spacing[5],
    paddingBottom: Spacing[8],
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing[2],
  },
  title: { fontSize: 20, lineHeight: 26, color: TEXT_PRIMARY },
  pickerWrap: { alignSelf: 'stretch', alignItems: 'center' },
  btn: {
    alignSelf: 'stretch',
    paddingVertical: Spacing[4],
    borderRadius: 16,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#000000',
  },
  btnText: { color: '#FFFFFF', fontSize: 16, lineHeight: 21 },
});
