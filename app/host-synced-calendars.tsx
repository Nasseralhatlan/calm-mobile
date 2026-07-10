import * as Clipboard from "expo-clipboard";
import { Image } from "expo-image";
import {
    Stack,
    useFocusEffect,
    useLocalSearchParams,
    useRouter,
} from "expo-router";
import { useCallback, useState } from "react";
import {
    ActivityIndicator,
    ScrollView,
    Share,
    StyleSheet,
    TextInput,
    View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { CircleBackButton } from "@/components/host/circle-back-button";
import { useHostPlaces } from "@/components/host/place-filter";
import { CopyIcon } from "@/components/icons/copy-icon";
import { DeleteIcon } from "@/components/icons/delete-icon";
import { PlusIcon } from "@/components/icons/plus-icon";
import { ShareIcon } from "@/components/icons/share-icon";
import { PressableScale } from "@/components/pressable-scale";
import { ThemedText } from "@/components/themed-text";
import { Colors, Spacing, fontFamilyFor } from "@/constants/theme";
import { bumpBlockingsRevision } from "@/data/blockings-revision";
import { setConfirm } from "@/data/confirm-dialog";
import type { Locale } from "@/data/types";
import {
    addCalendarFeed,
    ApiError,
    deleteCalendarFeed,
    getCalendarSync,
    rotateCalendarToken,
    syncCalendarFeeds,
    type ApiCalendarFeed,
} from "@/lib/api";
import { toLocaleDigits } from "@/lib/format";
import { fireHaptic } from "@/lib/haptics";
import { pickLang, useLocale, useT } from "@/lib/i18n";

const DIVIDER = "#EEEEEE";
const TEXT_SECONDARY = "#6B7280";

const isHttpUrl = (u: string) => /^https?:\/\/\S+$/i.test(u.trim());

type Tr = ReturnType<typeof useT>;

function apiErrorMessage(e: unknown, fallback: string): string {
    if (e instanceof ApiError) {
        const errs = (e.payload as { errors?: Record<string, string[]> })
            ?.errors;
        const first = errs ? Object.values(errs)[0]?.[0] : undefined;
        return first || e.message || fallback;
    }
    return fallback;
}

// "synced 12 min ago" — feeds re-sync hourly, so a coarse relative label is enough.
function syncedAgo(iso: string | null, locale: Locale, t: Tr): string {
    if (!iso) return t({ ar: "لم تتم المزامنة بعد", en: "Not synced yet" });
    const then = new Date(iso).getTime();
    if (!Number.isFinite(then)) return "";
    const min = Math.max(0, Math.floor((Date.now() - then) / 60000));
    const n = (x: number) => toLocaleDigits(x, locale);
    if (min < 1) return t({ ar: "تمّت المزامنة الآن", en: "synced just now" });
    if (min < 60)
        return t({ ar: `تمّت المزامنة قبل ${n(min)} د`, en: `synced ${min} min ago` });
    const hr = Math.floor(min / 60);
    if (hr < 24)
        return t({ ar: `تمّت المزامنة قبل ${n(hr)} س`, en: `synced ${hr} hr ago` });
    const day = Math.floor(hr / 24);
    return t({ ar: `تمّت المزامنة قبل ${n(day)} يوم`, en: `synced ${day} d ago` });
}

function statusBadge(status: ApiCalendarFeed["last_status"], t: Tr) {
    if (status === "ok")
        return { label: t({ ar: "متزامن", en: "Synced" }), bg: "#E7F8EE", fg: "#15803D" };
    if (status === "error")
        return { label: t({ ar: "خطأ", en: "Error" }), bg: "#FEE4E2", fg: "#B42318" };
    return { label: t({ ar: "بالانتظار", en: "Waiting" }), bg: "#F1F1F1", fg: TEXT_SECONDARY };
}

function FeedRow({
    feed,
    busy,
    onRemove,
}: {
    feed: ApiCalendarFeed;
    busy: boolean;
    onRemove: () => void;
}) {
    const { locale } = useLocale();
    const t = useT();
    const badge = statusBadge(feed.last_status, t);
    return (
        <View style={styles.feedRow}>
            <View style={styles.feedMain}>
                <View style={styles.feedTitleRow}>
                    <ThemedText
                        numberOfLines={1}
                        style={[styles.feedName, { fontFamily: fontFamilyFor("bold", locale) }]}
                    >
                        {feed.name}
                    </ThemedText>
                    <View style={[styles.badge, { backgroundColor: badge.bg }]}>
                        <ThemedText
                            style={[
                                styles.badgeText,
                                { color: badge.fg, fontFamily: fontFamilyFor("bold", locale) },
                            ]}
                        >
                            {badge.label}
                        </ThemedText>
                    </View>
                </View>
                <ThemedText
                    numberOfLines={1}
                    style={[styles.feedUrl, { fontFamily: fontFamilyFor("regular", locale) }]}
                >
                    {feed.url}
                </ThemedText>
                <ThemedText
                    style={[styles.feedMeta, { fontFamily: fontFamilyFor("medium", locale) }]}
                >
                    {syncedAgo(feed.last_synced_at, locale, t)}
                </ThemedText>
                {feed.last_status === "error" && feed.last_error ? (
                    <ThemedText
                        style={[styles.feedError, { fontFamily: fontFamilyFor("regular", locale) }]}
                    >
                        {feed.last_error}
                    </ThemedText>
                ) : null}
            </View>
            <PressableScale
                scaleTo={0.85}
                haptic="tap"
                onPress={onRemove}
                disabled={busy}
                style={styles.feedRemove}
            >
                {busy ? (
                    <ActivityIndicator size="small" color="#DC2626" />
                ) : (
                    <DeleteIcon size={18} color="#DC2626" />
                )}
            </PressableScale>
        </View>
    );
}

export default function HostSyncedCalendarsScreen() {
    const { locale } = useLocale();
    const t = useT();
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const places = useHostPlaces();

    // Opened from a place's "Manage" sheet → pre-select that place.
    const params = useLocalSearchParams<{ placeId?: string }>();
    const [placeId, setPlaceId] = useState<string | null>(
        params.placeId ? params.placeId : null,
    );
    const activePlaceId = placeId ?? places[0]?.id ?? null;

    const [exportUrl, setExportUrl] = useState<string | null>(null);
    const [feeds, setFeeds] = useState<ApiCalendarFeed[]>([]);
    const [loading, setLoading] = useState(true);
    const [copied, setCopied] = useState(false);

    const [addOpen, setAddOpen] = useState(false);
    const [name, setName] = useState("");
    const [url, setUrl] = useState("");
    const [adding, setAdding] = useState(false);
    const [addError, setAddError] = useState<string | null>(null);
    const [syncing, setSyncing] = useState(false);
    const [busyFeedId, setBusyFeedId] = useState<string | null>(null);

    useFocusEffect(
        useCallback(() => {
            if (!activePlaceId) {
                setLoading(false);
                return;
            }
            let active = true;
            setLoading(true);
            getCalendarSync(activePlaceId)
                .then((res) => {
                    if (!active) return;
                    setExportUrl(res.export_url);
                    setFeeds(res.feeds);
                })
                .catch(() => {
                    if (active) {
                        setExportUrl(null);
                        setFeeds([]);
                    }
                })
                .finally(() => {
                    if (active) setLoading(false);
                });
            return () => {
                active = false;
            };
        }, [activePlaceId]),
    );

    const copyLink = async () => {
        if (!exportUrl) return;
        await Clipboard.setStringAsync(exportUrl);
        fireHaptic("select");
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const shareLink = () => {
        if (exportUrl) void Share.share({ message: exportUrl });
    };

    const regenerate = () => {
        if (!activePlaceId) return;
        setConfirm({
            title: t({ ar: "إعادة إنشاء الرابط؟", en: "Regenerate link?" }),
            message: t({
                ar: "سيتوقف الرابط القديم فوراً وستحتاج لتحديثه في المنصات الأخرى.",
                en: "The old link stops working immediately and must be re-pasted on the other platforms.",
            }),
            confirmLabel: t({ ar: "إعادة الإنشاء", en: "Regenerate" }),
            cancelLabel: t({ ar: "إلغاء", en: "Cancel" }),
            destructive: true,
            onConfirm: () => {
                rotateCalendarToken(activePlaceId)
                    .then((res) => setExportUrl(res.export_url))
                    .catch(() => {});
            },
        });
        router.push("/confirm");
    };

    const addFeed = async () => {
        if (!activePlaceId || adding) return;
        const nm = name.trim();
        const u = url.trim();
        if (!nm || !isHttpUrl(u)) {
            setAddError(
                t({
                    ar: "أدخل اسماً ورابط iCal صحيحاً (http/https).",
                    en: "Enter a name and a valid http/https iCal link.",
                }),
            );
            return;
        }
        setAdding(true);
        setAddError(null);
        try {
            const feed = await addCalendarFeed(activePlaceId, { name: nm, url: u });
            setFeeds((prev) => [...prev, feed]);
            setName("");
            setUrl("");
            setAddOpen(false);
            bumpBlockingsRevision();
            fireHaptic("forward");
        } catch (e) {
            setAddError(
                apiErrorMessage(
                    e,
                    t({ ar: "تعذّر ربط التقويم.", en: "Couldn't connect the calendar." }),
                ),
            );
        } finally {
            setAdding(false);
        }
    };

    const cancelAdd = () => {
        setAddOpen(false);
        setName("");
        setUrl("");
        setAddError(null);
    };

    const removeFeed = (feed: ApiCalendarFeed) => {
        if (!activePlaceId) return;
        setConfirm({
            title: t({ ar: "إزالة هذا التقويم؟", en: "Remove this calendar?" }),
            message: t({
                ar: "ستتحرر كل التواريخ المحجوبة عبره.",
                en: "Every date it blocks becomes available again.",
            }),
            confirmLabel: t({ ar: "إزالة", en: "Remove" }),
            cancelLabel: t({ ar: "إلغاء", en: "Cancel" }),
            destructive: true,
            onConfirm: () => {
                setBusyFeedId(feed.id);
                deleteCalendarFeed(activePlaceId, feed.id)
                    .then(() => {
                        setFeeds((prev) => prev.filter((f) => f.id !== feed.id));
                        bumpBlockingsRevision();
                    })
                    .catch(() => {})
                    .finally(() => setBusyFeedId(null));
            },
        });
        router.push("/confirm");
    };

    const syncNow = async () => {
        if (!activePlaceId || syncing) return;
        setSyncing(true);
        try {
            const res = await syncCalendarFeeds(activePlaceId);
            setFeeds(res.feeds);
            bumpBlockingsRevision();
            fireHaptic("select");
        } catch {
            // leave feeds as-is; badges already reflect the last state
        } finally {
            setSyncing(false);
        }
    };

    const atCap = feeds.length >= 5;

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
                        {t({ ar: "مزامنة التقويم", en: "Calendar sync" })}
                    </ThemedText>
                    <View style={styles.spacer} />
                </View>
            </SafeAreaView>

            {places.length > 0 ? (
                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.chipsBar}
                    contentContainerStyle={styles.chipsRow}
                >
                    {places.map((p) => {
                        const active = p.id === activePlaceId;
                        return (
                            <PressableScale
                                key={p.id}
                                scaleTo={0.96}
                                haptic="select"
                                onPress={() => setPlaceId(p.id)}
                                style={active ? [styles.chip, styles.chipActive] : styles.chip}
                            >
                                <Image
                                    source={p.cover_photo_url ? { uri: p.cover_photo_url } : undefined}
                                    style={styles.chipImg}
                                    contentFit="cover"
                                />
                                <ThemedText
                                    numberOfLines={1}
                                    style={[
                                        active ? styles.chipTextActive : styles.chipText,
                                        { fontFamily: fontFamilyFor(active ? "bold" : "medium", locale) },
                                    ]}
                                >
                                    {pickLang(p.title_ar, p.title_en, p.title)}
                                </ThemedText>
                            </PressableScale>
                        );
                    })}
                </ScrollView>
            ) : null}

            {loading ? (
                <View style={styles.center}>
                    <ActivityIndicator color={Colors.light.coral} />
                </View>
            ) : !activePlaceId ? (
                <View style={styles.center}>
                    <ThemedText
                        style={[styles.hint, { fontFamily: fontFamilyFor("regular", locale) }]}
                    >
                        {t({ ar: "لا عقارات بعد.", en: "No places yet." })}
                    </ThemedText>
                </View>
            ) : (
                <ScrollView
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    automaticallyAdjustKeyboardInsets
                    contentContainerStyle={[
                        styles.scroll,
                        { paddingBottom: insets.bottom + Spacing[10] },
                    ]}
                >
                    {/* ── Export ── */}
                    <View style={styles.card}>
                        <ThemedText
                            style={[styles.cardTitle, { fontFamily: fontFamilyFor("bold", locale) }]}
                        >
                            {t({ ar: "أرسل تقويم كالم للمنصّات الأخرى", en: "Send Calm's calendar out" })}
                        </ThemedText>
                        <ThemedText
                            style={[styles.cardHelp, { fontFamily: fontFamilyFor("regular", locale) }]}
                        >
                            {t({
                                ar: "الصق هذا الرابط في إير بي إن بي أو جاذر أو تقويم جوجل لتُحجب مواعيد حجوزاتك في كالم هناك تلقائياً.",
                                en: "Paste this link into Airbnb, Gathern or Google Calendar so your Calm bookings block those dates there automatically.",
                            })}
                        </ThemedText>

                        <View style={styles.urlBox}>
                            <ThemedText
                                numberOfLines={1}
                                style={[styles.urlText, { fontFamily: fontFamilyFor("medium", locale) }]}
                            >
                                {exportUrl ?? "—"}
                            </ThemedText>
                        </View>

                        <View style={styles.exportBtns}>
                            <PressableScale
                                scaleTo={0.97}
                                haptic="select"
                                onPress={() => void copyLink()}
                                disabled={!exportUrl}
                                style={[styles.copyBtn, copied && styles.copyBtnDone]}
                            >
                                <CopyIcon size={16} color="#FFFFFF" />
                                <ThemedText
                                    style={[styles.copyText, { fontFamily: fontFamilyFor("bold", locale) }]}
                                >
                                    {copied
                                        ? t({ ar: "تم النسخ ✓", en: "Copied ✓" })
                                        : t({ ar: "نسخ", en: "Copy" })}
                                </ThemedText>
                            </PressableScale>
                            <PressableScale
                                scaleTo={0.94}
                                haptic="select"
                                onPress={shareLink}
                                disabled={!exportUrl}
                                style={styles.shareBtn}
                            >
                                <ShareIcon size={18} stroke={Colors.light.text} strokeWidth={2} />
                            </PressableScale>
                        </View>

                        <PressableScale
                            scaleTo={0.98}
                            haptic="tap"
                            onPress={regenerate}
                            disabled={!exportUrl}
                            style={styles.regenBtn}
                        >
                            <ThemedText
                                style={[styles.regenText, { fontFamily: fontFamilyFor("medium", locale) }]}
                            >
                                {t({ ar: "إعادة إنشاء الرابط", en: "Regenerate link" })}
                            </ThemedText>
                        </PressableScale>
                    </View>

                    {/* ── Import ── */}
                    <View style={styles.card}>
                        <ThemedText
                            style={[styles.cardTitle, { fontFamily: fontFamilyFor("bold", locale) }]}
                        >
                            {t({ ar: "استورد حجوزات المنصّات الأخرى", en: "Bring other platforms in" })}
                        </ThemedText>
                        <ThemedText
                            style={[styles.cardHelp, { fontFamily: fontFamilyFor("regular", locale) }]}
                        >
                            {t({
                                ar: "الصق رابط iCal من إير بي إن بي أو جاذر. تُعاد المزامنة تلقائياً كل ساعة.",
                                en: "Paste an iCal link from Airbnb or Gathern. Feeds re-sync automatically every hour.",
                            })}
                        </ThemedText>

                        {feeds.length > 0 ? (
                            <View style={styles.feedList}>
                                {feeds.map((f) => (
                                    <FeedRow
                                        key={f.id}
                                        feed={f}
                                        busy={busyFeedId === f.id}
                                        onRemove={() => removeFeed(f)}
                                    />
                                ))}
                            </View>
                        ) : null}

                        {feeds.length > 0 ? (
                            <PressableScale
                                scaleTo={0.98}
                                haptic="select"
                                onPress={() => void syncNow()}
                                disabled={syncing}
                                style={styles.syncBtn}
                            >
                                {syncing ? (
                                    <ActivityIndicator size="small" color={Colors.light.text} />
                                ) : (
                                    <ThemedText
                                        style={[styles.syncText, { fontFamily: fontFamilyFor("bold", locale) }]}
                                    >
                                        {t({ ar: "مزامنة الآن", en: "Sync now" })}
                                    </ThemedText>
                                )}
                            </PressableScale>
                        ) : null}

                        {/* Add another — a + trigger that opens the paste form. */}
                        {atCap ? (
                            <ThemedText
                                style={[styles.capHint, { fontFamily: fontFamilyFor("medium", locale) }]}
                            >
                                {t({
                                    ar: "الحد الأقصى ٥ تقاويم لكل عقار.",
                                    en: "Max 5 calendars per place.",
                                })}
                            </ThemedText>
                        ) : addOpen ? (
                            <View style={styles.addForm}>
                                <TextInput
                                    value={name}
                                    onChangeText={(v) => {
                                        setName(v);
                                        if (addError) setAddError(null);
                                    }}
                                    placeholder="Airbnb / Gathern"
                                    placeholderTextColor="#9CA3AF"
                                    maxLength={100}
                                    textAlign={locale === "ar" ? "right" : "left"}
                                    style={[styles.input, { fontFamily: fontFamilyFor("medium", locale) }]}
                                />
                                <TextInput
                                    value={url}
                                    onChangeText={(v) => {
                                        setUrl(v);
                                        if (addError) setAddError(null);
                                    }}
                                    placeholder="https://…/calendar.ics"
                                    placeholderTextColor="#9CA3AF"
                                    autoCapitalize="none"
                                    autoCorrect={false}
                                    keyboardType="url"
                                    maxLength={2048}
                                    textAlign={locale === "ar" ? "right" : "left"}
                                    style={[styles.input, { fontFamily: fontFamilyFor("medium", locale) }]}
                                />

                                {addError ? (
                                    <ThemedText
                                        style={[styles.addErr, { fontFamily: fontFamilyFor("medium", locale) }]}
                                    >
                                        {addError}
                                    </ThemedText>
                                ) : null}

                                <View style={styles.addActions}>
                                    <PressableScale
                                        scaleTo={0.97}
                                        haptic="back"
                                        onPress={cancelAdd}
                                        disabled={adding}
                                        style={styles.cancelBtn}
                                    >
                                        <ThemedText
                                            style={[styles.cancelText, { fontFamily: fontFamilyFor("bold", locale) }]}
                                        >
                                            {t({ ar: "إلغاء", en: "Cancel" })}
                                        </ThemedText>
                                    </PressableScale>
                                    <PressableScale
                                        scaleTo={0.97}
                                        haptic="forward"
                                        onPress={() => void addFeed()}
                                        disabled={adding}
                                        style={[styles.saveBtn, adding && styles.addBtnBusy]}
                                    >
                                        {adding ? (
                                            <ActivityIndicator size="small" color="#FFFFFF" />
                                        ) : (
                                            <ThemedText
                                                style={[styles.saveText, { fontFamily: fontFamilyFor("bold", locale) }]}
                                            >
                                                {t({ ar: "حفظ", en: "Save" })}
                                            </ThemedText>
                                        )}
                                    </PressableScale>
                                </View>
                            </View>
                        ) : (
                            <PressableScale
                                scaleTo={0.98}
                                haptic="select"
                                onPress={() => setAddOpen(true)}
                                style={styles.addTrigger}
                            >
                                <PlusIcon size={18} color={Colors.light.coral} />
                                <ThemedText
                                    style={[styles.addTriggerText, { fontFamily: fontFamilyFor("bold", locale) }]}
                                >
                                    {feeds.length > 0
                                        ? t({ ar: "ربط تقويم آخر", en: "Connect another calendar" })
                                        : t({ ar: "ربط تقويم", en: "Connect a calendar" })}
                                </ThemedText>
                            </PressableScale>
                        )}
                    </View>

                    <ThemedText
                        style={[styles.footHelp, { fontFamily: fontFamilyFor("regular", locale) }]}
                    >
                        {t({
                            ar: "أين تجد الرابط؟ إير بي إن بي: التقويم ← إعدادات التوفّر ← ربط التقاويم. جاذر: إعدادات تقويم الوحدة ← تصدير iCal.",
                            en: "Where to find your link — Airbnb: Calendar → Availability settings → Connect calendars. Gathern: unit calendar settings → iCal export.",
                        })}
                    </ThemedText>
                </ScrollView>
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
    headerTitle: {
        flex: 1,
        textAlign: "center",
        fontSize: 16,
        lineHeight: 21,
        color: Colors.light.text,
    },
    spacer: { width: 40, height: 40 },

    chipsBar: { flexGrow: 0, maxHeight: 62 },
    chipsRow: {
        paddingHorizontal: Spacing[5],
        paddingVertical: Spacing[3],
        gap: Spacing[2],
        alignItems: "center",
    },
    chip: {
        flexDirection: "row",
        alignItems: "center",
        gap: Spacing[2],
        height: 40,
        paddingStart: Spacing[2],
        paddingEnd: Spacing[3] + 2,
        borderRadius: 999,
        borderCurve: "continuous",
        borderWidth: 1,
        borderColor: "#E5E5E5",
        backgroundColor: "#FFFFFF",
        maxWidth: 220,
    },
    chipActive: { backgroundColor: "#000000", borderColor: "#000000" },
    chipImg: {
        width: 26,
        height: 26,
        borderRadius: 8,
        borderCurve: "continuous",
        backgroundColor: "#F3F4F6",
    },
    chipText: { flexShrink: 1, fontSize: 13, lineHeight: 18, color: "#4B5563" },
    chipTextActive: { flexShrink: 1, fontSize: 13, lineHeight: 18, color: "#FFFFFF" },

    center: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: Spacing[8] },
    hint: { fontSize: 14, lineHeight: 21, color: Colors.light.textMuted, textAlign: "center" },

    scroll: {
        paddingHorizontal: Spacing[5],
        paddingTop: Spacing[4],
        gap: Spacing[4],
    },

    card: {
        backgroundColor: "#FFFFFF",
        borderRadius: 20,
        borderCurve: "continuous",
        borderWidth: 1,
        borderColor: "#F0F0F0",
        padding: Spacing[4],
        gap: Spacing[3],
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.05,
        shadowRadius: 16,
        elevation: 2,
    },
    cardTitle: { fontSize: 16, lineHeight: 22, color: Colors.light.text },
    cardHelp: { fontSize: 13, lineHeight: 19, color: TEXT_SECONDARY },

    urlBox: {
        borderRadius: 12,
        borderCurve: "continuous",
        borderWidth: 1,
        borderColor: "#EAEAEA",
        backgroundColor: "#FAFAFA",
        paddingHorizontal: Spacing[3],
        paddingVertical: Spacing[3],
    },
    urlText: { fontSize: 13, lineHeight: 18, color: Colors.light.text },

    exportBtns: { flexDirection: "row", gap: Spacing[2] },
    copyBtn: {
        flex: 1,
        height: 46,
        borderRadius: 14,
        borderCurve: "continuous",
        backgroundColor: "#000000",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: Spacing[2],
    },
    copyBtnDone: { backgroundColor: "#15803D" },
    copyText: { fontSize: 14, lineHeight: 19, color: "#FFFFFF" },
    shareBtn: {
        width: 46,
        height: 46,
        borderRadius: 14,
        borderCurve: "continuous",
        borderWidth: 1.5,
        borderColor: "#E5E5E5",
        alignItems: "center",
        justifyContent: "center",
    },
    regenBtn: { alignSelf: "center", paddingVertical: Spacing[1] },
    regenText: { fontSize: 13, lineHeight: 18, color: Colors.light.coral },

    feedList: { gap: Spacing[2] },
    feedRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: Spacing[3],
        borderRadius: 14,
        borderCurve: "continuous",
        borderWidth: 1,
        borderColor: "#F0F0F0",
        backgroundColor: "#FCFCFC",
        padding: Spacing[3],
    },
    feedMain: { flex: 1, gap: 3 },
    feedTitleRow: { flexDirection: "row", alignItems: "center", gap: Spacing[2] },
    feedName: { flexShrink: 1, fontSize: 14, lineHeight: 19, color: Colors.light.text },
    badge: {
        paddingHorizontal: Spacing[2],
        paddingVertical: 2,
        borderRadius: 999,
    },
    badgeText: { fontSize: 10, lineHeight: 14 },
    feedUrl: { fontSize: 12, lineHeight: 16, color: "#9CA3AF" },
    feedMeta: { fontSize: 11, lineHeight: 15, color: TEXT_SECONDARY },
    feedError: { fontSize: 12, lineHeight: 16, color: "#B42318" },
    feedRemove: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: "#FEECEC",
        alignItems: "center",
        justifyContent: "center",
    },

    syncBtn: {
        height: 46,
        borderRadius: 14,
        borderCurve: "continuous",
        borderWidth: 1.5,
        borderColor: "#E5E5E5",
        alignItems: "center",
        justifyContent: "center",
    },
    syncText: { fontSize: 14, lineHeight: 19, color: Colors.light.text },

    addTrigger: {
        height: 48,
        borderRadius: 14,
        borderCurve: "continuous",
        borderWidth: 1.5,
        borderStyle: "dashed",
        borderColor: Colors.light.coral,
        backgroundColor: "#FFF6F4",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: Spacing[2],
    },
    addTriggerText: { fontSize: 14, lineHeight: 19, color: Colors.light.coral },

    addForm: { gap: Spacing[2], marginTop: Spacing[1] },
    input: {
        minHeight: 46,
        paddingHorizontal: Spacing[3],
        paddingVertical: Spacing[2],
        borderRadius: 12,
        borderCurve: "continuous",
        borderWidth: 1,
        borderColor: "#E8E8E8",
        backgroundColor: "#FAFAFA",
        fontSize: 14,
        color: Colors.light.text,
    },
    addErr: { fontSize: 12, lineHeight: 17, color: "#DC2626" },
    capHint: {
        fontSize: 12,
        lineHeight: 17,
        color: TEXT_SECONDARY,
        textAlign: "center",
        paddingVertical: Spacing[2],
    },
    addActions: { flexDirection: "row", gap: Spacing[2] },
    addBtnBusy: { opacity: 0.7 },
    cancelBtn: {
        height: 48,
        paddingHorizontal: Spacing[5],
        borderRadius: 14,
        borderCurve: "continuous",
        borderWidth: 1.5,
        borderColor: "#E5E5E5",
        alignItems: "center",
        justifyContent: "center",
    },
    cancelText: { fontSize: 14, lineHeight: 19, color: Colors.light.text },
    saveBtn: {
        flex: 1,
        height: 48,
        borderRadius: 14,
        borderCurve: "continuous",
        backgroundColor: Colors.light.coral,
        alignItems: "center",
        justifyContent: "center",
    },
    saveText: { fontSize: 14, lineHeight: 19, color: "#FFFFFF" },

    footHelp: {
        fontSize: 12,
        lineHeight: 18,
        color: "#9CA3AF",
        paddingHorizontal: Spacing[2],
    },
});
