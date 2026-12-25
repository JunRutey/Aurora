import { getSettingsCache } from "@/cache/settings-cache";
import { siteConfig } from "@/config/siteConfig";
import {
	DEFAULT_PALETTE_ID,
	isMeteorPaletteId,
	type MeteorPaletteId,
} from "@/config/themePaletteConfig";

function getConfigDefaultPalette(): MeteorPaletteId {
	const configured: string | undefined = siteConfig.themeColor.palette;
	return isMeteorPaletteId(configured) ? configured : DEFAULT_PALETTE_ID;
}

export function getDefaultPalette(): MeteorPaletteId {
	return getConfigDefaultPalette();
}

export function getStoredPalette(): MeteorPaletteId {
	const fallback = getConfigDefaultPalette();
	if (typeof window === "undefined") return fallback;
	const stored = getSettingsCache().get("palette");
	return isMeteorPaletteId(stored) ? stored : fallback;
}

export function applyPaletteToDocument(palette: MeteorPaletteId): void {
	if (typeof document === "undefined") return;
	document.documentElement.dataset.palette = palette;
	syncBrowserThemeColor();
}

export function setPalette(palette: MeteorPaletteId): void {
	if (!isMeteorPaletteId(palette)) return;
	getSettingsCache().set("palette", palette);
	applyPaletteToDocument(palette);
}

export function syncBrowserThemeColor(): void {
	if (typeof document === "undefined" || typeof window === "undefined") return;
	const meta = document.querySelector('meta[name="theme-color"]');
	if (!meta) return;
	const pageBg = window
		.getComputedStyle(document.documentElement)
		.getPropertyValue("--page-bg")
		.trim();
	if (pageBg) meta.setAttribute("content", pageBg);
}
