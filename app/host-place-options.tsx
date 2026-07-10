import { Image } from "expo-image";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { type ReactNode } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { BlockIcon } from "@/components/icons/block-icon";
import { EditIcon } from "@/components/icons/edit-icon";
import { ListingsIcon } from "@/components/icons/listings-icon";
import { PauseIcon } from "@/components/icons/pause-icon";
import { PlayIcon } from "@/components/icons/play-icon";
import { SyncIcon } from "@/components/icons/sync-icon";
import { PressableScale } from "@/components/pressable-scale";
import { ThemedText } from "@/components/themed-text";
import { Colors, Spacing, fontFamilyFor } from "@/constants/theme";
import {
    useHostPlaceActions,
    type HostPlaceRef,
} from "@/data/host-place-actions";
import type { HostReviewStatus } from "@/lib/api";
import { useLocale, useT } from "@/lib/i18n";

const TEXT_PRIMARY = "#000000";
const TEXT_SECONDARY = "#6B7280";
const DANGER = "#DC2626";

/**
 * "Manage place" — the same modal presentation as the contact-support sheet
 * (a formSheet with a centred icon, title, subtitle, and a grid of cards).
 * Opened from the grid's Edit chip / long-press and the preview Actions button.
 * Closes itself after a mutation; the caller refreshes on focus.
 */
export default function HostPlaceOptionsScreen() {
    const { locale } = useLocale();
    const t = useT();
    const router = useRouter();
    const params = useLocalSearchParams<{
        id: string;
        review_status: HostReviewStatus;
        status: "active" | "inactive";
        title?: string;
        cover?: string;
    }>();

    const place: HostPlaceRef = {
        id: params.id,
        review_status: params.review_status,
        status: params.status,
        title: params.title,
    };
    const actions = useHostPlaceActions(place, {
        navigate: "replace",
        onChanged: () => router.back(),
        onDeleted: () => router.back(),
    });

    const cards: {
        icon: ReactNode;
        label: string;
        onPress: () => void;
        disabled?: boolean;
        busy?: boolean;
    }[] = [
        {
            icon: <EditIcon size={26} color={TEXT_PRIMARY} />,
            // A draft isn't "edited" — it resumes where the host left off.
            label:
                place.review_status === "draft"
                    ? t({ ar: "متابعة", en: "Continue" })
                    : t({ ar: "تعديل", en: "Edit" }),
            onPress: actions.edit,
        },
        {
            icon: <BlockIcon size={26} color={TEXT_PRIMARY} />,
            label: t({ ar: "الأيام المحجوبة", en: "Blocked dates" }),
            onPress: actions.blockDates,
        },
        {
            icon: <SyncIcon size={26} color={TEXT_PRIMARY} />,
            label: t({ ar: "مزامنة تقويم", en: "Sync calendar" }),
            onPress: actions.syncCalendar,
        },
        {
            icon: actions.isActive ? (
                <PauseIcon size={26} color={TEXT_PRIMARY} />
            ) : (
                <PlayIcon size={26} color={TEXT_PRIMARY} />
            ),
            label: actions.isActive
                ? t({ ar: "إيقاف العقار", en: "Make inactive" })
                : t({ ar: "تفعيل العقار", en: "Make active" }),
            disabled: !actions.canToggleStatus,
            busy: actions.busy,
            onPress: () => void actions.toggleActive(),
        },
    ];

    return (
        <View style={styles.container}>
            <Stack.Screen options={{ headerShown: false }} />

            <View style={styles.iconCircle}>
                {params.cover ? (
                    <Image
                        source={{ uri: params.cover }}
                        style={styles.cover}
                        contentFit="cover"
                    />
                ) : (
                    <ListingsIcon size={28} color="#9CA3AF" />
                )}
            </View>

            <ThemedText
                numberOfLines={1}
                style={[
                    styles.title,
                    { fontFamily: fontFamilyFor("bold", locale), textAlign: "center" },
                ]}
            >
                {params.title || t({ ar: "إدارة العقار", en: "Manage place" })}
            </ThemedText>
            <ThemedText
                style={[
                    styles.subtitle,
                    { fontFamily: fontFamilyFor("regular", locale), textAlign: "center" },
                ]}
            >
                {t({ ar: "أدر عقارك من هنا.", en: "Manage your place." })}
            </ThemedText>

            <View style={styles.grid}>
                {cards.map((c, i) => (
                    <PressableScale
                        key={i}
                        onPress={c.onPress}
                        disabled={c.disabled}
                        scaleTo={0.97}
                        haptic="select"
                        style={[styles.cardBtn, c.disabled && styles.cardOff]}
                    >
                        <View style={styles.cardIcon}>
                            {c.busy ? (
                                <ActivityIndicator
                                    size="small"
                                    color={Colors.light.text}
                                />
                            ) : (
                                c.icon
                            )}
                        </View>
                        <ThemedText
                            numberOfLines={1}
                            style={[
                                styles.cardLabel,
                                { fontFamily: fontFamilyFor("bold", locale) },
                            ]}
                        >
                            {c.label}
                        </ThemedText>
                    </PressableScale>
                ))}
            </View>

            <PressableScale
                onPress={() => actions.confirmDelete()}
                scaleTo={0.98}
                haptic="tap"
                style={styles.deleteBtn}
            >
                <ThemedText
                    style={[
                        styles.deleteText,
                        { fontFamily: fontFamilyFor("bold", locale) },
                    ]}
                >
                    {t({ ar: "حذف العقار", en: "Delete place" })}
                </ThemedText>
            </PressableScale>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        paddingTop: Spacing[6],
        paddingHorizontal: Spacing[5],
        paddingBottom: Spacing[6],
        alignItems: "center",
    },
    iconCircle: {
        width: 60,
        height: 60,
        borderRadius: 30,
        borderCurve: "continuous",
        overflow: "hidden",
        backgroundColor: "#F4F4F4",
        alignItems: "center",
        justifyContent: "center",
        marginBottom: Spacing[3],
    },
    cover: { width: "100%", height: "100%" },
    title: { fontSize: 19, lineHeight: 25, color: TEXT_PRIMARY },
    subtitle: {
        fontSize: 14,
        lineHeight: 20,
        color: TEXT_SECONDARY,
        marginTop: Spacing[1],
        marginBottom: Spacing[5],
    },
    grid: {
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "space-between",
        rowGap: Spacing[3],
        alignSelf: "stretch",
    },
    cardBtn: {
        width: "48%",
        backgroundColor: "#FFFFFF",
        borderRadius: 22,
        borderCurve: "continuous",
        borderWidth: 0.5,
        borderColor: "#F0F0F0",
        paddingVertical: Spacing[5],
        alignItems: "center",
        justifyContent: "center",
        gap: Spacing[3],
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.06,
        shadowRadius: 18,
        elevation: 3,
    },
    cardOff: { opacity: 0.4 },
    cardIcon: {
        width: 56,
        height: 56,
        borderRadius: 28,
        borderCurve: "continuous",
        backgroundColor: "#F4F4F4",
        alignItems: "center",
        justifyContent: "center",
    },
    cardLabel: {
        fontSize: 14,
        lineHeight: 19,
        color: TEXT_PRIMARY,
        textAlign: "center",
    },
    deleteBtn: {
        alignSelf: "stretch",
        marginTop: Spacing[4],
        height: 50,
        borderRadius: 16,
        borderCurve: "continuous",
        backgroundColor: "#FEF2F2",
        borderWidth: 1,
        borderColor: "#FDD8D5",
        alignItems: "center",
        justifyContent: "center",
    },
    deleteText: { fontSize: 15, lineHeight: 20, color: DANGER },
});
