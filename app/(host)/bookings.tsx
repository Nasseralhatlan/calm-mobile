import { BlurView } from "expo-blur";
import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { HostAgenda, type HostAgendaHandle } from "@/components/host/host-agenda";
import {
    HostCalendar,
    type HostCalendarHandle,
} from "@/components/host/host-calendar";
import { HostFab } from "@/components/host/host-fab";
import { HOST_HEADER_HEIGHT, HostHeader } from "@/components/host/host-header";
import { PlaceFilterChip, useHostPlaces } from "@/components/host/place-filter";
import { MagnifierIcon } from "@/components/icons/magnifier-icon";
import { SyncIcon } from "@/components/icons/sync-icon";
import { PressableScale } from "@/components/pressable-scale";
import { ThemedText } from "@/components/themed-text";
import { Colors, Shadows, Spacing, fontFamilyFor } from "@/constants/theme";
import { useAuthState } from "@/data/auth-state";
import { usePlaceFilter } from "@/data/host-place-filter";
import { useLocale, useT } from "@/lib/i18n";

// The list/agenda view is finished but hidden for now — flip to show the
// Calendar / List toggle (the agenda code stays wired up behind it).
const LIST_VIEW_ENABLED = false;

/** Floating dark-blurred pill — same treatment as the search / add FABs. */
function BlurPill({ label, onPress }: { label: string; onPress: () => void }) {
    const { locale } = useLocale();
    return (
        <PressableScale
            scaleTo={0.94}
            haptic="select"
            onPress={onPress}
            style={styles.blurPill}
        >
            <BlurView
                intensity={45}
                tint="dark"
                style={StyleSheet.absoluteFillObject}
            />
            <View style={styles.blurPillTint} />
            <ThemedText
                style={[
                    styles.blurPillText,
                    { fontFamily: fontFamilyFor("medium", locale) },
                ]}
            >
                {label}
            </ThemedText>
        </PressableScale>
    );
}

export default function HostBookings() {
    const t = useT();
    const { locale } = useLocale();
    const router = useRouter();
    const { token } = useAuthState();
    const insets = useSafeAreaInsets();
    const headerHeight = insets.top + HOST_HEADER_HEIGHT;
    const tabBarHeight = insets.bottom * 0.75 + 64;

    const places = useHostPlaces();
    const placeIds = usePlaceFilter();

    const [view, setView] = useState<"calendar" | "list">("calendar");
    const calRef = useRef<HostCalendarHandle>(null);
    const agendaRef = useRef<HostAgendaHandle>(null);
    const [refreshing, setRefreshing] = useState(false);
    const onRefresh = async () => {
        if (refreshing) return;
        setRefreshing(true);
        try {
            if (view === "calendar") await calRef.current?.refresh();
            else await agendaRef.current?.refresh();
        } finally {
            setRefreshing(false);
        }
    };

    const onSearch = () => router.push("/host-bookings-search");
    const onCreate = () => router.push("/host-add-options");

    return (
        <View style={styles.container}>
            <HostHeader
                title={t({ ar: "الحجوزات", en: "Bookings" })}
                right={
                    token ? (
                        <>
                            <PressableScale
                                onPress={onRefresh}
                                disabled={refreshing}
                                scaleTo={0.9}
                                haptic="tap"
                                style={styles.refreshBtn}
                            >
                                {refreshing ? (
                                    <ActivityIndicator
                                        size="small"
                                        color={Colors.light.text}
                                    />
                                ) : (
                                    <SyncIcon size={20} color={Colors.light.text} />
                                )}
                            </PressableScale>
                            <PlaceFilterChip
                                value={placeIds}
                                places={places}
                                onPress={() => router.push("/host-place-filter")}
                            />
                        </>
                    ) : undefined
                }
            />

            {token ? (
                <>
                    <View
                        style={[
                            styles.body,
                            { paddingTop: headerHeight + Spacing[6] },
                        ]}
                    >
                        {LIST_VIEW_ENABLED ? (
                            <View style={styles.toggleWrap}>
                                <View style={styles.toggle}>
                                    <PressableScale
                                        onPress={() => setView("calendar")}
                                        scaleTo={0.96}
                                        haptic="select"
                                        style={[styles.seg, view === "calendar" && styles.segActive]}
                                    >
                                        <ThemedText
                                            style={[
                                                view === "calendar" ? styles.segTextActive : styles.segText,
                                                { fontFamily: fontFamilyFor(view === "calendar" ? "bold" : "medium", locale) },
                                            ]}
                                        >
                                            {t({ ar: "التقويم", en: "Calendar" })}
                                        </ThemedText>
                                    </PressableScale>
                                    <PressableScale
                                        onPress={() => setView("list")}
                                        scaleTo={0.96}
                                        haptic="select"
                                        style={[styles.seg, view === "list" && styles.segActive]}
                                    >
                                        <ThemedText
                                            style={[
                                                view === "list" ? styles.segTextActive : styles.segText,
                                                { fontFamily: fontFamilyFor(view === "list" ? "bold" : "medium", locale) },
                                            ]}
                                        >
                                            {t({ ar: "قائمة", en: "List" })}
                                        </ThemedText>
                                    </PressableScale>
                                </View>
                            </View>
                        ) : null}

                        <View style={styles.viewArea}>
                            {LIST_VIEW_ENABLED && view === "list" ? (
                                <HostAgenda placeIds={placeIds} ref={agendaRef} />
                            ) : (
                                <HostCalendar placeIds={placeIds} ref={calRef} />
                            )}
                        </View>
                    </View>

                    {/* Floating actions, bottom-right: Blocked / Synced pills to the left
              of the add button, with search stacked above add. */}
                    <View
                        pointerEvents="box-none"
                        style={[
                            styles.fabRow,
                            { bottom: tabBarHeight + Spacing[4] },
                        ]}
                    >
                        {view === "calendar" ? (
                            <>
                                <BlurPill
                                    label={t({ ar: "المحجوبة", en: "Blocked" })}
                                    onPress={() => router.push("/host-blocked-dates")}
                                />
                                <BlurPill
                                    label={t({ ar: "المزامنة", en: "Synced" })}
                                    onPress={() =>
                                        router.push("/host-synced-calendars")
                                    }
                                />
                            </>
                        ) : null}
                        <View style={styles.fabCol}>
                            <HostFab onPress={onSearch} haptic="tap">
                                <MagnifierIcon size={20} color="#FFFFFF" />
                            </HostFab>
                            <HostFab onPress={onCreate}>
                                <ThemedText style={styles.fabPlus}>
                                    +
                                </ThemedText>
                            </HostFab>
                        </View>
                    </View>
                </>
            ) : (
                <View style={styles.loading}>
                    <ActivityIndicator color={Colors.light.coral} />
                </View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: Colors.light.background },
    body: { flex: 1 },
    loading: { flex: 1, alignItems: "center", justifyContent: "center" },

    viewArea: { flex: 1 },
    toggleWrap: { alignItems: "center", paddingBottom: Spacing[3] },
    toggle: {
        flexDirection: "row",
        backgroundColor: "#F2F2F2",
        borderRadius: 999,
        borderCurve: "continuous",
        padding: 4,
        gap: 4,
    },
    seg: {
        minWidth: 120,
        paddingHorizontal: Spacing[5],
        paddingVertical: Spacing[2] + 2,
        borderRadius: 999,
        borderCurve: "continuous",
        alignItems: "center",
        justifyContent: "center",
    },
    segActive: { backgroundColor: "#000000" },
    segText: { fontSize: 14, lineHeight: 19, color: "#6B7280" },
    segTextActive: { fontSize: 14, lineHeight: 19, color: "#FFFFFF" },
    refreshBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: "center",
        justifyContent: "center",
    },

    fabRow: {
        position: "absolute",
        right: Spacing[5],
        flexDirection: "row",
        alignItems: "flex-end",
        gap: Spacing[2],
        // Keep the physical order [Blocked, Synced, add] in both locales, so the
        // add button always hugs the (right) screen edge even in Arabic.
        direction: "ltr",
    },
    fabCol: { alignItems: "center", gap: Spacing[3] },
    blurPill: {
        height: 52,
        paddingHorizontal: Spacing[4],
        borderRadius: 999,
        borderCurve: "continuous",
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
        ...Shadows.modal,
    },
    blurPillTint: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: "rgba(24, 24, 24, 0.55)",
    },
    blurPillText: { fontSize: 13.5, lineHeight: 18, color: "#FFFFFF" },

    fabPlus: {
        color: "#FFFFFF",
        fontSize: 30,
        lineHeight: 34,
        marginTop: -2,
    },
});
