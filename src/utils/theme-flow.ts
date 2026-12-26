/**
 * 动态流光：移植自 Meteor 的 DynamicFlow.kt
 *
 * 与 Meteor 一致的原则：
 * 1. 只旋转强调色角色，页面背景、卡片、正文墨色不动；
 * 2. 保持相对亮度（WCAG relative luminance）不变，因此色板求解好的对比度不随流转失效；
 * 3. HSL 饱和度 < 0.06 的中性色不旋转；
 * 4. 160 秒一圈、每 2.25°（1s，1 Hz）量化步进一次，而不是每帧刷新；
 *    改色时短暂屏蔽颜色过渡，避免整页过渡动画把一次样式重算拖成连续重算；
 * 5. 后台标签页（document.hidden）、系统开启“减少动态效果”或打开显示设置面板时停止计时器。
 */
import { getSettingsCache } from "@/cache/settings-cache";
import { siteConfig } from "@/config/siteConfig";
import { getMeteorPalette } from "@/config/themePaletteConfig";
import {
	FLOATING_PANEL_CLOSE_EVENT,
	FLOATING_PANEL_OPEN_EVENT,
} from "./floating-panel-utils";
import { getStoredPalette, syncBrowserThemeColor } from "./palette-utils";
import { SAKURA_RUNNING_EVENT } from "./sakura-settings";

export const FLOW_CYCLE_MS = 160_000;
export const FLOW_STEP_DEGREES = 2.25;
export const FLOW_INTERVAL_MS = 1_000;
const NEUTRAL_SATURATION = 0.06;
const BISECTION_STEPS = 12;

type Rgb = [number, number, number];
type Hsl = [number, number, number];

const FLOWED_STYLE_PROPS = [
	"--primary",
	"--on-primary",
	"--primary-container",
	"--on-primary-container",
	"--btn-regular-bg",
	"--btn-content",
	"--secondary",
	"--tertiary",
	"--hue",
] as const;

function clampByte(value: number): number {
	return Math.min(255, Math.max(0, Math.round(value)));
}

/** 计算样式会把 #FFFFFF 规范化成 #fff，比较前统一成可比较的 6 位大写形式。 */
function normalizeComparableToken(value: string): string {
	const normalized = value.trim().toUpperCase();
	if (/^#[0-9A-F]{3}$/.test(normalized)) {
		return `#${normalized
			.slice(1)
			.split("")
			.map((channel) => channel + channel)
			.join("")}`;
	}
	return normalized;
}

function hexToRgb(hex: string): Rgb {
	const clean = hex.replace("#", "").trim();
	const n = Number.parseInt(clean, 16);
	if (!Number.isFinite(n) || clean.length !== 6) return [0, 0, 0];
	return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex([r, g, b]: Rgb): string {
	return `#${[r, g, b]
		.map((channel) => clampByte(channel).toString(16).padStart(2, "0"))
		.join("")}`.toUpperCase();
}

function rgbToHsl([r8, g8, b8]: Rgb): Hsl {
	const r = r8 / 255;
	const g = g8 / 255;
	const b = b8 / 255;
	const max = Math.max(r, g, b);
	const min = Math.min(r, g, b);
	const delta = max - min;
	const l = (max + min) / 2;

	if (delta === 0) return [0, 0, l];

	const s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min);
	let h: number;
	if (max === r) {
		h = (g - b) / delta + (g < b ? 6 : 0);
	} else if (max === g) {
		h = (b - r) / delta + 2;
	} else {
		h = (r - g) / delta + 4;
	}
	return [(h * 60) % 360, s, l];
}

function hueToRgbChannel(p: number, q: number, t: number): number {
	let tn = t;
	if (tn < 0) tn += 1;
	if (tn > 1) tn -= 1;
	if (tn < 1 / 6) return p + (q - p) * 6 * tn;
	if (tn < 1 / 2) return q;
	if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
	return p;
}

function hslToRgb([h, s, l]: Hsl): Rgb {
	const hNorm = (((h % 360) + 360) % 360) / 360;
	if (s === 0) {
		const grey = clampByte(l * 255);
		return [grey, grey, grey];
	}
	const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
	const p = 2 * l - q;
	return [
		clampByte(hueToRgbChannel(p, q, hNorm + 1 / 3) * 255),
		clampByte(hueToRgbChannel(p, q, hNorm) * 255),
		clampByte(hueToRgbChannel(p, q, hNorm - 1 / 3) * 255),
	];
}

function srgbToLinear(channel8: number): number {
	const c = channel8 / 255;
	return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance([r, g, b]: Rgb): number {
	return (
		0.2126 * srgbToLinear(r) +
		0.7152 * srgbToLinear(g) +
		0.0722 * srgbToLinear(b)
	);
}

/** 旋转色相同时二分恢复原始相对亮度；中性色（饱和度 < 0.06）保持原样。 */
export function rotateHueKeepingLuminance(
	hex: string,
	degrees: number,
): string {
	const normalizedShift = ((degrees % 360) + 360) % 360;
	if (normalizedShift === 0) return hex;

	const original = hexToRgb(hex);
	const hsl = rgbToHsl(original);
	if (hsl[1] < NEUTRAL_SATURATION) return hex;

	const targetLuminance = relativeLuminance(original);
	const nextHue = (hsl[0] + normalizedShift) % 360;

	let low = 0;
	let high = 1;
	let candidate: Rgb = hslToRgb([nextHue, hsl[1], hsl[2]]);
	for (let i = 0; i < BISECTION_STEPS; i++) {
		const mid = (low + high) / 2;
		candidate = hslToRgb([nextHue, hsl[1], mid]);
		if (relativeLuminance(candidate) < targetLuminance) {
			low = mid;
		} else {
			high = mid;
		}
	}
	return rgbToHex(hslToRgb([nextHue, hsl[1], (low + high) / 2]));
}

export function getDefaultDynamicFlow(): boolean {
	return siteConfig.themeColor.dynamicFlow ?? false;
}

export function getStoredDynamicFlow(): boolean {
	if (typeof window === "undefined") return getDefaultDynamicFlow();
	return getSettingsCache().getTyped("flowEnabled", getDefaultDynamicFlow());
}

let flowEnabled = false;
let initialized = false;
let timer: ReturnType<typeof setInterval> | undefined;
let startedAt = 0;
let accumulatedMs = 0;
let lastAppliedShift = -1;
let flowOverridesActive = false;
let batchFrameA: number | null = null;
let batchFrameB: number | null = null;

function prefersReducedMotion(): boolean {
	return (
		typeof window !== "undefined" &&
		window.matchMedia("(prefers-reduced-motion: reduce)").matches
	);
}

function clearFlowOverrides(): void {
	if (typeof document === "undefined") return;
	const root = document.documentElement;
	cancelFlowBatchRelease();
	for (const prop of FLOWED_STYLE_PROPS) {
		root.style.removeProperty(prop);
	}
	delete root.dataset.themeFlow;
	delete root.dataset.themeFlowUpdating;
	lastAppliedShift = -1;
	flowOverridesActive = false;
	syncBrowserThemeColor();
}

function cancelFlowBatchRelease(): void {
	if (batchFrameA !== null) {
		cancelAnimationFrame(batchFrameA);
		batchFrameA = null;
	}
	if (batchFrameB !== null) {
		cancelAnimationFrame(batchFrameB);
		batchFrameB = null;
	}
}

/**
 * 改色那一帧用 data-theme-flow-updating 临时关闭颜色过渡；
 * 等新计算样式至少提交一帧后再恢复，避免 CSS 过渡在每次改色后继续
 * 逐帧重算整页样式。正常情况下悬停、面板等过渡不受影响。
 */
function scheduleFlowBatchRelease(): void {
	cancelFlowBatchRelease();
	batchFrameA = requestAnimationFrame(() => {
		batchFrameA = null;
		batchFrameB = requestAnimationFrame(() => {
			batchFrameB = null;
			delete document.documentElement.dataset.themeFlowUpdating;
		});
	});
}

function applyShift(shift: number): void {
	if (typeof document === "undefined") return;
	const palette = getMeteorPalette(getStoredPalette());
	const rootElement = document.documentElement;
	const tokens = rootElement.classList.contains("dark")
		? palette.dark
		: palette.light;

	const primary = rotateHueKeepingLuminance(tokens.primary, shift);
	const onPrimary = rotateHueKeepingLuminance(tokens.onPrimary, shift);
	const primaryContainer = rotateHueKeepingLuminance(
		tokens.primaryContainer,
		shift,
	);
	const onPrimaryContainer = rotateHueKeepingLuminance(
		tokens.onPrimaryContainer,
		shift,
	);
	const secondary = rotateHueKeepingLuminance(tokens.secondary, shift);
	const tertiary = rotateHueKeepingLuminance(tokens.tertiary, shift);

	lastAppliedShift = shift;

	const nextValues: [string, string][] = [
		["--primary", primary],
		["--on-primary", onPrimary],
		["--primary-container", primaryContainer],
		["--on-primary-container", onPrimaryContainer],
		["--btn-regular-bg", primaryContainer],
		["--btn-content", onPrimaryContainer],
		["--secondary", secondary],
		["--tertiary", tertiary],
		["--hue", String(Math.round(rgbToHsl(hexToRgb(primary))[0]))],
	];

	// 纯白等中性色板旋转后色值不变：不写内联变量，也就不触发整页样式重算。
	const computed = getComputedStyle(rootElement);
	const changed = nextValues.filter(([prop, value]) => {
		const inline = rootElement.style.getPropertyValue(prop).trim();
		const current = inline || computed.getPropertyValue(prop).trim();
		return (
			normalizeComparableToken(current) !== normalizeComparableToken(value)
		);
	});
	if (changed.length === 0) return;

	rootElement.dataset.themeFlowUpdating = "";
	for (const [prop, value] of changed) {
		rootElement.style.setProperty(prop, value);
	}
	rootElement.dataset.themeFlow = "on";
	flowOverridesActive = true;
	scheduleFlowBatchRelease();
}

function currentShift(): number {
	const now = performance.now();
	const elapsed = accumulatedMs + (startedAt > 0 ? now - startedAt : 0);
	const raw = ((elapsed % FLOW_CYCLE_MS) / FLOW_CYCLE_MS) * 360;
	return Math.floor(raw / FLOW_STEP_DEGREES) * FLOW_STEP_DEGREES;
}

function canRun(): boolean {
	const settingsPanel =
		typeof document === "undefined"
			? null
			: document.getElementById("display-setting");
	const settingsPanelOpen =
		settingsPanel !== null &&
		!settingsPanel.classList.contains("float-panel-closed");
	const sakuraCanvas =
		typeof document === "undefined"
			? null
			: document.getElementById("sakura-effect");
	// 樱花逐帧动画运行时暂停后台强调色流转：一次改色会让整页样式重算约数十毫秒，
	// 两者同时运行会让花瓣周期性掉帧。关闭樱花（默认关闭）后流光会自动恢复。
	const sakuraAnimating =
		sakuraCanvas instanceof HTMLCanvasElement &&
		sakuraCanvas.dataset.sakuraRunning === "true";
	return (
		initialized &&
		flowEnabled &&
		typeof document !== "undefined" &&
		document.visibilityState !== "hidden" &&
		!prefersReducedMotion() &&
		!settingsPanelOpen &&
		!sakuraAnimating
	);
}

function stopTimer(): void {
	if (timer !== undefined) {
		clearInterval(timer);
		timer = undefined;
		if (startedAt > 0) {
			accumulatedMs += performance.now() - startedAt;
			startedAt = 0;
		}
	}
}

function tick(): void {
	if (!canRun()) {
		syncFlowState();
		return;
	}
	const shift = currentShift();
	if (shift !== lastAppliedShift) applyShift(shift);
}

function syncFlowState(): void {
	if (typeof window === "undefined") return;
	const shouldRun = canRun();
	if (shouldRun && timer === undefined) {
		startedAt = performance.now();
		applyShift(currentShift());
		timer = setInterval(tick, FLOW_INTERVAL_MS);
	} else if (!shouldRun && timer !== undefined) {
		stopTimer();
	}
	if (!shouldRun) {
		if (!flowEnabled || prefersReducedMotion()) accumulatedMs = 0;
		// 在设置面板打开、樱花运行等暂停期间撤掉内联色值，
		// 确保此时切换色板/深浅模式能立即显示新色板的原始强调色。
		if (flowOverridesActive) clearFlowOverrides();
	}
}

export function setDynamicFlow(enabled: boolean): void {
	flowEnabled = enabled;
	if (typeof window !== "undefined") {
		getSettingsCache().set("flowEnabled", String(enabled));
		if (!enabled) {
			stopTimer();
			accumulatedMs = 0;
			clearFlowOverrides();
		}
		syncFlowState();
	}
}

export function initThemeFlow(): void {
	if (typeof window === "undefined" || initialized) return;
	initialized = true;
	flowEnabled = getStoredDynamicFlow();

	const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
	const handleEnvironmentChange = () => syncFlowState();

	if (motionQuery.addEventListener) {
		motionQuery.addEventListener("change", handleEnvironmentChange);
	} else {
		motionQuery.addListener(handleEnvironmentChange);
	}
	document.addEventListener("visibilitychange", handleEnvironmentChange);
	document.addEventListener(FLOATING_PANEL_OPEN_EVENT, handleEnvironmentChange);
	document.addEventListener(
		FLOATING_PANEL_CLOSE_EVENT,
		handleEnvironmentChange,
	);
	window.addEventListener(SAKURA_RUNNING_EVENT, handleEnvironmentChange);

	// 深/浅色类名或色板变化时立即按新色板重算一次，避免等下一个刻度时出现旧色闪烁。
	const html = document.documentElement;
	let lastPalette = html.dataset.palette;
	let lastDark = html.classList.contains("dark");
	const observer = new MutationObserver(() => {
		const dark = html.classList.contains("dark");
		const palette = html.dataset.palette;
		if (dark === lastDark && palette === lastPalette) return;
		lastDark = dark;
		lastPalette = palette;
		if (flowEnabled && timer !== undefined) {
			applyShift(currentShift());
		}
		syncBrowserThemeColor();
	});
	observer.observe(html, {
		attributes: true,
		attributeFilter: ["class", "data-palette"],
	});

	syncFlowState();
}
