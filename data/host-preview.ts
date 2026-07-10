import { useCallback, useEffect, useMemo, useState } from "react";

import { adaptApiPlaceToListing } from "@/data/place-adapter";
import type { Listing } from "@/data/types";
import {
    getAttributeGroups,
    getCities,
    getHostPlace,
    getPlaceTypes,
    type ApiCity,
    type ApiHostPlaceResource,
    type ApiPlaceDetail,
    type ApiPlaceType,
    type ApiWizardAttributeGroup,
    type WeekDay,
} from "@/lib/api";

interface RefData {
    types: ApiPlaceType[];
    cities: ApiCity[];
    groups: ApiWizardAttributeGroup[];
}

/**
 * Build a synthetic `ApiPlaceDetail` from the host's editable place resource +
 * reference data, so the EXISTING customer detail screen can render a host's
 * listing before it's published (drafts/pending included) — no code duplication.
 * Missing customer-only bits (reviews, likes, rating, host profile) are stubbed.
 */
export function hostPlaceToApiDetail(
    res: ApiHostPlaceResource,
    ref: RefData,
): ApiPlaceDetail {
    const type =
        ref.types.find((tp) => tp.id === res.place_type_id) ?? {
            id: res.place_type_id ?? "",
            name_en: "",
            name_ar: "",
            icon: "🏡",
        };
    const city =
        ref.cities.find((c) => c.id === res.city_id) ?? {
            id: res.city_id ?? "",
            name_en: "",
            name_ar: "",
            avatar: "",
            country_id: "",
        };
    const cityArea =
        city.areas?.find((a) => a.id === res.city_area_id) ??
        (res.city_area_id
            ? { id: res.city_area_id, name_en: "", name_ar: "" }
            : null);

    // Flatten the wizard attribute catalog → per-id { def, group }.
    const defs = new Map<
        string,
        { def: ApiWizardAttributeGroup["attributes"][number]; group: ApiWizardAttributeGroup }
    >();
    for (const g of ref.groups)
        for (const a of g.attributes) defs.set(a.id, { def: a, group: g });

    const photos = res.photos.map((p) => ({
        id: p.path,
        url: p.url,
        attribute_id: p.place_attribute_id,
        sort_order: p.sort_order,
        featured_order: p.featured_order,
    }));

    const featured_photos = res.photos
        .filter((p) => p.featured_order != null)
        .sort((a, b) => (a.featured_order ?? 0) - (b.featured_order ?? 0))
        .map((p) => ({
            id: p.path,
            url: p.url,
            attribute_id: p.place_attribute_id,
        }));

    const cover_photo_url = featured_photos[0]?.url ?? photos[0]?.url ?? null;

    const per_day_prices: Record<WeekDay, number> = {
        sunday: res.price_sunday,
        monday: res.price_monday,
        tuesday: res.price_tuesday,
        wednesday: res.price_wednesday,
        thursday: res.price_thursday,
        friday: res.price_friday,
        saturday: res.price_saturday,
    };

    const attributes = res.attributes.map((a) => {
        const found = defs.get(a.attribute_id);
        return {
            id: a.attribute_id,
            value: a.value,
            description: a.description,
            attribute: {
                id: a.attribute_id,
                name_en: found?.def.name_en ?? "",
                name_ar: found?.def.name_ar ?? "",
                icon: found?.def.icon ?? null,
                type: found?.def.type ?? "boolean",
                is_highlighted: found?.def.is_highlighted ?? false,
                sort_order: found?.def.sort_order ?? 0,
                group: {
                    id: found?.group.id ?? "",
                    name_en: found?.group.name_en ?? "",
                    name_ar: found?.group.name_ar ?? "",
                },
            },
        };
    });

    // Group photos by attribute (null = general) for the "view images" section.
    const groupsByAttr = new Map<string | null, typeof photos>();
    for (const p of photos) {
        const key = p.attribute_id ?? null;
        const arr = groupsByAttr.get(key) ?? [];
        arr.push(p);
        groupsByAttr.set(key, arr);
    }
    const photo_groups = Array.from(groupsByAttr.entries()).map(
        ([attrId, ps]) => {
            const found = attrId ? defs.get(attrId) : null;
            return {
                attribute_id: attrId,
                attribute: found
                    ? {
                          id: attrId as string,
                          name_en: found.def.name_en,
                          name_ar: found.def.name_ar,
                          icon: found.def.icon,
                      }
                    : null,
                min_sort_order: Math.min(...ps.map((p) => p.sort_order)),
                photos: ps.map((p) => ({
                    id: p.id,
                    url: p.url,
                    sort_order: p.sort_order,
                    featured_order: p.featured_order,
                })),
            };
        },
    );

    return {
        id: res.id,
        title: res.title_ar || res.title_en || "",
        title_ar: res.title_ar,
        title_en: res.title_en,
        description: res.description_ar || res.description_en || "",
        description_ar: res.description_ar,
        description_en: res.description_en,
        rules_ar: res.rules_ar,
        rules_en: res.rules_en,
        rules: res.rules_ar || res.rules_en || null,
        price: res.price,
        per_day_prices,
        check_in_time: res.check_in_time,
        check_out_time: res.check_out_time,
        checkout_next_day: res.checkout_next_day,
        max_guests: res.max_guests,
        cover_photo_url,
        photos,
        featured_photos,
        type,
        city,
        city_area: cityArea,
        likes_count: 0,
        rating: { avg: null, count: 0 },
        is_liked: false,
        created_at: res.created_at,
        attributes,
        photo_groups,
        reviews_recent: [],
        host: { id: "", name: "", joined_at: res.created_at },
    };
}

export interface HostPreviewResult {
    listing: Listing | undefined;
    apiDetail: ApiPlaceDetail | null;
    // The raw host resource — carries review_status / status for the action bar.
    resource: ApiHostPlaceResource | null;
    loading: boolean;
    error: boolean;
    reload: () => void;
}

/**
 * Fetch a host place + reference data and adapt it to the shapes the customer
 * detail screen consumes. Pass `undefined` to no-op (so the screen can call it
 * unconditionally alongside the normal listing hook and pick by preview flag).
 */
export function useHostPreview(id: string | undefined): HostPreviewResult {
    const [apiDetail, setApiDetail] = useState<ApiPlaceDetail | null>(null);
    const [resource, setResource] = useState<ApiHostPlaceResource | null>(null);
    const [loading, setLoading] = useState<boolean>(!!id);
    const [error, setError] = useState(false);
    const [nonce, setNonce] = useState(0);

    useEffect(() => {
        if (!id) {
            setApiDetail(null);
            setResource(null);
            setLoading(false);
            return;
        }
        let active = true;
        setLoading(true);
        setError(false);
        Promise.all([
            getHostPlace(id),
            getPlaceTypes(),
            getCities(),
            getAttributeGroups(),
        ])
            .then(([res, types, cities, groups]) => {
                if (!active) return;
                setResource(res);
                setApiDetail(
                    hostPlaceToApiDetail(res, { types, cities, groups }),
                );
            })
            .catch(() => {
                if (active) setError(true);
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, [id, nonce]);

    const listing = useMemo<Listing | undefined>(
        () => (apiDetail ? adaptApiPlaceToListing(apiDetail, apiDetail) : undefined),
        [apiDetail],
    );

    const reload = useCallback(() => setNonce((n) => n + 1), []);

    return { listing, apiDetail, resource, loading, error, reload };
}
