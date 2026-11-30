import { Image } from "expo-image";
import { Stack, useFocusEffect, useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  BackHandler,
  Platform,
  ScrollView,
  StyleSheet,
  View,
    type ScrollViewInstance
} from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  FadeOutDown,
  FadeOutUp,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DateCalendar } from "@/components/date-calendar";
import { EntranceItem } from "@/components/entrance-item";
import { OccasionBuilding } from "@/components/occasion-building";
import { OccasionDeposit } from "@/components/occasion-deposit";
import { OccasionPreview } from "@/components/occasion-preview";
import { PressableScale } from "@/components/pressable-scale";
import { Spinner } from "@/components/spinner";
import { ThemedText } from "@/components/themed-text";
import { TopGlow } from "@/components/top-glow";
import { IconSymbol } from "@/components/ui/icon-symbol";
import {
  GUEST_RANGES,
  HOME_OCCASION_TYPES,
  OCCASION_DEPOSIT_SAR,
  OCCASION_ITEMS,
  OCCASION_THEMES,
  occasionItemPrice,
  type OccasionItemKey,
  type OccasionTheme,
} from "@/constants/occasions";
import { Colors, Spacing, fontFamilyFor } from "@/constants/theme";
import { useAuthState } from "@/data/auth-state";
import {
  prependOccasionRequest,
  updateOccasionRequest,
} from "@/data/occasion-requests-cache";
import { analytics, AnalyticsEvent } from "@/lib/analytics";
import {
  ApiError,
  createOccasionRequest,
  getOccasionPaymentStatus,
  payOccasionDeposit,
  type ApiOccasionRequest,
} from "@/lib/api";
import { dateKey } from "@/lib/date-key";
import { formatBookingDate } from "@/lib/format";
import { useLocale, useT } from "@/lib/i18n";

const CORAL = Colors.light.coral;
const SPRING = { damping: 16, stiffness: 140, mass: 0.9 };

type Step = "theme" | "venue" | "guests" | "date";
const STEPS: Step[] = ["theme", "venue", "guests", "date"];
type Venue = "have" | "help";
type L = { ar: string; en: string };

const COPY: Record<Step, { title: L; subtitle: L }> = {
  theme: {
    title: { ar: "ثيم ألوان المناسبة 🎨", en: "Event colour theme 🎨" },
    subtitle: {
      ar: "اختر اللون اللي تبيه لكل تفاصيل مناسبتك: الطاولة، البالونات، الستاند والإضاءة.",
      en: "Pick the colour for every detail of your event: the table, balloons, photo stand and lighting.",
    },
  },
  venue: {
    title: { ar: "وين بتكون المناسبة؟ 📍", en: "Where will it be? 📍" },
    subtitle: {
      ar: "عندك مكان جاهز، ولا تبينا نساعدك نلقى المكان المناسب؟",
      en: "Do you already have a place, or would you like us to help you find one?",
    },
  },
  guests: {
    title: {
      ar: "كم عدد الضيوف المتوقع؟ 👥",
      en: "How many guests are you expecting? 👥",
    },
    subtitle: {
      ar: "عدد تقريبي يكفي، نقدر نعدّله بعدين.",
      en: "A rough number is fine, we can adjust it later.",
    },
  },
  date: {
    title: { ar: "متى موعد المناسبة؟ 📅", en: "When is the occasion? 📅" },
    subtitle: {
      ar: "اختر اليوم، ونرتب كل شي على هالأساس.",
      en: "Pick the day and we'll plan everything around it.",
    },
  },
};

// Occasion planning flow, opened from a home occasion card:
// colour theme → place → guests → date → send request.
export default function OccasionPlanScreen() {
  const router = useRouter();
  const t = useT();
  const { locale, isRTL } = useLocale();
  const insets = useSafeAreaInsets();
  const { isAuthed } = useAuthState();
  const { type } = useLocalSearchParams<{ type?: string }>();
  const occasion = HOME_OCCASION_TYPES.find((o) => o.key === type);

  const [stepIndex, setStepIndex] = useState(0);
  const step = STEPS[stepIndex];
  const isLast = stepIndex === STEPS.length - 1;

  const [theme, setTheme] = useState<string | null>(null);
  const [venue, setVenue] = useState<Venue | null>(null);
  const [guestsRange, setGuestsRange] = useState<string | null>(null);
  const [date, setDate] = useState<Date | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  // After the last question: "building" sequence → "result" item list →
  // "deposit" (refundable عربون) page.
  const [phase, setPhase] = useState<
    "steps" | "building" | "result" | "deposit"
  >("steps");
  const [items, setItems] = useState<OccasionItemKey[]>(() =>
    OCCASION_ITEMS.map((i) => i.key),
  );
  const toggleItem = (key: OccasionItemKey) =>
    setItems((cur) =>
      cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key],
    );
  const estimate = OCCASION_ITEMS.filter((i) => items.includes(i.key)).reduce(
    (acc, i) => {
      const p = occasionItemPrice(i, guestsRange);
      return { min: acc.min + p.min, max: acc.max + p.max };
    },
    { min: 0, max: 0 },
  );
  // Resume the submit after the login modal returns us here signed in.
  const pendingSubmit = useRef(false);
  const scrollRef = useRef<ScrollViewInstance>(null);

  const canNext =
    step === "theme"
      ? !!theme
      : step === "venue"
        ? !!venue
        : step === "guests"
          ? !!guestsRange
          : !!date;

  const rtlText = {
    textAlign: "left" as const,
    writingDirection: isRTL ? ("rtl" as const) : ("ltr" as const),
  };

  // Hero: the tapped occasion springs into place as the screen fades in.
  const heroScale = useSharedValue(0.7);
  const heroY = useSharedValue(24);
  const heroOpacity = useSharedValue(0);
  useEffect(() => {
    heroOpacity.value = withTiming(1, {
      duration: 260,
      easing: Easing.out(Easing.quad),
    });
    heroScale.value = withSpring(1, SPRING);
    heroY.value = withSpring(0, SPRING);
    analytics.capture(AnalyticsEvent.occasionStart);
  }, [heroOpacity, heroScale, heroY]);
  const heroStyle = useAnimatedStyle(() => ({
    opacity: heroOpacity.value,
    transform: [{ translateY: heroY.value }, { scale: heroScale.value }],
  }));

  // CTA lifts to full strength once the current step is answered.
  const ctaOn = useSharedValue(0);
  useEffect(() => {
    ctaOn.value = withDelay(
      40,
      withSpring(canNext ? 1 : 0, { damping: 15, stiffness: 220 }),
    );
  }, [canNext, ctaOn]);
  const ctaStyle = useAnimatedStyle(() => ({
    opacity: 0.35 + 0.65 * ctaOn.value,
    transform: [{ scale: 0.97 + 0.03 * ctaOn.value }],
  }));

  const goTo = (i: number) => {
    setStepIndex(i);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  const goBack = () => {
    if (submitting) return;
    if (stepIndex > 0) goTo(stepIndex - 1);
    else router.back();
  };

  // The request is created once; later taps (e.g. after backing out of the
  // payment page or a provider hiccup) only ask for a fresh payment page.
  const createdId = useRef<string | null>(null);
  // Set while the payment page is open, so coming back re-checks the deposit.
  const returningFromPay = useRef(false);

  // Back from the payment page (✕, Moyasar's back, or after the paid screen):
  // trust the server, not the route we came back on.
  useFocusEffect(
    useCallback(() => {
      const reqId = createdId.current;
      if (!returningFromPay.current || !reqId) return;
      returningFromPay.current = false;
      let active = true;
      getOccasionPaymentStatus(reqId)
        .then((req) => {
          if (!active) return;
          updateOccasionRequest(req);
          if (req.payment_status === "deposit_paid" || req.payment_status === "fully_paid") {
            setSubmitError(null);
            setDone(true);
          } else {
            setSubmitError(
              t({
                ar: "ما اكتمل الدفع. طلبك محفوظ — اضغط دفع العربون للمحاولة مرة ثانية، أو ادفعه لاحقاً من طلباتي.",
                en: "Payment wasn't completed. Your request is saved — tap Pay deposit to try again, or pay later from My orders.",
              }),
            );
          }
        })
        .catch(() => {});
      return () => {
        active = false;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  const submit = async () => {
    if (submitting || !date) return;
    setSubmitError(null);
    setSubmitting(true);
    const range = GUEST_RANGES.find((r) => r.key === guestsRange);
    const eventDate = dateKey(date);
    try {
      let req: ApiOccasionRequest;
      if (createdId.current) {
        req = await payOccasionDeposit(createdId.current);
      } else {
        req = await createOccasionRequest({
          occasion_type: type ?? "other",
          needs: [],
          guests: range?.min ?? 1,
          venue_status: venue,
          color_theme: theme,
          event_date: eventDate,
          items,
          estimate_min: estimate.min,
          estimate_max: estimate.max,
        });
        createdId.current = req.id;
        prependOccasionRequest(req);
        analytics.capture(AnalyticsEvent.occasionSubmit, {
          occasion_type: type,
          color_theme: theme,
          guests: range?.min,
          guests_range: guestsRange,
          venue_status: venue,
          event_date: eventDate,
          items: items.join(","),
        });
        // Provider was unreachable at create time: ask for a page now.
        if (req.payment_status === "awaiting_deposit" && !req.payment_url) {
          req = await payOccasionDeposit(req.id);
        }
      }
      updateOccasionRequest(req);

      if (req.payment_status === "deposit_paid" || req.payment_status === "fully_paid") {
        setDone(true);
      } else if (req.payment_url) {
        returningFromPay.current = true;
        router.push({
          pathname: "/occasion-pay",
          params: { id: req.id, paymentUrl: req.payment_url },
        });
      } else {
        setSubmitError(payRetryMessage());
      }
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        pendingSubmit.current = true;
        router.push({
          pathname: "/login",
          params: { reason: "occasion" },
        });
      } else if (e instanceof ApiError && e.status === 502) {
        setSubmitError(payRetryMessage());
      } else if (e instanceof ApiError) {
        const errs = (
          e.payload as { errors?: Record<string, string[]> } | undefined
        )?.errors;
        const first = errs ? Object.values(errs)[0] : undefined;
        setSubmitError(
          (Array.isArray(first) ? first[0] : undefined) ||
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

  const payRetryMessage = () =>
    t({
      ar: "تعذّر فتح صفحة الدفع حالياً، حاول مرة ثانية.",
      en: "Couldn't open the payment page right now, please try again.",
    });

  const goNext = () => {
    if (!canNext || submitting) return;
    if (!isLast) {
      goTo(stepIndex + 1);
      return;
    }
    setPhase("building");
  };

  const send = () => {
    if (submitting) return;
    if (!isAuthed) {
      pendingSubmit.current = true;
      router.push({ pathname: "/login", params: { reason: "occasion" } });
      return;
    }
    void submit();
  };

  useEffect(() => {
    if (isAuthed && pendingSubmit.current) {
      pendingSubmit.current = false;
      void submit();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthed]);

  // Android hardware back walks the steps instead of closing outright.
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (done) return false;
      if (phase === "building") return true;
      if (phase === "result") {
        setPhase("steps");
        return true;
      }
      if (phase === "deposit") {
        if (!submitting) setPhase("result");
        return true;
      }
      goBack();
      return true;
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepIndex, done, submitting, phase]);

  const themeObj = OCCASION_THEMES.find((x) => x.key === theme);
  // Theme colour for glows; white's own white would be invisible.
  const accent =
    themeObj?.key === "white"
      ? themeObj.colors[3]
      : (themeObj?.colors[0] ?? CORAL);

  const ctaBarHeight = 54 + Spacing[4] * 2 + insets.bottom;
  const font = (w: "bold" | "medium" | "regular") => fontFamilyFor(w, locale);

  if (!done && phase === "result") {
    return (
      <>
        <Stack.Screen options={{ headerShown: false, gestureEnabled: false }} />
        <OccasionPreview
          theme={themeObj}
          accent={accent}
          guestsRange={guestsRange}
          selected={items}
          onToggle={toggleItem}
          onBack={() => setPhase("steps")}
          onNext={() => setPhase("deposit")}
        />
      </>
    );
  }

  if (!done && phase === "deposit") {
    const range = GUEST_RANGES.find((r) => r.key === guestsRange);
    const chosen = OCCASION_ITEMS.filter((i) => items.includes(i.key));
    return (
      <>
        <Stack.Screen options={{ headerShown: false, gestureEnabled: false }} />
        <OccasionDeposit
          accent={accent}
          amount={OCCASION_DEPOSIT_SAR}
          estimate={estimate}
          submitting={submitting}
          error={submitError}
          rows={[
            {
              label: { ar: "المناسبة", en: "Occasion" },
              value: occasion ? t(occasion) : "—",
            },
            {
              label: { ar: "التاريخ", en: "Date" },
              value: date ? formatBookingDate(dateKey(date), locale) : "—",
            },
            {
              label: { ar: "عدد الضيوف", en: "Guests" },
              value: range?.label ?? "—",
            },
            {
              label: { ar: "ثيم الألوان", en: "Colour theme" },
              value: themeObj ? t(themeObj) : "—",
            },
            {
              label: { ar: "مقترحات المناسبة", en: "Occasion suggestions" },
              value: chosen.map((i) => t(i)).join("، "),
            },
          ]}
          onBack={() => setPhase("result")}
          onPay={send}
        />
      </>
    );
  }

  if (done) {
    return (
      <DoneView
        image={occasion?.image}
        locale={locale}
        t={t}
        onOrders={() => router.dismissTo("/(occasions)/orders" as Href)}
        onHome={() => router.dismissTo("/(occasions)/home" as Href)}
      />
    );
  }

  // Building runs inside the form: question content animates out, then the
  // stage loader takes its place.
  const building = phase === "building";

  return (
    <View style={styles.container}>
      <Stack.Screen
        options={{
          headerShown: false,
          gestureEnabled: stepIndex === 0 && !building,
        }}
      />
      <TopGlow />

      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scroll,
          {
            paddingTop: insets.top + Spacing[2],
            paddingBottom: ctaBarHeight + Spacing[6],
          },
        ]}
      >
        <View style={styles.topRow}>
          {building ? (
            <View style={styles.backBtn} />
          ) : (
            <Animated.View exiting={FadeOut.duration(200)}>
              <PressableScale
                onPress={goBack}
                scaleTo={0.88}
                haptic="back"
                style={styles.backBtn}
              >
                <IconSymbol
                  name={isRTL ? "chevron.right" : "chevron.left"}
                  size={20}
                  color={Colors.light.text}
                />
              </PressableScale>
            </Animated.View>
          )}
          <View style={styles.progress}>
            {STEPS.map((s, i) => (
              <ProgressSegment key={s} on={building || i <= stepIndex} />
            ))}
          </View>
        </View>

        {occasion && !building ? (
          <Animated.View exiting={FadeOutUp.duration(280)}>
            <Animated.View style={[styles.hero, heroStyle]}>
              <Image
                source={occasion.image}
                style={styles.heroImage}
                contentFit="contain"
              />
            </Animated.View>
          </Animated.View>
        ) : null}

        {/* Keyed by step: each step's content fades + cascades in.
                    Only the last step animates out (into the build loader). */}
        {!building ? (
          <Animated.View
            key={step}
            entering={FadeIn.duration(220)}
            exiting={isLast ? FadeOutDown.duration(300) : undefined}
            style={styles.stepBody}
          >
            <EntranceItem delay={40}>
              <ThemedText
                style={[styles.title, rtlText, { fontFamily: font("bold") }]}
              >
                {t(COPY[step].title)}
              </ThemedText>
              <ThemedText
                style={[
                  styles.subtitle,
                  rtlText,
                  { fontFamily: font("regular") },
                ]}
              >
                {t(COPY[step].subtitle)}
              </ThemedText>
            </EntranceItem>

            {step === "theme" ? (
              <View style={styles.grid}>
                {OCCASION_THEMES.map((th, i) => (
                  <EntranceItem
                    key={th.key}
                    delay={100 + i * 45}
                    style={styles.cell}
                  >
                    <ThemeCard
                      theme={th}
                      label={locale === "ar" ? th.ar : th.en}
                      labelFont={font(theme === th.key ? "bold" : "medium")}
                      selected={theme === th.key}
                      onPress={() => setTheme(th.key)}
                    />
                  </EntranceItem>
                ))}
              </View>
            ) : null}

            {step === "venue" ? (
              <View style={styles.list}>
                <EntranceItem delay={100}>
                  <VenueCard
                    emoji="🏡"
                    title={t({
                      ar: "عندي مكان",
                      en: "I have a place",
                    })}
                    body={t({
                      ar: "المكان جاهز، وتبينا نجهّز المناسبة فيه.",
                      en: "The place is ready, we'll set up the occasion there.",
                    })}
                    font={font}
                    rtlText={rtlText}
                    selected={venue === "have"}
                    onPress={() => setVenue("have")}
                  />
                </EntranceItem>
                <EntranceItem delay={150}>
                  <VenueCard
                    emoji="🔍"
                    title={t({
                      ar: "ساعدوني ألقى مكان",
                      en: "Help me find a place",
                    })}
                    body={t({
                      ar: "نقترح عليك أماكن تناسب مناسبتك وعدد ضيوفك.",
                      en: "We'll suggest places that suit your occasion and guest count.",
                    })}
                    font={font}
                    rtlText={rtlText}
                    selected={venue === "help"}
                    onPress={() => setVenue("help")}
                  />
                </EntranceItem>
              </View>
            ) : null}

            {step === "guests" ? (
              <View style={styles.grid}>
                {GUEST_RANGES.map((r, i) => {
                  const selected = guestsRange === r.key;
                  return (
                    <EntranceItem
                      key={r.key}
                      delay={100 + i * 40}
                      style={styles.cell}
                    >
                      <SelectCard
                        selected={selected}
                        onPress={() => setGuestsRange(r.key)}
                        style={styles.guestCard}
                      >
                        <ThemedText
                          style={[
                            styles.guestNum,
                            { fontFamily: font("bold") },
                            selected && { color: CORAL },
                          ]}
                        >
                          {r.label}
                        </ThemedText>
                        <ThemedText
                          style={[
                            styles.guestUnit,
                            { fontFamily: font("medium") },
                          ]}
                        >
                          {t({ ar: "ضيف", en: "guests" })}
                        </ThemedText>
                      </SelectCard>
                    </EntranceItem>
                  );
                })}
              </View>
            ) : null}

            {step === "date" ? (
              <EntranceItem delay={100}>
                <View style={styles.calendarCard}>
                  <DateCalendar value={date} onChange={setDate} />
                </View>
                {date ? (
                  <ThemedText
                    style={[styles.dateSummary, { fontFamily: font("medium") }]}
                  >
                    {date.toLocaleDateString(
                      locale === "ar" ? "ar-SA-u-ca-gregory-nu-latn" : "en-US",
                      {
                        weekday: "long",
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      },
                    )}
                  </ThemedText>
                ) : null}
              </EntranceItem>
            ) : null}

            {submitError ? (
              <ThemedText
                style={[styles.error, rtlText, { fontFamily: font("medium") }]}
              >
                {submitError}
              </ThemedText>
            ) : null}
          </Animated.View>
        ) : null}
      </ScrollView>

      {building ? (
        <View
          style={[
            styles.buildLayer,
            {
              paddingTop: insets.top + Spacing[2] + 40 + Spacing[5],
              paddingBottom: insets.bottom + Spacing[6],
            },
          ]}
        >
          <OccasionBuilding
            startDelay={320}
            accent={themeObj?.key === "white" ? "#B5A48A" : accent}
            onDone={() => setPhase("result")}
          />
        </View>
      ) : null}

      {!building ? (
        <Animated.View
          exiting={FadeOutDown.duration(260)}
          style={[styles.ctaBar, { paddingBottom: insets.bottom + Spacing[4] }]}
        >
          <Animated.View style={ctaStyle}>
            <PressableScale
              onPress={goNext}
              disabled={!canNext || submitting}
              scaleTo={0.97}
              haptic="forward"
              style={styles.cta}
            >
              {submitting ? (
                <Spinner
                  size={20}
                  color="#FFFFFF"
                  trackColor="rgba(255,255,255,0.25)"
                />
              ) : (
                <ThemedText
                  style={[styles.ctaText, { fontFamily: font("bold") }]}
                >
                  {t({ ar: "التالي", en: "Next" })}
                </ThemedText>
              )}
            </PressableScale>
          </Animated.View>
        </Animated.View>
      ) : null}
    </View>
  );
}

function ProgressSegment({ on }: { on: boolean }) {
  const v = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    v.value = withTiming(on ? 1 : 0, {
      duration: 320,
      easing: Easing.out(Easing.cubic),
    });
  }, [on, v]);
  const fill = useAnimatedStyle(() => ({ width: `${v.value * 100}%` }));
  return (
    <View style={styles.segment}>
      <Animated.View style={[styles.segmentFill, fill]} />
    </View>
  );
}

function SelectCard({
  selected,
  onPress,
  style,
  children,
}: {
  selected: boolean;
  onPress: () => void;
  style?: object;
  children: ReactNode;
}) {
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.95}
      haptic="select"
      style={[styles.card, style, selected && styles.cardOn]}
    >
      {children}
      {selected ? (
        <View style={styles.check}>
          <IconSymbol name="checkmark" size={11} color="#FFFFFF" />
        </View>
      ) : null}
    </PressableScale>
  );
}

function ThemeCard({
  theme,
  label,
  labelFont,
  selected,
  onPress,
}: {
  theme: OccasionTheme;
  label: string;
  labelFont: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <SelectCard selected={selected} onPress={onPress} style={styles.themeCard}>
      <View style={styles.swatches}>
        {theme.colors.map((c, i) => (
          <View
            key={c + i}
            style={[
              styles.swatch,
              i > 0 && styles.swatchOverlap,
              { backgroundColor: c, zIndex: theme.colors.length - i },
            ]}
          />
        ))}
      </View>
      <ThemedText
        numberOfLines={1}
        style={[styles.cardLabel, { fontFamily: labelFont }]}
      >
        {label}
      </ThemedText>
    </SelectCard>
  );
}

function VenueCard({
  emoji,
  title,
  body,
  font,
  rtlText,
  selected,
  onPress,
}: {
  emoji: string;
  title: string;
  body: string;
  font: (w: "bold" | "medium" | "regular") => string;
  rtlText: object;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <SelectCard selected={selected} onPress={onPress} style={styles.venueCard}>
      <View style={[styles.venueIcon, selected && styles.venueIconOn]}>
        <ThemedText style={styles.venueEmoji}>{emoji}</ThemedText>
      </View>
      <View style={styles.venueText}>
        <ThemedText
          style={[styles.venueTitle, rtlText, { fontFamily: font("bold") }]}
        >
          {title}
        </ThemedText>
        <ThemedText
          style={[styles.venueBody, rtlText, { fontFamily: font("regular") }]}
        >
          {body}
        </ThemedText>
      </View>
    </SelectCard>
  );
}

function DoneView({
  image,
  locale,
  t,
  onOrders,
  onHome,
}: {
  image?: number;
  locale: string;
  t: (l: L) => string;
  onOrders: () => void;
  onHome: () => void;
}) {
  const insets = useSafeAreaInsets();
  const font = (w: "bold" | "medium" | "regular") =>
    fontFamilyFor(w, locale as "ar" | "en");
  return (
    <View style={styles.container}>
      <Stack.Screen options={{ headerShown: false, gestureEnabled: false }} />
      <TopGlow height={480} />
      <View
        style={[
          styles.doneWrap,
          {
            paddingTop: insets.top + Spacing[8],
            paddingBottom: insets.bottom + Spacing[4],
          },
        ]}
      >
        <View style={styles.doneBody}>
          <EntranceItem delay={0} from={20}>
            {image ? (
              <Image
                source={image}
                style={styles.heroImage}
                contentFit="contain"
              />
            ) : (
              <ThemedText style={styles.doneEmoji}>🎉</ThemedText>
            )}
          </EntranceItem>
          <EntranceItem delay={120}>
            <ThemedText
              style={[styles.doneTitle, { fontFamily: font("bold") }]}
            >
              {t({
                ar: "وصلنا طلبك! 🎉",
                en: "We've got your request! 🎉",
              })}
            </ThemedText>
            <ThemedText
              style={[styles.doneText, { fontFamily: font("regular") }]}
            >
              {t({
                ar: "فريقنا بيتواصل معك قريب بأفكار ونبدأ نخطط لمناسبتك سوا. تقدر تتابع طلبك من صفحة طلباتي.",
                en: "Our team will reach out soon with ideas so we can plan your occasion together. Follow your request in My orders.",
              })}
            </ThemedText>
          </EntranceItem>
        </View>
        <EntranceItem delay={220} style={styles.doneActions}>
          <PressableScale
            onPress={onOrders}
            scaleTo={0.97}
            haptic="forward"
            style={styles.cta}
          >
            <ThemedText style={[styles.ctaText, { fontFamily: font("bold") }]}>
              {t({ ar: "عرض طلباتي", en: "View my orders" })}
            </ThemedText>
          </PressableScale>
          <PressableScale
            onPress={onHome}
            scaleTo={0.97}
            haptic="back"
            style={styles.ghostBtn}
          >
            <ThemedText
              style={[styles.ghostText, { fontFamily: font("bold") }]}
            >
              {t({ ar: "الرئيسية", en: "Home" })}
            </ThemedText>
          </PressableScale>
        </EntranceItem>
      </View>
    </View>
  );
}

const cardShadow = Platform.select({
  ios: {
    shadowColor: "#7A3A33",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
  },
  android: { elevation: 5 },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFFFFF" },
  scroll: { paddingHorizontal: Spacing[5], gap: Spacing[5] },

  topRow: { flexDirection: "row", alignItems: "center", gap: Spacing[4] },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255, 255, 255, 0.7)",
  },
  progress: { flex: 1, flexDirection: "row", gap: Spacing[2] },
  segment: {
    flex: 1,
    height: 5,
    borderRadius: 3,
    overflow: "hidden",
    backgroundColor: "rgba(0, 0, 0, 0.07)",
  },
  segmentFill: { height: "100%", borderRadius: 3, backgroundColor: CORAL },

  hero: { alignItems: "center", marginTop: -Spacing[2] },
  heroImage: { width: 200, height: 140 },

  stepBody: { gap: Spacing[5] },
  title: { fontSize: 21, lineHeight: 29, color: Colors.light.text },
  subtitle: {
    marginTop: Spacing[1] + 2,
    fontSize: 14,
    lineHeight: 21,
    color: "#6A6A6A",
  },

  grid: { flexDirection: "row", flexWrap: "wrap", gap: Spacing[4] },
  // flexGrow lets an odd last card span the full row.
  cell: { width: "46%", flexGrow: 1 },
  list: { gap: Spacing[4] },

  card: {
    borderRadius: 22,
    borderCurve: "continuous",
    borderWidth: 2,
    borderColor: "transparent",
    backgroundColor: "#FFFFFF",
    ...cardShadow,
  },
  cardOn: { borderColor: CORAL },
  check: {
    position: "absolute",
    top: Spacing[3],
    end: Spacing[3],
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: CORAL,
  },

  themeCard: {
    alignItems: "center",
    gap: Spacing[3],
    paddingVertical: Spacing[5],
    paddingHorizontal: Spacing[3],
  },
  swatches: { flexDirection: "row" },
  swatch: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 2.5,
    borderColor: "#FFFFFF",
    ...Platform.select({
      ios: {
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.12,
        shadowRadius: 4,
      },
      android: { elevation: 2 },
    }),
  },
  swatchOverlap: { marginStart: -12 },
  cardLabel: { fontSize: 15, lineHeight: 20, color: Colors.light.text },

  venueCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing[4],
    padding: Spacing[4],
    paddingEnd: Spacing[8],
  },
  venueIcon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFF3F1",
  },
  venueIconOn: { backgroundColor: "#FDE1DD" },
  venueEmoji: { fontSize: 26, lineHeight: 32 },
  venueText: { flex: 1, gap: 2 },
  venueTitle: { fontSize: 16, lineHeight: 22, color: Colors.light.text },
  venueBody: { fontSize: 13, lineHeight: 19, color: "#6A6A6A" },

  guestCard: {
    alignItems: "center",
    paddingVertical: Spacing[4],
    gap: 2,
  },
  guestNum: { fontSize: 20, lineHeight: 26, color: Colors.light.text },
  guestUnit: { fontSize: 13, lineHeight: 17, color: "#8A8A8A" },

  calendarCard: {
    borderRadius: 22,
    borderCurve: "continuous",
    backgroundColor: "#FFFFFF",
    padding: Spacing[4],
    ...cardShadow,
  },
  dateSummary: {
    marginTop: Spacing[4],
    textAlign: "center",
    fontSize: 15,
    lineHeight: 21,
    color: CORAL,
  },

  error: { fontSize: 13, lineHeight: 19, color: "#C62828" },
  buildLayer: {
    ...StyleSheet.absoluteFill,
    paddingHorizontal: Spacing[5],
  },

  ctaBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: Spacing[4],
    paddingHorizontal: Spacing[5],
    backgroundColor: "#FFFFFF",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#EEEEEE",
  },
  cta: {
    minHeight: 54,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    borderCurve: "continuous",
    backgroundColor: "#111111",
  },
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
    gap: Spacing[4],
  },
  doneEmoji: { fontSize: 64, lineHeight: 76, textAlign: "center" },
  doneTitle: {
    fontSize: 22,
    lineHeight: 30,
    color: Colors.light.text,
    textAlign: "center",
  },
  doneText: {
    marginTop: Spacing[2],
    fontSize: 15,
    lineHeight: 23,
    color: "#6A6A6A",
    textAlign: "center",
  },
  doneActions: { gap: Spacing[3] },
  ghostBtn: {
    minHeight: 50,
    alignItems: "center",
    justifyContent: "center",
  },
  ghostText: { fontSize: 15, lineHeight: 20, color: Colors.light.text },
});
