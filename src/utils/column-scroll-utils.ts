/** 桌面三栏滚动隔离：侧栏内容不足或已滚到边界时，阻止滚轮穿透到文章列 */
const SIDEBAR_SELECTOR = "#left-sidebar, #right-sidebar";
const DESKTOP_QUERY = "(min-width: 1280px)";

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
			if (getComputedStyle(sidebar).position !== "sticky") return;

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
}
