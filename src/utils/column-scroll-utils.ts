/** 桌面三栏滚动独立：侧栏 fixed 定位并同步到网格列位置，滚到边界时阻止滚轮穿透 */
const SIDEBAR_SELECTOR = "#left-sidebar, #right-sidebar";
const DESKTOP_QUERY = "(min-width: 1280px)";

const SIDEBAR_WRAPPERS = [
	{ sidebar: "#left-sidebar", wrapper: "#left-sidebar-wrapper" },
	{ sidebar: "#right-sidebar", wrapper: "#right-sidebar-static" },
] as const;

function canScrollVertically(el: HTMLElement, deltaY: number): boolean {
	const style = getComputedStyle(el);
	const overflowY = style.overflowY;
	if (
		overflowY !== "auto" &&
		overflowY !== "scroll" &&
		overflowY !== "overlay"
	) {
		return false;
	}
	if (el.scrollHeight <= el.clientHeight + 1) return false;

	return deltaY > 0
		? el.scrollTop + el.clientHeight < el.scrollHeight - 1
		: el.scrollTop > 1;
}

/** 按网格占位列的实际位置同步 fixed 侧栏的 left，避免滚动条宽度带来的偏差 */
export function syncFixedSidebarPositions(): void {
	if (!window.matchMedia(DESKTOP_QUERY).matches) return;
	for (const { sidebar, wrapper } of SIDEBAR_WRAPPERS) {
		const sidebarEl = document.querySelector<HTMLElement>(sidebar);
		const wrapperEl = document.querySelector<HTMLElement>(wrapper);
		if (!sidebarEl || !wrapperEl) continue;
		if (sidebarEl.getClientRects().length === 0) continue;
		if (wrapperEl.getClientRects().length === 0) continue;
		sidebarEl.style.setProperty(
			"--fixed-sidebar-left",
			`${wrapperEl.getBoundingClientRect().left}px`,
		);
	}
}

export function initColumnScrollIsolation(): void {
	if (window.__columnScrollIsolationInit) return;
	window.__columnScrollIsolationInit = true;

	const desktopQuery = window.matchMedia(DESKTOP_QUERY);

	document.addEventListener(
		"wheel",
		(event) => {
			if (!desktopQuery.matches || event.ctrlKey || event.deltaY === 0) return;
			if (document.body.classList.contains("immersive-reading")) return;

			const target = event.target;
			if (!(target instanceof Element)) return;

			const sidebar = target.closest(SIDEBAR_SELECTOR) as HTMLElement | null;
			if (!sidebar || sidebar.getClientRects().length === 0) return;
			const position = getComputedStyle(sidebar).position;
			if (position !== "sticky" && position !== "fixed") return;

			// 从事件目标向上查找侧栏内部可沿本次滚轮方向继续滚动的容器
			let el: HTMLElement | null = target as HTMLElement;
			while (el && el !== sidebar.parentElement) {
				if (canScrollVertically(el, event.deltaY)) return;
				if (el === sidebar) break;
				el = el.parentElement;
			}

			// 侧栏（及其内部容器）都滚不动：阻止 scroll chaining 带动文章列
			event.preventDefault();
		},
		{ passive: false },
	);

	let resizeFrame = 0;
	window.addEventListener("resize", () => {
		if (resizeFrame) cancelAnimationFrame(resizeFrame);
		resizeFrame = requestAnimationFrame(syncFixedSidebarPositions);
	});
	document.addEventListener("astro:page-load", () =>
		requestAnimationFrame(syncFixedSidebarPositions),
	);
	document.addEventListener("swup:contentReplaced", () =>
		requestAnimationFrame(syncFixedSidebarPositions),
	);
	requestAnimationFrame(syncFixedSidebarPositions);
}
