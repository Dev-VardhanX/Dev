"""
Prepares clean RGBA cutout, sclera-filled base portrait, iris cutouts,
anti-aliased eyelid masks, and eye_config.json from avator.png.

Run from workspace root:
    python scripts/prepare_assets.py
"""
from __future__ import annotations

import json
import os
from pathlib import Path

import cv2
import numpy as np
from scipy.ndimage import distance_transform_edt

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "avator.png"
OUT_DIR = ROOT / "public" / "assets"
QA_DIR = Path(os.environ.get("PORTRAIT_QA_DIR", ROOT / "scratch"))

# Exact measured eye geometry in 1254x1254 pixel coordinates (avator.png)
EYES = {
    "left": {
        "center": (541.9, 413.2),
        "radius": 18.8,
        "max_shift": (10.5, 4.8),
        # Closed polygon along the wet inner edge of the upper & lower eyelids
        "contour": [
            (494.0, 421.0),
            (501.0, 415.5),
            (511.0, 410.5),
            (522.0, 407.2),
            (534.0, 405.5),
            (546.0, 405.2),
            (558.0, 407.0),
            (569.0, 410.5),
            (579.0, 415.0),
            (587.0, 419.5),
            (592.0, 423.0),
            (586.0, 426.2),
            (576.0, 428.8),
            (564.0, 430.6),
            (550.0, 431.7),
            (536.0, 431.6),
            (522.0, 429.8),
            (510.0, 427.0),
            (500.0, 423.5),
        ],
    },
    "right": {
        "center": (736.4, 411.8),
        "radius": 18.5,
        "max_shift": (10.5, 4.8),
        "contour": [
            (690.5, 423.0),
            (696.5, 418.0),
            (705.5, 412.2),
            (716.5, 407.5),
            (728.0, 404.8),
            (740.0, 404.2),
            (752.0, 405.5),
            (763.5, 408.8),
            (773.5, 413.0),
            (781.5, 417.5),
            (786.5, 421.2),
            (779.5, 424.5),
            (769.5, 427.0),
            (757.5, 428.9),
            (744.0, 430.2),
            (730.0, 430.0),
            (717.0, 428.6),
            (705.5, 426.5),
            (696.5, 424.8),
        ],
    },
}

IRIS_CANVAS_SIZE = 112  # High-res padded crop around each iris (center at 55.5, 55.5)


def smooth_polygon(points: list[tuple[float, float]], samples_per_seg: int = 8) -> np.ndarray:
    """Catmull-Rom closed spline for smooth subpixel eyelid contours."""
    pts = np.asarray(points, dtype=np.float64)
    n = len(pts)
    out = []
    for i in range(n):
        p0 = pts[(i - 1) % n]
        p1 = pts[i]
        p2 = pts[(i + 1) % n]
        p3 = pts[(i + 2) % n]
        for s in range(samples_per_seg):
            t = s / samples_per_seg
            t2 = t * t
            t3 = t2 * t
            p = 0.5 * (
                (2.0 * p1)
                + (-p0 + p2) * t
                + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2
                + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * t3
            )
            out.append(p)
    return np.asarray(out, dtype=np.float64)


def remove_flat_blue_background(rgb: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """
    Analytically unmixes the uniform sky-blue backdrop preserving delicate hair wisps,
    removing blue spill, and bleeding foreground RGB into transparent pixels so WebGL
    bilinear sampling never shows dark or blue halos.
    """
    h, w, _ = rgb.shape
    f = rgb.astype(np.float32)

    # Estimate flat background RGB robustly from clean corner patches
    samples = np.concatenate(
        [
            f[:80, :80].reshape(-1, 3),
            f[:80, -80:].reshape(-1, 3),
            f[h // 2 - 40 : h // 2 + 40, :40].reshape(-1, 3),
            f[h // 2 - 40 : h // 2 + 40, -40:].reshape(-1, 3),
        ],
        axis=0,
    )
    bg = np.median(samples, axis=0)  # ~ [163, 217, 251]
    print(f"Estimated flat background RGB: {bg.round(2).tolist()}")

    # Sky blue has strong (B - R) ≈ +88 and positive (G - R) ≈ +54, while hair/skin/pink shirt have B - R <= ~5
    br = f[..., 2] - f[..., 0]
    bg_br = float(bg[2] - bg[0])
    dist = np.linalg.norm(f - bg[None, None, :], axis=2)

    # Identify guaranteed pure background seeds connected to image borders
    obvious_bg = (dist < 18.0) | ((br > bg_br * 0.68) & (f[..., 2] > 180.0))
    # Also catch small trapped sky-blue pockets between hair curls (strict threshold so no skin/eye pixel triggers)
    trapped_sky = (br > 34.0) & (f[..., 2] > 145.0) & (f[..., 1] > 125.0) & (f[..., 2] > f[..., 1])

    # Connected components for exterior background starting from border pixels
    num_labels, labels = cv2.connectedComponents((obvious_bg | trapped_sky).astype(np.uint8))
    border_labels = set(np.unique(np.concatenate([labels[0, :], labels[-1, :], labels[:, 0], labels[:, -1]])))
    border_labels.discard(0)
    exterior_bg = np.isin(labels, list(border_labels))

    # Build a generous candidate region for fractional alpha unmixing:
    # exterior background dilated by 6 px + any trapped blue hair pockets
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13))
    band = cv2.dilate(exterior_bg.astype(np.uint8), kernel) > 0
    candidate = band | trapped_sky

    # Linear matting using blue-minus-red excess:
    # For C = alpha*F + (1-alpha)*B, if F is neutral/warm (F_b - F_r <= f_br_fg),
    # then C_b - C_r = alpha*(F_b - F_r) + (1-alpha)*(B_b - B_r)
    # => bg_frac ≈ (br - f_br_fg) / (bg_br - f_br_fg)
    # Hair & shirt edges have slightly negative F_b - F_r (~ -6 to -50).
    # Using f_br_lo = -2.0 cleanly separates soft sky-blue AA pixels around dark hair wisps.
    f_br_lo = -2.0
    f_br_hi = bg_br - 6.0
    alpha_br = 1.0 - np.clip((br - f_br_lo) / (f_br_hi - f_br_lo), 0.0, 1.0)

    # Also factor Euclidean color distance for dark-ish very faint hair strands
    # Pure bg -> dist ~ 0; pure black hair -> dist ~ 370
    alpha_dist = np.clip((dist - 12.0) / 58.0, 0.0, 1.0)
    # Smoothly combine: inside strong blue areas use alpha_br, clamp tiny noise (<0.05) to 0
    alpha_mat = np.where(br > 6.0, np.minimum(alpha_br, np.maximum(alpha_dist, alpha_br * 0.90)), 1.0)
    alpha_mat = np.where(alpha_mat < 0.05, 0.0, alpha_mat)
    alpha_mat = np.where(alpha_mat > 0.98, 1.0, alpha_mat)

    # Only apply unmixed alpha in the candidate region (so interior portrait is strictly 100% opaque)
    alpha = np.where(candidate, alpha_mat, 1.0).astype(np.float32)

    # Extra clean-up: clear isolated blue pockets strictly inside hair silhouette (not touching face/shirt)
    hair_pocket = (br > 18.0) & (f[..., 2] > 110.0)
    alpha = np.where(hair_pocket, np.minimum(alpha, alpha_mat), alpha)

    # Gentle safeguard: keep torso/face solid (no alpha < 1 below ~62% height inside central width)
    yy, xx = np.mgrid[0:h, 0:w]
    solid_torso = (yy > int(h * 0.62)) & (xx > int(w * 0.24)) & (xx < int(w * 0.76))
    alpha = np.where(solid_torso & (br < 20.0), 1.0, alpha)

    # Remove tiny stray 1-2px floating alpha dust specks far from the body
    solid_mask = (alpha > 0.15).astype(np.uint8)
    n_cc, cc_labels, stats, _ = cv2.connectedComponentsWithStats(solid_mask, connectivity=8)
    keep = np.zeros_like(solid_mask)
    largest = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
    keep[cc_labels == largest] = 1
    keep_dil = cv2.dilate(keep, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
    alpha = np.where(keep_dil > 0, alpha, 0.0)

    # Color decontamination for edge pixels: solve F = (C - (1 - a) * B) / a
    decontam = f.copy()
    edge = (alpha > 0.03) & (alpha < 0.99)
    a_safe = np.maximum(alpha[..., None], 0.16)
    solved = (f - (1.0 - alpha[..., None]) * bg[None, None, :]) / a_safe
    solved = np.clip(solved, 0.0, 255.0)
    # Suppress residual blue spill on semi-transparent hair strands & shirt collar edges
    max_b_hair = np.maximum(solved[..., 0], solved[..., 1]) + 2.0
    blue_spill = (solved[..., 2] > max_b_hair) & (alpha < 0.92)
    solved[..., 2] = np.where(blue_spill, max_b_hair, solved[..., 2])
    decontam = np.where(edge[..., None], solved, f)

    # In the hair zone (upper ~58%, outside ears/skin), replace pale bright semi-transparent
    # AA fringe pixels with the nearest confident dark-hair pixel color so hair tips never glow white!
    core_hair = (alpha > 0.88) & (yy < int(h * 0.586)) & (f[..., 0] < 95.0) & ((f[..., 0] - f[..., 2]) < 28.0)
    if np.any(core_hair):
        _, hair_idx = distance_transform_edt(~core_hair, return_indices=True)
        nearest_hair_rgb = f[hair_idx[0], hair_idx[1]]
        is_hair_edge = (yy < int(h * 0.577)) & (alpha < 0.82) & (alpha > 0.0) & ((f[..., 0] - f[..., 2]) < 24.0)
        # Blend edge RGB toward nearest true hair tone proportionally to transparency
        hair_w = np.clip((0.88 - alpha) / 0.55, 0.0, 1.0)[..., None] * is_hair_edge[..., None]
        # Avoid darkening ears (proportional to portrait width/height)
        in_ear = (yy > int(h * 0.31)) & (yy < int(h * 0.476)) & (
            ((xx > int(w * 0.265)) & (xx < int(w * 0.37))) | ((xx > int(w * 0.632)) & (xx < int(w * 0.737)))
        )
        hair_w = np.where(in_ear[..., None], 0.0, hair_w)
        decontam = decontam * (1.0 - hair_w) + nearest_hair_rgb * hair_w

    # Also softly despill solid-ish 1px border touching transparent pixels (e.g. pink collar edge & dark hair tips)
    near_trans = cv2.dilate((alpha < 0.7).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
    edge_spill = near_trans & (alpha >= 0.8) & (decontam[..., 2] > np.maximum(decontam[..., 0], decontam[..., 1]) + 2.0)
    decontam[..., 2] = np.where(
        edge_spill,
        np.minimum(decontam[..., 2], np.maximum(decontam[..., 0], decontam[..., 1]) + 2.0),
        decontam[..., 2],
    )

    # Bleed clean foreground RGB outward into transparent pixels via nearest-neighbor EDT
    # so WebGL linear filtering NEVER samples black/blue background pixels!
    good_fg = alpha > 0.45
    _, indices = distance_transform_edt(~good_fg, return_indices=True)
    bled = decontam[indices[0], indices[1]]
    out_rgb = np.where((alpha > 0.45)[..., None], decontam, bled)

    return np.clip(out_rgb, 0, 255).astype(np.uint8), np.clip(alpha * 255.0, 0, 255).astype(np.uint8)


def build_eye_mask_supersampled(shape_hw: tuple[int, int], contour: np.ndarray, supersample: int = 4) -> np.ndarray:
    h, w = shape_hw
    mask_hi = np.zeros((h * supersample, w * supersample), dtype=np.uint8)
    pts_hi = np.round(contour * supersample).astype(np.int32)
    cv2.fillPoly(mask_hi, [pts_hi], 255, lineType=cv2.LINE_AA)
    mask = cv2.resize(mask_hi, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32) / 255.0
    # Slight 0.6px Gaussian feather for silky blending inside eyelid rim
    mask = cv2.GaussianBlur(mask, (3, 3), 0.65)
    return np.clip(mask, 0.0, 1.0)


def fill_sclera_for_eye(
    rgb: np.ndarray,
    eye_mask: np.ndarray,
    center: tuple[float, float],
    radius: float,
) -> np.ndarray:
    """
    Removes the dark iris & limbal ring inside the eye opening and fills with smooth,
    naturally shaded sclera (slightly pinker at corners, warmer/brighter near center,
    gently shaded directly beneath the upper eyelid) matching the original sclera pixels.
    """
    out = rgb.astype(np.float32).copy()
    h, w, _ = rgb.shape
    cx, cy = center

    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    dist = np.hypot(xx - cx, yy - cy)

    # Region to replace: strictly inside the eye opening AND covering the iris + soft limbal halo
    # Plus sample genuine sclera pixels inside the eye opening outside radius + 3.0px
    in_eye = eye_mask > 0.35
    iris_hole = (dist < radius + 3.2) & (eye_mask > 0.02)

    # Exclude dark corner shadows / eyelashes from sclera color donors
    luma = 0.299 * out[..., 0] + 0.587 * out[..., 1] + 0.114 * out[..., 2]
    sclera_donors = in_eye & (dist > radius + 2.8) & (luma > 95.0)
    if np.count_nonzero(sclera_donors) < 20:
        sclera_donors = in_eye & (dist > radius + 2.0)

    # Fit a smooth quadratic/linear color plane (R, G, B) across horizontal & vertical sclera samples
    # so the brightness gradient matches left-to-right corners and top-to-bottom eyelid shadow naturally!
    res_scale = w / 1092.0
    dy_pts, dx_pts = np.where(sclera_donors)
    nx = (dx_pts - cx) / (42.0 * res_scale)
    ny = (dy_pts - cy) / (14.0 * res_scale)
    # Regularized design matrix [1, nx, nx^2, ny] so interpolation never overshoots wildly
    X = np.stack([np.ones_like(nx), nx, nx * nx, ny], axis=1)
    reg = np.diag([0.0, 2.0, 12.0, 8.0])
    vals = out[dy_pts, dx_pts]  # (N, 3)

    coef = np.linalg.solve(X.T @ X + reg, X.T @ vals)

    # Crop tightly around the eye (proportional to image size)
    pad_x = int(round(52 * res_scale))
    pad_y = int(round(22 * res_scale))
    x0, x1 = max(0, int(cx - pad_x)), min(w, int(cx + pad_x))
    y0, y1 = max(0, int(cy - pad_y)), min(h, int(cy + pad_y))
    sub_x = (xx[y0:y1, x0:x1] - cx) / (42.0 * res_scale)
    sub_y = (yy[y0:y1, x0:x1] - cy) / (14.0 * res_scale)

    pred = (
        coef[0][None, None, :]
        + coef[1][None, None, :] * sub_x[..., None]
        + coef[2][None, None, :] * (sub_x * sub_x)[..., None]
        + coef[3][None, None, :] * sub_y[..., None]
    )

    # Keep natural brightness of eye white (slightly brighter, gently cleaner neutral ivory toward eyeball center)
    donor_p75 = np.percentile(vals, 72, axis=0)
    # Remove tiny pink cast in the bright eyeball dome so sclera looks naturally clean white-ivory
    target_bright = np.array(
        [
            min(226.0, donor_p75[0] * 1.04 + 6.0),
            min(216.0, donor_p75[1] * 1.09 + 10.0),
            min(212.0, donor_p75[2] * 1.11 + 12.0),
        ],
        dtype=np.float32,
    )
    center_weight = np.exp(-0.5 * ((sub_x / 0.72) ** 2 + (sub_y / 1.05) ** 2))[..., None]
    sclera_fill = pred * (1.0 - 0.62 * center_weight) + target_bright * (0.62 * center_weight)

    # Add subtle micro grain so the filled sclera doesn't look flat/plastic
    rng = np.random.default_rng(42 + int(cx))
    grain = rng.normal(0.0, 1.1, size=(y1 - y0, x1 - x0, 1)).astype(np.float32)
    sclera_fill = np.clip(sclera_fill + grain, 0.0, 255.0)

    # Blend seamlessly with existing sclera near iris boundary using wide feathered mask
    sub_hole = iris_hole[y0:y1, x0:x1].astype(np.float32)
    sub_mask = eye_mask[y0:y1, x0:x1]
    sub_dist = dist[y0:y1, x0:x1]
    # Replace completely inside radius + 2.5 (old dark limbus), feather smoothly out to radius + 7.5
    radial_w = np.clip((radius + 7.5 - sub_dist) / 5.0, 0.0, 1.0)
    blend_w = radial_w * np.clip(sub_mask * 1.2, 0.0, 1.0)
    blend_w = cv2.GaussianBlur(blend_w, (5, 5), 1.0) * np.clip(sub_mask * 1.25, 0.0, 1.0)
    blend_w = np.clip(blend_w, 0.0, 1.0)

    # Gently preserve natural vertical upper-eyelid shadow on the filled sclera
    # Measure top y of eye opening per column
    for c in range(x1 - x0):
        col_m = sub_mask[:, c]
        ys = np.where(col_m > 0.2)[0]
        if len(ys) > 0:
            top_y = ys[0]
            rel = np.arange(y1 - y0, dtype=np.float32) - float(top_y)
            # Soft shadow just beneath the upper eyelid (top ~6 px)
            sh = 1.0 - 0.30 * np.exp(-np.clip(rel, 0.0, 30.0) / 3.4)
            sh = np.where(rel < 0.0, 0.70, sh)
            sclera_fill[:, c, :] *= sh[:, None]

    # Also apply a tiny soft match for any dark tear-duct transition
    sub_orig = out[y0:y1, x0:x1]
    # Avoid replacing genuine dark eyelashes on top if eye_mask barely grazes them
    out[y0:y1, x0:x1] = sub_orig * (1.0 - blend_w[..., None]) + sclera_fill * blend_w[..., None]
    _ = sub_hole
    return np.clip(out, 0, 255).astype(np.uint8)


def extract_iris_patch(
    rgb: np.ndarray,
    eye_mask: np.ndarray,
    center: tuple[float, float],
    radius: float,
) -> np.ndarray:
    """
    Extracts a high-resolution RGBA iris cutout centered on (IRIS_CANVAS_SIZE/2 - 0.5).
    Reconstructs the small upper arc tucked behind the upper eyelid by smoothly
    mirroring/sampling the lower iris texture + dark limbal ring so looking DOWN
    never exposes a chopped flat edge.
    """
    cx, cy = center
    sz = IRIS_CANVAS_SIZE
    half = (sz - 1) / 2.0
    scale = 2.0  # 2x resolution patch for crisp WebGL filtering (1 canvas px = 0.5 source px)

    yy, xx = np.mgrid[0:sz, 0:sz].astype(np.float32)
    dx = (xx - half) / scale
    dy = (yy - half) / scale
    src_x = cx + dx
    src_y = cy + dy
    r = np.hypot(dx, dy)

    # Sample source RGB with cubic interpolation
    patch_rgb = cv2.remap(
        rgb.astype(np.float32),
        src_x.astype(np.float32),
        src_y.astype(np.float32),
        interpolation=cv2.INTER_CUBIC,
        borderMode=cv2.BORDER_REPLICATE,
    )
    # Sample whether the source pixel is cleanly unobstructed inside the eye opening
    # Shrink eye_mask slightly at top so we don't grab upper eyelash pixels into the iris
    src_mask = cv2.remap(
        eye_mask.astype(np.float32),
        src_x.astype(np.float32),
        src_y.astype(np.float32),
        interpolation=cv2.INTER_LINEAR,
        borderMode=cv2.BORDER_CONSTANT,
        borderValue=0.0,
    )

    # Sample mirrored lower-half iris for reconstructing the upper rim tucked under the upper lid
    mir_y = cy + np.abs(dy)
    mir_rgb = cv2.remap(
        rgb.astype(np.float32),
        src_x.astype(np.float32),
        mir_y.astype(np.float32),
        interpolation=cv2.INTER_CUBIC,
        borderMode=cv2.BORDER_REPLICATE,
    )
    # Upper iris is naturally slightly darker than lower iris under the upper eyelid
    mir_rgb = mir_rgb * 0.72

    # Estimate how far below the upper lid edge each pixel is (clean zone starts ~3px inside the mask)
    lid_y_dist = np.zeros_like(src_mask)
    # Erode eye_mask downward gently: shift mask down by 2.5 source px to check top clearance
    src_mask_up = cv2.remap(
        eye_mask.astype(np.float32),
        src_x.astype(np.float32),
        (src_y - 2.6).astype(np.float32),
        interpolation=cv2.INTER_LINEAR,
        borderMode=cv2.BORDER_CONSTANT,
        borderValue=0.0,
    )
    lid_y_dist = src_mask * src_mask_up

    # For top half (dy < -1.0) where the upper lid occludes the iris, blend in mirrored dark iris
    occluded_top = np.where(dy < -1.0, 1.0 - np.clip(lid_y_dist, 0.0, 1.0), 0.0)
    occluded_top = cv2.GaussianBlur(occluded_top.astype(np.float32), (5, 5), 1.4)
    # Keep reconstructed color rich dark brown at the limbal ring (near radius)
    limbal_darken = 1.0 - 0.35 * np.clip((r - (radius - 3.5)) / 3.5, 0.0, 1.0)
    mir_shaded = mir_rgb * limbal_darken[..., None]

    # Only blend the upper reconstructed patch where it's actually near the iris
    final_rgb = patch_rgb * (1.0 - occluded_top[..., None]) + mir_shaded * occluded_top[..., None]

    # Clean outer limbal rim: if any outer pixel (r > radius - 2.0) is bright skin/sclera bleed,
    # pull it smoothly toward rich dark brown limbal ring color so the iris edge stays crisp!
    luma_patch = 0.299 * final_rgb[..., 0] + 0.587 * final_rgb[..., 1] + 0.114 * final_rgb[..., 2]
    rim_zone = np.clip((r - (radius - 2.2)) / 1.8, 0.0, 1.0)
    bleed_mask = np.clip((luma_patch - 68.0) / 55.0, 0.0, 1.0) * rim_zone
    dark_limbus = np.array([34.0, 20.0, 14.0], dtype=np.float32)[None, None, :]
    final_rgb = final_rgb * (1.0 - 0.85 * bleed_mask[..., None]) + dark_limbus * (0.85 * bleed_mask[..., None])

    # Soft circular alpha feather at the exact iris limbal border
    alpha = np.clip((radius + 0.35 - r) / 1.35, 0.0, 1.0)

    # Bleed edge RGB outward into transparent pixels so linear sampling never shows bright/black rings
    good = alpha > 0.55
    _, idx = distance_transform_edt(~good, return_indices=True)
    bled_rgb = final_rgb[idx[0], idx[1]]
    out_rgb = np.where((alpha > 0.55)[..., None], final_rgb, bled_rgb)

    rgba = np.dstack(
        [
            np.clip(out_rgb, 0, 255).astype(np.uint8),
            np.clip(alpha * 255.0, 0, 255).astype(np.uint8),
        ]
    )
    return rgba, scale


def build_eyelid_shadow_map(shape_hw: tuple[int, int], left_mask: np.ndarray, right_mask: np.ndarray) -> np.ndarray:
    """
    Computes a subtle ambient-occlusion shadow directly beneath each upper eyelid
    (1.0 = no extra shadow, ~0.70 = subtle upper lid shadow) so the moving iris
    looks tucked realistically beneath the upper eyelashes.
    """
    h, w = shape_hw
    shadow = np.ones((h, w), dtype=np.float32)

    for m in (left_mask, right_mask):
        ys_all, xs_all = np.where(m > 0.15)
        if len(xs_all) == 0:
            continue
        x0, x1 = xs_all.min(), xs_all.max() + 1
        y0, y1 = max(0, ys_all.min() - 2), min(h, ys_all.max() + 4)
        sub_m = m[y0:y1, x0:x1]
        local_sh = np.ones_like(sub_m)
        for c in range(x1 - x0):
            ys = np.where(sub_m[:, c] > 0.25)[0]
            if len(ys) == 0:
                continue
            top_y = ys[0]
            rel = np.arange(y1 - y0, dtype=np.float32) - float(top_y)
            # Only softly shade the top ~4.5 px inside the opening
            sh_col = 1.0 - 0.22 * np.exp(-np.clip(rel, 0.0, 24.0) / 2.6)
            sh_col = np.where(rel < 0.0, 0.78, sh_col)
            local_sh[:, c] = sh_col
        local_sh = cv2.GaussianBlur(local_sh, (5, 5), 1.0)
        shadow[y0:y1, x0:x1] = np.minimum(shadow[y0:y1, x0:x1], local_sh)

    return np.clip(shadow, 0.0, 1.0)


def composite_qa_preview(
    base_rgba: np.ndarray,
    iris_left: np.ndarray,
    iris_right: np.ndarray,
    left_mask: np.ndarray,
    right_mask: np.ndarray,
    shadow: np.ndarray,
    iris_scale: float,
    shift_px: tuple[float, float] = (0.0, 0.0),
) -> np.ndarray:
    """CPU reference compositor matching the exact Three.js fragment shader logic."""
    out = base_rgba[..., :3].astype(np.float32).copy()
    sz = iris_left.shape[0]
    half = (sz - 1) / 2.0
    h, w, _ = out.shape
    sx, sy = shift_px

    for name, iris_rgba, mask in [("left", iris_left, left_mask), ("right", iris_right, right_mask)]:
        cx, cy = EYES[name]["center"]
        # Target box covering eye opening
        x0, x1 = max(0, int(cx - 50)), min(w, int(cx + 50))
        y0, y1 = max(0, int(cy - 24)), min(h, int(cy + 24))
        yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)

        ix = (xx - (cx + sx)) * iris_scale + half
        iy = (yy - (cy + sy)) * iris_scale + half
        sampled_iris = cv2.remap(
            iris_rgba.astype(np.float32),
            ix,
            iy,
            interpolation=cv2.INTER_LINEAR,
            borderMode=cv2.BORDER_CONSTANT,
            borderValue=(0, 0, 0, 0),
        )
        i_rgb = sampled_iris[..., :3]
        i_a = (sampled_iris[..., 3] / 255.0) * mask[y0:y1, x0:x1]
        # Apply subtle eyelid shadow onto iris just like shader
        sh = shadow[y0:y1, x0:x1]
        i_rgb_sh = i_rgb * (0.45 + 0.55 * sh[..., None])
        out[y0:y1, x0:x1] = out[y0:y1, x0:x1] * (1.0 - i_a[..., None]) + i_rgb_sh * i_a[..., None]

    return np.clip(out, 0, 255).astype(np.uint8)


def alpha_over(fg_rgb: np.ndarray, alpha_u8: np.ndarray, bg_rgb: tuple[int, int, int]) -> np.ndarray:
    a = (alpha_u8.astype(np.float32) / 255.0)[..., None]
    bg = np.array(bg_rgb, dtype=np.float32)[None, None, :]
    return np.clip(fg_rgb.astype(np.float32) * a + bg * (1.0 - a), 0, 255).astype(np.uint8)


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    QA_DIR.mkdir(parents=True, exist_ok=True)

    bgr = cv2.imread(str(SRC))
    if bgr is None:
        raise FileNotFoundError(f"Could not read {SRC}")
    rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
    h, w, _ = rgb.shape
    print(f"Loaded {SRC.name}: {w}x{h}")

    # 1. Remove flat blue background with color decontamination
    fg_rgb, alpha_u8 = remove_flat_blue_background(rgb)

    # 2. Build smooth eyelid masks
    left_poly = smooth_polygon(EYES["left"]["contour"])
    right_poly = smooth_polygon(EYES["right"]["contour"])
    left_mask = build_eye_mask_supersampled((h, w), left_poly)
    right_mask = build_eye_mask_supersampled((h, w), right_poly)
    shadow_map = build_eyelid_shadow_map((h, w), left_mask, right_mask)

    # 3. Extract clean iris patches BEFORE removing irises from base texture
    iris_left_rgba, iris_scale = extract_iris_patch(rgb, left_mask, EYES["left"]["center"], EYES["left"]["radius"])
    iris_right_rgba, _ = extract_iris_patch(rgb, right_mask, EYES["right"]["center"], EYES["right"]["radius"])

    # 4. Inpaint/fill sclera behind both irises in the cutout foreground
    base_rgb = fill_sclera_for_eye(fg_rgb, left_mask, EYES["left"]["center"], EYES["left"]["radius"])
    base_rgb = fill_sclera_for_eye(base_rgb, right_mask, EYES["right"]["center"], EYES["right"]["radius"])

    # 5. Save production assets
    avatar_base_rgba = np.dstack([base_rgb, alpha_u8])
    avatar_orig_rgba = np.dstack([fg_rgb, alpha_u8])

    cv2.imwrite(str(OUT_DIR / "avatar_base.png"), cv2.cvtColor(avatar_base_rgba, cv2.COLOR_RGBA2BGRA))
    cv2.imwrite(str(OUT_DIR / "avatar_original.png"), cv2.cvtColor(avatar_orig_rgba, cv2.COLOR_RGBA2BGRA))
    cv2.imwrite(str(OUT_DIR / "iris_left.png"), cv2.cvtColor(iris_left_rgba, cv2.COLOR_RGBA2BGRA))
    cv2.imwrite(str(OUT_DIR / "iris_right.png"), cv2.cvtColor(iris_right_rgba, cv2.COLOR_RGBA2BGRA))

    # Pack masks into opaque RGB PNG (zero premultiplication risks):
    # R = left eye opening mask, G = right eye opening mask, B = eyelid shadow (255 = no shadow)
    eye_masks_rgb = np.dstack(
        [
            np.clip(left_mask * 255.0, 0, 255).astype(np.uint8),
            np.clip(right_mask * 255.0, 0, 255).astype(np.uint8),
            np.clip(shadow_map * 255.0, 0, 255).astype(np.uint8),
        ]
    )
    cv2.imwrite(str(OUT_DIR / "eye_masks.png"), cv2.cvtColor(eye_masks_rgb, cv2.COLOR_RGB2BGR))

    # Save JSON configuration (exact UV coords match Three.js PlaneGeometry where v=0 is bottom, v=1 is top)
    patch_world_px = IRIS_CANVAS_SIZE / iris_scale  # e.g. 96 / 2 = 48 source px wide
    config = {
        "imageSize": [w, h],
        "sourceRefSize": [1254, 1254],
        "irisPatchSizePx": patch_world_px,
        "irisPatchScale": iris_scale,
        "irisCanvasSize": IRIS_CANVAS_SIZE,
        "eyes": {},
    }
    for name in ("left", "right"):
        cx, cy = EYES[name]["center"]
        r = EYES[name]["radius"]
        mx, my = EYES[name]["max_shift"]
        poly = EYES[name]["contour"]
        config["eyes"][name] = {
            "centerPx": [cx, cy],
            "centerUv": [cx / w, 1.0 - cy / h],
            "radiusPx": r,
            "radiusUv": r / w,
            "maxShiftPx": [mx, my],
            "maxShiftUv": [mx / w, my / h],
            "contourPx": [[px, py] for px, py in poly],
            "contourUv": [[px / w, 1.0 - py / h] for px, py in poly],
        }

    (OUT_DIR / "eye_config.json").write_text(json.dumps(config, indent=2), encoding="utf-8")
    print(f"Wrote production assets to {OUT_DIR}")

    # 6. Save QA inspection sheets to scratch folder
    # (a) Cutout over soft pastel, warm cream, and dark charcoal to catch any halos
    pastel = alpha_over(fg_rgb, alpha_u8, (243, 232, 238))
    dark = alpha_over(fg_rgb, alpha_u8, (30, 32, 42))
    mint = alpha_over(fg_rgb, alpha_u8, (218, 240, 232))
    sheet = np.hstack(
        [
            cv2.resize(pastel, (546, 546)),
            cv2.resize(mint, (546, 546)),
            cv2.resize(dark, (546, 546)),
        ]
    )
    cv2.imwrite(str(QA_DIR / "qa_cutout_backgrounds.png"), cv2.cvtColor(sheet, cv2.COLOR_RGB2BGR))

    # Zoomed hair edge & collar edge over dark background to inspect halos closely
    sx1, sx2 = int(w * 0.18), int(w * 0.49)
    sx3, sx4 = int(w * 0.51), int(w * 0.82)
    sy_h = int(h * 0.29)
    sy_c0, sy_c1 = int(h * 0.595), int(h * 0.885)
    cw = sx2 - sx1
    hair_zoom = np.hstack(
        [
            dark[0:sy_h, sx1:sx2],
            dark[0:sy_h, sx3 : sx3 + cw],
            cv2.resize(dark[sy_c0:sy_c1, 0 : min(w, sy_c1 - sy_c0)], (cw, sy_h)),
        ]
    )
    cv2.imwrite(str(QA_DIR / "qa_hair_collar_zoom.png"), cv2.cvtColor(hair_zoom, cv2.COLOR_RGB2BGR))

    # (b) Eye QA sheet: original, mask overlay, sclera-filled, rest, left, right, up, down
    def crop_eyes(im: np.ndarray) -> np.ndarray:
        tiles = []
        for nm in ("left", "right"):
            ecx, ecy = EYES[nm]["center"]
            ex0, ex1 = max(0, int(round(ecx - 62))), min(w, int(round(ecx + 62)))
            ey0, ey1 = max(0, int(round(ecy - 30))), min(h, int(round(ecy + 36)))
            tiles.append(im[ey0:ey1, ex0:ex1])
        crop = np.hstack(tiles)
        return cv2.resize(crop, (0, 0), fx=3, fy=3, interpolation=cv2.INTER_NEAREST)

    mask_vis = rgb.copy().astype(np.float32)
    mask_vis[..., 1] = np.clip(mask_vis[..., 1] + (left_mask + right_mask) * 90.0, 0, 255)
    mask_vis = mask_vis.astype(np.uint8)
    for name in ("left", "right"):
        cx, cy = EYES[name]["center"]
        cv2.circle(mask_vis, (int(round(cx)), int(round(cy))), int(round(EYES[name]["radius"])), (255, 60, 60), 1)

    rest = composite_qa_preview(avatar_base_rgba, iris_left_rgba, iris_right_rgba, left_mask, right_mask, shadow_map, iris_scale, (0, 0))
    look_l = composite_qa_preview(avatar_base_rgba, iris_left_rgba, iris_right_rgba, left_mask, right_mask, shadow_map, iris_scale, (-10.5, 0.0))
    look_r = composite_qa_preview(avatar_base_rgba, iris_left_rgba, iris_right_rgba, left_mask, right_mask, shadow_map, iris_scale, (10.5, 0.0))
    look_u = composite_qa_preview(avatar_base_rgba, iris_left_rgba, iris_right_rgba, left_mask, right_mask, shadow_map, iris_scale, (0.0, -4.0))
    look_d = composite_qa_preview(avatar_base_rgba, iris_left_rgba, iris_right_rgba, left_mask, right_mask, shadow_map, iris_scale, (0.0, 4.8))

    rows = [
        ("ORIGINAL", crop_eyes(rgb)),
        ("MASK OVERLAY", crop_eyes(mask_vis)),
        ("SCLERA FILLED", crop_eyes(base_rgb)),
        ("REST (RECONSTRUCTED)", crop_eyes(rest)),
        ("LOOK LEFT (-10.5,0)", crop_eyes(look_l)),
        ("LOOK RIGHT (+10.5,0)", crop_eyes(look_r)),
        ("LOOK UP (0,-4.0)", crop_eyes(look_u)),
        ("LOOK DOWN (0,+4.8)", crop_eyes(look_d)),
    ]
    labeled = []
    for label, tile in rows:
        bar = tile.copy()
        cv2.putText(bar, label, (10, 24), cv2.FONT_HERSHEY_SIMPLEX, 0.65, (0, 0, 0), 3)
        cv2.putText(bar, label, (10, 24), cv2.FONT_HERSHEY_SIMPLEX, 0.65, (255, 255, 0), 1)
        labeled.append(bar)
    eye_sheet = np.vstack(labeled)
    cv2.imwrite(str(QA_DIR / "qa_eyes_sheet.png"), cv2.cvtColor(eye_sheet, cv2.COLOR_RGB2BGR))

    # Also save zoomed iris patches on neutral checkerboard
    iris_pair = np.hstack([iris_left_rgba, iris_right_rgba])
    ih, iw, _ = iris_pair.shape
    checker = (((np.indices((ih, iw)).sum(axis=0) // 6) % 2) * 60 + 150).astype(np.uint8)
    checker_rgb = np.dstack([checker, checker, checker])
    iris_vis = alpha_over(iris_pair[..., :3], iris_pair[..., 3], (180, 180, 180))
    ia = (iris_pair[..., 3].astype(np.float32) / 255.0)[..., None]
    iris_vis = np.clip(iris_pair[..., :3].astype(np.float32) * ia + checker_rgb.astype(np.float32) * (1.0 - ia), 0, 255).astype(np.uint8)
    iris_vis = cv2.resize(iris_vis, (0, 0), fx=3, fy=3, interpolation=cv2.INTER_NEAREST)
    cv2.imwrite(str(QA_DIR / "qa_irises.png"), cv2.cvtColor(iris_vis, cv2.COLOR_RGB2BGR))

    print(f"Saved QA previews to {QA_DIR}")


if __name__ == "__main__":
    main()
