import {
	DARK_MODE,
	DEFAULT_THEME,
	LIGHT_MODE,
	SYSTEM_MODE,
} from "@constants/constants";
import { getSettingsCache } from "@/cache/settings-cache";
import type { LIGHT_DARK_MODE } from "@/types/config";
import { expressiveCodeConfig, siteConfig } from "../config";

const settings = () => getSettingsCache();

function isValidTheme(value: string | null): value is LIGHT_DARK_MODE {
	return value === LIGHT_MODE || value === DARK_MODE || value === SYSTEM_MODE;
}

export function getDefaultTheme(): LIGHT_DARK_MODE {
	return siteConfig.themeColor.defaultMode ?? DEFAULT_THEME;
}

export function getSystemTheme(): LIGHT_DARK_MODE {
	if (typeof window === "undefined") return LIGHT_MODE;
	return window.matchMedia("(prefers-color-scheme: dark)").matches
		? DARK_MODE
		: LIGHT_MODE;
}

export function resolveTheme(theme: LIGHT_DARK_MODE): LIGHT_DARK_MODE {
	return theme === SYSTEM_MODE ? getSystemTheme() : theme;
}

export function applyThemeToDocument(theme: LIGHT_DARK_MODE): void {
	if (typeof document === "undefined") return;

	const targetIsDark = resolveTheme(theme) === DARK_MODE;
	const currentIsDark = document.documentElement.classList.contains("dark");
	const targetCodeTheme = targetIsDark
		? expressiveCodeConfig.darkTheme
		: expressiveCodeConfig.lightTheme;
	const currentCodeTheme = document.documentElement.getAttribute("data-theme");

	if (currentIsDark !== targetIsDark) {
		document.documentElement.classList.toggle("dark", targetIsDark);
	}
	if (currentCodeTheme !== targetCodeTheme) {
		document.documentElement.setAttribute("data-theme", targetCodeTheme);
	}
}

let systemThemeListener:
	| ((e: MediaQueryListEvent | MediaQueryList) => void)
	| null = null;

function cleanupSystemThemeListener(): void {
	if (typeof window === "undefined" || !systemThemeListener) return;
	const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
	if (mediaQuery.removeEventListener) {
		mediaQuery.removeEventListener("change", systemThemeListener);
	} else {
		mediaQuery.removeListener(systemThemeListener);
	}
	systemThemeListener = null;
}

export function setupSystemThemeListener(): void {
	cleanupSystemThemeListener();
	if (typeof window === "undefined") return;

	const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
	const handleSystemThemeChange = () => {
		if (getStoredTheme() !== SYSTEM_MODE) return;
		applyThemeToDocument(SYSTEM_MODE);
		window.dispatchEvent(new CustomEvent("theme-change"));
	};

	if (mediaQuery.addEventListener) {
		mediaQuery.addEventListener("change", handleSystemThemeChange);
	} else {
		mediaQuery.addListener(handleSystemThemeChange);
	}
	systemThemeListener = handleSystemThemeChange;
}

export function setTheme(theme: LIGHT_DARK_MODE): void {
	if (typeof window === "undefined") return;

	applyThemeToDocument(theme);
	settings().set("theme", theme);

	if (theme === SYSTEM_MODE) {
		setupSystemThemeListener();
	} else {
		cleanupSystemThemeListener();
	}
	window.dispatchEvent(new CustomEvent("theme-change"));
}

export function getStoredTheme(): LIGHT_DARK_MODE {
	if (typeof window === "undefined") return getDefaultTheme();
	const stored = settings().get("theme");
	const normalized = stored === "auto" ? SYSTEM_MODE : stored;
	return isValidTheme(normalized) ? normalized : getDefaultTheme();
}

export function initThemeListener(): void {
	if (typeof window === "undefined") return;
	if (getStoredTheme() === SYSTEM_MODE) {
		setupSystemThemeListener();
	}
}

// ─── 卡片边框与主题跟随 ─────────────────────────────────────

export function getDefaultCardBorderEnabled(): boolean {
	return siteConfig.card?.border ?? false;
}

export function getStoredCardBorderEnabled(): boolean {
	if (typeof window === "undefined") return getDefaultCardBorderEnabled();
	return settings().getTyped(
		"cardBorderEnabled",
		getDefaultCardBorderEnabled(),
	);
}

export function setCardBorderEnabled(enabled: boolean): void {
	if (typeof window === "undefined") return;
	settings().set("cardBorderEnabled", String(enabled));
	document.documentElement.classList.toggle("enable-card-border", enabled);
}

export function getDefaultCardFollowThemeEnabled(): boolean {
	return siteConfig.card?.followTheme ?? false;
}

export function getStoredCardFollowThemeEnabled(): boolean {
	if (typeof window === "undefined") return getDefaultCardFollowThemeEnabled();
	return settings().getTyped(
		"cardFollowThemeEnabled",
		getDefaultCardFollowThemeEnabled(),
	);
}

export function setCardFollowThemeEnabled(enabled: boolean): void {
	if (typeof window === "undefined") return;
	settings().set("cardFollowThemeEnabled", String(enabled));
	document.body?.classList.toggle("card-follow-theme-hue", enabled);
}
