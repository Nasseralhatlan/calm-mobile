import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";

import { PressableScale } from "@/components/pressable-scale";
import { Spinner } from "@/components/spinner";
import { ThemedText } from "@/components/themed-text";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Colors, Spacing, fontFamilyFor } from "@/constants/theme";
import { useLocale, useT } from "@/lib/i18n";

// In-app viewer for a finance document PDF (invoice / credit note / refund
// voucher). Presented as a modal so the PDF renders inline with no browser
// chrome / address bar — the Qoyod link never surfaces to the user.
export default function FinanceDocumentScreen() {
    const { url, type } = useLocalSearchParams<{ url: string; type?: string }>();
    const router = useRouter();
    const { locale } = useLocale();
    const t = useT();
    const [loading, setLoading] = useState(true);

    const title =
        type === "credit_note"
            ? t({ ar: "إشعار دائن", en: "Credit note" })
            : type === "refund_voucher"
              ? t({ ar: "سند استرداد", en: "Refund voucher" })
              : t({ ar: "الفاتورة", en: "Invoice" });

    // iOS (WKWebView) renders a PDF inline; Android's WebView can't, so route it
    // through Google's embedded viewer.
    const source =
        Platform.OS === "android"
            ? {
                  uri: `https://docs.google.com/viewer?embedded=true&url=${encodeURIComponent(
                      url ?? "",
                  )}`,
              }
            : { uri: url ?? "" };

    // Safety net so the loader never hangs if a load callback doesn't fire.
    useEffect(() => {
        const id = setTimeout(() => setLoading(false), 6000);
        return () => clearTimeout(id);
    }, []);

    return (
        <View style={styles.container}>
            <Stack.Screen options={{ headerShown: false }} />
            <SafeAreaView edges={["top"]} style={styles.headerSafe}>
                <View style={styles.header}>
                    <PressableScale
                        onPress={() => router.back()}
                        scaleTo={0.88}
                        haptic="back"
                        style={styles.closeBtn}
                    >
                        <IconSymbol name="xmark" size={18} color={Colors.light.text} />
                    </PressableScale>
                    <View style={styles.titleSlot} pointerEvents="none">
                        <ThemedText
                            style={[styles.title, { fontFamily: fontFamilyFor("bold", locale) }]}
                        >
                            {title}
                        </ThemedText>
                    </View>
                </View>
            </SafeAreaView>

            {url ? (
                <WebView
                    source={source}
                    originWhitelist={["*"]}
                    onLoadEnd={() => setLoading(false)}
                    onLoadProgress={({ nativeEvent }) => {
                        if (nativeEvent.progress >= 0.7) setLoading(false);
                    }}
                    style={styles.webview}
                />
            ) : null}

            {loading ? (
                <View style={styles.overlay} pointerEvents="none">
                    <Spinner
                        size={24}
                        color={Colors.light.text}
                        trackColor="rgba(0,0,0,0.12)"
                    />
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
    header: {
        height: 52,
        paddingHorizontal: Spacing[5],
        justifyContent: "center",
    },
    closeBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        borderCurve: "continuous",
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
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "rgba(255,255,255,0.6)",
    },
});
