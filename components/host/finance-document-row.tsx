import { useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { FileIcon } from "@/components/icons/file-icon";
import { PressableScale } from "@/components/pressable-scale";
import { Spinner } from "@/components/spinner";
import { ThemedText } from "@/components/themed-text";
import { Spacing, fontFamilyFor } from "@/constants/theme";
import {
    ApiError,
    getFinanceDocumentPdfUrl,
    type ApiPayoutDocument,
} from "@/lib/api";
import { formatInstantDate, formatMoney } from "@/lib/format";
import { useLocale, useT } from "@/lib/i18n";

const TEXT_PRIMARY = "#000000";
const TEXT_SECONDARY = "#6B7280";

type Tr = ReturnType<typeof useT>;

function docLabel(type: string, t: Tr): string {
    switch (type) {
        case "credit_note":
            return t({ ar: "إشعار دائن", en: "Credit note" });
        case "refund_voucher":
            return t({ ar: "سند استرداد", en: "Refund voucher" });
        default:
            return t({ ar: "الفاتورة", en: "Invoice" });
    }
}

// One openable finance document (invoice / credit note). Tapping fetches the
// short-lived PDF link and opens the in-app viewer; 409 = still generating.
export function FinanceDocumentRow({ doc }: { doc: ApiPayoutDocument }) {
    const { locale } = useLocale();
    const t = useT();
    const router = useRouter();
    const isRTL = locale === "ar";
    const [opening, setOpening] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const start = {
        textAlign: "left" as const,
        writingDirection: (isRTL ? "rtl" : "ltr") as "rtl" | "ltr",
    };
    const rowDir = isRTL ? ("row-reverse" as const) : ("row" as const);

    const subline = [doc.number, formatInstantDate(doc.issued_at, locale)]
        .filter(Boolean)
        .join(" · ");

    const open = async () => {
        if (!doc.has_pdf || opening) return;
        setOpening(true);
        setError(null);
        try {
            const url = await getFinanceDocumentPdfUrl(doc.id);
            router.push({
                pathname: "/finance-document",
                params: { url, type: doc.document_type },
            });
        } catch (e) {
            setError(
                e instanceof ApiError && e.status === 409
                    ? t({ ar: "قيد الإصدار، حاول لاحقاً.", en: "Still issuing — try again shortly." })
                    : t({ ar: "تعذّر فتح المستند.", en: "Couldn't open the document." }),
            );
        } finally {
            setOpening(false);
        }
    };

    return (
        <PressableScale
            onPress={open}
            disabled={!doc.has_pdf || opening}
            scaleTo={0.98}
            haptic="select"
            style={styles.card}
        >
            <View style={[styles.head, { flexDirection: rowDir }]}>
                <View style={styles.iconTile}>
                    {opening ? (
                        <Spinner size={18} color={TEXT_PRIMARY} trackColor="rgba(0,0,0,0.12)" />
                    ) : (
                        <FileIcon size={20} stroke={TEXT_PRIMARY} strokeWidth={1.9} />
                    )}
                </View>
                <View style={styles.text}>
                    <ThemedText
                        numberOfLines={1}
                        style={[styles.title, start, { fontFamily: fontFamilyFor("bold", locale) }]}
                    >
                        {docLabel(doc.document_type, t)}
                    </ThemedText>
                    {subline ? (
                        <ThemedText
                            numberOfLines={1}
                            style={[styles.sub, start, { fontFamily: fontFamilyFor("regular", locale) }]}
                        >
                            {subline}
                        </ThemedText>
                    ) : null}
                </View>
                <ThemedText style={[styles.total, { fontFamily: fontFamilyFor("bold", locale) }]}>
                    {formatMoney(doc.total_amount, locale, { showCurrency: true, exact: true })}
                </ThemedText>
            </View>

            {error ? (
                <ThemedText
                    style={[styles.error, start, { fontFamily: fontFamilyFor("medium", locale) }]}
                >
                    {error}
                </ThemedText>
            ) : null}
        </PressableScale>
    );
}

const styles = StyleSheet.create({
    card: {
        backgroundColor: "#FFFFFF",
        borderRadius: 16,
        borderCurve: "continuous",
        borderWidth: 0.5,
        borderColor: "#F0F0F0",
        padding: Spacing[3],
        gap: Spacing[2],
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.05,
        shadowRadius: 16,
        elevation: 2,
    },
    head: { alignItems: "center", gap: Spacing[3] },
    iconTile: {
        width: 40,
        height: 40,
        borderRadius: 10,
        borderCurve: "continuous",
        backgroundColor: "#FAFAFA",
        borderWidth: 1,
        borderColor: "#ECECEC",
        alignItems: "center",
        justifyContent: "center",
    },
    text: { flex: 1, gap: 2 },
    title: { fontSize: 14, lineHeight: 19, color: TEXT_PRIMARY },
    sub: { fontSize: 12, lineHeight: 16, color: TEXT_SECONDARY },
    total: { fontSize: 14, lineHeight: 19, color: TEXT_PRIMARY },
    error: { fontSize: 12, lineHeight: 17, color: "#C53030" },
});
