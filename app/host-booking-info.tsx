import { Image } from "expo-image";
import { Stack, useRouter } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { PhaseChip } from "@/components/booking-phase-chip";
import { BookingPhaseTimer } from "@/components/booking-phase-timer";
import { CircleBackButton } from "@/components/host/circle-back-button";
import { SupportIcon } from "@/components/icons/support-icon";
import { PressableScale } from "@/components/pressable-scale";
import { ThemedText } from "@/components/themed-text";
import { Colors, Radius, Spacing, fontFamilyFor } from "@/constants/theme";
import { useAuthState } from "@/data/auth-state";
import { bookingStatusView } from "@/data/booking-status";
import { getSelectedHostBooking } from "@/data/selected-host-booking";
import {
    bookingPhase,
    checkInInstant,
    checkOutInstant,
} from "@/lib/booking-time";
import {
    addDaysIso,
    daysBetweenInclusive,
    formatDateTime,
    formatSar,
} from "@/lib/format";
import { pickLang, useLocale, useT } from "@/lib/i18n";

const TEXT_PRIMARY = "#000000";
const TEXT_SECONDARY = "#6B7280";
const DIVIDER = "#EEEEEE";

export default function HostBookingInfoScreen() {
    const { locale } = useLocale();
    const t = useT();
    const router = useRouter();
    const { user } = useAuthState();
    const insets = useSafeAreaInsets();
    const isRTL = locale === "ar";
    const align = "left" as const;
    const wd = isRTL ? ("rtl" as const) : ("ltr" as const);

    const booking = getSelectedHostBooking();
    if (!booking) return null;

    const place = booking.place;
    // Assigned unit (multi-unit places only) — a small badge by the title.
    const unit = booking.unit;
    const guest = booking.guest;
    const status = bookingStatusView(booking.status);
    const phase = bookingPhase(booking);
    const title =
        (place ? pickLang(place.title_ar, place.title_en, place.title) : "") ||
        t({ ar: "حجز", en: "Booking" });
    const cityName = place?.city
        ? (locale === "ar" ? place.city.name_ar : place.city.name_en) ?? ""
        : "";
    const areaName = place?.city_area
        ? locale === "ar"
            ? place.city_area.name_ar
            : place.city_area.name_en
        : null;
    const location = [areaName, cityName].filter(Boolean).join(" · ");

    const days = daysBetweenInclusive(booking.start_date, booking.end_date);
    const checkoutNextDay = booking.checkout_next_day ?? false;
    const checkOutDate = booking.checkout_at
        ? booking.checkout_at.slice(0, 10)
        : checkoutNextDay
          ? addDaysIso(booking.end_date, 1)
          : booking.end_date;
    // The resolved date already reflects the overnight shift — no "(next day)".
    const checkOutValue = formatDateTime(
        checkOutDate,
        booking.check_out_time,
        locale,
    );

    const phaseTargetMs =
        phase === "upcoming"
            ? checkInInstant(booking)
            : phase === "ongoing"
              ? checkOutInstant(booking)
              : NaN;
    const phaseTargetIso = Number.isFinite(phaseTargetMs)
        ? new Date(phaseTargetMs).toISOString()
        : null;

    const guestName = guest?.name ?? t({ ar: "ضيف", en: "Guest" });

    const onSupport = () =>
        router.push({
            pathname: "/support",
            params: {
                bookingRef: booking.reference,
                role: "host",
                userPhone: user?.phone ? `0${user.phone}` : "",
            },
        });

    const Row = ({ label, value }: { label: string; value: string }) => (
        <View style={[styles.row, { flexDirection: "row" }]}>
            <ThemedText
                style={[styles.rowLabel, { fontFamily: fontFamilyFor("regular", locale), textAlign: align, writingDirection: wd }]}
            >
                {label}
            </ThemedText>
            <ThemedText
                style={[styles.rowValue, { fontFamily: fontFamilyFor("bold", locale), textAlign: isRTL ? "left" : "right", writingDirection: wd }]}
            >
                {value}
            </ThemedText>
        </View>
    );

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
                        {t({ ar: "تفاصيل الحجز", en: "Booking details" })}
                    </ThemedText>
                    <PressableScale
                        onPress={onSupport}
                        scaleTo={0.95}
                        haptic="select"
                        style={styles.supportBtn}
                    >
                        <SupportIcon size={18} color="#FFFFFF" strokeWidth={1.7} />
                        <ThemedText
                            style={[styles.supportText, { fontFamily: fontFamilyFor("bold", locale) }]}
                        >
                            {t({ ar: "الدعم", en: "Support" })}
                        </ThemedText>
                    </PressableScale>
                </View>
            </SafeAreaView>

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={[
                    styles.scroll,
                    { paddingBottom: insets.bottom + Spacing[16] },
                ]}
            >
                <Image
                    source={{ uri: place?.cover_photo_url ?? undefined }}
                    style={styles.cover}
                    contentFit="cover"
                    transition={200}
                />

                <View style={styles.titleBlock}>
                    <View style={[styles.titleRow, { flexDirection: "row" }]}>
                        <View style={[styles.titleTextWrap, { flexDirection: "row" }]}>
                            <ThemedText
                                style={[styles.title, { fontFamily: fontFamilyFor("bold", locale), textAlign: align, writingDirection: wd }]}
                            >
                                {title}
                            </ThemedText>
                            {unit ? (
                                <View style={styles.unitBadge}>
                                    <ThemedText
                                        numberOfLines={1}
                                        style={[styles.unitBadgeText, { fontFamily: fontFamilyFor("bold", locale) }]}
                                    >
                                        {unit.name}
                                    </ThemedText>
                                </View>
                            ) : null}
                        </View>
                        <View style={styles.chips}>
                            <View style={[styles.statusChip, { backgroundColor: status.bg }]}>
                                <ThemedText
                                    style={[styles.statusChipText, { color: status.fg, fontFamily: fontFamilyFor("bold", locale) }]}
                                >
                                    {t(status.label)}
                                </ThemedText>
                            </View>
                            {phase === "ongoing" ? (
                                <PhaseChip phase="ongoing" label={t({ ar: "جارٍ الآن", en: "Ongoing" })} locale={locale} />
                            ) : phase === "upcoming" ? (
                                <PhaseChip phase="upcoming" label={t({ ar: "قادم", en: "Upcoming" })} locale={locale} />
                            ) : null}
                        </View>
                    </View>
                    {location ? (
                        <ThemedText
                            style={[styles.location, { fontFamily: fontFamilyFor("regular", locale), textAlign: align, writingDirection: wd }]}
                        >
                            {location}
                        </ThemedText>
                    ) : null}
                </View>

                {phase === "ongoing" || phase === "upcoming" ? (
                    <BookingPhaseTimer phase={phase} targetIso={phaseTargetIso} locale={locale} />
                ) : null}

                {/* Guest */}
                <View style={styles.card}>
                    <View style={[styles.guestRow, { flexDirection: "row" }]}>
                        <View style={styles.avatarTile}>
                            {guest?.avatar_url ? (
                                <Image
                                    source={{ uri: guest.avatar_url }}
                                    style={styles.avatarImg}
                                    contentFit="cover"
                                    transition={150}
                                />
                            ) : (
                                <View style={styles.avatarFallback}>
                                    <Image
                                        source={require("@/assets/logo/logo-white.png")}
                                        style={styles.avatarLogo}
                                        contentFit="contain"
                                    />
                                </View>
                            )}
                        </View>
                        <View style={{ flex: 1 }}>
                            <ThemedText
                                style={[styles.guestRole, { fontFamily: fontFamilyFor("regular", locale), textAlign: align, writingDirection: wd }]}
                            >
                                {t({ ar: "الضيف", en: "Guest" })}
                            </ThemedText>
                            <ThemedText
                                numberOfLines={1}
                                style={[styles.guestName, { fontFamily: fontFamilyFor("bold", locale), textAlign: align, writingDirection: wd }]}
                            >
                                {guestName}
                            </ThemedText>
                        </View>
                    </View>
                </View>

                {/* Dates */}
                <View style={styles.card}>
                    <Row label={t({ ar: "الوصول", en: "Check-in" })} value={formatDateTime(booking.start_date, booking.check_in_time, locale)} />
                    <View style={styles.divider} />
                    <Row label={t({ ar: "المغادرة", en: "Check-out" })} value={checkOutValue} />
                    <View style={styles.divider} />
                    <Row label={t({ ar: "المدة", en: "Duration" })} value={`${days} ${t({ ar: days === 1 ? "يوم" : "أيام", en: days === 1 ? "day" : "days" })}`} />
                    <View style={styles.divider} />
                    <Row label={t({ ar: "الضيوف", en: "Guests" })} value={`${booking.guests ?? 0} ${t({ ar: "ضيف", en: "guests" })}`} />
                    <View style={styles.divider} />
                    <Row label={t({ ar: "رقم الحجز", en: "Booking ref" })} value={booking.reference} />
                </View>

                {/* Guest total (host earnings live on Finance). */}
                <View style={styles.card}>
                    <Row label={t({ ar: "إجمالي الحجز", en: "Guest total" })} value={formatSar(booking.pricing.total)} />
                </View>
            </ScrollView>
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
        paddingTop: Spacing[4],
        paddingBottom: Spacing[3],
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    headerTitle: { flex: 1, textAlign: "center", fontSize: 16, lineHeight: 21, color: TEXT_PRIMARY },
    iconBtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
    supportBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: Spacing[2],
        paddingHorizontal: Spacing[4],
        paddingVertical: Spacing[3],
        borderRadius: 14,
        borderCurve: "continuous",
        backgroundColor: "#000000",
    },
    supportText: { fontSize: 14, lineHeight: 18, color: "#FFFFFF" },

    scroll: { padding: Spacing[5], gap: Spacing[4] },
    cover: { width: "100%", height: 200, borderRadius: Radius.xl, borderCurve: "continuous", backgroundColor: "#F3F4F6" },

    titleBlock: { gap: 4 },
    titleRow: { alignItems: "flex-start", gap: Spacing[2] },
    titleTextWrap: { flex: 1, alignItems: "center", gap: 6 },
    title: { flexShrink: 1, fontSize: 20, lineHeight: 26, color: TEXT_PRIMARY },
    unitBadge: {
        flexShrink: 0,
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 8,
        borderCurve: "continuous",
        backgroundColor: "#F3F4F6",
    },
    unitBadgeText: { fontSize: 12, lineHeight: 16, color: TEXT_SECONDARY },
    chips: { alignItems: "flex-end", gap: 4 },
    location: { fontSize: 14, lineHeight: 19, color: TEXT_SECONDARY },
    statusChip: { paddingHorizontal: Spacing[3], paddingVertical: 4, borderRadius: 999 },
    statusChipText: { fontSize: 11, lineHeight: 14 },

    card: {
        backgroundColor: "#FFFFFF",
        borderRadius: 20,
        borderCurve: "continuous",
        borderWidth: 0.5,
        borderColor: "#F0F0F0",
        paddingHorizontal: Spacing[4],
        paddingVertical: Spacing[2],
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.06,
        shadowRadius: 18,
        elevation: 3,
    },
    row: { alignItems: "center", justifyContent: "space-between", paddingVertical: Spacing[3], gap: Spacing[3] },
    rowLabel: { fontSize: 14, lineHeight: 19, color: TEXT_SECONDARY },
    rowValue: { flex: 1, fontSize: 14, lineHeight: 19, color: TEXT_PRIMARY },
    divider: { height: StyleSheet.hairlineWidth, backgroundColor: DIVIDER },

    guestRow: { alignItems: "center", gap: Spacing[3], paddingVertical: Spacing[2] },
    avatarTile: {
        width: 52,
        height: 52,
        borderRadius: 16,
        borderCurve: "continuous",
        backgroundColor: "#FFFFFF",
        padding: 3,
        alignItems: "center",
        justifyContent: "center",
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.16,
        shadowRadius: 12,
        elevation: 5,
    },
    avatarImg: {
        width: "100%",
        height: "100%",
        borderRadius: 13,
        borderCurve: "continuous",
        backgroundColor: "#F3F4F6",
    },
    avatarFallback: {
        width: "100%",
        height: "100%",
        borderRadius: 13,
        borderCurve: "continuous",
        backgroundColor: "#D3D3D3",
        alignItems: "center",
        justifyContent: "center",
    },
    avatarLogo: { width: "58%", height: "58%" },
    guestRole: { fontSize: 11, lineHeight: 14, color: TEXT_SECONDARY },
    guestName: { fontSize: 15, lineHeight: 20, color: TEXT_PRIMARY, marginTop: 1 },
});
