import { type ReactNode, useState } from "react";
import { StyleSheet, View, type LayoutChangeEvent } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
    runOnJS,
    useAnimatedStyle,
    useSharedValue,
    withSpring,
    type SharedValue,
} from "react-native-reanimated";

import { Colors } from "@/constants/theme";
import { fireHaptic } from "@/lib/haptics";

const SPRING = { damping: 20, stiffness: 260, mass: 0.6 };

export interface GridItem {
    id: string;
    node: ReactNode;
}

// Physical x of a column. Transforms aren't flipped by Yoga `direction`, so we
// mirror by hand in RTL (once the width is measured).
function slotX(
    col: number,
    step: number,
    size: number,
    rtl: boolean,
    width: number,
) {
    "worklet";
    return rtl && width > 0 ? width - size - col * step : col * step;
}

/**
 * Drag-to-reorder for a wrapping grid (no collapse). The picked-up item lifts
 * and follows the finger with a coral outline; a dashed placeholder shows where
 * it will drop; the rest reflow with springs. Custom reanimated (2D), RTL-aware.
 */
export function ReorderableGrid({
    items,
    size,
    gap,
    rtl = false,
    onReorder,
    footer,
}: {
    items: GridItem[];
    size: number;
    gap: number;
    rtl?: boolean;
    onReorder: (ids: string[]) => void;
    footer?: ReactNode;
}) {
    const [width, setWidth] = useState(0);
    const step = size + gap;
    const cols = width > 0 ? Math.max(1, Math.floor((width + gap) / step)) : 3;

    const order = useSharedValue<string[]>(items.map((i) => i.id));
    const activeKey = useSharedValue<string | null>(null);
    const activeX = useSharedValue(0);
    const activeY = useSharedValue(0);
    const startX = useSharedValue(0);
    const startY = useSharedValue(0);
    const hover = useSharedValue(-1);
    const colsSV = useSharedValue(cols);
    const widthSV = useSharedValue(width);
    const rtlSV = useSharedValue(rtl);
    colsSV.value = cols;
    widthSV.value = width;
    rtlSV.value = rtl;

    const ids = items.map((i) => i.id);
    if (activeKey.value === null) {
        const cur = order.value;
        const same =
            cur.length === ids.length && cur.every((id) => ids.includes(id));
        if (!same) {
            const next = cur.filter((id) => ids.includes(id));
            for (const id of ids) if (!next.includes(id)) next.push(id);
            order.value = next;
        }
    }

    const totalSlots = items.length + (footer ? 1 : 0);
    const rowCount = Math.max(1, Math.ceil(totalSlots / cols));
    const height = rowCount * step - gap;

    const indicatorStyle = useAnimatedStyle(() => {
        const c = colsSV.value;
        const h = hover.value;
        const on = activeKey.value !== null && h >= 0;
        return {
            opacity: on ? 1 : 0,
            transform: [
                {
                    translateX: withSpring(
                        slotX(h % c, step, size, rtlSV.value, widthSV.value),
                        SPRING,
                    ),
                },
                { translateY: withSpring(Math.floor(h / c) * step, SPRING) },
            ],
        };
    });

    return (
        <View
            onLayout={(e: LayoutChangeEvent) =>
                setWidth(e.nativeEvent.layout.width)
            }
            style={{ height }}
        >
            <Animated.View
                pointerEvents="none"
                style={[
                    styles.indicator,
                    { width: size, height: size },
                    indicatorStyle,
                ]}
            />
            {items.map((item) => (
                <Cell
                    key={item.id}
                    item={item}
                    size={size}
                    step={step}
                    order={order}
                    activeKey={activeKey}
                    activeX={activeX}
                    activeY={activeY}
                    startX={startX}
                    startY={startY}
                    hover={hover}
                    colsSV={colsSV}
                    widthSV={widthSV}
                    rtlSV={rtlSV}
                    onReorder={onReorder}
                />
            ))}
            {footer ? (
                <FooterCell
                    count={items.length}
                    size={size}
                    step={step}
                    colsSV={colsSV}
                    widthSV={widthSV}
                    rtlSV={rtlSV}
                >
                    {footer}
                </FooterCell>
            ) : null}
        </View>
    );
}

function Cell({
    item,
    size,
    step,
    order,
    activeKey,
    activeX,
    activeY,
    startX,
    startY,
    hover,
    colsSV,
    widthSV,
    rtlSV,
    onReorder,
}: {
    item: GridItem;
    size: number;
    step: number;
    order: SharedValue<string[]>;
    activeKey: SharedValue<string | null>;
    activeX: SharedValue<number>;
    activeY: SharedValue<number>;
    startX: SharedValue<number>;
    startY: SharedValue<number>;
    hover: SharedValue<number>;
    colsSV: SharedValue<number>;
    widthSV: SharedValue<number>;
    rtlSV: SharedValue<boolean>;
    onReorder: (ids: string[]) => void;
}) {
    const { id } = item;

    const pan = Gesture.Pan()
        .activateAfterLongPress(200)
        .onStart(() => {
            const idx = order.value.indexOf(id);
            const c = colsSV.value;
            startX.value = slotX(idx % c, step, size, rtlSV.value, widthSV.value);
            startY.value = Math.floor(idx / c) * step;
            activeX.value = startX.value;
            activeY.value = startY.value;
            activeKey.value = id;
            hover.value = idx;
            runOnJS(fireHaptic)("forward");
        })
        .onUpdate((e) => {
            if (activeKey.value !== id) return;
            activeX.value = startX.value + e.translationX;
            activeY.value = startY.value + e.translationY;
            const c = colsSV.value;
            const w = widthSV.value;
            const rawCol = rtlSV.value && w > 0
                ? (w - size - activeX.value) / step
                : activeX.value / step;
            const col = Math.max(0, Math.min(c - 1, Math.round(rawCol)));
            const row = Math.max(0, Math.round(activeY.value / step));
            const hv = Math.max(
                0,
                Math.min(order.value.length - 1, row * c + col),
            );
            hover.value = hv;
            const idx = order.value.indexOf(id);
            if (hv !== idx) {
                const next = [...order.value];
                next.splice(idx, 1);
                next.splice(hv, 0, id);
                order.value = next;
            }
        })
        .onEnd(() => {
            activeKey.value = null;
            hover.value = -1;
            runOnJS(fireHaptic)("select");
            runOnJS(onReorder)([...order.value]);
        });

    const style = useAnimatedStyle(() => {
        const isActive = activeKey.value === id;
        const idx = order.value.indexOf(id);
        const c = colsSV.value;
        const tx = slotX(idx % c, step, size, rtlSV.value, widthSV.value);
        const ty = Math.floor(idx / c) * step;
        return {
            position: "absolute",
            left: 0,
            top: 0,
            width: size,
            height: size,
            zIndex: isActive ? 10 : 1,
            transform: isActive
                ? [
                      { translateX: activeX.value },
                      { translateY: activeY.value },
                      { scale: 1.08 },
                  ]
                : [
                      { translateX: withSpring(tx, SPRING) },
                      { translateY: withSpring(ty, SPRING) },
                      { scale: 1 },
                  ],
        };
    });

    const outline = useAnimatedStyle(() => ({
        opacity: activeKey.value === id ? 1 : 0,
    }));

    return (
        <Animated.View style={style}>
            <GestureDetector gesture={pan}>
                <View>
                    {item.node}
                    <Animated.View
                        pointerEvents="none"
                        style={[
                            styles.outline,
                            { width: size, height: size },
                            outline,
                        ]}
                    />
                </View>
            </GestureDetector>
        </Animated.View>
    );
}

function FooterCell({
    count,
    size,
    step,
    colsSV,
    widthSV,
    rtlSV,
    children,
}: {
    count: number;
    size: number;
    step: number;
    colsSV: SharedValue<number>;
    widthSV: SharedValue<number>;
    rtlSV: SharedValue<boolean>;
    children: ReactNode;
}) {
    const style = useAnimatedStyle(() => {
        const c = colsSV.value;
        return {
            position: "absolute",
            left: 0,
            top: 0,
            transform: [
                {
                    translateX: withSpring(
                        slotX(count % c, step, size, rtlSV.value, widthSV.value),
                        SPRING,
                    ),
                },
                { translateY: withSpring(Math.floor(count / c) * step, SPRING) },
            ],
        };
    });
    return (
        <Animated.View style={[{ width: size, height: size }, style]}>
            {children}
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    indicator: {
        position: "absolute",
        left: 0,
        top: 0,
        borderRadius: 14,
        borderCurve: "continuous",
        borderWidth: 2,
        borderStyle: "dashed",
        borderColor: Colors.light.coral,
        backgroundColor: "rgba(248,131,121,0.10)",
    },
    outline: {
        position: "absolute",
        top: 0,
        left: 0,
        borderRadius: 14,
        borderCurve: "continuous",
        borderWidth: 2.5,
        borderColor: Colors.light.coral,
    },
});
