import { useState } from 'react';
import { Keyboard, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { PressableScale } from '@/components/pressable-scale';
import { Spinner } from '@/components/spinner';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing, fontFamilyFor } from '@/constants/theme';
import { useLocale, useRtlText, useT } from '@/lib/i18n';

const TEXT_PRIMARY = '#000000';
const TEXT_MUTED = '#9CA3AF';
const SURFACE = '#F4F4F4';
const SUCCESS = '#059669';
const ERROR = '#C53030';

/**
 * Checkout promo code entry — an always-visible input + Apply. Once a code
 * applies, the parent shows the discount row and this collapses to the
 * applied code with a Remove action. `onFocus` lets the parent scroll the
 * field above the keyboard.
 * Presentational — the parent owns the quote fetch and the verdict.
 */
export function PromoCodeField({
  appliedCode,
  busy,
  error,
  onApply,
  onRemove,
  onFocus,
}: {
  appliedCode: string | null;
  busy: boolean;
  error: string | null;
  onApply: (code: string) => void;
  onRemove: () => void;
  onFocus?: () => void;
}) {
  const t = useT();
  const { locale } = useLocale();
  const rtlText = useRtlText();
  const [value, setValue] = useState('');

  const code = value.trim().toUpperCase();
  const canApply = code.length > 0 && !busy;
  const apply = () => {
    if (!canApply) return;
    Keyboard.dismiss();
    onApply(code);
  };

  if (appliedCode) {
    return (
      <Animated.View entering={FadeIn} style={[styles.appliedRow, { flexDirection: 'row' }]}>
        <ThemedText
          numberOfLines={1}
          style={[styles.appliedText, { fontFamily: fontFamilyFor('medium', locale) }, rtlText]}>
          {t({ ar: 'تم تطبيق الكود', en: 'Code applied' })} · {appliedCode}
        </ThemedText>
        <PressableScale haptic="select" scaleTo={0.95} onPress={onRemove} hitSlop={8}>
          <ThemedText style={[styles.link, { fontFamily: fontFamilyFor('medium', locale) }]}>
            {t({ ar: 'إزالة', en: 'Remove' })}
          </ThemedText>
        </PressableScale>
      </Animated.View>
    );
  }

  return (
    <View style={styles.block}>
      <ThemedText style={[styles.title, { fontFamily: fontFamilyFor('bold', locale) }, rtlText]}>
        {t({ ar: 'كود الخصم', en: 'Promo code' })}
      </ThemedText>
      <View style={[styles.inputRow, { flexDirection: 'row' }]}>
        <View style={styles.inputWrap}>
          <TextInput
            value={value}
            onChangeText={setValue}
            autoCapitalize="characters"
            autoCorrect={false}
            autoComplete="off"
            maxLength={40}
            returnKeyType="done"
            onFocus={onFocus}
            onSubmitEditing={apply}
            style={[styles.input, { fontFamily: fontFamilyFor('bold', 'en') }]}
          />
          {/* Placeholder as a Text overlay — the native prop breaks Arabic
              shaping on iOS (native RTL is off). */}
          {value.length === 0 ? (
            <View pointerEvents="none" style={styles.placeholderWrap}>
              <ThemedText
                style={[styles.placeholder, { fontFamily: fontFamilyFor('regular', locale) }, rtlText]}>
                {t({ ar: 'أدخل الكود', en: 'Enter code' })}
              </ThemedText>
            </View>
          ) : null}
        </View>
        <PressableScale
          haptic="select"
          scaleTo={0.95}
          disabled={!canApply}
          onPress={apply}
          style={[styles.applyBtn, !canApply && styles.applyBtnDisabled]}>
          {busy ? (
            <Spinner size={16} />
          ) : (
            <ThemedText style={[styles.applyText, { fontFamily: fontFamilyFor('bold', locale) }]}>
              {t({ ar: 'تطبيق', en: 'Apply' })}
            </ThemedText>
          )}
        </PressableScale>
      </View>
      {error ? (
        <ThemedText style={[styles.error, { fontFamily: fontFamilyFor('regular', locale) }, rtlText]}>
          {error}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: Spacing[2], paddingVertical: Spacing[2] },
  title: { fontSize: 14, lineHeight: 19, color: TEXT_PRIMARY },
  inputRow: { alignItems: 'center', gap: Spacing[2] },
  inputWrap: { flex: 1 },
  input: {
    height: 46,
    paddingHorizontal: Spacing[4],
    borderRadius: Radius.md,
    borderCurve: 'continuous',
    backgroundColor: SURFACE,
    fontSize: 15,
    letterSpacing: 1,
    color: TEXT_PRIMARY,
  },
  placeholderWrap: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    paddingHorizontal: Spacing[4],
  },
  placeholder: { fontSize: 14, lineHeight: 19, color: TEXT_MUTED },
  applyBtn: {
    height: 46,
    minWidth: 84,
    paddingHorizontal: Spacing[4],
    borderRadius: Radius.md,
    borderCurve: 'continuous',
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyBtnDisabled: { opacity: 0.4 },
  applyText: { fontSize: 14, lineHeight: 19, color: '#FFFFFF' },
  appliedRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing[3],
    paddingVertical: Spacing[2],
  },
  appliedText: { flex: 1, fontSize: 13, lineHeight: 18, color: SUCCESS },
  link: {
    fontSize: 13,
    lineHeight: 18,
    color: TEXT_PRIMARY,
    textDecorationLine: 'underline',
  },
  error: { fontSize: 12.5, lineHeight: 17, color: ERROR },
});
