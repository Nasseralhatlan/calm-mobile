import { Stack, useLocalSearchParams, useRouter, type Href } from "expo-router";
import LottieView from "lottie-react-native";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

import { PressableScale } from "@/components/pressable-scale";
import { ThemedText } from "@/components/themed-text";
import { Spacing, fontFamilyFor } from "@/constants/theme";
import { updateOccasionRequest } from "@/data/occasion-requests-cache";
import { getOccasionPaymentStatus, type ApiOccasionRequest } from "@/lib/api";
import { useLocale, useT } from "@/lib/i18n";

const LOADER_SUCCESS = require("@/assets/lottie/loader-and-success.json");
const LOADER_PENDING = require("@/assets/lottie/loader-and-pending.json");

// Poll cadence: every 2s for up to ~20s (the backend still marks a late
// payment paid, so "pending" here is not a failure).
const MAX_TRIES = 10;
const POLL_DELAY = 2000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Phase = "checking" | "paid" | "pending";

export default function OccasionPaidScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const router = useRouter();
    const t = useT();
    const { locale } = useLocale();
    const [phase, setPhase] = useState<Phase>("checking");
    const checkingAnim = useRef<LottieView>(null);
    const paidAnim = useRef<LottieView>(null);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            let last: ApiOccasionRequest | null = null;
            for (let i = 0; i < MAX_TRIES && !cancelled; i++) {
                try {
                    last = await getOccasionPaymentStatus(id);
                    updateOccasionRequest(last);
                } catch {
                    // transient — keep polling
                }
                if (last && last.payment_status !== "awaiting_deposit") break;
                await sleep(POLL_DELAY);
            }
            if (cancelled) return;
            const paid =
                last?.payment_status === "deposit_paid" || last?.payment_status === "fully_paid";
            setPhase(paid ? "paid" : "pending");
        })();
        return () => {
            cancelled = true;
        };
    }, [id]);

    useEffect(() => {
        if (phase === "checking") checkingAnim.current?.play(0, 85);
        else if (phase === "paid") paidAnim.current?.play(85, 145);
    }, [phase]);

    const font = (w: "bold" | "regular") => fontFamilyFor(w, locale);

    const title =
        phase === "checking"
            ? t({ ar: "نتحقق من دفعتك", en: "Confirming your payment" })
            : phase === "paid"
              ? t({ ar: "وصلنا العربون! 🎉", en: "Deposit received! 🎉" })
              : t({ ar: "ننتظر تأكيد البنك", en: "Waiting for the bank" });
    const subtitle =
        phase === "checking"
            ? t({
                  ar: "لحظات ونتأكد من حالة الدفع… لا تغلق هذه الصفحة.",
                  en: "Just a moment while we check the payment… please don't close this page.",
              })
            : phase === "paid"
              ? t({
                    ar: "بدأنا نخطط لمناسبتك، وبنتواصل معك خلال 24 ساعة. تقدر تتابع كل مرحلة من مناسباتي.",
                    en: "We've started planning your occasion and will reach out within 24 hours. Follow every step in My occasions.",
                })
              : t({
                    ar: "إذا تم الدفع فعلاً بنأكده تلقائياً أول ما يوصلنا تأكيد البنك. تقدر تتابعه من مناسباتي.",
                    en: "If the payment went through, we'll confirm it automatically once the bank notifies us. Follow it in My occasions.",
                });

    return (
        <View style={styles.container}>
            <Stack.Screen options={{ headerShown: false, gestureEnabled: false }} />
            <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
                <View style={styles.content}>
                    <View style={styles.lottieWrap}>
                        {phase === "checking" ? (
                            <LottieView key="checking" ref={checkingAnim} source={LOADER_SUCCESS} autoPlay={false} loop style={styles.lottie} />
                        ) : phase === "paid" ? (
                            <LottieView key="paid" ref={paidAnim} source={LOADER_SUCCESS} autoPlay={false} loop={false} style={styles.lottie} />
                        ) : (
                            <LottieView key="pending" source={LOADER_PENDING} autoPlay loop={false} style={styles.lottie} />
                        )}
                    </View>
                    <Animated.View key={phase} entering={FadeIn.duration(260)} style={styles.text}>
                        <ThemedText style={[styles.title, { fontFamily: font("bold") }]}>{title}</ThemedText>
                        <ThemedText style={[styles.subtitle, { fontFamily: font("regular") }]}>{subtitle}</ThemedText>
                    </Animated.View>
                </View>

                {phase !== "checking" ? (
                    <Animated.View entering={FadeIn.duration(260)} style={styles.footer}>
                        <PressableScale
                            haptic="forward"
                            scaleTo={0.98}
                            onPress={() => router.dismissTo("/(occasions)/orders" as Href)}
                            style={styles.cta}
                        >
                            <ThemedText style={[styles.ctaText, { fontFamily: font("bold") }]}>
                                {t({ ar: "عرض مناسباتي", en: "View my occasions" })}
                            </ThemedText>
                        </PressableScale>
                        <PressableScale
                            haptic="tap"
                            scaleTo={0.98}
                            onPress={() => router.dismissTo("/(occasions)/home" as Href)}
                            style={[styles.cta, styles.ctaSecondary]}
                        >
                            <ThemedText style={[styles.ctaSecondaryText, { fontFamily: font("bold") }]}>
                                {t({ ar: "الرئيسية", en: "Home" })}
                            </ThemedText>
                        </PressableScale>
                    </Animated.View>
                ) : null}
            </SafeAreaView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: "#FFFFFF" },
    safe: { flex: 1 },
    content: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: Spacing[6],
        gap: Spacing[4],
    },
    lottieWrap: { width: 150, height: 150, alignItems: "center", justifyContent: "center" },
    lottie: { width: 150, height: 150 },
    text: { alignItems: "center", gap: Spacing[2] },
    title: { fontSize: 22, lineHeight: 30, color: "#000000", textAlign: "center" },
    subtitle: { fontSize: 14, lineHeight: 22, color: "#6B7280", textAlign: "center", maxWidth: 340 },
    footer: { paddingHorizontal: Spacing[5], paddingBottom: Spacing[3], gap: Spacing[2] },
    cta: {
        minHeight: 54,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 16,
        borderCurve: "continuous",
        backgroundColor: "#111111",
    },
    ctaText: { color: "#FFFFFF", fontSize: 16, lineHeight: 21 },
    ctaSecondary: { backgroundColor: "#F4F4F4" },
    ctaSecondaryText: { color: "#111111", fontSize: 16, lineHeight: 21 },
});
