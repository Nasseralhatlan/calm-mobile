// Options for the Occasions request wizard. Static for now; the `key` values are
// what get sent to the backend (labels are display-only, localized at render).

export interface OccasionOption {
    key: string;
    emoji: string;
    ar: string;
    en: string;
}

// Step 3 — expected guest count as ranges (single-select). `min` is the lower
// bound sent to the backend as an integer `guests`; `key` is the analytics value.
export interface GuestRange {
    key: string;
    label: string; // Latin numerals in both locales, like the rest of the app
    min: number;
}

export const GUEST_RANGES: GuestRange[] = [
    { key: "1-10", label: "1–10", min: 1 },
    { key: "11-25", label: "11–25", min: 11 },
    { key: "26-50", label: "26–50", min: 26 },
    { key: "51-100", label: "51–100", min: 51 },
    { key: "101-200", label: "101–200", min: 101 },
    { key: "201-500", label: "201–500", min: 201 },
    { key: "500+", label: "500+", min: 500 },
];

// Step 1 — what kind of occasion (9 → three full rows of three). `other` reveals
// a free-text field and stays last.
export const OCCASION_TYPES: OccasionOption[] = [
    { key: "birthday", emoji: "🎂", ar: "عيد ميلاد", en: "Birthday" },
    { key: "graduation", emoji: "🎓", ar: "تخرّج", en: "Graduation" },
    { key: "anniversary", emoji: "❤️", ar: "ذكرى سنوية", en: "Anniversary" },
    { key: "wedding", emoji: "💍", ar: "زواج", en: "Wedding" },
    { key: "engagement", emoji: "💐", ar: "خطوبة", en: "Engagement" },
    { key: "gathering", emoji: "🎊", ar: "تجمّع", en: "Gathering" },
    { key: "promotion", emoji: "🎖️", ar: "ترقية", en: "Promotion" },
    { key: "national_day", emoji: "🇸🇦", ar: "اليوم الوطني", en: "National Day" },
    { key: "other", emoji: "✨", ar: "أخرى", en: "Other" },
];

// Step 2 — what the guest wants us to arrange, grouped by category (multi-select).
// The `other` chip reveals a free-text field. Just a starting point — we can
// arrange anything. (No "venue" chip — the service is broader than a place.)
export interface OccasionNeedGroup {
    title: { ar: string; en: string };
    items: OccasionOption[];
}

export const OCCASION_NEED_GROUPS: OccasionNeedGroup[] = [
    {
        title: { ar: "الطعام والضيافة", en: "Food & hospitality" },
        items: [
            { key: "coffee", emoji: "☕", ar: "صبّابين", en: "Coffee service" },
            { key: "hospitality", emoji: "🍽️", ar: "ضيافة", en: "Hospitality" },
            { key: "dinner", emoji: "🍛", ar: "عشاء", en: "Dinner" },
        ],
    },
    {
        title: { ar: "الديكور والتنسيق", en: "Decorations" },
        items: [
            { key: "styling", emoji: "🎀", ar: "تنسيق", en: "Styling" },
            { key: "mirrors", emoji: "🪞", ar: "مرايا", en: "Mirrors" },
            { key: "lighting", emoji: "💡", ar: "إضاءات", en: "Lighting" },
            { key: "florals", emoji: "💐", ar: "تنسيق ورد", en: "Floral styling" },
        ],
    },
    {
        title: { ar: "الترفيه والتصوير", en: "Entertainment & media" },
        items: [
            { key: "photography", emoji: "📸", ar: "تصوير", en: "Photography" },
            { key: "sound", emoji: "🎵", ar: "صوتيات", en: "Sound" },
            { key: "dj", emoji: "🎧", ar: "دي جي", en: "DJ" },
            { key: "activities", emoji: "🎪", ar: "فعاليات وألعاب", en: "Activities" },
        ],
    },
    {
        title: { ar: "غير ذلك", en: "Other" },
        items: [
            { key: "other", emoji: "✨", ar: "شيء آخر", en: "Something else" },
        ],
    },
];

// Occasion types on the occasions-app home, in display order. Only `available`
// ones open the request wizard (with `key` preselected); the rest show as
// "coming soon". `key` matches OCCASION_TYPES where the wizard knows it.
export interface HomeOccasionType {
    key: string;
    ar: string;
    en: string;
    image: number;
    available: boolean;
}

export const HOME_OCCASION_TYPES: HomeOccasionType[] = [
    { key: "birthday", ar: "عيد ميلاد", en: "Birthday", image: require("@/assets/occasions/types/birthday.png"), available: true },
    { key: "graduation", ar: "تخرج", en: "Graduation", image: require("@/assets/occasions/types/graduation.png"), available: true },
    { key: "anniversary", ar: "ذكرى حب", en: "Love Anniversary", image: require("@/assets/occasions/types/anniversary.png"), available: false },
    { key: "wedding", ar: "زواج", en: "Wedding", image: require("@/assets/occasions/types/wedding.png"), available: false },
    { key: "promotion", ar: "ترقية", en: "Promotion", image: require("@/assets/occasions/types/promotion.png"), available: false },
    { key: "newborn", ar: "مولود جديد", en: "Newborn", image: require("@/assets/occasions/types/newborn.png"), available: false },
    { key: "other", ar: "مناسبات أخرى", en: "Other occasions", image: require("@/assets/occasions/types/other.png"), available: false },
];

// Event colour themes — the colours of the event's items (table, balloons,
// photo stand, lighting, …). `colors` are the swatches shown: shades of the
// theme colour (darkest/main first) plus the white it's paired with.
export interface OccasionTheme {
    key: string;
    ar: string;
    en: string;
    colors: string[];
}

export const OCCASION_THEMES: OccasionTheme[] = [
    { key: "white", ar: "أبيض", en: "White", colors: ["#FFFFFF", "#F8F4EC", "#EFE8DC", "#E2DACB"] },
    { key: "black", ar: "أسود", en: "Black", colors: ["#111111", "#3A3A3A", "#6E6E6E", "#FFFFFF"] },
    { key: "pink", ar: "وردي", en: "Pink", colors: ["#E8628F", "#F4A3BF", "#FAD3E0", "#FFFFFF"] },
    { key: "baby_blue", ar: "أزرق سماوي", en: "Baby blue", colors: ["#6FAFE3", "#A6D0F2", "#D5EAFA", "#FFFFFF"] },
    { key: "lavender", ar: "بنفسجي / خزامى", en: "Lavender", colors: ["#8C6BCF", "#B39CE4", "#DDD2F4", "#FFFFFF"] },
    { key: "red", ar: "أحمر", en: "Red", colors: ["#B71C1C", "#E53935", "#F4908A", "#FFFFFF"] },
];

// Styling pieces offered on the first-look list (keys match BUILD_STAGES).
// Prices are rough SAR estimates shown as a range; the events team quotes the
// exact figure after the planning call.
export type OccasionItemKey = "stand" | "dining" | "venue" | "cake";

export interface OccasionItemInfo {
    key: OccasionItemKey;
    ar: string;
    en: string;
    desc: { ar: string; en: string };
    price: { min: number; max: number };
    /** Scales with the guest count (more tables / more setup). */
    perGuests?: boolean;
}

export const OCCASION_ITEMS: OccasionItemInfo[] = [
    {
        key: "stand",
        ar: "ستاند التصوير",
        en: "Photo stand",
        desc: {
            ar: "خلفية تصوير مقوّسة مع تنسيق بالونات بدرجات ألوان ثيمك ولمسات ذهبية، ومكان لاسم صاحب المناسبة. يشمل التركيب والفك.",
            en: "An arched photo backdrop with a balloon garland in your theme's shades, gold touches and a spot for the guest of honour's name. Setup and takedown included.",
        },
        price: { min: 450, max: 1200 },
    },
    {
        key: "dining",
        ar: "تنسيق طاولة طعام",
        en: "Dining table styling",
        desc: {
            ar: "تنسيق طاولة الضيوف: مفرش ورنر بألوان الثيم، صحون ومناديل مطوية، وفازات ورد في المنتصف. السعر يتغيّر حسب عدد الضيوف.",
            en: "Guest table styling: tablecloth and runner in your colours, plates, folded napkins and flower vases. Price depends on the guest count.",
        },
        price: { min: 350, max: 900 },
        perGuests: true,
    },
    {
        key: "venue",
        ar: "تنسيق المكان",
        en: "Venue styling",
        desc: {
            ar: "ممر استقبال بسجادة بلون الثيم، أعمدة بالونات على الجانبين، وورود وبتلات تخلي أول خطوة للمكان تستاهل صورة.",
            en: "A welcome walkway with a runner in your theme colour, balloon columns on both sides and flowers and petals that make the entrance photo-worthy.",
        },
        price: { min: 900, max: 2500 },
    },
    {
        key: "cake",
        ar: "تنسيق طاولة الكيكة",
        en: "Cake table styling",
        desc: {
            ar: "طاولة كيكة بمفرش أنيق، ستاند للكيكة، وفازة ورد صغيرة بنفس درجات الألوان. الكيكة نفسها غير مشمولة.",
            en: "A cake table with an elegant cloth, a cake stand and a small flower vase in matching shades. The cake itself isn't included.",
        },
        price: { min: 400, max: 1100 },
    },
];

// Dining price multiplier per guest range (more tables to style).
const GUEST_PRICE_FACTOR: Record<string, number> = {
    "1-10": 1,
    "11-25": 1.6,
    "26-50": 2.6,
    "51-100": 4,
    "101-200": 6.5,
    "201-500": 11,
    "500+": 16,
};

/** Estimated SAR range for an item, rounded to the nearest 50. */
export function occasionItemPrice(item: OccasionItemInfo, guestsRange?: string | null) {
    const f = item.perGuests ? (GUEST_PRICE_FACTOR[guestsRange ?? ""] ?? 1) : 1;
    const r = (n: number) => Math.round((n * f) / 50) * 50;
    return { min: r(item.price.min), max: r(item.price.max) };
}

/** Refundable deposit (عربون) that starts the detailed planning. */
export const OCCASION_DEPOSIT_SAR = 400;
