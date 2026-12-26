import {
	initColumnScrollIsolation,
	syncFixedSidebarPositions,
} from "@/utils/column-scroll-utils";
import {
	registerContentOverflowListeners,
	scheduleContentOverflowEnhancements,
} from "@/utils/content-overflow-utils";
import {
	initializeFloatingPanels,
	setClickOutsideToClose,
} from "@/utils/floating-panel-utils";
import {
	refreshSidebarStickyState,
	updateMainGridCols,
	updateSidebarComponentsVisibility,
} from "@/utils/grid-layout-utils";
import { initHoverMenus } from "@/utils/hover-menu-utils";
import { initIconLoader } from "@/utils/icon-loader";
import { initImageLoadFadeIn } from "@/utils/lqip-utils";
import { initScroll } from "@/utils/scroll-utils";
import { initThemeListener } from "@/utils/setting-utils";
import { setupSwupTransitions } from "@/utils/swup-transitions";
import { initThemeFlow } from "@/utils/theme-flow";
import { initTouchCodeCopyReveal } from "@/utils/touch-copy-utils";

/** 布局初始化编排 */
export function initLayout(): void {
	// 防止 Swup 切页重跑模块化脚本时重复注册监听器/钩子
	if (window.__fireflyLayoutInit) return;
	window.__fireflyLayoutInit = true;

	initializeFloatingPanels();

	setClickOutsideToClose("display-setting", [
		"display-setting",
		"display-settings-switch",
	]);
	setClickOutsideToClose("search-panel", [
		"search-panel",
		"search-bar",
		"search-switch",
	]);
	setClickOutsideToClose("theme-mode-panel", [
		"theme-mode-panel",
		"scheme-switch",
	]);
	initHoverMenus();

	setupSwupTransitions();
	registerContentOverflowListeners();
	initColumnScrollIsolation();
	refreshSidebarStickyState();
	initScroll();
	initTouchCodeCopyReveal();
	initThemeListener();
	initIconLoader();
	initThemeFlow();

	if (document.readyState === "loading") {
		document.addEventListener(
			"DOMContentLoaded",
			() => {
				updateMainGridCols();
				updateSidebarComponentsVisibility();
				syncFixedSidebarPositions();
				scheduleContentOverflowEnhancements();
			},
			{ once: true },
		);
	} else {
		updateMainGridCols();
		updateSidebarComponentsVisibility();
		syncFixedSidebarPositions();
		scheduleContentOverflowEnhancements();
	}

	initImageLoadFadeIn();
	document.addEventListener("astro:page-load", () => {
		requestAnimationFrame(initImageLoadFadeIn);
	});
	document.addEventListener("swup:contentReplaced", () => {
		requestAnimationFrame(initImageLoadFadeIn);
	});
}
