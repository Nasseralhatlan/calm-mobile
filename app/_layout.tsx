import { useFonts } from "expo-font";
import { DefaultTheme, Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { I18nManager } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import "react-native-reanimated";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AnimatedSplash } from "@/components/animated-splash";
import { OCCASIONS_APP_ENABLED } from "@/constants/features";
import { ModeBootstrap } from "@/components/mode-bootstrap";
import { AppModeProvider } from "@/data/app-mode";
import { AuthStateProvider, useAuthState } from "@/data/auth-state";
import { HomeDataProvider } from "@/data/home";
import { LikesProvider } from "@/data/likes";
import { LoginCountryProvider } from "@/data/login-country";
import { SelectedCityProvider } from "@/data/selected-city";
import { useBootstrap } from "@/hooks/use-bootstrap";
import { LocaleProvider, useLocale } from "@/lib/i18n";
import { SplashStatusProvider } from "@/lib/splash-status";

SplashScreen.preventAutoHideAsync();

// Pin the NATIVE canvas to LTR and keep it there. Layout direction is driven by a
// Yoga `direction` style from the user's stored locale (see lib/i18n + RootStack),
// not by native RTL — so switching is instant (no restart) and an Arabic *device*
// never flips the layout on its own. allowRTL(false) disables device-driven RTL.
I18nManager.allowRTL(false);
I18nManager.forceRTL(false);

export const unstable_settings = {
    anchor: OCCASIONS_APP_ENABLED ? "(occasions)" : "(tabs)",
};

// Renders the navigator with a reactive layout direction. Lives under
// LocaleProvider so it re-renders on language switch; `contentStyle.direction`
// flips every screen (including native modal/sheet presentations) instantly.
// On login, adopt the locale saved on the user's profile — once per session.
// The user's in-app choice still wins afterward (kept in sync at the toggle).
function LocaleAuthSync() {
    const { user } = useAuthState();
    const { locale, setLocale } = useLocale();
    const adopted = useRef(false);
    useEffect(() => {
        if (!user) {
            adopted.current = false;
            return;
        }
        if (adopted.current) return;
        adopted.current = true;
        if (user.locale && user.locale !== locale) {
            void setLocale(user.locale, { sync: false });
        }
    }, [user, locale, setLocale]);
    return null;
}

function RootStack({ children }: { children: ReactNode }) {
    const { isRTL } = useLocale();
    return (
        <Stack
            screenOptions={{
                contentStyle: {
                    backgroundColor: "#FEFEFE",
                    direction: isRTL ? "rtl" : "ltr",
                },
            }}
        >
            {children}
        </Stack>
    );
}

export default function RootLayout() {
    const [fontsLoaded] = useFonts({
        "Satoshi-Light": require("../assets/fonts/Satoshi-Light.ttf"),
        "Satoshi-Regular": require("../assets/fonts/Satoshi-Regular.ttf"),
        "Satoshi-Medium": require("../assets/fonts/Satoshi-Medium.ttf"),
        "Satoshi-Bold": require("../assets/fonts/Satoshi-Bold.ttf"),
        "Satoshi-Black": require("../assets/fonts/Satoshi-Black.ttf"),
        "thmanyahsans-Light": require("../assets/fonts/thmanyahsans-Light.otf"),
        "thmanyahsans-Regular": require("../assets/fonts/thmanyahsans-Regular.otf"),
        "thmanyahsans-Medium": require("../assets/fonts/thmanyahsans-Medium.otf"),
        "thmanyahsans-Bold": require("../assets/fonts/thmanyahsans-Bold.otf"),
        "thmanyahsans-Black": require("../assets/fonts/thmanyahsans-Black.otf"),
    });

    const { isReady: bootstrapReady, data: homeData, refresh: refreshHome } = useBootstrap();
    const appReady = fontsLoaded && bootstrapReady;
    const [splashGone, setSplashGone] = useState(false);

    return (
        <GestureHandlerRootView style={{ flex: 1 }}>
            <SafeAreaProvider>
                <LocaleProvider>
                    <HomeDataProvider value={homeData} refresh={refreshHome}>
                        <SelectedCityProvider>
                            <AuthStateProvider>
                                <AppModeProvider>
                                    <LoginCountryProvider>
                                        <LikesProvider>
                                            <SplashStatusProvider
                                                gone={splashGone}
                                            >
                                                <ThemeProvider
                                                    value={DefaultTheme}
                                                >
                                                    <RootStack>
                                                        <Stack.Screen
                                                            name="(tabs)"
                                                            options={{
                                                                headerShown: false,
                                                                animation:
                                                                    "fade",
                                                                animationDuration: 240,
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="(occasions)"
                                                            options={{
                                                                headerShown: false,
                                                                animation:
                                                                    "fade",
                                                                animationDuration: 240,
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="(host)"
                                                            options={{
                                                                headerShown: false,
                                                                animation:
                                                                    "fade",
                                                                animationDuration: 240,
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="mode-transition"
                                                            options={{
                                                                headerShown: false,
                                                                animation:
                                                                    "fade",
                                                                animationDuration: 240,
                                                                gestureEnabled: false,
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="listing/[id]/index"
                                                            options={{
                                                                headerShown: false,
                                                                animation:
                                                                    "slide_from_right",
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="booking/[id]/confirmation"
                                                            options={{
                                                                headerShown: false,
                                                                animation:
                                                                    "fade",
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="booking/[id]/dates"
                                                            options={{
                                                                presentation:
                                                                    "modal",
                                                                headerShown: false,
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="booking/[id]/after-payment"
                                                            options={{
                                                                headerShown: false,
                                                                animation:
                                                                    "fade",
                                                                gestureEnabled: false,
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="booking/[id]/pay"
                                                            options={{
                                                                headerShown: false,
                                                                presentation:
                                                                    "card",
                                                                animation:
                                                                    "slide_from_bottom",
                                                                gestureEnabled: false,
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="booking/[id]/summary"
                                                            options={{
                                                                headerShown: false,
                                                                presentation:
                                                                    "card",
                                                                animation:
                                                                    "slide_from_right",
                                                                gestureEnabled: false,
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="search"
                                                            options={{
                                                                presentation:
                                                                    "transparentModal",
                                                                animation:
                                                                    "none",
                                                                headerShown: false,
                                                                contentStyle: {
                                                                    backgroundColor:
                                                                        "transparent",
                                                                },
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="results"
                                                            options={{
                                                                headerShown: false,
                                                                animation:
                                                                    "fade",
                                                                animationDuration: 220,
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="filters"
                                                            options={{
                                                                presentation:
                                                                    "modal",
                                                                headerShown: false,
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="quick-filters"
                                                            options={{
                                                                presentation:
                                                                    "modal",
                                                                headerShown: false,
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="cities"
                                                            options={{
                                                                presentation:
                                                                    "modal",
                                                                headerShown: false,
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="login"
                                                            options={{
                                                                presentation:
                                                                    "modal",
                                                                headerShown: false,
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="delete-account"
                                                            options={{
                                                                presentation:
                                                                    "modal",
                                                                headerShown: false,
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="support"
                                                            options={{
                                                                presentation:
                                                                    "formSheet",
                                                                sheetAllowedDetents:
                                                                    [0.4],
                                                                sheetGrabberVisible: true,
                                                                headerShown: false,
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="edit-profile"
                                                            options={{
                                                                presentation:
                                                                    "modal",
                                                                headerShown: false,
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="edit-iban"
                                                            options={{
                                                                presentation:
                                                                    "modal",
                                                                headerShown: false,
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="finance-document"
                                                            options={{
                                                                presentation:
                                                                    "modal",
                                                                headerShown: false,
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="occasion-pay"
                                                            options={{
                                                                headerShown: false,
                                                                animation:
                                                                    "slide_from_bottom",
                                                                gestureEnabled: false,
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="occasion-paid"
                                                            options={{
                                                                headerShown: false,
                                                                animation: "fade",
                                                                gestureEnabled: false,
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="occasion-item"
                                                            options={{
                                                                presentation:
                                                                    "formSheet",
                                                                sheetAllowedDetents:
                                                                    "fitToContents",
                                                                sheetGrabberVisible: true,
                                                                headerShown: false,
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="confirm"
                                                            options={{
                                                                presentation:
                                                                    "formSheet",
                                                                sheetAllowedDetents:
                                                                    "fitToContents",
                                                                sheetGrabberVisible: true,
                                                                headerShown: false,
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="wizard-steps"
                                                            options={{
                                                                presentation:
                                                                    "formSheet",
                                                                sheetAllowedDetents:
                                                                    "fitToContents",
                                                                sheetGrabberVisible: true,
                                                                headerShown: false,
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="date-picker"
                                                            options={{
                                                                presentation:
                                                                    "formSheet",
                                                                sheetAllowedDetents:
                                                                    "fitToContents",
                                                                sheetGrabberVisible: true,
                                                                headerShown: false,
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="day-prices"
                                                            options={{
                                                                presentation:
                                                                    "formSheet",
                                                                sheetAllowedDetents:
                                                                    "fitToContents",
                                                                sheetGrabberVisible: true,
                                                                headerShown: false,
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="time-picker"
                                                            options={{
                                                                presentation:
                                                                    "formSheet",
                                                                sheetAllowedDetents:
                                                                    "fitToContents",
                                                                sheetGrabberVisible: true,
                                                                headerShown: false,
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="page/[slug]"
                                                            options={{
                                                                presentation:
                                                                    "modal",
                                                                headerShown: false,
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="booking-info"
                                                            options={{
                                                                presentation:
                                                                    "modal",
                                                                headerShown: false,
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="host-booking-info"
                                                            options={{
                                                                headerShown: false,
                                                                presentation:
                                                                    "modal",
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="host-finance-operation"
                                                            options={{
                                                                headerShown: false,
                                                                presentation:
                                                                    "modal",
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="host-calendar-day"
                                                            options={{
                                                                headerShown: false,
                                                                animation:
                                                                    "slide_from_right",
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="host-bookings-search"
                                                            options={{
                                                                headerShown: false,
                                                                presentation:
                                                                    "modal",
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="host-blocked-dates"
                                                            options={{
                                                                headerShown: false,
                                                                presentation:
                                                                    "modal",
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="host-synced-calendars"
                                                            options={{
                                                                headerShown: false,
                                                                presentation:
                                                                    "modal",
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="host-place-filter"
                                                            options={{
                                                                headerShown: false,
                                                                presentation:
                                                                    "modal",
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="host-add-blocking"
                                                            options={{
                                                                headerShown: false,
                                                                presentation:
                                                                    "modal",
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="host-add-options"
                                                            options={{
                                                                presentation:
                                                                    "formSheet",
                                                                sheetAllowedDetents:
                                                                    "fitToContents",
                                                                sheetGrabberVisible: true,
                                                                headerShown: false,
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="host-place-options"
                                                            options={{
                                                                presentation:
                                                                    "formSheet",
                                                                sheetAllowedDetents:
                                                                    "fitToContents",
                                                                sheetGrabberVisible: true,
                                                                headerShown: false,
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="place-wizard"
                                                            options={{
                                                                headerShown: false,
                                                                // A plain full-screen card (NOT fullScreenModal):
                                                                // native modals report a 0 top-inset here, which
                                                                // pushes the header under the status bar and eats
                                                                // taps on the close/save buttons.
                                                                animation:
                                                                    "slide_from_right",
                                                                gestureEnabled: false,
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="leave-review"
                                                            options={{
                                                                presentation:
                                                                    "modal",
                                                                headerShown: false,
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="country-picker"
                                                            options={{
                                                                presentation:
                                                                    "modal",
                                                                headerShown: false,
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="listing/[id]/photos"
                                                            options={{
                                                                headerShown: false,
                                                                animation:
                                                                    "slide_from_right",
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="photo-viewer"
                                                            options={{
                                                                headerShown: false,
                                                                animation:
                                                                    "slide_from_right",
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="place-list"
                                                            options={{
                                                                headerShown: false,
                                                                animation:
                                                                    "slide_from_right",
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="occasion-plan"
                                                            options={{
                                                                headerShown: false,
                                                                animation:
                                                                    "fade",
                                                                animationDuration: 320,
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="occasions"
                                                            options={{
                                                                headerShown: false,
                                                                animation:
                                                                    "slide_from_right",
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="occasion-requests"
                                                            options={{
                                                                headerShown: false,
                                                                animation:
                                                                    "slide_from_right",
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="occasion-request-info"
                                                            options={{
                                                                headerShown: false,
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="listing/[id]/amenities"
                                                            options={{
                                                                presentation:
                                                                    "modal",
                                                                headerShown: false,
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="listing/[id]/description"
                                                            options={{
                                                                presentation:
                                                                    "modal",
                                                                headerShown: false,
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="listing/[id]/reviews"
                                                            options={{
                                                                presentation:
                                                                    "modal",
                                                                headerShown: false,
                                                            }}
                                                        />
                                                        <Stack.Screen
                                                            name="listing/[id]/dates"
                                                            options={{
                                                                presentation:
                                                                    "transparentModal",
                                                                animation:
                                                                    "none",
                                                                headerShown: false,
                                                                contentStyle: {
                                                                    backgroundColor:
                                                                        "transparent",
                                                                },
                                                            }}
                                                        />
                                                    </RootStack>
                                                    <LocaleAuthSync />
                                                    <ModeBootstrap />
                                                    <StatusBar style="dark" />
                                                    {!splashGone ? (
                                                        <AnimatedSplash
                                                            appReady={appReady}
                                                            onAnimationFinished={() =>
                                                                setSplashGone(
                                                                    true,
                                                                )
                                                            }
                                                        />
                                                    ) : null}
                                                </ThemeProvider>
                                            </SplashStatusProvider>
                                        </LikesProvider>
                                    </LoginCountryProvider>
                                </AppModeProvider>
                            </AuthStateProvider>
                        </SelectedCityProvider>
                    </HomeDataProvider>
                </LocaleProvider>
            </SafeAreaProvider>
        </GestureHandlerRootView>
    );
}
