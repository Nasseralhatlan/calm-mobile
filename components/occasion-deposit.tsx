import { Platform, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PressableScale } from "@/components/pressable-scale";
import { Spinner } from "@/components/spinner";
import { ThemedText } from "@/components/themed-text";
import { TopGlow } from "@/components/top-glow";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Colors, Spacing, fontFamilyFor } from "@/constants/theme";
import { formatSarLocal, formatSarRange } from "@/lib/format";
import { useLocale, useT } from "@/lib/i18n";

const GREEN = "#2E7D4F";
const GREEN_BG = "#E9F6EE";

export interface DepositSummaryRow {
    label: { ar: string; en: string };
    value: string;
}

/**
 * Refundable deposit (عربون) page: the guest pays a small, fully refundable
 * amount so the team can start planning the exact occasion with them. The
 * deposit is deducted from the final price.
 */
export function OccasionDeposit({
    accent,
    amount,
    rows,
    estimate,
    submitting,
    error,
    onBack,
    onPay,
}: {
    accent: string;
    amount: number;
    rows: DepositSummaryRow[];
    estimate: { min: number; max: number };
    submitting: boolean;
    error: string | null;
    onBack: () => void;
    onPay: () => void;
}) {
    const t = useT();
    const { locale, isRTL } = useLocale();
    const insets = useSafeAreaInsets();
    const font = (w: "bold" | "medium" | "regular") => fontFamilyFor(w, locale);
    const rtlText = {
        textAlign: "left" as const,
        writingDirection: isRTL ? ("rtl" as const) : ("ltr" as const),
    };
    const ctaBarHeight = 54 + 22 + Spacing[4] * 2 + insets.bottom;
    const amountLabel = formatSarLocal(amount, locale);

    const steps = [
        {
            title: { ar: "نتواصل معك خلال 24 ساعة", en: "We reach out within 24 hours" },
            body: {
                ar: "نتعرّف على تفاصيل مناسبتك وذوقك بالضبط.",
                en: "We get to know your occasion and taste in detail.",
            },
        },
        {
            title: { ar: "نصمم لك تصوّر كامل", en: "We design the full look" },
            body: {
                ar: "تصاميم بألوانك تقدر تعدّل عليها لين ترضيك.",
                en: "Designs in your colours that you can tweak until they're right.",
            },
        },
        {
            title: { ar: "تعتمد وتدفع الباقي", en: "You approve, then pay the rest" },
            body: {
                ar: "والعربون ينخصم من المبلغ النهائي.",
                en: "The deposit is deducted from the final amount.",
            },
        },
    ];

    return (
        <Animated.View entering={FadeIn.duration(260)} style={styles.container}>
            <TopGlow color={accent} />
            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={[
                    styles.scroll,
                    {
                        paddingTop: insets.top + Spacing[2],
                        paddingBottom: ctaBarHeight + Spacing[6],
                    },
                ]}
            >
                <View style={styles.topRow}>
                    <PressableScale
                        onPress={onBack}
                        disabled={submitting}
                        scaleTo={0.88}
                        haptic="back"
                        style={styles.backBtn}
                    >
                        <IconSymbol
                            name={isRTL ? "chevron.right" : "chevron.left"}
                            size={20}
                            color={Colors.light.text}
                        />
                    </PressableScale>
                </View>

                <View>
                    <ThemedText
                        style={[styles.title, rtlText, { fontFamily: font("bold") }]}
                    >
                        {t({ ar: "عربون بدء التخطيط ✨", en: "Planning deposit ✨" })}
                    </ThemedText>
                    <ThemedText
                        style={[styles.subtitle, rtlText, { fontFamily: font("regular") }]}
                    >
                        {t({
                            ar: "عشان نبدأ نخطط معك مناسبتك بالضبط مثل ما تبيها، نحتاج عربون بسيط ينخصم من التكلفة النهائية.",
                            en: "To start planning your occasion exactly the way you want it, we take a small deposit that's deducted from the final cost.",
                        })}
                    </ThemedText>
                </View>

                <View>
                    <View style={styles.amountCard}>
                        <ThemedText style={[styles.amountLabel, { fontFamily: font("medium") }]}>
                            {t({ ar: "مبلغ العربون", en: "Deposit amount" })}
                        </ThemedText>
                        <ThemedText style={[styles.amount, { fontFamily: font("bold") }]}>
                            {amountLabel}
                        </ThemedText>
                        <View style={styles.refundPill}>
                            <IconSymbol name="checkmark" size={13} color={GREEN} />
                            <ThemedText style={[styles.refundPillText, { fontFamily: font("bold") }]}>
                                {t({ ar: "مسترد 100%", en: "100% refundable" })}
                            </ThemedText>
                        </View>
                    </View>
                </View>

                <View>
                    <View style={styles.refundCard}>
                        <ThemedText
                            style={[styles.refundTitle, rtlText, { fontFamily: font("bold") }]}
                        >
                            {t({ ar: "عربونك بأمان", en: "Your deposit is safe" })}
                        </ThemedText>
                        <ThemedText
                            style={[styles.refundBody, rtlText, { fontFamily: font("regular") }]}
                        >
                            {t({
                                ar: "إذا غيّرت رأيك أو ما عجبك التصميم النهائي قبل ما تعتمده، نرجع لك العربون كامل.",
                                en: "If you change your mind or don't love the final design before approving it, we refund the full deposit.",
                            })}
                        </ThemedText>
                    </View>
                </View>

                <View>
                    <ThemedText
                        style={[styles.section, rtlText, { fontFamily: font("bold") }]}
                    >
                        {t({ ar: "وش يصير بعد الدفع؟", en: "What happens next?" })}
                    </ThemedText>
                    <View style={styles.steps}>
                        {steps.map((s, i) => (
                            <View key={i} style={styles.step}>
                                <View style={[styles.stepNum, { backgroundColor: accent }]}>
                                    <ThemedText
                                        style={[styles.stepNumText, { fontFamily: font("bold") }]}
                                    >
                                        {i + 1}
                                    </ThemedText>
                                </View>
                                <View style={styles.stepText}>
                                    <ThemedText
                                        style={[styles.stepTitle, rtlText, { fontFamily: font("bold") }]}
                                    >
                                        {t(s.title)}
                                    </ThemedText>
                                    <ThemedText
                                        style={[styles.stepBody, rtlText, { fontFamily: font("regular") }]}
                                    >
                                        {t(s.body)}
                                    </ThemedText>
                                </View>
                            </View>
                        ))}
                    </View>
                </View>

                <View>
                    <ThemedText
                        style={[styles.section, rtlText, { fontFamily: font("bold") }]}
                    >
                        {t({ ar: "ملخص طلبك", en: "Your request" })}
                    </ThemedText>
                    <View style={styles.summary}>
                        {rows.map((r, i) => (
                            <View key={i} style={[styles.sumRow, i > 0 && styles.sumDivider]}>
                                <ThemedText style={[styles.sumLabel, { fontFamily: font("regular") }]}>
                                    {t(r.label)}
                                </ThemedText>
                                <ThemedText
                                    numberOfLines={1}
                                    style={[styles.sumValue, { fontFamily: font("medium") }]}
                                >
                                    {r.value}
                                </ThemedText>
                            </View>
                        ))}
                        <View style={[styles.sumRow, styles.sumDivider]}>
                            <ThemedText style={[styles.sumLabel, { fontFamily: font("regular") }]}>
                                {t({ ar: "التكلفة التقديرية", en: "Estimated cost" })}
                            </ThemedText>
                            <ThemedText style={[styles.sumValue, { fontFamily: font("bold") }]}>
                                {formatSarRange(estimate.min, estimate.max, locale)}
                            </ThemedText>
                        </View>
                        <View style={[styles.sumRow, styles.sumDivider]}>
                            <ThemedText style={[styles.sumLabel, { fontFamily: font("bold") }]}>
                                {t({ ar: "المستحق الآن", en: "Due now" })}
                            </ThemedText>
                            <ThemedText style={[styles.sumDue, { fontFamily: font("bold") }]}>
                                {amountLabel}
                            </ThemedText>
                        </View>
                    </View>
                </View>

                {error ? (
                    <ThemedText style={[styles.error, rtlText, { fontFamily: font("medium") }]}>
                        {error}
                    </ThemedText>
                ) : null}
            </ScrollView>

            <View style={[styles.ctaBar, { paddingBottom: insets.bottom + Spacing[4] }]}>
                <PressableScale
                    onPress={onPay}
                    disabled={submitting}
                    scaleTo={0.97}
                    haptic="forward"
                    style={styles.cta}
                >
                    {submitting ? (
                        <Spinner size={20} color="#FFFFFF" trackColor="rgba(255,255,255,0.25)" />
                    ) : (
                        <View style={styles.ctaInner}>
                            <IconSymbol name="lock.fill" size={15} color="#FFFFFF" />
                            <ThemedText style={[styles.ctaText, { fontFamily: font("bold") }]}>
                                {t({ ar: "ادفع العربون", en: "Pay deposit" })} · {amountLabel}
                            </ThemedText>
                        </View>
                    )}
                </PressableScale>
                <ThemedText style={[styles.ctaNote, { fontFamily: font("regular") }]}>
                    {t({ ar: "دفع آمن · مسترد 100%", en: "Secure payment · 100% refundable" })}
                </ThemedText>
            </View>
        </Animated.View>
    );
}

const cardShadow = Platform.select({
    ios: {
        shadowColor: "#7A3A33",
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.1,
        shadowRadius: 20,
    },
    android: { elevation: 5 },
});

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: "#FFFFFF" },
    scroll: { paddingHorizontal: Spacing[5], gap: Spacing[5] },
    topRow: { flexDirection: "row" },
    backBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "rgba(255, 255, 255, 0.7)",
    },
    title: { fontSize: 21, lineHeight: 29, color: Colors.light.text },
    subtitle: { marginTop: Spacing[1] + 2, fontSize: 14, lineHeight: 21, color: "#6A6A6A" },

    amountCard: {
        alignItems: "center",
        gap: Spacing[2],
        paddingVertical: Spacing[6],
        paddingHorizontal: Spacing[4],
        borderRadius: 24,
        borderCurve: "continuous",
        backgroundColor: "#FFFFFF",
        ...cardShadow,
    },
    amountLabel: { fontSize: 13, lineHeight: 18, color: "#8A8A8A" },
    amount: { fontSize: 34, lineHeight: 44, color: Colors.light.text },
    refundPill: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        paddingVertical: 5,
        paddingHorizontal: Spacing[3],
        borderRadius: 999,
        backgroundColor: GREEN_BG,
    },
    refundPillText: { fontSize: 13, lineHeight: 18, color: GREEN },

    refundCard: {
        gap: Spacing[1],
        padding: Spacing[4],
        borderRadius: 20,
        borderCurve: "continuous",
        backgroundColor: GREEN_BG,
    },
    refundTitle: { fontSize: 15, lineHeight: 21, color: GREEN },
    refundBody: { fontSize: 13, lineHeight: 20, color: "#3F5E4B" },

    section: { fontSize: 16, lineHeight: 22, color: Colors.light.text, marginBottom: Spacing[3] },
    steps: { gap: Spacing[4] },
    step: { flexDirection: "row", gap: Spacing[3], alignItems: "flex-start" },
    stepNum: {
        width: 28,
        height: 28,
        borderRadius: 14,
        alignItems: "center",
        justifyContent: "center",
    },
    stepNumText: { fontSize: 13, lineHeight: 17, color: "#FFFFFF" },
    stepText: { flex: 1, gap: 1 },
    stepTitle: { fontSize: 14, lineHeight: 20, color: Colors.light.text },
    stepBody: { fontSize: 13, lineHeight: 19, color: "#6A6A6A" },

    summary: {
        paddingHorizontal: Spacing[4],
        borderRadius: 20,
        borderCurve: "continuous",
        backgroundColor: "#FAF7F2",
    },
    sumRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: Spacing[3],
        paddingVertical: Spacing[3],
    },
    sumDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: "#E6DED2" },
    sumLabel: { fontSize: 14, lineHeight: 20, color: "#6A6A6A" },
    sumValue: { flexShrink: 1, fontSize: 14, lineHeight: 20, color: Colors.light.text },
    sumDue: { fontSize: 16, lineHeight: 22, color: Colors.light.text },

    error: { fontSize: 13, lineHeight: 19, color: "#C62828" },
    ctaBar: {
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        gap: Spacing[2],
        paddingTop: Spacing[4],
        paddingHorizontal: Spacing[5],
        backgroundColor: "#FFFFFF",
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: "#EEEEEE",
    },
    cta: {
        minHeight: 54,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 16,
        borderCurve: "continuous",
        backgroundColor: "#111111",
    },
    ctaInner: { flexDirection: "row", alignItems: "center", gap: Spacing[2] },
    ctaText: { color: "#FFFFFF", fontSize: 16, lineHeight: 21 },
    ctaNote: { textAlign: "center", fontSize: 12, lineHeight: 16, color: "#8A8A8A" },
});
