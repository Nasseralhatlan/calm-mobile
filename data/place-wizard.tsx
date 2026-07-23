import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from "react";

import {
    ApiError,
    deleteHostPlace,
    getAttributeGroups,
    getCities,
    getHostPlace,
    getPlaceTypes,
    getSettings,
    saveHostPlaceDraft,
    submitHostPlace,
    updateHostPlace,
    type ApiCity,
    type ApiHostPlaceResource,
    type ApiPlaceType,
    type ApiWizardAttribute,
    type ApiWizardAttributeGroup,
    type HostPlacePayload,
} from "@/lib/api";
import { pickImages, uploadImage, type PickedImage } from "@/lib/place-upload";

// The wizard's steps, in display order. Reorder THIS array to reorder the whole
// flow — labels, gates, and rendering all derive from it.
export type StepKey =
    | "type"
    | "basics"
    | "location"
    | "pricing"
    | "amenities"
    | "configure"
    | "photos"
    | "showcase"
    | "rules";

export const STEP_ORDER: StepKey[] = [
    "type",
    "location",
    "amenities",
    "configure",
    "photos",
    "showcase",
    "basics",
    "rules",
    "pricing",
];

const STEP_LABELS: Record<StepKey, { ar: string; en: string }> = {
    type: { ar: "النوع", en: "Type" },
    basics: { ar: "الاسم والوصف", en: "Title & description" },
    location: { ar: "المدينة والموقع", en: "City & location" },
    pricing: { ar: "التسعير والوحدات", en: "Pricing & units" },
    amenities: { ar: "المرافق", en: "Amenities" },
    configure: { ar: "تفاصيل المرافق", en: "Amenity details" },
    photos: { ar: "الصور", en: "Photos" },
    showcase: { ar: "الصور المعروضة", en: "Showcase" },
    rules: { ar: "المواعيد والشروط", en: "Rules & timing" },
};

// Short, localized label per step in display order (index 0 = step 1) — used by
// the header label and the steps overview so the host can see + jump between them.
export const WIZARD_STEPS: { ar: string; en: string }[] = STEP_ORDER.map(
    (k) => STEP_LABELS[k],
);

export const TOTAL_STEPS = STEP_ORDER.length;
export const PHOTOS_MIN = 5;
export const PHOTOS_PER_SECTION = 10;
export const FEATURED_MAX = 10;

// The general (non-attribute) photo section key.
export const EXTRA_SECTION = "extra";

export type WizardMode = "create" | "edit";

export interface UploadRow {
    id: string;
    status: "uploading" | "done" | "failed";
    localUri: string; // preview (picked uri, or public url when hydrated)
    url: string | null;
    path: string | null;
    source?: PickedImage; // kept for retry on fresh uploads
}

export interface AttrSelection {
    count: number;
    description: string;
}

interface WizardState {
    mode: WizardMode;
    placeId: string | null;
    draftId: string | null;
    step: number;
    maxStepReached: number;
    rejectionReason: string | null;

    placeTypeId: string | null;
    titleAr: string;
    titleEn: string;
    descAr: string;
    descEn: string;
    cityId: string | null; // client-only — scopes the area list, never sent
    cityAreaId: string | null;
    locationUrl: string;
    // Pin coordinates (decimal degrees); null until the host drops a pin.
    latitude: number | null;
    longitude: number | null;
    price: string; // weekday rate (Sun–Wed) + the base
    weekendPrice: string; // weekend rate (Thu–Sat)
    checkInTime: string;
    checkOutTime: string;
    checkoutNextDay: boolean;
    maxGuests: number;
    rulesAr: string;
    rulesEn: string;
    // Multi-unit editor (optional). Existing units keep their id (rename-safe);
    // new rows have id:null. [] = single-unit place.
    units: { id: string | null; name: string }[];

    selected: Record<string, AttrSelection>;
    attributeUploads: Record<string, UploadRow[]>;
    extraUploads: UploadRow[];
    sectionOrder: string[]; // attribute ids, display order
    featuredIds: string[]; // ordered row ids; [0] = cover
}

// A localized default house-rules template for a fresh create.
const DEFAULT_RULES_AR =
    "• الهدوء بعد منتصف الليل احترامًا للجيران\n• ممنوع التدخين داخل المكان\n• يتحمّل الضيف تكلفة أي أضرار";
const DEFAULT_RULES_EN =
    "• Quiet hours after midnight out of respect for neighbors\n• No smoking indoors\n• Guests cover the cost of any damage";

function freshState(): WizardState {
    return {
        mode: "create",
        placeId: null,
        draftId: null,
        step: 1,
        maxStepReached: 1,
        rejectionReason: null,
        placeTypeId: null,
        titleAr: "",
        titleEn: "",
        descAr: "",
        descEn: "",
        cityId: null,
        cityAreaId: null,
        locationUrl: "",
        latitude: null,
        longitude: null,
        price: "",
        weekendPrice: "",
        checkInTime: "15:00",
        checkOutTime: "12:00",
        checkoutNextDay: true,
        maxGuests: 1,
        rulesAr: DEFAULT_RULES_AR,
        rulesEn: DEFAULT_RULES_EN,
        units: [],
        selected: {},
        attributeUploads: {},
        extraUploads: [],
        sectionOrder: [],
        featuredIds: [],
    };
}

let rowSeq = 0;
const nextRowId = () => `r${++rowSeq}`;

function isValidUrl(u: string): boolean {
    return /^https?:\/\/\S+$/i.test(u.trim());
}

interface WizardContextValue {
    ready: boolean;
    loadError: string | null;
    placeTypes: ApiPlaceType[];
    cities: ApiCity[];
    attributeGroups: ApiWizardAttributeGroup[];
    attrDefs: Record<string, ApiWizardAttribute>;
    commissionPct: number;

    state: WizardState;
    patch: (p: Partial<WizardState>) => void;

    toggleAttribute: (id: string) => void;
    setAttrCount: (id: string, n: number) => void;
    setAttrDescription: (id: string, text: string) => void;
    reorderSections: (next: string[]) => void;
    reorderPhotos: (section: string, next: UploadRow[]) => void;
    reorderFeatured: (next: string[]) => void;

    addPhotos: (section: string) => Promise<void>;
    retryPhoto: (section: string, rowId: string) => void;
    removePhoto: (section: string, rowId: string) => void;
    toggleFeatured: (rowId: string) => void;
    sectionRows: (section: string) => UploadRow[];

    selectedCount: number;
    donePhotoCount: number;
    missingRequiredSections: string[];
    canAdvance: (step: number) => boolean;

    saving: boolean;
    submitting: boolean;
    error: string | null;
    clearError: () => void;
    setError: (msg: string | null) => void;

    goNext: () => void;
    goBack: () => void;
    goToStep: (n: number) => void;

    saveDraft: () => Promise<boolean>;
    submit: () => Promise<ApiHostPlaceResource | null>;
    remove: () => Promise<boolean>;
}

const WizardContext = createContext<WizardContextValue | null>(null);

export function usePlaceWizard(): WizardContextValue {
    const ctx = useContext(WizardContext);
    if (!ctx)
        throw new Error("usePlaceWizard must be used within PlaceWizardProvider");
    return ctx;
}

export function PlaceWizardProvider({
    mode,
    placeId,
    children,
}: {
    mode: WizardMode;
    placeId?: string | null; // required for edit; a draft id for resume
    children: ReactNode;
}) {
    const [state, setState] = useState<WizardState>(() => ({
        ...freshState(),
        mode,
        placeId: placeId ?? null,
    }));
    const [ready, setReady] = useState(false);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [placeTypes, setPlaceTypes] = useState<ApiPlaceType[]>([]);
    const [cities, setCities] = useState<ApiCity[]>([]);
    const [attributeGroups, setAttributeGroups] = useState<
        ApiWizardAttributeGroup[]
    >([]);
    const [commissionPct, setCommissionPct] = useState(15);
    const [saving, setSaving] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Always-current snapshot for async builders (payloads read the latest state
    // without stale closures).
    const stateRef = useRef(state);
    stateRef.current = state;

    const patch = useCallback((p: Partial<WizardState>) => {
        setState((s) => ({ ...s, ...p }));
    }, []);

    // Flattened attribute defs, keyed by id — for gates, photo rules, labels.
    const attrDefs = useMemo(() => {
        const map: Record<string, ApiWizardAttribute> = {};
        for (const g of attributeGroups)
            for (const a of g.attributes) map[a.id] = a;
        return map;
    }, [attributeGroups]);

    // --- Reference data + (edit/resume) hydration ---
    useEffect(() => {
        let active = true;
        (async () => {
            try {
                const [types, cityList, groups, settings] = await Promise.all([
                    getPlaceTypes(),
                    getCities(),
                    getAttributeGroups(),
                    getSettings(),
                ]);
                if (!active) return;
                setPlaceTypes(types);
                setCities(cityList);
                setAttributeGroups(groups);
                const pct = Number(settings.commission_percentage);
                setCommissionPct(Number.isFinite(pct) && pct > 0 ? pct : 15);

                if (placeId) {
                    const place = await getHostPlace(placeId);
                    if (!active) return;
                    setState((s) => hydrate(s, place, mode));
                }
                setReady(true);
            } catch {
                if (active) {
                    setLoadError("load");
                    setReady(true);
                }
            }
        })();
        return () => {
            active = false;
        };
    }, [placeId, mode]);

    // --- Amenities ---
    const toggleAttribute = useCallback((id: string) => {
        setState((s) => {
            const selected = { ...s.selected };
            if (selected[id]) {
                // Deselecting drops its config AND photos.
                delete selected[id];
                const attributeUploads = { ...s.attributeUploads };
                const dropped = attributeUploads[id] ?? [];
                delete attributeUploads[id];
                const droppedIds = new Set(dropped.map((r) => r.id));
                return {
                    ...s,
                    selected,
                    attributeUploads,
                    sectionOrder: s.sectionOrder.filter((x) => x !== id),
                    featuredIds: s.featuredIds.filter((x) => !droppedIds.has(x)),
                };
            }
            selected[id] = { count: 1, description: "" };
            // sectionOrder is the display + gallery order of every selected
            // amenity (host-reorderable), so add it on select.
            return {
                ...s,
                selected,
                sectionOrder: s.sectionOrder.includes(id)
                    ? s.sectionOrder
                    : [...s.sectionOrder, id],
            };
        });
    }, []);

    // Reorder the amenity sections (drag-and-drop). `next` is the new id order.
    const reorderSections = useCallback((next: string[]) => {
        setState((s) => ({ ...s, sectionOrder: next }));
    }, []);

    // Reorder the photos within a section (drag-and-drop).
    const reorderPhotos = useCallback(
        (section: string, next: UploadRow[]) => {
            setState((s) =>
                section === EXTRA_SECTION
                    ? { ...s, extraUploads: next }
                    : {
                          ...s,
                          attributeUploads: {
                              ...s.attributeUploads,
                              [section]: next,
                          },
                      },
            );
        },
        [],
    );

    const setAttrCount = useCallback((id: string, n: number) => {
        setState((s) => {
            const cur = s.selected[id];
            if (!cur) return s;
            return {
                ...s,
                selected: {
                    ...s.selected,
                    [id]: { ...cur, count: Math.max(1, n) },
                },
            };
        });
    }, []);

    const setAttrDescription = useCallback((id: string, text: string) => {
        setState((s) => {
            const cur = s.selected[id];
            if (!cur) return s;
            return {
                ...s,
                selected: { ...s.selected, [id]: { ...cur, description: text } },
            };
        });
    }, []);

    // --- Photos ---
    const sectionRows = useCallback(
        (section: string): UploadRow[] =>
            section === EXTRA_SECTION
                ? stateRef.current.extraUploads
                : (stateRef.current.attributeUploads[section] ?? []),
        [],
    );

    // Merge a patch into a single row within a section.
    const patchRow = useCallback(
        (section: string, rowId: string, p: Partial<UploadRow>) => {
            setState((s) => {
                if (section === EXTRA_SECTION) {
                    return {
                        ...s,
                        extraUploads: s.extraUploads.map((r) =>
                            r.id === rowId ? { ...r, ...p } : r,
                        ),
                    };
                }
                const rows = s.attributeUploads[section] ?? [];
                return {
                    ...s,
                    attributeUploads: {
                        ...s.attributeUploads,
                        [section]: rows.map((r) =>
                            r.id === rowId ? { ...r, ...p } : r,
                        ),
                    },
                };
            });
        },
        [],
    );

    const runUpload = useCallback(
        async (section: string, row: UploadRow) => {
            if (!row.source) return;
            try {
                const { path, url } = await uploadImage(row.source);
                patchRow(section, row.id, { status: "done", path, url });
            } catch {
                patchRow(section, row.id, { status: "failed" });
            }
        },
        [patchRow],
    );

    const addPhotos = useCallback(
        async (section: string) => {
            const existing = sectionRows(section).length;
            const room = PHOTOS_PER_SECTION - existing;
            if (room <= 0) return;
            const picked = await pickImages(room);
            if (picked.length === 0) return;
            const rows: UploadRow[] = picked.slice(0, room).map((img) => ({
                id: nextRowId(),
                status: "uploading",
                localUri: img.uri,
                url: null,
                path: null,
                source: img,
            }));
            setState((s) => {
                if (section === EXTRA_SECTION) {
                    return { ...s, extraUploads: [...s.extraUploads, ...rows] };
                }
                const prior = s.attributeUploads[section] ?? [];
                return {
                    ...s,
                    attributeUploads: {
                        ...s.attributeUploads,
                        [section]: [...prior, ...rows],
                    },
                    sectionOrder: s.sectionOrder.includes(section)
                        ? s.sectionOrder
                        : [...s.sectionOrder, section],
                };
            });
            // Upload in parallel; each row flips to done/failed on its own.
            rows.forEach((r) => void runUpload(section, r));
        },
        [sectionRows, runUpload],
    );

    const retryPhoto = useCallback(
        (section: string, rowId: string) => {
            const row = sectionRows(section).find((r) => r.id === rowId);
            if (!row || !row.source) return;
            patchRow(section, rowId, { status: "uploading" });
            void runUpload(section, { ...row, status: "uploading" });
        },
        [sectionRows, patchRow, runUpload],
    );

    const removePhoto = useCallback((section: string, rowId: string) => {
        setState((s) => {
            const featuredIds = s.featuredIds.filter((x) => x !== rowId);
            if (section === EXTRA_SECTION) {
                return {
                    ...s,
                    extraUploads: s.extraUploads.filter((r) => r.id !== rowId),
                    featuredIds,
                };
            }
            const rows = (s.attributeUploads[section] ?? []).filter(
                (r) => r.id !== rowId,
            );
            const attributeUploads = { ...s.attributeUploads, [section]: rows };
            return { ...s, attributeUploads, featuredIds };
        });
    }, []);

    // Reorder the showcase photos (drag-and-drop). `next` is the new id order;
    // [0] is the cover.
    const reorderFeatured = useCallback((next: string[]) => {
        setState((s) => ({ ...s, featuredIds: next }));
    }, []);

    const toggleFeatured = useCallback((rowId: string) => {
        setState((s) => {
            if (s.featuredIds.includes(rowId)) {
                return {
                    ...s,
                    featuredIds: s.featuredIds.filter((x) => x !== rowId),
                };
            }
            if (s.featuredIds.length >= FEATURED_MAX) return s;
            return { ...s, featuredIds: [...s.featuredIds, rowId] };
        });
    }, []);

    // --- Derived ---
    const selectedCount = useMemo(
        () => Object.keys(state.selected).length,
        [state.selected],
    );

    const allDoneRows = useCallback(
        (s: WizardState): UploadRow[] => {
            const rows: UploadRow[] = [];
            for (const id of s.sectionOrder) {
                // Photos under a none-rule amenity are discarded server-side and
                // don't count toward the 5-photo minimum — exclude them here too.
                if (attrDefs[id]?.photo_rule === "none") continue;
                rows.push(...(s.attributeUploads[id] ?? []));
            }
            rows.push(...s.extraUploads);
            return rows.filter((r) => r.status === "done" && r.path);
        },
        [attrDefs],
    );

    const donePhotoCount = useMemo(
        () => allDoneRows(state).length,
        [allDoneRows, state],
    );

    // Selected attributes whose photo_rule is 'required' but have no done photo.
    const missingRequiredSections = useMemo(() => {
        const missing: string[] = [];
        for (const id of Object.keys(state.selected)) {
            const def = attrDefs[id];
            if (def?.photo_rule === "required") {
                const done = (state.attributeUploads[id] ?? []).some(
                    (r) => r.status === "done",
                );
                if (!done) missing.push(id);
            }
        }
        return missing;
    }, [state.selected, state.attributeUploads, attrDefs]);

    const canAdvance = useCallback(
        (step: number): boolean => {
            const s = state;
            switch (STEP_ORDER[step - 1]) {
                case "type":
                    return !!s.placeTypeId;
                case "basics":
                    return !!(s.titleAr.trim() || s.titleEn.trim());
                case "location":
                    // Merged city + area + location.
                    return (
                        !!s.cityId &&
                        !!s.cityAreaId &&
                        isValidUrl(s.locationUrl)
                    );
                case "pricing":
                    // Both the weekday and weekend rate are required.
                    return Number(s.price) > 0 && Number(s.weekendPrice) > 0;
                case "amenities":
                    return selectedCount >= 1;
                case "configure":
                    // Amenity details: every selected has a count ≥ 1.
                    return Object.values(s.selected).every((v) => v.count >= 1);
                case "photos":
                    // Photos: ≥ 5 total and every required section has one.
                    return (
                        donePhotoCount >= PHOTOS_MIN &&
                        missingRequiredSections.length === 0
                    );
                case "showcase":
                    // Showcase: at least one photo chosen for the listing (its
                    // first is the cover).
                    return s.featuredIds.length >= 1;
                case "rules":
                    return !!(s.checkInTime && s.checkOutTime);
                default:
                    return true;
            }
        },
        [state, selectedCount, donePhotoCount, missingRequiredSections],
    );

    // --- Payload assembly ---
    const buildPayload = useCallback(
        (kind: "draft" | "submit" | "edit"): HostPlacePayload => {
            const s = stateRef.current;
            const num = (v: string) => {
                const n = Math.round(Number(v));
                return Number.isFinite(n) && n > 0 ? n : 0;
            };
            const payload: HostPlacePayload = {
                place_type_id: s.placeTypeId,
                title_ar: s.titleAr.trim() || null,
                title_en: s.titleEn.trim() || null,
                description_ar: s.descAr.trim() || null,
                description_en: s.descEn.trim() || null,
                city_area_id: s.cityAreaId,
                // Two inputs (weekday / weekend) expand to all 7 days so the
                // backend contract is unchanged. Weekend = Thu/Fri/Sat.
                price: num(s.price),
                price_sunday: num(s.price),
                price_monday: num(s.price),
                price_tuesday: num(s.price),
                price_wednesday: num(s.price),
                price_thursday: num(s.weekendPrice),
                price_friday: num(s.weekendPrice),
                price_saturday: num(s.weekendPrice),
                check_in_time: s.checkInTime,
                check_out_time: s.checkOutTime,
                checkout_next_day: s.checkoutNextDay,
                max_guests: Math.min(50, Math.max(1, s.maxGuests)),
                rules_ar: s.rulesAr.trim() || null,
                rules_en: s.rulesEn.trim() || null,
                location_url: s.locationUrl.trim() || null,
                latitude: s.latitude,
                longitude: s.longitude,
                // Full desired state; drop blank rows. [] on a single-unit place.
                units: s.units
                    .map((u) => ({ id: u.id, name: u.name.trim() }))
                    .filter((u) => u.name.length > 0),
            };

            if (kind !== "edit") payload.draft_id = s.draftId;
            if (kind === "draft") payload.last_step = s.step;

            // Attributes: include once ≥1 selected (draft/submit). Edit is a full
            // replace, so always send the complete selection.
            const attrEntries = Object.entries(s.selected);
            if (kind === "edit" || attrEntries.length > 0) {
                payload.attributes = attrEntries.map(([attribute_id, sel]) => ({
                    attribute_id,
                    value: String(sel.count),
                    description: sel.description.trim(),
                }));
            }

            // Photos: build the grouped paths + positional featured markers.
            // Include once ≥1 upload is done (draft/submit); always on edit.
            const hasDone = allDoneRows(s).length > 0;
            if (kind === "edit" || hasDone) {
                const attribute_image_paths: Record<string, string[]> = {};
                for (const attrId of s.sectionOrder) {
                    // Skip none-rule amenity photos — the server discards them.
                    if (attrDefs[attrId]?.photo_rule === "none") continue;
                    const done = (s.attributeUploads[attrId] ?? []).filter(
                        (r) => r.status === "done" && r.path,
                    );
                    if (done.length > 0)
                        attribute_image_paths[attrId] = done.map(
                            (r) => r.path as string,
                        );
                }
                const extraDone = s.extraUploads.filter(
                    (r) => r.status === "done" && r.path,
                );
                const extra_image_paths = extraDone.map((r) => r.path as string);

                // Marker for a row id, computed against the SAME arrays just built.
                const markerFor = (rowId: string): string | null => {
                    for (const attrId of Object.keys(attribute_image_paths)) {
                        const done = (s.attributeUploads[attrId] ?? []).filter(
                            (r) => r.status === "done" && r.path,
                        );
                        const idx = done.findIndex((r) => r.id === rowId);
                        if (idx >= 0)
                            return `attribute_images.${attrId}.${idx}`;
                    }
                    const idx = extraDone.findIndex((r) => r.id === rowId);
                    if (idx >= 0) return `extra_images.${idx}`;
                    return null;
                };

                let featured = s.featuredIds
                    .map(markerFor)
                    .filter((m): m is string => m !== null)
                    .slice(0, FEATURED_MAX);
                // Always guarantee a cover: default to the first available photo.
                if (featured.length === 0) {
                    const firstAttr = Object.keys(attribute_image_paths)[0];
                    if (firstAttr) featured = [`attribute_images.${firstAttr}.0`];
                    else if (extra_image_paths.length > 0)
                        featured = ["extra_images.0"];
                }

                payload.attribute_image_paths = attribute_image_paths;
                payload.extra_image_paths = extra_image_paths;
                payload.featured = featured;
            }

            return payload;
        },
        [allDoneRows, attrDefs],
    );

    // Advance a step. No auto-save — the draft is only persisted when the host
    // chooses "Save changes" on close (see `saveDraft`).
    const goNext = useCallback(() => {
        setState((cur) =>
            cur.step >= TOTAL_STEPS
                ? cur
                : {
                      ...cur,
                      step: cur.step + 1,
                      maxStepReached: Math.max(
                          cur.maxStepReached,
                          cur.step + 1,
                      ),
                  },
        );
    }, []);

    const goBack = useCallback(() => {
        setState((s) => (s.step > 1 ? { ...s, step: s.step - 1 } : s));
    }, []);

    const goToStep = useCallback((n: number) => {
        setState((s) => {
            const clamped = Math.min(TOTAL_STEPS, Math.max(1, n));
            // Create mode can only jump to already-reached steps; edit is free.
            if (s.mode === "create" && clamped > s.maxStepReached) return s;
            return { ...s, step: clamped };
        });
    }, []);

    const mapApiError = useCallback((e: unknown): string => {
        if (e instanceof ApiError) {
            const errs = (e.payload as { errors?: Record<string, string[]> })
                ?.errors;
            const first = errs ? Object.values(errs)[0]?.[0] : undefined;
            return first || e.message || "Something went wrong";
        }
        return "Something went wrong";
    }, []);

    // Explicit draft save (create only) — used by the "Save changes" action on
    // close. Returns false and surfaces the error on failure so the caller can
    // keep the wizard open. A draft needs at least a place type.
    const saveDraft = useCallback(async (): Promise<boolean> => {
        if (stateRef.current.mode !== "create") return true;
        setSaving(true);
        setError(null);
        try {
            const res = await saveHostPlaceDraft(buildPayload("draft"));
            setState((s) => ({ ...s, draftId: res.id }));
            return true;
        } catch (e) {
            setError(mapApiError(e));
            return false;
        } finally {
            setSaving(false);
        }
    }, [buildPayload, mapApiError]);

    const submit = useCallback(async (): Promise<ApiHostPlaceResource | null> => {
        setSubmitting(true);
        setError(null);
        try {
            const s = stateRef.current;
            const res =
                s.mode === "edit" && s.placeId
                    ? await updateHostPlace(s.placeId, buildPayload("edit"))
                    : await submitHostPlace(buildPayload("submit"));
            return res;
        } catch (e) {
            setError(mapApiError(e));
            return null;
        } finally {
            setSubmitting(false);
        }
    }, [buildPayload, mapApiError]);

    const remove = useCallback(async (): Promise<boolean> => {
        const s = stateRef.current;
        if (!s.placeId) return false;
        setSubmitting(true);
        setError(null);
        try {
            await deleteHostPlace(s.placeId);
            return true;
        } catch (e) {
            setError(mapApiError(e));
            return false;
        } finally {
            setSubmitting(false);
        }
    }, [mapApiError]);

    const value = useMemo<WizardContextValue>(
        () => ({
            ready,
            loadError,
            placeTypes,
            cities,
            attributeGroups,
            attrDefs,
            commissionPct,
            state,
            patch,
            toggleAttribute,
            setAttrCount,
            setAttrDescription,
            reorderSections,
            reorderPhotos,
            reorderFeatured,
            addPhotos,
            retryPhoto,
            removePhoto,
            toggleFeatured,
            sectionRows,
            selectedCount,
            donePhotoCount,
            missingRequiredSections,
            canAdvance,
            saving,
            submitting,
            error,
            clearError: () => setError(null),
            setError,
            goNext,
            goBack,
            goToStep,
            saveDraft,
            submit,
            remove,
        }),
        [
            ready,
            loadError,
            placeTypes,
            cities,
            attributeGroups,
            attrDefs,
            commissionPct,
            state,
            patch,
            toggleAttribute,
            setAttrCount,
            setAttrDescription,
            reorderSections,
            reorderPhotos,
            reorderFeatured,
            addPhotos,
            retryPhoto,
            removePhoto,
            toggleFeatured,
            sectionRows,
            selectedCount,
            donePhotoCount,
            missingRequiredSections,
            canAdvance,
            saving,
            submitting,
            error,
            goNext,
            goBack,
            goToStep,
            saveDraft,
            submit,
            remove,
        ],
    );

    return (
        <WizardContext.Provider value={value}>
            {children}
        </WizardContext.Provider>
    );
}

// Rebuild wizard state from a fetched place (edit hydration / draft resume).
function hydrate(
    prev: WizardState,
    place: ApiHostPlaceResource,
    mode: WizardMode,
): WizardState {
    const dayStr = (n: number) => (n && n > 0 ? String(n) : "");
    const attributeUploads: Record<string, UploadRow[]> = {};
    const extraUploads: UploadRow[] = [];
    const sectionOrder: string[] = [];
    const featuredRows: { id: string; order: number }[] = [];

    for (const p of place.photos) {
        const row: UploadRow = {
            id: nextRowId(),
            status: "done",
            localUri: p.url,
            url: p.url,
            path: p.path,
        };
        if (p.place_attribute_id != null) {
            (attributeUploads[p.place_attribute_id] ??= []).push(row);
            if (!sectionOrder.includes(p.place_attribute_id))
                sectionOrder.push(p.place_attribute_id);
        } else {
            extraUploads.push(row);
        }
        if (p.featured_order != null)
            featuredRows.push({ id: row.id, order: p.featured_order });
    }

    const selected: Record<string, AttrSelection> = {};
    for (const a of place.attributes) {
        selected[a.attribute_id] = {
            count: Number(a.value) || 1,
            description: a.description ?? "",
        };
    }

    // sectionOrder must list every selected amenity: photo'd sections keep their
    // gallery order (from `sectionOrder` above), then the rest are appended.
    for (const a of place.attributes) {
        if (!sectionOrder.includes(a.attribute_id))
            sectionOrder.push(a.attribute_id);
    }

    // Resume (draft/rejected) jumps to last_step; edit starts at step 1.
    const startStep =
        mode === "edit" ? 1 : Math.min(TOTAL_STEPS, Math.max(1, place.last_step ?? 1));

    return {
        ...prev,
        mode,
        placeId: place.id,
        draftId: mode === "edit" ? null : place.id,
        step: startStep,
        maxStepReached: mode === "edit" ? TOTAL_STEPS : startStep,
        rejectionReason:
            place.review_status === "rejected" ? place.rejection_reason : null,
        placeTypeId: place.place_type_id,
        titleAr: place.title_ar ?? "",
        titleEn: place.title_en ?? "",
        descAr: place.description_ar ?? "",
        descEn: place.description_en ?? "",
        cityId: place.city_id,
        cityAreaId: place.city_area_id,
        locationUrl: place.location_url ?? "",
        latitude: place.latitude ?? null,
        longitude: place.longitude ?? null,
        price: place.price ? String(place.price) : "",
        // Weekend rate = the Fri price (all of Thu/Fri/Sat share it); fall back
        // to the base for places created before the two-tier model.
        weekendPrice:
            dayStr(place.price_friday) || (place.price ? String(place.price) : ""),
        checkInTime: place.check_in_time || "15:00",
        checkOutTime: place.check_out_time || "12:00",
        checkoutNextDay: place.checkout_next_day ?? true,
        maxGuests: place.max_guests ?? 1,
        rulesAr: place.rules_ar ?? "",
        rulesEn: place.rules_en ?? "",
        // Keep each id so renames don't detach existing bookings.
        units: (place.units ?? []).map((u) => ({ id: u.id, name: u.name })),
        selected,
        attributeUploads,
        extraUploads,
        sectionOrder,
        featuredIds: featuredRows
            .sort((a, b) => a.order - b.order)
            .map((r) => r.id),
    };
}
