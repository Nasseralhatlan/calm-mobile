import { type ReactNode } from "react";
import { StyleSheet, View, type LayoutChangeEvent } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
    runOnJS,
    useAnimatedStyle,
    useSharedValue,
    withSpring,
    withTiming,
    type SharedValue,
} from "react-native-reanimated";

import { fireHaptic } from "@/lib/haptics";

// Compact header height each section shrinks to while reordering.
const HEADER_H = 52;
const GAP = 12;
const SLOT = HEADER_H + GAP;
const SPRING = { damping: 22, stiffness: 240, mass: 0.7 };
const FALLBACK_H = 200;

export interface ReorderItemData {
    id: string;
    header: ReactNode;
    body: ReactNode;
}

// Cumulative expanded top of an item, from measured heights (UI-thread worklet).
function expandedTop(
    id: string,
    order: string[],
    heights: Record<string, number>,
) {
    "worklet";
    const idx = order.indexOf(id);
    let top = 0;
    for (let i = 0; i < idx; i++) top += (heights[order[i]] ?? FALLBACK_H) + GAP;
    return top;
}

/**
 * Custom drag-to-reorder that collapses every section to a compact header while
 * one is held — then reflows smoothly and expands back on release. The held
 * section stays under the finger (the others collapse toward it), so nothing
 * jumps. Built by hand in reanimated (FlatList libs can't collapse mid-drag).
 */
export function ReorderableSections({
    items,
    onReorder,
}: {
    items: ReorderItemData[];
    onReorder: (ids: string[]) => void;
}) {
    const idList = items.map((i) => i.id);
    const order = useSharedValue<string[]>(idList);
    const heights = useSharedValue<Record<string, number>>({});
    const activeKey = useSharedValue<string | null>(null);
    const activeTop = useSharedValue(0);
    const startTop = useSharedValue(0);
    // Vertical offset applied to the collapsed stack so the grabbed section
    // stays under the finger instead of snapping to the top.
    const offset = useSharedValue(0);
    const progress = useSharedValue(0); // 0 = expanded, 1 = reordering

    if (activeKey.value === null) {
        const cur = order.value;
        const same =
            cur.length === idList.length &&
            cur.every((id) => idList.includes(id));
        if (!same) {
            const next = cur.filter((id) => idList.includes(id));
            for (const id of idList) if (!next.includes(id)) next.push(id);
            order.value = next;
        }
    }

    const containerStyle = useAnimatedStyle(() => {
        let expanded = 0;
        for (const id of order.value)
            expanded += (heights.value[id] ?? FALLBACK_H) + GAP;
        const collapsed = offset.value + order.value.length * SLOT;
        return { height: expanded + (collapsed - expanded) * progress.value };
    });

    return (
        <Animated.View style={containerStyle}>
            {items.map((item) => (
                <SectionItem
                    key={item.id}
                    item={item}
                    order={order}
                    heights={heights}
                    activeKey={activeKey}
                    activeTop={activeTop}
                    startTop={startTop}
                    offset={offset}
                    progress={progress}
                    onReorder={onReorder}
                />
            ))}
        </Animated.View>
    );
}

function SectionItem({
    item,
    order,
    heights,
    activeKey,
    activeTop,
    startTop,
    offset,
    progress,
    onReorder,
}: {
    item: ReorderItemData;
    order: SharedValue<string[]>;
    heights: SharedValue<Record<string, number>>;
    activeKey: SharedValue<string | null>;
    activeTop: SharedValue<number>;
    startTop: SharedValue<number>;
    offset: SharedValue<number>;
    progress: SharedValue<number>;
    onReorder: (ids: string[]) => void;
}) {
    const { id } = item;

    const onLayout = (e: LayoutChangeEvent) => {
        const h = e.nativeEvent.layout.height;
        if (progress.value < 0.02 && h > 0 && heights.value[id] !== h) {
            heights.value = { ...heights.value, [id]: h };
        }
    };

    const pan = Gesture.Pan()
        .activateAfterLongPress(250)
        .onStart(() => {
            const idx = order.value.indexOf(id);
            const aTop = expandedTop(id, order.value, heights.value);
            activeKey.value = id;
            // Keep the grabbed section where it is; offset the collapsed stack
            // so its slot lines up with the current position.
            offset.value = aTop - idx * SLOT;
            startTop.value = aTop;
            activeTop.value = aTop;
            progress.value = withTiming(1, { duration: 200 });
            runOnJS(fireHaptic)("forward");
        })
        .onUpdate((e) => {
            if (activeKey.value !== id) return;
            activeTop.value = startTop.value + e.translationY;
            const n = order.value.length;
            const hover = Math.max(
                0,
                Math.min(n - 1, Math.round((activeTop.value - offset.value) / SLOT)),
            );
            const idx = order.value.indexOf(id);
            if (hover !== idx) {
                const next = [...order.value];
                next.splice(idx, 1);
                next.splice(hover, 0, id);
                order.value = next;
            }
        })
        .onEnd(() => {
            progress.value = withTiming(0, { duration: 220 });
            activeKey.value = null;
            runOnJS(fireHaptic)("select");
            runOnJS(onReorder)([...order.value]);
        });

    const wrapStyle = useAnimatedStyle(() => {
        const isActive = activeKey.value === id;
        const p = progress.value;
        const eTop = expandedTop(id, order.value, heights.value);
        const cTop = order.value.indexOf(id) * SLOT + offset.value;
        const target = eTop + (cTop - eTop) * p;
        const top = isActive
            ? activeTop.value
            : p > 0.001
              ? withSpring(target, SPRING)
              : target;
        const eH = heights.value[id] ?? FALLBACK_H;
        return {
            position: "absolute",
            left: 0,
            right: 0,
            top,
            height: eH + (HEADER_H - eH) * p,
            zIndex: isActive ? 20 : 1,
        };
    });

    const scaleStyle = useAnimatedStyle(() => {
        const on = activeKey.value === id ? progress.value : 0;
        return { transform: [{ scale: 1 + 0.02 * on }] };
    });

    const bodyStyle = useAnimatedStyle(() => ({ opacity: 1 - progress.value }));

    return (
        <Animated.View style={[styles.wrap, wrapStyle]}>
            <Animated.View style={scaleStyle} onLayout={onLayout}>
                <GestureDetector gesture={pan}>
                    <View>{item.header}</View>
                </GestureDetector>
                <Animated.View style={bodyStyle}>{item.body}</Animated.View>
            </Animated.View>
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    wrap: { overflow: "hidden" },
});
