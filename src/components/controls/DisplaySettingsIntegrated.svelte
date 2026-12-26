<script lang="ts">
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import { onMount } from "svelte";
import { getSetting, setSetting } from "@/cache/settings-cache";
import { displaySettingsConfig } from "@/config";
import {
	type MeteorPaletteId,
	meteorPalettes,
} from "@/config/themePaletteConfig";
import {
	DEFAULT_GLASS_BLUR,
	DEFAULT_GLASS_CARD_OPACITY,
	DEFAULT_GLASS_ENABLED,
	getStoredGlassBlur,
	getStoredGlassCardOpacity,
	getStoredGlassEnabled,
	MAX_GLASS_BLUR,
	MAX_GLASS_CARD_OPACITY,
	MIN_GLASS_BLUR,
	MIN_GLASS_CARD_OPACITY,
	setGlassBlur,
	setGlassCardOpacity,
	setGlassEnabled,
} from "@/utils/glass-utils";
import {
	getDefaultPalette,
	getStoredPalette,
	setPalette,
} from "@/utils/palette-utils";
import {
	getDefaultSakuraSettings,
	getStoredSakuraSettings,
	normalizeSakuraSlider,
	resetSakuraSettings,
	SAKURA_MAX_FALL_SPEED,
	SAKURA_MAX_WIND,
	SAKURA_MIN_FALL_SPEED,
	SAKURA_MIN_WIND,
	setSakuraEnabled,
	setSakuraFallSpeed,
	setSakuraWind,
} from "@/utils/sakura-settings";
import {
	getDefaultCardBorderEnabled,
	getDefaultCardFollowThemeEnabled,
	getStoredCardBorderEnabled,
	getStoredCardFollowThemeEnabled,
	setCardBorderEnabled,
	setCardFollowThemeEnabled,
} from "@/utils/setting-utils";
import {
	getDefaultDynamicFlow,
	getStoredDynamicFlow,
	setDynamicFlow,
} from "@/utils/theme-flow";

const defaultPalette = getDefaultPalette();
const defaultFlow = getDefaultDynamicFlow();
const defaultSakura = getDefaultSakuraSettings();

const showPalette = displaySettingsConfig.themeColorSwitchable;
const showFlow = displaySettingsConfig.dynamicFlowSwitchable;
const showGlass = displaySettingsConfig.glassSwitchable;
const isCardBorderSwitchable = displaySettingsConfig.cardBorderSwitchable;
const isCardFollowThemeSwitchable =
	displaySettingsConfig.cardFollowThemeSwitchable;
const showEffects = displaySettingsConfig.effectsSwitchable;

let palette = $state<MeteorPaletteId>(defaultPalette);
let flowEnabled = $state(defaultFlow);
let glassEnabled = $state(DEFAULT_GLASS_ENABLED);
let glassBlur = $state(DEFAULT_GLASS_BLUR);
let glassCardOpacity = $state(DEFAULT_GLASS_CARD_OPACITY);
let cardBorderEnabled = $state(false);
let cardFollowThemeEnabled = $state(false);
let sakuraEnabled = $state(defaultSakura.enabled);
let sakuraWind = $state(defaultSakura.wind);
let sakuraFallSpeed = $state(defaultSakura.fallSpeed);

const hasAnyContent = $derived(
	showPalette ||
		showFlow ||
		showGlass ||
		isCardBorderSwitchable ||
		isCardFollowThemeSwitchable ||
		showEffects,
);
const isDefault = $derived(
	(!showPalette || palette === defaultPalette) &&
		(!showFlow || flowEnabled === defaultFlow) &&
		(!showGlass ||
			(glassEnabled === DEFAULT_GLASS_ENABLED &&
				glassBlur === DEFAULT_GLASS_BLUR &&
				glassCardOpacity === DEFAULT_GLASS_CARD_OPACITY)) &&
		(!isCardBorderSwitchable ||
			cardBorderEnabled === getDefaultCardBorderEnabled()) &&
		(!isCardFollowThemeSwitchable ||
			cardFollowThemeEnabled === getDefaultCardFollowThemeEnabled()) &&
		(!showEffects ||
			(sakuraEnabled === defaultSakura.enabled &&
				sakuraWind === defaultSakura.wind &&
				sakuraFallSpeed === defaultSakura.fallSpeed)),
);

function choosePalette(id: MeteorPaletteId) {
	palette = id;
	setPalette(id);
}

function toggleFlow() {
	flowEnabled = !flowEnabled;
	setDynamicFlow(flowEnabled);
}

function toggleGlass() {
	glassEnabled = !glassEnabled;
	setGlassEnabled(glassEnabled);
}

function updateGlassBlur(value: number) {
	glassBlur = Math.min(MAX_GLASS_BLUR, Math.max(MIN_GLASS_BLUR, value));
	setGlassBlur(glassBlur);
}

function updateGlassCardOpacity(value: number) {
	glassCardOpacity = Math.min(
		MAX_GLASS_CARD_OPACITY,
		Math.max(MIN_GLASS_CARD_OPACITY, value),
	);
	setGlassCardOpacity(glassCardOpacity);
}

function toggleCardBorder() {
	cardBorderEnabled = !cardBorderEnabled;
	setCardBorderEnabled(cardBorderEnabled);
}

function toggleCardFollowTheme() {
	cardFollowThemeEnabled = !cardFollowThemeEnabled;
	setCardFollowThemeEnabled(cardFollowThemeEnabled);
}

function toggleSakura() {
	sakuraEnabled = !sakuraEnabled;
	setSakuraEnabled(sakuraEnabled);
}

function updateSakuraWind(value: number) {
	sakuraWind = normalizeSakuraSlider(value, sakuraWind);
	setSakuraWind(sakuraWind);
}

function updateSakuraFallSpeed(value: number) {
	sakuraFallSpeed = normalizeSakuraSlider(value, sakuraFallSpeed);
	setSakuraFallSpeed(sakuraFallSpeed);
}

function resetAll() {
	if (showPalette && palette !== defaultPalette) choosePalette(defaultPalette);
	if (showFlow && flowEnabled !== defaultFlow) {
		flowEnabled = defaultFlow;
		setDynamicFlow(defaultFlow);
	}
	if (showGlass) {
		glassEnabled = DEFAULT_GLASS_ENABLED;
		glassBlur = DEFAULT_GLASS_BLUR;
		glassCardOpacity = DEFAULT_GLASS_CARD_OPACITY;
		setGlassEnabled(DEFAULT_GLASS_ENABLED);
		setGlassBlur(DEFAULT_GLASS_BLUR);
		setGlassCardOpacity(DEFAULT_GLASS_CARD_OPACITY);
	}
	if (isCardBorderSwitchable) {
		cardBorderEnabled = getDefaultCardBorderEnabled();
		setCardBorderEnabled(cardBorderEnabled);
	}
	if (isCardFollowThemeSwitchable) {
		cardFollowThemeEnabled = getDefaultCardFollowThemeEnabled();
		setCardFollowThemeEnabled(cardFollowThemeEnabled);
	}
	if (showEffects) {
		sakuraEnabled = defaultSakura.enabled;
		sakuraWind = defaultSakura.wind;
		sakuraFallSpeed = defaultSakura.fallSpeed;
		resetSakuraSettings();
	}
}

onMount(() => {
	palette = getStoredPalette();
	flowEnabled = getStoredDynamicFlow();
	glassEnabled = getStoredGlassEnabled();
	glassBlur = getStoredGlassBlur();
	glassCardOpacity = getStoredGlassCardOpacity();
	cardBorderEnabled = getStoredCardBorderEnabled();
	cardFollowThemeEnabled = getStoredCardFollowThemeEnabled();
	const storedSakura = getStoredSakuraSettings();
	sakuraEnabled = storedSakura.enabled;
	sakuraWind = storedSakura.wind;
	sakuraFallSpeed = storedSakura.fallSpeed;

	// 兼容旧版布局偏好缓存：文章列表已固定为网格瀑布流
	if (getSetting("postListLayout", "")) setSetting("postListLayout", "");
});
</script>

{#if hasAnyContent}
<div id="display-setting" class="float-panel float-panel-closed absolute transition-all w-80 right-4 px-3 pt-0 pb-3 max-h-[80vh] overflow-y-auto custom-scrollbar" data-floating-panel data-hover-panel data-floating-panel-trigger="display-settings-switch" inert aria-hidden="true">
	{#if showPalette}
		<div>
			<div class="section-title">
				{i18n(I18nKey.themeColor)}
			</div>
			<div class="grid grid-cols-2 gap-2">
				{#each meteorPalettes as item (item.id)}
					<button
						type="button"
						aria-pressed={palette === item.id}
						class="btn-regular rounded-md py-2 px-2.5 flex items-center justify-between gap-2 text-left transition-all border {palette === item.id ? 'border-(--primary) bg-(--btn-regular-bg-hover)' : 'border-transparent'}"
						onclick={() => choosePalette(item.id)}
					>
						<span class="text-xs font-medium truncate">{item.name}</span>
						<span class="flex -space-x-1 shrink-0" aria-hidden="true">
							<span class="w-3.5 h-3.5 rounded-full" style={`background-color:${item.light.primary}`}></span>
							<span class="w-3.5 h-3.5 rounded-full" style={`background-color:${item.light.secondary}`}></span>
							<span class="w-3.5 h-3.5 rounded-full" style={`background-color:${item.light.tertiary}`}></span>
						</span>
					</button>
				{/each}
			</div>
		</div>
	{/if}

	{#if showFlow}
		<div class="section-title">
			{i18n(I18nKey.dynamicFlow)}
		</div>
		<button
			type="button"
			role="switch"
			aria-checked={flowEnabled}
			class="w-full btn-regular rounded-md py-2 px-3 flex items-center gap-3 text-left transition-all"
			onclick={toggleFlow}
		>
			<span class="flex-1 min-w-0">
				<span class="block text-sm">{i18n(I18nKey.dynamicFlow)}</span>
				<span class="block text-xs opacity-70 leading-snug mt-0.5">{i18n(I18nKey.dynamicFlowDesc)}</span>
			</span>
			<span class="w-10 h-5 rounded-full shrink-0 transition-colors duration-200 relative {flowEnabled ? 'bg-(--primary)' : 'bg-(--btn-regular-bg-active)'}">
				<span class="absolute top-0.5 w-4 h-4 bg-(--on-primary) rounded-full shadow transition-all duration-200 {flowEnabled ? 'left-5' : 'left-0.5'}"></span>
			</span>
		</button>
	{/if}

	{#if showGlass}
		<div class="section-title">
			{i18n(I18nKey.glassEffect)}
		</div>
		<div class="space-y-2">
			<button
				type="button"
				role="switch"
				aria-checked={glassEnabled}
				class="w-full btn-regular rounded-md py-2 px-3 flex items-center gap-3 text-left transition-all"
				onclick={toggleGlass}
			>
				<span class="flex-1 min-w-0">
					<span class="block text-sm">{i18n(I18nKey.glassEffect)}</span>
					<span class="block text-xs opacity-70 leading-snug mt-0.5">{i18n(I18nKey.glassEffectDesc)}</span>
				</span>
				<span class="w-10 h-5 rounded-full shrink-0 transition-colors duration-200 relative {glassEnabled ? 'bg-(--primary)' : 'bg-(--btn-regular-bg-active)'}">
					<span class="absolute top-0.5 w-4 h-4 bg-(--on-primary) rounded-full shadow transition-all duration-200 {glassEnabled ? 'left-5' : 'left-0.5'}"></span>
				</span>
			</button>
			{#if glassEnabled}
				<label class="block px-1">
					<span class="flex justify-between text-xs mb-1">
						<span>{i18n(I18nKey.glassBlur)}</span>
						<span>{glassBlur.toFixed(0)}px</span>
					</span>
					<input
						type="range"
						class="w-full"
						aria-label={i18n(I18nKey.glassBlur)}
						min={MIN_GLASS_BLUR}
						max={MAX_GLASS_BLUR}
						step="1"
						value={glassBlur}
						oninput={(event) => updateGlassBlur(Number(event.currentTarget.value))}
					/>
				</label>
				<label class="block px-1">
					<span class="flex justify-between text-xs mb-1">
						<span>{i18n(I18nKey.glassCardOpacity)}</span>
						<span>{Math.round(glassCardOpacity * 100)}%</span>
					</span>
					<input
						type="range"
						class="w-full"
						aria-label={i18n(I18nKey.glassCardOpacity)}
						min={Math.round(MIN_GLASS_CARD_OPACITY * 100)}
						max={Math.round(MAX_GLASS_CARD_OPACITY * 100)}
						step="1"
						value={Math.round(glassCardOpacity * 100)}
						oninput={(event) => updateGlassCardOpacity(Number(event.currentTarget.value) / 100)}
					/>
				</label>
			{/if}
		</div>
	{/if}

	{#if showEffects}
		<div class="section-title">
			{i18n(I18nKey.effectsSettings)}
		</div>
		<div class="space-y-2">
			<button
				type="button"
				role="switch"
				aria-checked={sakuraEnabled}
				class="w-full btn-regular rounded-md py-2 px-3 flex items-center gap-3 text-left transition-all"
				onclick={toggleSakura}
			>
				<span class="flex-1 min-w-0">
					<span class="block text-sm">{i18n(I18nKey.sakuraEffect)}</span>
				</span>
				<span class="w-10 h-5 rounded-full shrink-0 transition-colors duration-200 relative {sakuraEnabled ? 'bg-(--primary)' : 'bg-(--btn-regular-bg-active)'}">
					<span class="absolute top-0.5 w-4 h-4 bg-(--on-primary) rounded-full shadow transition-all duration-200 {sakuraEnabled ? 'left-5' : 'left-0.5'}"></span>
				</span>
			</button>
			{#if sakuraEnabled}
				<label class="block px-1">
					<span class="flex justify-between text-xs mb-1">
						<span>{i18n(I18nKey.sakuraWindSpeed)}</span>
						<span>{sakuraWind}</span>
					</span>
					<input
						type="range"
						class="w-full"
						aria-label={i18n(I18nKey.sakuraWindSpeed)}
						min={SAKURA_MIN_WIND}
						max={SAKURA_MAX_WIND}
						step="1"
						value={sakuraWind}
						oninput={(event) => updateSakuraWind(Number(event.currentTarget.value))}
					/>
				</label>
				<label class="block px-1">
					<span class="flex justify-between text-xs mb-1">
						<span>{i18n(I18nKey.sakuraFallSpeed)}</span>
						<span>{sakuraFallSpeed}</span>
					</span>
					<input
						type="range"
						class="w-full"
						aria-label={i18n(I18nKey.sakuraFallSpeed)}
						min={SAKURA_MIN_FALL_SPEED}
						max={SAKURA_MAX_FALL_SPEED}
						step="1"
						value={sakuraFallSpeed}
						oninput={(event) => updateSakuraFallSpeed(Number(event.currentTarget.value))}
					/>
				</label>
			{/if}
		</div>
	{/if}

	{#if isCardBorderSwitchable || isCardFollowThemeSwitchable}
		<div class="section-title">
			{i18n(I18nKey.cardSettings)}
		</div>
		<div class="space-y-1">
			{#if isCardBorderSwitchable}
				<button
					type="button"
					role="switch"
					aria-checked={cardBorderEnabled}
					class="w-full btn-regular rounded-md py-2 px-3 flex items-center gap-3 text-left transition-all"
					onclick={toggleCardBorder}
				>
					<span class="text-sm flex-1 text-left">{i18n(I18nKey.cardBorder)}</span>
					<span class="w-10 h-5 rounded-full shrink-0 transition-colors duration-200 relative {cardBorderEnabled ? 'bg-(--primary)' : 'bg-(--btn-regular-bg-active)'}">
						<span class="absolute top-0.5 w-4 h-4 bg-(--on-primary) rounded-full shadow transition-all duration-200 {cardBorderEnabled ? 'left-5' : 'left-0.5'}"></span>
					</span>
				</button>
			{/if}
			{#if isCardFollowThemeSwitchable}
				<button
					type="button"
					role="switch"
					aria-checked={cardFollowThemeEnabled}
					class="w-full btn-regular rounded-md py-2 px-3 flex items-center gap-3 text-left transition-all"
					onclick={toggleCardFollowTheme}
				>
					<span class="text-sm flex-1 text-left">{i18n(I18nKey.cardFollowTheme)}</span>
					<span class="w-10 h-5 rounded-full shrink-0 transition-colors duration-200 relative {cardFollowThemeEnabled ? 'bg-(--primary)' : 'bg-(--btn-regular-bg-active)'}">
						<span class="absolute top-0.5 w-4 h-4 bg-(--on-primary) rounded-full shadow transition-all duration-200 {cardFollowThemeEnabled ? 'left-5' : 'left-0.5'}"></span>
					</span>
				</button>
			{/if}
		</div>
	{/if}

	<div class="mt-3 flex justify-end">
		<button
			type="button"
			class="btn-plain rounded-md px-2.5 py-1 text-xs disabled:opacity-40"
			disabled={isDefault}
			aria-label="Reset to Default"
			onclick={resetAll}
		>
			恢复默认
		</button>
	</div>
</div>
{/if}
