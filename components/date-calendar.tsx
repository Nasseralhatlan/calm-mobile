import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";

import { PressableScale } from "@/components/pressable-scale";
import { ThemedText } from "@/components/themed-text";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Colors, Spacing, fontFamilyFor } from "@/constants/theme";
import { dateKey, riyadhToday } from "@/lib/date-key";
import { useLocale } from "@/lib/i18n";

const CORAL = Colors.light.coral;
const MONTHS_AHEAD = 12;
const WEEKDAYS = {
    ar: ["ح", "ن", "ث", "ر", "خ", "ج", "س"],
    en: ["S", "M", "T", "W", "T", "F", "S"],
};

/** Single-date month calendar (one month at a time, past days disabled). */
export function DateCalendar({
    value,
    onChange,
}: {
    value: Date | null;
    onChange: (d: Date) => void;
}) {
    const { locale, isRTL } = useLocale();
    const today = useMemo(() => riyadhToday(), []);
    const [offset, setOffset] = useState(() => {
        if (!value) return 0;
        return (
            (value.getFullYear() - today.getFullYear()) * 12 +
            value.getMonth() -
            today.getMonth()
        );
    });

    const month = new Date(today.getFullYear(), today.getMonth() + offset, 1);
    const monthTitle = month.toLocaleDateString(
        locale === "ar" ? "ar-SA-u-ca-gregory-nu-latn" : "en-US",
        { month: "long", year: "numeric" },
    );

    // Leading blanks + the month's days, padded to whole weeks.
    const cells = useMemo(() => {
        const first = month.getDay();
        const days = new Date(
            month.getFullYear(),
            month.getMonth() + 1,
            0,
        ).getDate();
        const out: (Date | null)[] = Array(first).fill(null);
        for (let d = 1; d <= days; d++) {
            out.push(new Date(month.getFullYear(), month.getMonth(), d));
        }
        while (out.length % 7) out.push(null);
        return out;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [offset]);

    const todayKey = dateKey(today);
    const valueKey = value ? dateKey(value) : null;

    return (
        <View style={styles.wrap}>
            <View style={styles.head}>
                <NavBtn
                    icon={isRTL ? "chevron.right" : "chevron.left"}
                    disabled={offset <= 0}
                    onPress={() => setOffset((o) => o - 1)}
                />
                <ThemedText
                    style={[
                        styles.monthTitle,
                        { fontFamily: fontFamilyFor("bold", locale) },
                    ]}
                >
                    {monthTitle}
                </ThemedText>
                <NavBtn
                    icon={isRTL ? "chevron.left" : "chevron.right"}
                    disabled={offset >= MONTHS_AHEAD}
                    onPress={() => setOffset((o) => o + 1)}
                />
            </View>

            <View style={styles.row}>
                {WEEKDAYS[locale === "ar" ? "ar" : "en"].map((w, i) => (
                    <View key={i} style={styles.cell}>
                        <ThemedText
                            style={[
                                styles.weekday,
                                { fontFamily: fontFamilyFor("medium", locale) },
                            ]}
                        >
                            {w}
                        </ThemedText>
                    </View>
                ))}
            </View>

            <View style={styles.row}>
                {cells.map((d, i) => {
                    if (!d) return <View key={i} style={styles.cell} />;
                    const k = dateKey(d);
                    const past = d < today && k !== todayKey;
                    const selected = k === valueKey;
                    const isToday = k === todayKey;
                    return (
                        <View key={i} style={styles.cell}>
                            <PressableScale
                                disabled={past}
                                onPress={() => onChange(d)}
                                scaleTo={0.85}
                                haptic="select"
                                style={[
                                    styles.day,
                                    isToday && !selected && styles.dayToday,
                                    selected && styles.daySelected,
                                ]}
                            >
                                <ThemedText
                                    style={[
                                        styles.dayText,
                                        {
                                            fontFamily: fontFamilyFor(
                                                selected ? "bold" : "medium",
                                                locale,
                                            ),
                                        },
                                        past && styles.dayPast,
                                        selected && styles.dayTextSelected,
                                    ]}
                                >
                                    {d.getDate()}
                                </ThemedText>
                            </PressableScale>
                        </View>
                    );
                })}
            </View>
        </View>
    );
}

function NavBtn({
    icon,
    disabled,
    onPress,
}: {
    icon: "chevron.left" | "chevron.right";
    disabled: boolean;
    onPress: () => void;
}) {
    return (
        <PressableScale
            onPress={onPress}
            disabled={disabled}
            scaleTo={0.88}
            haptic="select"
            style={[styles.nav, disabled && styles.navOff]}
        >
            <IconSymbol name={icon} size={16} color={Colors.light.text} />
        </PressableScale>
    );
}

const styles = StyleSheet.create({
    wrap: { gap: Spacing[2] },
    head: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: Spacing[2],
    },
    monthTitle: { fontSize: 16, lineHeight: 22, color: Colors.light.text },
    nav: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#F5F5F5",
    },
    navOff: { opacity: 0.3 },
    row: { flexDirection: "row", flexWrap: "wrap" },
    cell: {
        width: `${100 / 7}%`,
        aspectRatio: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    weekday: { fontSize: 12, lineHeight: 16, color: "#9A9A9A" },
    day: {
        width: "86%",
        height: "86%",
        borderRadius: 999,
        alignItems: "center",
        justifyContent: "center",
    },
    dayToday: { borderWidth: 1.5, borderColor: "#E2E2E2" },
    daySelected: {
        backgroundColor: CORAL,
        shadowColor: CORAL,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.5,
        shadowRadius: 8,
        elevation: 3,
    },
    dayText: { fontSize: 15, lineHeight: 20, color: Colors.light.text },
    dayPast: { color: "#CFCFCF" },
    dayTextSelected: { color: "#FFFFFF" },
});
