import { BlurView } from "expo-blur";
import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { MoreIcon } from "@/components/icons/more-icon";
import { PressableScale } from "@/components/pressable-scale";
import { ThemedText } from "@/components/themed-text";
import { Shadows, Spacing, fontFamilyFor } from "@/constants/theme";
import type { HostPlaceRef } from "@/data/host-place-actions";
import { useLocale, useT } from "@/lib/i18n";

// Roughly the ReserveBar height above the safe area — keeps the floating
// Manage button clear of the price bar at the bottom.
const RESERVE_CLEARANCE = 92;

/**
 * Host preview overlay: a dark, shadowed "Manage" button floating bottom-right
 * above the price bar. (The status chip lives in the header row, next to the
 * back button; the back button is the screen's normal one.)
 */
export function HostPlaceActionBar({
    place,
    cover,
}: {
    place: HostPlaceRef;
    cover?: string | null;
}) {
    const insets = useSafeAreaInsets();
    const router = useRouter();
    const t = useT();
    const { locale } = useLocale();

    const openOptions = () =>
        router.push({
            pathname: "/host-place-options",
            params: {
                id: place.id,
                review_status: place.review_status,
                status: place.status,
                title: place.title ?? undefined,
                cover: cover ?? undefined,
            },
        });

    return (
        <View
            style={[
                styles.actionsWrap,
                { bottom: insets.bottom + RESERVE_CLEARANCE },
            ]}
            pointerEvents="box-none"
        >
            <PressableScale
                scaleTo={0.94}
                haptic="select"
                onPress={openOptions}
                style={styles.manageBtn}
            >
                <BlurView
                    intensity={45}
                    tint="dark"
                    style={StyleSheet.absoluteFill}
                />
                <View style={styles.tint} />
                <MoreIcon size={20} color="#FFFFFF" />
                <ThemedText
                    style={[
                        styles.manageText,
                        { fontFamily: fontFamilyFor("bold", locale) },
                    ]}
                >
                    {t({ ar: "إدارة", en: "Manage" })}
                </ThemedText>
            </PressableScale>
        </View>
    );
}

const styles = StyleSheet.create({
    actionsWrap: {
        // Physical `right` (never flipped by direction) → always bottom-right.
        position: "absolute",
        right: Spacing[5],
        zIndex: 20,
    },
    manageBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: Spacing[2],
        height: 46,
        paddingHorizontal: 20,
        borderRadius: 23,
        overflow: "hidden",
        justifyContent: "center",
        ...Shadows.modal,
    },
    tint: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: "rgba(24,24,24,0.6)",
    },
    manageText: { fontSize: 14, lineHeight: 18, color: "#FFFFFF" },
});
