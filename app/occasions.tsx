import { Stack, useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
    BackHandler,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    TextInput,
    View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { PressableScale } from "@/components/pressable-scale";
import { Spinner } from "@/components/spinner";
import { ThemedText } from "@/components/themed-text";
import { IconSymbol } from "@/components/ui/icon-symbol";
import {
    GUEST_RANGES,
    OCCASION_NEED_GROUPS,
    OCCASION_TYPES,
} from "@/constants/occasions";
import { OCCASIONS_APP_ENABLED } from "@/constants/features";
import { Colors, Spacing, fontFamilyFor } from "@/constants/theme";
import { useAuthState } from "@/data/auth-state";
import { prependOccasionRequest } from "@/data/occasion-requests-cache";
import { analytics, AnalyticsEvent } from "@/lib/analytics";
import { ApiError, createOccasionRequest } from "@/lib/api";
import { useLocale, useT } from "@/lib/i18n";

const CORAL = Colors.light.coral;
const BORDER = "#ECECEC";
const CTA = "#111111";

type Step = "type" | "needs" | "guests" | "notes";
const STEP_ORDER: Step[] = ["type", "needs", "guests", "notes"];

export default function OccasionsScreen() {
    const router = useRouter();
    const { locale, isRTL } = useLocale();
    const t = useT();
    const insets = useSafeAreaInsets();
    const { isAuthed } = useAuthState();
    // Opened from a home occasion tile → that type is preselected and we start
    // on the next step (back still returns to the type step to change it).
    const { type: initialType } = useLocalSearchParams<{ type?: string }>();
    const preselected = OCCASION_TYPES.some((o) => o.key === initialType)
        ? initialType!
        : null;

    const [step, setStep] = useState<Step>(preselected ? "needs" : "type");
    const [done, setDone] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);

    // Collected request.
    const [type, setType] = useState<string | null>(preselected);
    const [typeOther, setTypeOther] = useState("");
    const [needs, setNeeds] = useState<Set<string>>(new Set());
    const [needsOther, setNeedsOther] = useState("");
    const [guestsRange, setGuestsRange] = useState<string | null>(null);
    const [venue, setVenue] = useState<"have" | "help" | null>(null);
    const [notes, setNotes] = useState("");

    // Resume submit after the login modal returns us here signed in.
    const pendingSubmit = useRef(false);

    const rtlText = {
        textAlign: "left" as const,
        writingDirection: isRTL ? ("rtl" as const) : ("ltr" as const),
    };

    const index = STEP_ORDER.indexOf(step);
    const isLast = step === "notes";

    const canType = !!type && (type !== "other" || typeOther.trim().length > 0);
    const canGuests = !!guestsRange;
    const canProceed =
        step === "type" ? canType : step === "guests" ? canGuests : true;

    const toggleNeed = (key: string) => {
        setNeeds((prev) => {
            const next = new Set(prev);
            if (next.has(key)) next.delete(key);
            else next.add(key);
            return next;
        });
    };

    const goBack = () => {
        if (submitting) return;
        if (index > 0) setStep(STEP_ORDER[index - 1]);
        else router.back();
    };

    const goNext = () => {
        if (!canProceed) return;
        // Fire the analytics for the step the user just completed.
        if (step === "type") {
            analytics.capture(AnalyticsEvent.occasionType, { type });
        } else if (step === "needs") {
            analytics.capture(AnalyticsEvent.occasionNeeds, {
                needs: Array.from(needs).join(","),
            });
        } else if (step === "guests") {
            analytics.capture(AnalyticsEvent.occasionGuests, {
                range: guestsRange,
            });
        }
        if (!isLast) {
            setStep(STEP_ORDER[index + 1]);
            return;
        }
        // Final step → require auth, then submit.
        if (!isAuthed) {
            pendingSubmit.current = true;
            router.push({
                pathname: "/login",
                params: { reason: "occasion" },
            });
            return;
        }
        void submit();
    };

    const submit = async () => {
        if (submitting) return;
        setSubmitError(null);
        setSubmitting(true);
        const guests = GUEST_RANGES.find((r) => r.key === guestsRange)?.min ?? 0;
        try {
            const created = await createOccasionRequest({
                occasion_type: type ?? "other",
                occasion_type_other:
                    type === "other" ? typeOther.trim() || null : null,
                needs: Array.from(needs),
                needs_other: needs.has("other")
                    ? needsOther.trim() || null
                    : null,
                guests,
                venue_status: venue,
                notes: notes.trim() || null,
            });
            // Show it in the list immediately, no refetch needed.
            prependOccasionRequest(created);
            analytics.capture(AnalyticsEvent.occasionSubmit, {
                occasion_type: type,
                needs: Array.from(needs).join(","),
                guests,
                guests_range: guestsRange,
                venue_status: venue,
                has_notes: notes.trim().length > 0,
            });
            setDone(true);
        } catch (e) {
            if (e instanceof ApiError && e.status === 401) {
                // Token lapsed mid-submit → re-auth, then resume the submit.
                pendingSubmit.current = true;
                router.push({
                    pathname: "/login",
                    params: { reason: "occasion" },
                });
            } else if (e instanceof ApiError) {
                const errs = (
                    e.payload as { errors?: Record<string, string[]> } | undefined
                )?.errors;
                const first = errs ? Object.values(errs)[0] : undefined;
                const detail = Array.isArray(first) ? first[0] : undefined;
                setSubmitError(
                    detail ||
                        e.message ||
                        t({
                            ar: "تعذّر إرسال الطلب، حاول مجدداً.",
                            en: "Couldn't send your request, please try again.",
                        }),
                );
            } else {
                setSubmitError(
                    t({
                        ar: "حدث خطأ ما، حاول مجدداً.",
                        en: "Something went wrong, please try again.",
                    }),
                );
            }
        } finally {
            setSubmitting(false);
        }
    };

    // Wizard opened.
    useEffect(() => {
        analytics.capture(AnalyticsEvent.occasionStart);
    }, []);

    // After the login modal returns us signed in, finish the submission.
    useEffect(() => {
        if (isAuthed && pendingSubmit.current) {
            pendingSubmit.current = false;
            void submit();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isAuthed]);

    // Android hardware back walks the wizard steps instead of closing outright.
    useEffect(() => {
        const sub = BackHandler.addEventListener("hardwareBackPress", () => {
            if (done) return false;
            goBack();
            return true;
        });
        return () => sub.remove();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [step, done, submitting]);

    // ---- Confirmation ----
    if (done) {
        return (
            <View style={styles.container}>
                <Stack.Screen options={{ headerShown: false }} />
                <SafeAreaView style={styles.doneWrap} edges={["top", "bottom"]}>
                    <View style={styles.doneBody}>
                        <ThemedText style={styles.doneEmoji}>🎉</ThemedText>
                        <ThemedText
                            style={[
                                styles.doneTitle,
                                { fontFamily: fontFamilyFor("bold", locale) },
                            ]}
                        >
                            {t({
                                ar: "شكراً! وصلتنا تفاصيلك",
                                en: "Thanks! We've got your details",
                            })}
                        </ThemedText>
                        <ThemedText
                            style={[
                                styles.doneText,
                                { fontFamily: fontFamilyFor("regular", locale) },
                            ]}
                        >
                            {t({
                                ar: "سيتواصل معك فريق الفعاليات خلال دقائق بأفكار ولنبدأ التخطيط لمناسبتك معاً. يمكنك متابعة طلبك في صفحة الحجوزات.",
                                en: "Our events team will reach out within minutes with ideas and to start planning your occasion together. You can follow your request in the Bookings tab.",
                            })}
                        </ThemedText>
                    </View>
                    <PressableScale
                        onPress={() =>
                            OCCASIONS_APP_ENABLED
                                ? router.dismissTo("/(occasions)/orders" as Href)
                                : router.replace("/occasion-requests" as Href)
                        }
                        scaleTo={0.97}
                        haptic="forward"
                        style={styles.cta}
                    >
                        <ThemedText
                            style={[
                                styles.ctaText,
                                { fontFamily: fontFamilyFor("bold", locale) },
                            ]}
                        >
                            {t({ ar: "عرض طلباتي", en: "View my requests" })}
                        </ThemedText>
                    </PressableScale>
                </SafeAreaView>
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <Stack.Screen options={{ headerShown: false }} />
            <SafeAreaView style={{ flex: 1 }} edges={["top"]}>
                {/* Header + step indicator */}
                <View style={styles.header}>
                    <PressableScale
                        onPress={goBack}
                        scaleTo={0.88}
                        haptic="back"
                        style={styles.backBtn}
                    >
                        <IconSymbol
                            name={
                                index > 0
                                    ? isRTL
                                        ? "chevron.right"
                                        : "chevron.left"
                                    : "xmark"
                            }
                            size={18}
                            color={Colors.light.text}
                        />
                    </PressableScale>
                    <View style={styles.titleSlot} pointerEvents="none">
                        <ThemedText
                            style={[
                                styles.headerTitle,
                                { fontFamily: fontFamilyFor("bold", locale) },
                            ]}
                        >
                            {t({ ar: "طلب مناسبة", en: "Occasion request" })}
                        </ThemedText>
                    </View>
                </View>
                <View style={styles.steps}>
                    {STEP_ORDER.map((s, i) => (
                        <View
                            key={s}
                            style={[
                                styles.stepBar,
                                i <= index ? styles.stepBarActive : null,
                            ]}
                        />
                    ))}
                </View>

                <KeyboardAvoidingView
                    style={{ flex: 1 }}
                    behavior={Platform.OS === "ios" ? "padding" : undefined}
                    keyboardVerticalOffset={0}
                >
                    <ScrollView
                        style={{ flex: 1 }}
                        contentContainerStyle={styles.body}
                        keyboardShouldPersistTaps="handled"
                        showsVerticalScrollIndicator={false}
                    >
                        {/* How it works — sets expectations on the first step. */}
                        {step === "type" ? (
                            <ThemedText
                                style={[
                                    styles.pitchText,
                                    rtlText,
                                    {
                                        fontFamily: fontFamilyFor(
                                            "regular",
                                            locale,
                                        ),
                                    },
                                ]}
                            >
                                {t({
                                    ar: "أخبرنا بما تخطط له، وسيتواصل معك فريق الفعاليات لدينا بأفكار نطوّرها معك. نصمّم وننفّذ المناسبات بجميع أحجامها وبأسعار تنافسية جداً.",
                                    en: "Tell us what you're planning and our events team will reach out with ideas to shape it together. We design and deliver occasions of every size, at very competitive prices.",
                                })}
                            </ThemedText>
                        ) : null}

                        <ThemedText
                            style={[
                                styles.question,
                                rtlText,
                                { fontFamily: fontFamilyFor("bold", locale) },
                            ]}
                        >
                            {t(QUESTION[step])}
                        </ThemedText>
                        {SUBTITLE[step] ? (
                            <ThemedText
                                style={[
                                    styles.subtitle,
                                    rtlText,
                                    {
                                        fontFamily: fontFamilyFor(
                                            "regular",
                                            locale,
                                        ),
                                    },
                                ]}
                            >
                                {t(SUBTITLE[step]!)}
                            </ThemedText>
                        ) : null}

                        {/* ---- Step: occasion type ---- */}
                        {step === "type" ? (
                            <>
                                <View style={styles.tileGrid}>
                                    {OCCASION_TYPES.map((o) => {
                                        const selected = type === o.key;
                                        return (
                                            <PressableScale
                                                key={o.key}
                                                scaleTo={0.95}
                                                haptic="select"
                                                onPress={() => setType(o.key)}
                                                style={[
                                                    styles.tile,
                                                    selected && styles.tileOn,
                                                ]}
                                            >
                                                <ThemedText style={styles.tileEmoji}>
                                                    {o.emoji}
                                                </ThemedText>
                                                <ThemedText
                                                    numberOfLines={1}
                                                    style={[
                                                        styles.tileLabel,
                                                        {
                                                            fontFamily:
                                                                fontFamilyFor(
                                                                    selected
                                                                        ? "bold"
                                                                        : "medium",
                                                                    locale,
                                                                ),
                                                            color: selected
                                                                ? "#000000"
                                                                : Colors.light
                                                                      .text,
                                                        },
                                                    ]}
                                                >
                                                    {t({ ar: o.ar, en: o.en })}
                                                </ThemedText>
                                            </PressableScale>
                                        );
                                    })}
                                </View>
                                {type === "other" ? (
                                    <TextInput
                                        value={typeOther}
                                        onChangeText={setTypeOther}
                                        autoFocus
                                        placeholder={t({
                                            ar: "اكتب نوع المناسبة",
                                            en: "Describe your occasion",
                                        })}
                                        placeholderTextColor="#9CA3AF"
                                        style={[
                                            styles.input,
                                            {
                                                fontFamily: fontFamilyFor(
                                                    "medium",
                                                    locale,
                                                ),
                                                textAlign: isRTL
                                                    ? "right"
                                                    : "left",
                                            },
                                        ]}
                                        maxLength={80}
                                    />
                                ) : null}
                            </>
                        ) : null}

                        {/* ---- Step: needs (grouped multi-select) ---- */}
                        {step === "needs" ? (
                            <>
                                {OCCASION_NEED_GROUPS.map((group) => (
                                    <View key={group.title.en} style={styles.group}>
                                        <ThemedText
                                            style={[
                                                styles.groupTitle,
                                                rtlText,
                                                {
                                                    fontFamily: fontFamilyFor(
                                                        "bold",
                                                        locale,
                                                    ),
                                                },
                                            ]}
                                        >
                                            {t(group.title)}
                                        </ThemedText>
                                        <View style={styles.chips}>
                                            {group.items.map((o) => (
                                                <Chip
                                                    key={o.key}
                                                    label={`${o.emoji}  ${t({ ar: o.ar, en: o.en })}`}
                                                    selected={needs.has(o.key)}
                                                    onPress={() =>
                                                        toggleNeed(o.key)
                                                    }
                                                    locale={locale}
                                                />
                                            ))}
                                        </View>
                                    </View>
                                ))}
                                {needs.has("other") ? (
                                    <TextInput
                                        value={needsOther}
                                        onChangeText={setNeedsOther}
                                        autoFocus
                                        placeholder={t({
                                            ar: "اكتب ما تحتاجه بالتفصيل",
                                            en: "Tell us what else you need",
                                        })}
                                        placeholderTextColor="#9CA3AF"
                                        style={[
                                            styles.input,
                                            styles.inputMultiline,
                                            {
                                                fontFamily: fontFamilyFor(
                                                    "medium",
                                                    locale,
                                                ),
                                                textAlign: isRTL
                                                    ? "right"
                                                    : "left",
                                            },
                                        ]}
                                        multiline
                                        maxLength={300}
                                    />
                                ) : null}
                            </>
                        ) : null}

                        {/* ---- Step: guests (ranges) ---- */}
                        {step === "guests" ? (
                            <View style={styles.chips}>
                                {GUEST_RANGES.map((r) => (
                                    <Chip
                                        key={r.key}
                                        label={r.label}
                                        selected={guestsRange === r.key}
                                        onPress={() => setGuestsRange(r.key)}
                                        locale={locale}
                                    />
                                ))}
                            </View>
                        ) : null}

                        {/* ---- Step: venue + notes ---- */}
                        {step === "notes" ? (
                            <>
                                <View style={styles.chips}>
                                    <Chip
                                        label={t({
                                            ar: "لديّ مكان بالفعل",
                                            en: "I already have a place",
                                        })}
                                        selected={venue === "have"}
                                        onPress={() => setVenue("have")}
                                        locale={locale}
                                    />
                                    <Chip
                                        label={t({
                                            ar: "ساعدوني في إيجاد مكان",
                                            en: "Help me find a place",
                                        })}
                                        selected={venue === "help"}
                                        onPress={() => setVenue("help")}
                                        locale={locale}
                                    />
                                </View>

                                <ThemedText
                                    style={[
                                        styles.fieldLabel,
                                        rtlText,
                                        {
                                            fontFamily: fontFamilyFor(
                                                "bold",
                                                locale,
                                            ),
                                        },
                                    ]}
                                >
                                    {t({
                                        ar: "ملاحظات إضافية (اختياري)",
                                        en: "Extra notes (optional)",
                                    })}
                                </ThemedText>
                                <TextInput
                                    value={notes}
                                    onChangeText={setNotes}
                                    placeholder={t({
                                        ar: "أي تفاصيل أو طلبات خاصة…",
                                        en: "Any details or special requests…",
                                    })}
                                    placeholderTextColor="#9CA3AF"
                                    style={[
                                        styles.input,
                                        styles.notesInput,
                                        {
                                            fontFamily: fontFamilyFor(
                                                "medium",
                                                locale,
                                            ),
                                            textAlign: isRTL ? "right" : "left",
                                        },
                                    ]}
                                    multiline
                                    maxLength={1000}
                                />
                            </>
                        ) : null}
                    </ScrollView>

                    {/* Footer CTA */}
                    <View
                        style={[
                            styles.footer,
                            { paddingBottom: insets.bottom + Spacing[3] },
                        ]}
                    >
                        {submitError ? (
                            <ThemedText
                                style={[
                                    styles.submitError,
                                    {
                                        fontFamily: fontFamilyFor(
                                            "regular",
                                            locale,
                                        ),
                                    },
                                ]}
                            >
                                {submitError}
                            </ThemedText>
                        ) : null}
                        <PressableScale
                            onPress={goNext}
                            disabled={!canProceed || submitting}
                            scaleTo={0.98}
                            haptic="forward"
                            style={[
                                styles.cta,
                                (!canProceed || submitting) && styles.ctaOff,
                            ]}
                        >
                            {submitting ? (
                                <Spinner size={20} />
                            ) : (
                                <ThemedText
                                    style={[
                                        styles.ctaText,
                                        {
                                            fontFamily: fontFamilyFor(
                                                "bold",
                                                locale,
                                            ),
                                        },
                                    ]}
                                >
                                    {isLast
                                        ? t({
                                              ar: "إرسال الطلب",
                                              en: "Send request",
                                          })
                                        : t({ ar: "التالي", en: "Next" })}
                                </ThemedText>
                            )}
                        </PressableScale>
                    </View>
                </KeyboardAvoidingView>
            </SafeAreaView>
        </View>
    );
}

// Outlined pill (search-page style): dark border + light-gray fill + bold when on.
function Chip({
    label,
    selected,
    onPress,
    locale,
}: {
    label: string;
    selected: boolean;
    onPress: () => void;
    locale: "ar" | "en";
}) {
    return (
        <PressableScale
            scaleTo={0.95}
            haptic="select"
            onPress={onPress}
            style={[styles.chip, selected && styles.chipOn]}
        >
            <ThemedText
                numberOfLines={1}
                style={[
                    styles.chipText,
                    {
                        fontFamily: fontFamilyFor(
                            selected ? "bold" : "medium",
                            locale,
                        ),
                        color: selected ? "#000000" : Colors.light.text,
                    },
                ]}
            >
                {label}
            </ThemedText>
        </PressableScale>
    );
}

const QUESTION: Record<Step, { ar: string; en: string }> = {
    type: { ar: "ما نوع مناسبتك؟", en: "What are we celebrating?" },
    needs: {
        ar: "ما الأفكار التي تودّ إضافتها؟",
        en: "What ideas would you love to have?",
    },
    guests: {
        ar: "كم عدد الضيوف المتوقع؟",
        en: "How many guests are you expecting?",
    },
    notes: {
        ar: "هل لديك مكان لمناسبتك؟",
        en: "Do you have a place for your occasion?",
    },
};

const SUBTITLE: Record<Step, { ar: string; en: string } | null> = {
    type: null,
    needs: {
        ar: "اختر ما يناسبك، ونقدر نرتّب أي شيء تحتاجه.",
        en: "Pick whatever you like, and we can arrange anything.",
    },
    guests: null,
    notes: null,
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: Colors.light.background },

    header: {
        height: 56,
        paddingHorizontal: Spacing[5],
        justifyContent: "center",
    },
    backBtn: {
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
    headerTitle: { fontSize: 16, lineHeight: 21, color: Colors.light.text },

    steps: {
        flexDirection: "row",
        gap: Spacing[2],
        paddingHorizontal: Spacing[5],
        paddingBottom: Spacing[3],
    },
    stepBar: {
        flex: 1,
        height: 4,
        borderRadius: 2,
        backgroundColor: "#EDEDED",
    },
    stepBarActive: { backgroundColor: CORAL },

    body: {
        paddingHorizontal: Spacing[5],
        paddingTop: Spacing[2],
        paddingBottom: Spacing[8],
        gap: Spacing[4],
    },
    pitchText: {
        fontSize: 14,
        lineHeight: 22,
        color: Colors.light.textMuted,
    },
    question: { fontSize: 22, lineHeight: 29, color: Colors.light.text },
    subtitle: {
        marginTop: -Spacing[2],
        fontSize: 14,
        lineHeight: 20,
        color: Colors.light.textMuted,
    },

    tileGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: Spacing[3],
    },
    tile: {
        width: "30%",
        flexGrow: 1,
        minHeight: 108,
        borderRadius: 18,
        borderCurve: "continuous",
        borderWidth: 1.5,
        borderColor: "#DDDDDD",
        backgroundColor: "#FFFFFF",
        alignItems: "center",
        justifyContent: "center",
        gap: Spacing[2] + 2,
        paddingVertical: Spacing[4] + 2,
        paddingHorizontal: Spacing[2],
    },
    tileOn: { borderColor: "#000000", backgroundColor: "#F7F7F7" },
    tileEmoji: { fontSize: 30, lineHeight: 36 },
    tileLabel: { fontSize: 14, lineHeight: 18 },

    group: { gap: Spacing[2] + 2 },
    groupTitle: { fontSize: 14, lineHeight: 19, color: Colors.light.text },
    fieldLabel: {
        marginTop: Spacing[2],
        fontSize: 14,
        lineHeight: 19,
        color: Colors.light.text,
    },

    chips: {
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "flex-start",
        gap: Spacing[2] + 2,
    },
    chip: {
        paddingHorizontal: Spacing[4],
        paddingVertical: Spacing[3],
        borderRadius: 999,
        borderCurve: "continuous",
        borderWidth: 1.5,
        borderColor: "#DDDDDD",
        backgroundColor: "#FFFFFF",
    },
    chipOn: { borderColor: "#000000", backgroundColor: "#F7F7F7" },
    chipText: { fontSize: 14, lineHeight: 19 },

    input: {
        minHeight: 52,
        borderRadius: 14,
        borderCurve: "continuous",
        borderWidth: 1,
        borderColor: "#E8E8E8",
        backgroundColor: "#FAFAFA",
        paddingHorizontal: Spacing[4],
        paddingVertical: Spacing[3],
        fontSize: 15,
        color: Colors.light.text,
    },
    inputMultiline: { minHeight: 88, textAlignVertical: "top" },
    notesInput: { minHeight: 140, textAlignVertical: "top" },

    footer: {
        paddingHorizontal: Spacing[5],
        paddingTop: Spacing[3],
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: BORDER,
        backgroundColor: Colors.light.background,
    },
    submitError: {
        fontSize: 13,
        lineHeight: 18,
        color: "#C53030",
        textAlign: "center",
        marginBottom: Spacing[2],
    },
    cta: {
        width: "100%",
        minHeight: 54,
        paddingVertical: Spacing[4],
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 16,
        borderCurve: "continuous",
        backgroundColor: CTA,
    },
    ctaOff: { opacity: 0.4 },
    ctaText: { color: "#FFFFFF", fontSize: 16, lineHeight: 21 },

    doneWrap: {
        flex: 1,
        paddingHorizontal: Spacing[6],
        justifyContent: "space-between",
    },
    doneBody: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        gap: Spacing[3],
    },
    doneEmoji: { fontSize: 64, lineHeight: 74, marginBottom: Spacing[2] },
    doneTitle: {
        fontSize: 24,
        lineHeight: 31,
        color: Colors.light.text,
        textAlign: "center",
    },
    doneText: {
        fontSize: 15,
        lineHeight: 23,
        color: Colors.light.textMuted,
        textAlign: "center",
        paddingHorizontal: Spacing[3],
    },
});
