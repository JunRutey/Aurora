/**
 * 顶部栏统一的悬停菜单控制器。
 *
 * 顶部 Tab、主题色相与深浅模式按钮共用同一套规则：
 * - 鼠标移入按钮/弹层即自动展开，移出整个区域后收起（留一小段跨过间隙的宽限）；
 * - 鼠标点击不会把弹层“钉住”：焦点留在按钮上也不会阻止移出收起；
 * - 触屏与键盘仍可点击/Enter 切换、方向键进入菜单、Esc 收起；
 * - 键盘焦点（:focus-visible）在菜单内时保持展开，不影响无障碍操作。
 */
const OPEN_CLASS = "hover-menu-open";
const FLOAT_PANEL_CLOSED_CLASS = "float-panel-closed";
const CLOSE_DELAY_MS = 140;

interface HoverGroupState {
	pointerInside: boolean;
	closeTimer: number | undefined;
	lastPointerType: string;
	suppressFocusOpen: boolean;
}

let initialized = false;

function getTrigger(group: HTMLElement): HTMLElement | null {
	return group.querySelector<HTMLElement>("[data-hover-trigger]");
}

function getPanel(group: HTMLElement): HTMLElement | null {
	return group.querySelector<HTMLElement>("[data-hover-panel]");
}

function isFloatingPanel(panel: HTMLElement): boolean {
	return panel.hasAttribute("data-floating-panel");
}

function isGroupOpen(group: HTMLElement, panel: HTMLElement): boolean {
	return isFloatingPanel(panel)
		? !panel.classList.contains(FLOAT_PANEL_CLOSED_CLASS)
		: group.classList.contains(OPEN_CLASS);
}

function setGroupOpen(
	group: HTMLElement,
	trigger: HTMLElement,
	panel: HTMLElement,
	open: boolean,
): void {
	if (isFloatingPanel(panel)) {
		panel.classList.toggle(FLOAT_PANEL_CLOSED_CLASS, !open);
	} else {
		group.classList.toggle(OPEN_CLASS, open);
	}
	trigger.setAttribute("aria-expanded", String(open));
}

function clearCloseTimer(state: HoverGroupState): void {
	if (state.closeTimer !== undefined) {
		window.clearTimeout(state.closeTimer);
		state.closeTimer = undefined;
	}
}

function hasKeyboardFocusInside(group: HTMLElement): boolean {
	const active = document.activeElement;
	return (
		active instanceof HTMLElement &&
		group.contains(active) &&
		active.matches(":focus-visible")
	);
}

/** 初始化顶部所有 [data-hover-group]；重复调用安全。 */
export function initHoverMenus(): void {
	if (initialized || typeof window === "undefined") return;
	initialized = true;

	const groups = Array.from(
		document.querySelectorAll<HTMLElement>("[data-hover-group]"),
	);
	const states = new WeakMap<HTMLElement, HoverGroupState>();
	const openGroups: HTMLElement[] = [];

	function closeNow(group: HTMLElement, force = false): void {
		const trigger = getTrigger(group);
		const panel = getPanel(group);
		const state = states.get(group);
		if (!trigger || !panel || !state) return;
		clearCloseTimer(state);
		if (!force && state.pointerInside) return;
		if (!force && hasKeyboardFocusInside(group)) return;
		setGroupOpen(group, trigger, panel, false);
	}

	for (const group of groups) {
		const trigger = getTrigger(group);
		const panel = getPanel(group);
		if (!trigger || !panel) continue;
		const state: HoverGroupState = {
			pointerInside: false,
			closeTimer: undefined,
			lastPointerType: "",
			suppressFocusOpen: false,
		};
		states.set(group, state);
		openGroups.push(group);

		group.addEventListener("pointerdown", (event) => {
			state.lastPointerType = event.pointerType;
		});

		group.addEventListener("pointerenter", (event) => {
			if (event.pointerType === "touch") return;
			state.pointerInside = true;
			clearCloseTimer(state);
			setGroupOpen(group, trigger, panel, true);
		});

		group.addEventListener("pointerleave", (event) => {
			if (event.pointerType === "touch") return;
			state.pointerInside = false;
			clearCloseTimer(state);
			state.closeTimer = window.setTimeout(() => {
				state.closeTimer = undefined;
				closeNow(group);
			}, CLOSE_DELAY_MS);
		});

		group.addEventListener("click", (event) => {
			const target = event.target;
			if (!(target instanceof Node)) return;

			if (getTrigger(group)?.contains(target)) {
				const isKeyboardClick =
					event.detail === 0 && state.lastPointerType === "";
				const isTouchClick = state.lastPointerType === "touch";
				state.lastPointerType = "";
				clearCloseTimer(state);
				if (isKeyboardClick || isTouchClick) {
					setGroupOpen(group, trigger, panel, !isGroupOpen(group, panel));
				} else {
					// 鼠标点击只保持悬停展开，不产生“点击后钉住”的状态
					setGroupOpen(group, trigger, panel, true);
				}
				return;
			}
			// 弹层内部点击保持展开；离开或点击外部后照常收起
			if (panel.contains(target)) clearCloseTimer(state);
		});

		group.addEventListener("focusin", (event) => {
			if (state.suppressFocusOpen) return;
			const target = event.target;
			if (!(target instanceof Node)) return;
			if (target instanceof HTMLElement && target.matches(":focus-visible")) {
				clearCloseTimer(state);
				setGroupOpen(group, trigger, panel, true);
			} else if (panel.contains(target)) {
				clearCloseTimer(state);
				setGroupOpen(group, trigger, panel, true);
			}
		});

		group.addEventListener("focusout", (event) => {
			const next = event.relatedTarget;
			if (next instanceof Node && group.contains(next)) return;
			window.setTimeout(() => {
				if (group.contains(document.activeElement)) return;
				closeNow(group);
			}, 0);
		});

		group.addEventListener("keydown", (event) => {
			if (event.key !== "Escape" || !isGroupOpen(group, panel)) return;
			state.pointerInside = false;
			clearCloseTimer(state);
			setGroupOpen(group, trigger, panel, false);
			// 归还焦点时不要被 focusin 当成“键盘聚焦自动展开”而重新打开
			state.suppressFocusOpen = true;
			trigger.focus({ preventScroll: true });
			state.suppressFocusOpen = false;
		});
	}

	// 点击弹层外部收起（含触屏）；浮动面板的 inert/aria-hidden 仍由原工具同步。
	document.addEventListener("pointerdown", (event) => {
		const target = event.target;
		if (!(target instanceof Node)) return;
		for (const group of openGroups) {
			if (group.contains(target)) continue;
			closeNow(group, true);
		}
	});
}
