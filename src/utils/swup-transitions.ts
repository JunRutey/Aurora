import { getSetting } from "@/cache/settings-cache";
import { expressiveCodeConfig, navbarMode, siteConfig } from "@/config";
import { scheduleContentOverflowEnhancements } from "@/utils/content-overflow-utils";
import { initializeFloatingPanels } from "@/utils/floating-panel-utils";
import {
	updateMainGridCols,
	updateSidebarComponentsVisibility,
} from "@/utils/grid-layout-utils";
import { initIconLoader } from "@/utils/icon-loader";
import { scrollFunction } from "@/utils/scroll-utils";
import { resolveTheme } from "@/utils/setting-utils";
import { pathsEqual, url } from "@/utils/url-utils";

function startProgressBar(): void {
	const bar = document.getElementById("progress-bar");
	if (!bar) return;
	bar.getAnimations().forEach((a) => {
		a.cancel();
	});
	bar.animate(
		[
			{ transform: "scaleX(0)", opacity: 1 },
			{ transform: "scaleX(0.95)", opacity: 1 },
		],
		{
			duration: 8000,
			easing: "cubic-bezier(0.1, 0.05, 0.1, 1)",
			fill: "forwards",
		},
	);
}

function finishProgressBar(): void {
	const bar = document.getElementById("progress-bar");
	if (!bar) return;
	bar.getAnimations().forEach((a) => {
		a.cancel();
	});
	bar.animate(
		[
			{ transform: "scaleX(1)", opacity: 1 },
			{ transform: "scaleX(1)", opacity: 0 },
		],
		{ duration: 500, easing: "ease-out", fill: "forwards" },
	);
}

function syncCodeTheme(): void {
	const rawTheme: string = String(
		getSetting("theme", siteConfig.themeColor.defaultMode || "light") ||
			siteConfig.themeColor.defaultMode ||
			"light",
	);
	const normalized = rawTheme === "auto" ? "system" : rawTheme;
	const isDark =
		resolveTheme(normalized as "light" | "dark" | "system") === "dark";
	const expectedTheme = isDark
		? expressiveCodeConfig.darkTheme
		: expressiveCodeConfig.lightTheme;

	if (document.documentElement.getAttribute("data-theme") !== expectedTheme) {
		document.documentElement.setAttribute("data-theme", expectedTheme);
	}
}

function registerSwupHooks(): void {
	window.swup.hooks.on(
		"link:click",
		(_visit: unknown, { el }: { el: HTMLAnchorElement }) => {
			document.documentElement.style.setProperty("--content-delay", "0ms");

			const targetHref = el.getAttribute("href") || "";
			const targetPathname = (() => {
				try {
					return new URL(targetHref, window.location.href).pathname;
				} catch {
					return targetHref;
				}
			})();
			const isSamePage = pathsEqual(targetPathname, window.location.pathname);
			document.documentElement.classList.toggle(
				"is-page-transitioning",
				!isSamePage,
			);

			const navbar = document.getElementById("navbar-wrapper");
			if (navbar && navbarMode === "dynamic") {
				navbar.classList.remove("navbar-hidden");
				document.body.classList.remove("dynamic-navbar-hidden");
			} else if (navbar) {
				navbar.classList.remove("navbar-hidden");
			}
		},
	);

	window.swup.hooks.on("content:replace", () => {
		initializeFloatingPanels();
		scheduleContentOverflowEnhancements();
		initIconLoader();
	});

	window.swup.hooks.on("visit:start", (visit: { to: { url: string } }) => {
		startProgressBar();
		if (window.innerWidth >= 768) {
			window.scrollTo({ top: 0, behavior: "instant" });
		}

		const isHome = pathsEqual(visit.to.url, url("/"));
		document.body.classList.toggle("is-home", isHome);

		if (window.innerWidth < 1024) {
			const postListContainer = document.getElementById("post-list-container");
			if (postListContainer) postListContainer.style.transition = "none";
		}
	});

	window.swup.hooks.on("page:view", () => {
		updateMainGridCols();
		updateSidebarComponentsVisibility();
		window.setTimeout(() => updateSidebarComponentsVisibility(), 300);
		syncCodeTheme();

		if (window.innerWidth < 1024) {
			setTimeout(() => {
				const postListContainer = document.getElementById(
					"post-list-container",
				);
				if (postListContainer) postListContainer.style.transition = "";
			}, 600);
		}

		setTimeout(() => {
			if (!document.getElementById("tcomment")) return;
			document.dispatchEvent(
				new CustomEvent("firefly:page:loaded", {
					detail: {
						path: window.location.pathname,
						timestamp: Date.now(),
					},
				}),
			);
		}, 300);
	});

	window.swup.hooks.on("visit:end", () => {
		finishProgressBar();
		setTimeout(() => {
			document.documentElement.classList.remove("is-page-transitioning");
			scrollFunction();
		}, 200);
	});
}

export function setupSwupTransitions(): void {
	if (window?.swup?.hooks) {
		registerSwupHooks();
	} else {
		document.addEventListener("swup:enable", registerSwupHooks, { once: true });
	}
}
