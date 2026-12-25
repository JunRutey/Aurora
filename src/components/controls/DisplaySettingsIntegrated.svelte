<script lang="ts">
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import { onMount } from "svelte";
import { getSetting, setSetting } from "@/cache/settings-cache";
import Icon from "@/components/common/Icon.svelte";
import { displaySettingsConfig, siteConfig } from "@/config";
import {
	type MeteorPaletteId,
	meteorPalettes,
} from "@/config/themePaletteConfig";
import {
	getDefaultPalette,
	getStoredPalette,
	setPalette,
} from "@/utils/palette-utils";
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
const defaultPostLayout = siteConfig.postListLayout.defaultMode;
const mobileDefaultLayout =
	siteConfig.postListLayout.mobileDefaultMode || defaultPostLayout;

const showPalette = displaySettingsConfig.themeColorSwitchable;
const showFlow = displaySettingsConfig.dynamicFlowSwitchable;
const allowLayoutSwitch = displaySettingsConfig.layoutSwitchable;
const isCardBorderSwitchable = displaySettingsConfig.cardBorderSwitchable;
const isCardFollowThemeSwitchable =
	displaySettingsConfig.cardFollowThemeSwitchable;

let palette = $state<MeteorPaletteId>(defaultPalette);
let flowEnabled = $state(defaultFlow);
let currentLayout = $state<"list" | "grid">(defaultPostLayout);
let isMobileWidth = $state(false);
let isSwitching = $state(false);
let cardBorderEnabled = $state(false);
let cardFollowThemeEnabled = $state(false);

const effectiveDefaultLayout = $derived(
	isMobileWidth ? mobileDefaultLayout : defaultPostLayout,
);
const hasAnyContent = $derived(
	showPalette ||
		showFlow ||
		allowLayoutSwitch ||
		isCardBorderSwitchable ||
		isCardFollowThemeSwitchable,
);
const isDefault = $derived(
	(!showPalette || palette === defaultPalette) &&
		(!showFlow || flowEnabled === defaultFlow) &&
		(!allowLayoutSwitch || currentLayout === effectiveDefaultLayout) &&
		(!isCardBorderSwitchable ||
			cardBorderEnabled === getDefaultCardBorderEnabled()) &&
		(!isCardFollowThemeSwitchable ||
			cardFollowThemeEnabled === getDefaultCardFollowThemeEnabled()),
);

function choosePalette(id: MeteorPaletteId) {
	palette = id;
	setPalette(id);
}

function toggleFlow() {
	flowEnabled = !flowEnabled;
	setDynamicFlow(flowEnabled);
}

function applyLayout(layout: "list" | "grid") {
	currentLayout = layout;
	setSetting("postListLayout", layout === effectiveDefaultLayout ? "" : layout);
	window.dispatchEvent(new CustomEvent("layoutChange", { detail: { layout } }));
}

function switchLayout(next: "list" | "grid") {
	if (!allowLayoutSwitch || isSwitching || currentLayout === next) return;
	isSwitching = true;
	applyLayout(next);
	setTimeout(() => {
		isSwitching = false;
	}, 400);
}

function toggleCardBorder() {
	cardBorderEnabled = !cardBorderEnabled;
	setCardBorderEnabled(cardBorderEnabled);
}

function toggleCardFollowTheme() {
	cardFollowThemeEnabled = !cardFollowThemeEnabled;
	setCardFollowThemeEnabled(cardFollowThemeEnabled);
}

function resetAll() {
	if (showPalette && palette !== defaultPalette) choosePalette(defaultPalette);
	if (showFlow && flowEnabled !== defaultFlow) {
		flowEnabled = defaultFlow;
		setDynamicFlow(defaultFlow);
	}
	if (allowLayoutSwitch) applyLayout(effectiveDefaultLayout);
	if (isCardBorderSwitchable) {
		cardBorderEnabled = getDefaultCardBorderEnabled();
		setCardBorderEnabled(cardBorderEnabled);
	}
	if (isCardFollowThemeSwitchable) {
		cardFollowThemeEnabled = getDefaultCardFollowThemeEnabled();
		setCardFollowThemeEnabled(cardFollowThemeEnabled);
	}
}

onMount(() => {
	palette = getStoredPalette();
	flowEnabled = getStoredDynamicFlow();
	cardBorderEnabled = getStoredCardBorderEnabled();
	cardFollowThemeEnabled = getStoredCardFollowThemeEnabled();

	const updateViewport = () => {
		isMobileWidth = window.innerWidth < 780;
	};
	updateViewport();

	const savedLayout = getSetting("postListLayout", "");
	currentLayout =
		savedLayout === "list" || savedLayout === "grid"
			? savedLayout
			: isMobileWidth
				? mobileDefaultLayout
				: defaultPostLayout;

	const handleLayoutChange = (event: Event) => {
		const layout = (event as CustomEvent<{ layout: "list" | "grid" }>).detail
			?.layout;
		if (layout === "list" || layout === "grid") currentLayout = layout;
	};

	window.addEventListener("resize", updateViewport, { passive: true });
	window.addEventListener("layoutChange", handleLayoutChange);
	return () => {
		window.removeEventListener("resize", updateViewport);
		window.removeEventListener("layoutChange", handleLayoutChange);
	};
});
</script>

{#if hasAnyContent}
<div id="display-setting" class="float-panel float-panel-closed absolute transition-all w-80 right-4 px-3 pt-0 pb-3 max-h-[80vh] overflow-y-auto custom-scrollbar" data-floating-panel data-floating-panel-trigger="display-settings-switch" inert aria-hidden="true">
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

	{#if allowLayoutSwitch}
		<div class="section-title">
			{i18n(I18nKey.postListLayout)}
		</div>
		<div class="flex gap-2">
			<button
				type="button"
				aria-label={i18n(I18nKey.postListLayoutList)}
				aria-pressed={currentLayout === 'list'}
				class="flex-1 btn-regular rounded-md py-2 px-3 flex items-center justify-center gap-2 transition-all {currentLayout === 'list' ? 'bg-(--btn-regular-bg-hover) opacity-100' : 'opacity-60'}"
				disabled={isSwitching}
				onclick={() => switchLayout('list')}
			>
				<Icon icon="material-symbols:list-rounded" class="text-[1.25rem] shrink-0" />
				<span class="text-xs font-medium">{i18n(I18nKey.postListLayoutList)}</span>
			</button>
			<button
				type="button"
				aria-label={i18n(I18nKey.postListLayoutGrid)}
				aria-pressed={currentLayout === 'grid'}
				class="flex-1 btn-regular rounded-md py-2 px-3 flex items-center justify-center gap-2 transition-all {currentLayout === 'grid' ? 'bg-(--btn-regular-bg-hover) opacity-100' : 'opacity-60'}"
				disabled={isSwitching}
				onclick={() => switchLayout('grid')}
			>
				<Icon icon="material-symbols:grid-view-rounded" class="text-[1.25rem] shrink-0" />
				<span class="text-xs font-medium">{i18n(I18nKey.postListLayoutGrid)}</span>
			</button>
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
