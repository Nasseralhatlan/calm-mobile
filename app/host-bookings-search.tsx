import { Stack, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    FlatList,
    StyleSheet,
    TextInput,
    View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { CircleBackButton } from "@/components/host/circle-back-button";
import { HostBookingCard } from "@/components/host/host-booking-card";
import { MagnifierIcon } from "@/components/icons/magnifier-icon";
import { PressableScale } from "@/components/pressable-scale";
import { ThemedText } from "@/components/themed-text";
import { Colors, Spacing, fontFamilyFor } from "@/constants/theme";
import { getHostBookings, type ApiHostBookingItem } from "@/lib/api";
import { useLocale, useT } from "@/lib/i18n";

const DIVIDER = "#EEEEEE";

export default function HostBookingsSearchScreen() {
    const { locale } = useLocale();
    const t = useT();
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const isRTL = locale === "ar";

    const [query, setQuery] = useState("");
    const [focused, setFocused] = useState(false);
    const [items, setItems] = useState<ApiHostBookingItem[]>([]);
    const [loading, setLoading] = useState(false);
    const [searched, setSearched] = useState(false);
    // Guards against out-of-order responses: only the latest request wins.
    const reqId = useRef(0);

    // Debounced search — re-request 300ms after the last keystroke, page 1.
    useEffect(() => {
        const term = query.trim();
        if (!term) {
            reqId.current++;
            setItems([]);
            setLoading(false);
            setSearched(false);
            return;
        }
        const id = ++reqId.current;
        const handle = setTimeout(() => {
            // Clear stale results before fetching so a no-match term never keeps
            // showing the previous search's results.
            setLoading(true);
            setItems([]);
            getHostBookings({ q: term, page: 1 })
                .then((res) => {
                    if (id !== reqId.current) return;
                    setItems(res.items);
                    setSearched(true);
                })
                .catch(() => {
                    if (id !== reqId.current) return;
                    setItems([]);
                    setSearched(true);
                })
                .finally(() => {
                    if (id === reqId.current) setLoading(false);
                });
        }, 300);
        return () => clearTimeout(handle);
    }, [query]);

    const showEmpty = searched && !loading && items.length === 0;
    const showIdle = !query.trim() && !loading;

    return (
        <View style={styles.container}>
            <Stack.Screen options={{ headerShown: false }} />

            <SafeAreaView edges={["top"]} style={styles.headerSafe}>
                <View style={styles.header}>
                    <CircleBackButton variant="close" onPress={() => router.back()} />
                    <ThemedText
                        numberOfLines={1}
                        style={[styles.headerTitle, { fontFamily: fontFamilyFor("bold", locale) }]}
                    >
                        {t({ ar: "بحث", en: "Search" })}
                    </ThemedText>
                    <View style={styles.headerSpacer} />
                </View>
            </SafeAreaView>

            <View style={styles.searchBar}>
                <View style={[styles.field, focused && styles.fieldFocused]}>
                    <MagnifierIcon size={16} color="#9CA3AF" />
                    <TextInput
                        autoFocus
                        value={query}
                        onChangeText={setQuery}
                        onFocus={() => setFocused(true)}
                        onBlur={() => setFocused(false)}
                        placeholder={t({
                            ar: "رقم الحجز أو جوال الضيف",
                            en: "Reference or guest phone",
                        })}
                        placeholderTextColor="#9CA3AF"
                        returnKeyType="search"
                        autoCorrect={false}
                        autoCapitalize="none"
                        textAlign={isRTL ? "right" : "left"}
                        style={[styles.input, { fontFamily: fontFamilyFor("medium", locale) }]}
                    />
                    {query.length > 0 ? (
                        <PressableScale
                            onPress={() => setQuery("")}
                            scaleTo={0.85}
                            haptic="tap"
                            style={styles.clearBtn}
                        >
                            <ThemedText style={styles.clearIcon}>✕</ThemedText>
                        </PressableScale>
                    ) : null}
                </View>
            </View>

            {loading && items.length === 0 ? (
                <View style={styles.center}>
                    <ActivityIndicator color={Colors.light.coral} />
                </View>
            ) : showIdle ? (
                <View style={styles.center}>
                    <ThemedText
                        style={[styles.hint, { fontFamily: fontFamilyFor("regular", locale) }]}
                    >
                        {t({
                            ar: "ابحث عن حجوزاتك برقم الحجز أو رقم جوال الضيف.",
                            en: "Search your bookings by reference or guest phone.",
                        })}
                    </ThemedText>
                </View>
            ) : showEmpty ? (
                <View style={styles.center}>
                    <ThemedText
                        style={[styles.hint, { fontFamily: fontFamilyFor("regular", locale) }]}
                    >
                        {t({ ar: "لا توجد نتائج مطابقة.", en: "No bookings match." })}
                    </ThemedText>
                </View>
            ) : (
                <FlatList
                    data={items}
                    keyExtractor={(b) => b.id}
                    keyboardShouldPersistTaps="handled"
                    keyboardDismissMode="on-drag"
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={[
                        styles.list,
                        { paddingBottom: insets.bottom + Spacing[10] },
                    ]}
                    ItemSeparatorComponent={() => <View style={{ height: Spacing[3] }} />}
                    renderItem={({ item }) => <HostBookingCard booking={item} />}
                />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: Colors.light.background },
    headerSafe: {
        backgroundColor: Colors.light.background,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: DIVIDER,
    },
    header: {
        paddingHorizontal: Spacing[4],
        paddingTop: Spacing[3],
        paddingBottom: Spacing[3],
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    headerTitle: { flex: 1, textAlign: "center", fontSize: 16, lineHeight: 21, color: Colors.light.text },
    headerSpacer: { width: 40, height: 40 },
    searchBar: { paddingHorizontal: Spacing[5], paddingTop: Spacing[3], paddingBottom: Spacing[2] },
    field: {
        height: 48,
        backgroundColor: "#FAFAFA",
        borderRadius: 16,
        borderCurve: "continuous",
        borderWidth: 1.5,
        borderColor: "#E8E8E8",
        paddingHorizontal: Spacing[3],
        flexDirection: "row",
        alignItems: "center",
        gap: Spacing[2],
    },
    fieldFocused: { borderColor: Colors.light.text, backgroundColor: "#FFFFFF" },
    input: { flex: 1, fontSize: 15, lineHeight: 20, color: Colors.light.text, padding: 0 },
    clearBtn: {
        width: 22,
        height: 22,
        borderRadius: 11,
        backgroundColor: "#E5E7EB",
        alignItems: "center",
        justifyContent: "center",
    },
    clearIcon: { fontSize: 11, lineHeight: 13, color: "#6B7280" },

    center: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: Spacing[8] },
    hint: { fontSize: 14, lineHeight: 21, color: Colors.light.textMuted, textAlign: "center" },
    list: { padding: Spacing[5] },
});
