import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";

import { FileIcon } from "@/components/icons/file-icon";
import { PressableScale } from "@/components/pressable-scale";
import { ThemedText } from "@/components/themed-text";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Spacing, fontFamilyFor } from "@/constants/theme";
import { setSelectedPayout } from "@/data/selected-payout";
import { type ApiHostPayout } from "@/lib/api";
import { formatDateRange, formatSar } from "@/lib/format";
import { useLocale, useT } from "@/lib/i18n";
import { payoutStateView } from "@/lib/payout-view";

const TEXT_PRIMARY = "#000000";
const TEXT_SECONDARY = "#6B7280";

// A single financial operation (one booking's money event). Collapsed: place +
// dates, net headline, state chip. Tapping opens the operation detail page.
export function PayoutRow({ payout }: { payout: ApiHostPayout }) {
    const { locale } = useLocale();
    const t = useT();
    const router = useRouter();
    const isRTL = locale === "ar";

    const sv = payoutStateView(payout.payout_state, t);
    const start = {
        textAlign: "left" as const,
        writingDirection: (isRTL ? "rtl" : "ltr") as "rtl" | "ltr",
    };

    // An invoice PDF is available for this operation.
    const hasInvoice = payout.documents.some(
        (d) => d.document_type === "invoice" && d.has_pdf,
    );

    const open = () => {
        setSelectedPayout(payout);
        router.push("/host-finance-operation");
    };

    return (
        <PressableScale
            onPress={open}
            scaleTo={0.99}
            haptic="select"
            style={[styles.card, { flexDirection: isRTL ? "row-reverse" : "row" }]}
        >
            <View style={styles.text}>
                <ThemedText
                    numberOfLines={1}
                    style={[styles.place, start, { fontFamily: fontFamilyFor("bold", locale) }]}
                >
                    {payout.place_title}
                </ThemedText>
                <ThemedText
                    numberOfLines={1}
                    style={[styles.dates, start, { fontFamily: fontFamilyFor("regular", locale) }]}
                >
                    {formatDateRange(payout.check_in, payout.check_out, locale)}
                </ThemedText>
            </View>
            <View style={[styles.right, { alignItems: isRTL ? "flex-start" : "flex-end" }]}>
                <ThemedText style={[styles.net, { fontFamily: fontFamilyFor("bold", locale) }]}>
                    {formatSar(payout.net)}
                </ThemedText>
                <View style={[styles.chipRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
                    {hasInvoice ? (
                        <View style={styles.docBadge}>
                            <FileIcon size={11} stroke="#6B7280" strokeWidth={2} />
                        </View>
                    ) : null}
                    <View style={[styles.chip, { backgroundColor: sv.bg }]}>
                        <ThemedText
                            style={[styles.chipText, { color: sv.fg, fontFamily: fontFamilyFor("bold", locale) }]}
                        >
                            {sv.label}
                        </ThemedText>
                    </View>
                </View>
            </View>
            <IconSymbol
                name={isRTL ? "chevron.left" : "chevron.right"}
                size={16}
                color="#C4C4C4"
            />
        </PressableScale>
    );
}

const styles = StyleSheet.create({
    card: {
        alignItems: "center",
        gap: Spacing[3],
        backgroundColor: "#FFFFFF",
        borderRadius: 18,
        borderCurve: "continuous",
        borderWidth: 0.5,
        borderColor: "#F0F0F0",
        paddingHorizontal: Spacing[4],
        paddingVertical: Spacing[3],
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.05,
        shadowRadius: 16,
        elevation: 2,
    },
    text: { flex: 1, gap: 2 },
    place: { fontSize: 15, lineHeight: 20, color: TEXT_PRIMARY },
    dates: { fontSize: 12, lineHeight: 16, color: TEXT_SECONDARY },
    right: { gap: 4 },
    net: { fontSize: 15, lineHeight: 20, color: TEXT_PRIMARY },
    chipRow: { alignItems: "center", gap: 5 },
    docBadge: {
        width: 20,
        height: 20,
        borderRadius: 6,
        borderCurve: "continuous",
        backgroundColor: "#F3F4F6",
        alignItems: "center",
        justifyContent: "center",
    },
    chip: {
        paddingHorizontal: Spacing[2] + 2,
        paddingVertical: 3,
        borderRadius: 999,
        borderCurve: "continuous",
    },
    chipText: { fontSize: 11, lineHeight: 14 },
});
