import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { BackHandler, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WebView, type WebViewNavigation } from "react-native-webview";

import { PressableScale } from "@/components/pressable-scale";
import { Spinner } from "@/components/spinner";
import { ThemedText } from "@/components/themed-text";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Colors, Spacing, fontFamilyFor } from "@/constants/theme";
import { setConfirm } from "@/data/confirm-dialog";
import { updateOccasionRequest } from "@/data/occasion-requests-cache";
import { getOccasionPaymentStatus } from "@/lib/api";
import { useLocale, useT } from "@/lib/i18n";

// Moyasar redirects the WebView to URLs containing these (same as bookings):
//  - calm-after-payment → attempt finished → verify via payment-status.
//  - calm-back-payment  → guest backed out on Moyasar's page → leave; the
//    request stays awaiting_deposit and can be paid later from My orders.
// Our own ✕ asks first, then leaves the same way. Leaving always re-checks the
// deposit once: a guest can pay and close before Moyasar redirects, and that
// must land on the confirmation screen, not back on "Pay deposit".
const RETURN_MARKER = "calm-after-payment";
const CANCEL_MARKER = "calm-back-payment";

export default function OccasionPayScreen() {
    const { id, paymentUrl } = useLocalSearchParams<{ id: string; paymentUrl: string }>();
    const router = useRouter();
    const { locale } = useLocale();
    const t = useT();
    const [loading, setLoading] = useState(true);
    const [leaving, setLeaving] = useState(false);
    const settled = useRef(false);

    const goVerify = () => {
        if (settled.current) return;
        settled.current = true;
        router.replace({ pathname: "/occasion-paid", params: { id } });
    };

    const leave = async () => {
        if (settled.current) return;
        settled.current = true;
        setLeaving(true);
        let paid = false;
        try {
            const req = await getOccasionPaymentStatus(id);
            updateOccasionRequest(req);
            paid = req.payment_status === "deposit_paid" || req.payment_status === "fully_paid";
        } catch {
            // can't tell — the request screen re-checks on focus anyway
        }
        if (paid) router.replace({ pathname: "/occasion-paid", params: { id } });
        else router.back();
    };

    const requestExit = () => {
        if (settled.current) return;
        setConfirm({
            title: t({ ar: "تبي تطلع من الدفع؟", en: "Leave payment?" }),
            message: t({
                ar: "طلبك محفوظ في طلباتي، وتقدر تدفع العربون لاحقاً.",
                en: "Your request is saved in My orders — you can pay the deposit later.",
            }),
            confirmLabel: t({ ar: "خروج", en: "Leave" }),
            cancelLabel: t({ ar: "البقاء", en: "Stay" }),
            onConfirm: leave,
        });
        router.push("/confirm");
    };

    const handleNav = (nav: WebViewNavigation) => {
        if (nav.loading === false) setLoading(false);
        const url = nav.url ?? "";
        if (url.includes(RETURN_MARKER)) goVerify();
        else if (url.includes(CANCEL_MARKER)) void leave();
    };

    // Android hardware back behaves like the ✕ (swipe-back is off for this route).
    useEffect(() => {
        const sub = BackHandler.addEventListener("hardwareBackPress", () => {
            requestExit();
            return true;
        });
        return () => sub.remove();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Never let the loader hang if the hosted page skips its load callbacks.
    useEffect(() => {
        const timer = setTimeout(() => setLoading(false), 6000);
        return () => clearTimeout(timer);
    }, []);

    return (
        <View style={styles.container}>
            <Stack.Screen options={{ headerShown: false }} />
            <SafeAreaView edges={["top"]} style={styles.headerSafe}>
                <View style={styles.header}>
                    <PressableScale onPress={requestExit} scaleTo={0.88} haptic="back" style={styles.closeBtn}>
                        <IconSymbol name="xmark" size={18} color={Colors.light.text} />
                    </PressableScale>
                    <View style={styles.titleSlot} pointerEvents="none">
                        <ThemedText style={[styles.title, { fontFamily: fontFamilyFor("bold", locale) }]}>
                            {t({ ar: "دفع العربون", en: "Pay deposit" })}
                        </ThemedText>
                    </View>
                </View>
            </SafeAreaView>

            {paymentUrl ? (
                <WebView
                    source={{ uri: paymentUrl }}
                    originWhitelist={["*"]}
                    onLoadEnd={() => setLoading(false)}
                    onLoadProgress={({ nativeEvent }) => {
                        if (nativeEvent.progress >= 0.7) setLoading(false);
                    }}
                    onNavigationStateChange={handleNav}
                    style={styles.webview}
                />
            ) : null}

            {loading || leaving ? (
                <View style={styles.overlay} pointerEvents={leaving ? "auto" : "none"}>
                    <View style={styles.overlayCard}>
                        <Spinner size={24} color={Colors.light.text} trackColor="rgba(0,0,0,0.12)" />
                    </View>
                </View>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: Colors.light.background },
    headerSafe: {
        backgroundColor: "#FFFFFF",
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: "#EBEBEB",
    },
    header: { height: 52, paddingHorizontal: Spacing[5], justifyContent: "center" },
    closeBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: "center",
        justifyContent: "center",
        alignSelf: "flex-start",
    },
    titleSlot: {
        position: "absolute",
        left: 0,
        right: 0,
        top: 0,
        bottom: 0,
        alignItems: "center",
        justifyContent: "center",
    },
    title: { fontSize: 16, lineHeight: 21, color: Colors.light.text },
    webview: { flex: 1, backgroundColor: "#FFFFFF" },
    overlay: {
        ...StyleSheet.absoluteFill,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "rgba(255,255,255,0.6)",
    },
    overlayCard: {
        padding: Spacing[5],
        borderRadius: 18,
        borderCurve: "continuous",
        backgroundColor: "#FFFFFF",
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.1,
        shadowRadius: 20,
        elevation: 6,
    },
});
