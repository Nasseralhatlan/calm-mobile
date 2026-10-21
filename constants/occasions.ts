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
