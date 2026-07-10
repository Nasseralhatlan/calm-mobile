import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";

import { presignUpload } from "@/lib/api";

export interface PickedImage {
    uri: string;
    width: number;
    height: number;
}

/**
 * Open the OS photo library for a (multi-)selection. Returns [] if permission
 * is denied or the user cancels. `selectionLimit` caps how many can be picked
 * at once (the wizard also enforces the per-section cap of 10).
 */
export async function pickImages(
    selectionLimit: number,
): Promise<PickedImage[]> {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return [];
    const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: selectionLimit > 1,
        selectionLimit: Math.max(1, selectionLimit),
        // We compress ourselves below; keep the picked asset full quality.
        quality: 1,
    });
    if (res.canceled) return [];
    return res.assets.map((a) => ({
        uri: a.uri,
        width: a.width ?? 0,
        height: a.height ?? 0,
    }));
}

// Resize to a 2048px max edge and re-encode as JPEG (also converts HEIC → JPEG
// on iOS). Small images are only re-compressed, never upscaled.
async function compress(img: PickedImage): Promise<string> {
    const ctx = ImageManipulator.manipulate(img.uri);
    if (img.width && img.width > 2048) ctx.resize({ width: 2048 });
    const ref = await ctx.renderAsync();
    const out = await ref.saveAsync({ compress: 0.7, format: SaveFormat.JPEG });
    return out.uri;
}

/**
 * Compress → presign → PUT the bytes to S3. Returns the stored `path` (what goes
 * into wizard payloads) plus the `url` for local preview. Throws on any failure
 * so the caller can mark the upload row `failed` and offer a retry — only
 * successfully-uploaded paths are ever sent.
 */
export async function uploadImage(
    img: PickedImage,
): Promise<{ path: string; url: string }> {
    const uri = await compress(img);
    const filename = uri.split("/").pop() || "photo.jpg";
    const presign = await presignUpload({ filename, mime: "image/jpeg" });
    // The S3 PUT is a raw, self-authorizing request — it does NOT go through the
    // enveloped api transport, and sends no Authorization header.
    const blob = await (await fetch(uri)).blob();
    const put = await fetch(presign.put_url, {
        method: "PUT",
        headers: {
            // Must exactly match the presigned mime, and the ACL is part of the
            // signature — both are mandatory.
            "Content-Type": presign.mime,
            "x-amz-acl": "public-read",
        },
        body: blob,
    });
    if (!put.ok) {
        throw new Error(`S3 upload failed (${put.status})`);
    }
    return { path: presign.path, url: presign.public_url };
}
