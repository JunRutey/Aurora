import "@/styles/lightbox.css";

export interface LightboxItem {
	src: string;
	alt?: string;
	caption?: string;
}

export interface LightboxOptions {
	startIndex?: number;
}

let root: HTMLDivElement | null = null;
let stage: HTMLDivElement;
let imageEl: HTMLImageElement;
let captionEl: HTMLDivElement;
let counterEl: HTMLSpanElement;
let prevBtn: HTMLButtonElement;
let nextBtn: HTMLButtonElement;
let closeBtn: HTMLButtonElement;

let items: LightboxItem[] = [];
let current = 0;
let opened = false;
let lastActive: Element | null = null;
let scale = 1;
let tx = 0;
let ty = 0;
let drag: {
	id: number;
	startX: number;
	startY: number;
	startTx: number;
	startTy: number;
	moved: boolean;
} | null = null;
let dragEndedWithMove = false;
let dragEndAt = 0;
let stopDragging: (() => void) | null = null;

const CHEVRON_LEFT =
	'<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>';
const CHEVRON_RIGHT =
	'<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg>';
const CLOSE_ICON =
	'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>';

function applyTransform(): void {
	if (!imageEl) return;
	imageEl.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${scale})`;
	imageEl.classList.toggle("is-zoomed", scale > 1);
}

function resetZoom(): void {
	scale = 1;
	tx = 0;
	ty = 0;
	applyTransform();
}

function setScale(next: number): void {
	const clamped = Math.min(4, Math.max(1, next));
	if (clamped === 1) {
		tx = 0;
		ty = 0;
	}
	scale = clamped;
	applyTransform();
}

function preloadNeighbors(): void {
	const count = items.length;
	if (count <= 1) return;
	for (const offset of [1, -1]) {
		const item = items[(current + offset + count) % count];
		if (!item) continue;
		const img = new Image();
		img.decoding = "async";
		img.src = item.src;
	}
}

function show(index: number): void {
	if (items.length === 0) return;
	const count = items.length;
	current = ((index % count) + count) % count;
	const item = items[current];
	if (!item) return;
	resetZoom();
	imageEl.src = item.src;
	imageEl.alt = item.alt || item.caption || "";
	counterEl.textContent = `${current + 1} / ${count}`;
	const caption = item.caption || item.alt || "";
	captionEl.textContent = caption;
	captionEl.hidden = caption.length === 0;
	const multiple = count > 1;
	prevBtn.hidden = !multiple;
	nextBtn.hidden = !multiple;
	counterEl.hidden = !multiple;
	preloadNeighbors();
}

function onKeydown(event: KeyboardEvent): void {
	if (!opened) return;
	switch (event.key) {
		case "Escape":
			event.preventDefault();
			closeLightbox();
			break;
		case "ArrowLeft":
			event.preventDefault();
			show(current - 1);
			break;
		case "ArrowRight":
			event.preventDefault();
			show(current + 1);
			break;
		case "+":
		case "=":
			event.preventDefault();
			setScale(scale + 0.5);
			break;
		case "-":
		case "_":
			event.preventDefault();
			setScale(scale - 0.5);
			break;
		case "0":
			event.preventDefault();
			resetZoom();
			break;
		case "Tab": {
			const focusables = [closeBtn, prevBtn, nextBtn].filter(
				(btn) => !btn.hidden,
			);
			if (focusables.length === 0) return;
			const first = focusables[0];
			const last = focusables[focusables.length - 1];
			if (!first || !last) return;
			if (event.shiftKey && document.activeElement === first) {
				event.preventDefault();
				last.focus();
			} else if (!event.shiftKey && document.activeElement === last) {
				event.preventDefault();
				first.focus();
			}
			break;
		}
	}
}

function makeButton(
	className: string,
	label: string,
	html: string,
): HTMLButtonElement {
	const btn = document.createElement("button");
	btn.type = "button";
	btn.className = `aurora-lightbox__btn ${className}`;
	btn.setAttribute("aria-label", label);
	btn.title = label;
	btn.innerHTML = html;
	return btn;
}

function ensureDom(): void {
	if (root) return;
	root = document.createElement("div");
	root.className = "aurora-lightbox";
	root.hidden = true;
	root.setAttribute("role", "dialog");
	root.setAttribute("aria-modal", "true");
	root.setAttribute("aria-label", "Image viewer");

	stage = document.createElement("div");
	stage.className = "aurora-lightbox__stage";
	imageEl = document.createElement("img");
	imageEl.className = "aurora-lightbox__image";
	imageEl.decoding = "async";
	imageEl.draggable = false;
	stage.append(imageEl);

	closeBtn = makeButton(
		"aurora-lightbox__close",
		"Close image viewer",
		CLOSE_ICON,
	);
	prevBtn = makeButton("aurora-lightbox__prev", "Previous image", CHEVRON_LEFT);
	nextBtn = makeButton("aurora-lightbox__next", "Next image", CHEVRON_RIGHT);
	counterEl = document.createElement("span");
	counterEl.className = "aurora-lightbox__counter";
	captionEl = document.createElement("div");
	captionEl.className = "aurora-lightbox__caption";

	root.append(stage, prevBtn, nextBtn, closeBtn, counterEl, captionEl);
	document.body.append(root);

	closeBtn.addEventListener("click", closeLightbox);
	prevBtn.addEventListener("click", () => show(current - 1));
	nextBtn.addEventListener("click", () => show(current + 1));

	stage.addEventListener("click", (event) => {
		if (dragEndedWithMove && Date.now() - dragEndAt < 350) {
			dragEndedWithMove = false;
			return;
		}
		if (event.target === imageEl) {
			if (scale > 1) resetZoom();
			else setScale(2);
			return;
		}
		if (event.target === stage) closeLightbox();
	});

	stage.addEventListener(
		"wheel",
		(event) => {
			if (!opened) return;
			event.preventDefault();
			setScale(scale + (event.deltaY < 0 ? 0.25 : -0.25));
		},
		{ passive: false },
	);

	stage.addEventListener("pointerdown", (event) => {
		if (event.button !== 0) return;
		stopDragging?.();
		drag = {
			id: event.pointerId,
			startX: event.clientX,
			startY: event.clientY,
			startTx: tx,
			startTy: ty,
			moved: false,
		};
		dragEndedWithMove = false;
		if (scale > 1) imageEl.classList.add("is-dragging");
		// 不使用 setPointerCapture：它会把后续 click 事件重定向到 stage，
		// 导致点击图片无法切换缩放/被误判为点击背景。改用 window 监听并手动解绑。
		const onMove = (moveEvent: PointerEvent): void => {
			if (!drag || moveEvent.pointerId !== drag.id) return;
			const dx = moveEvent.clientX - drag.startX;
			const dy = moveEvent.clientY - drag.startY;
			if (Math.abs(dx) > 5 || Math.abs(dy) > 5) drag.moved = true;
			if (scale > 1) {
				tx = drag.startTx + dx;
				ty = drag.startTy + dy;
				applyTransform();
			}
		};
		const finish = (endEvent: PointerEvent, cancelled: boolean): void => {
			if (!drag || endEvent.pointerId !== drag.id) return;
			const dx = endEvent.clientX - drag.startX;
			const dy = endEvent.clientY - drag.startY;
			const moved = drag.moved;
			cleanup();
			if (moved) {
				dragEndedWithMove = true;
				dragEndAt = Date.now();
			}
			if (
				!cancelled &&
				scale === 1 &&
				moved &&
				Math.abs(dx) > 50 &&
				Math.abs(dy) < 60
			) {
				show(dx < 0 ? current + 1 : current - 1);
			}
		};
		const onUp = (upEvent: PointerEvent): void => finish(upEvent, false);
		const onCancel = (cancelEvent: PointerEvent): void =>
			finish(cancelEvent, true);
		const cleanup = (): void => {
			window.removeEventListener("pointermove", onMove);
			window.removeEventListener("pointerup", onUp);
			window.removeEventListener("pointercancel", onCancel);
			stopDragging = null;
			drag = null;
			imageEl.classList.remove("is-dragging");
		};
		window.addEventListener("pointermove", onMove);
		window.addEventListener("pointerup", onUp);
		window.addEventListener("pointercancel", onCancel);
		stopDragging = cleanup;
	});
}

export function openLightbox(
	list: LightboxItem[],
	options: LightboxOptions = {},
): void {
	const valid = list.filter(
		(item) => typeof item.src === "string" && item.src.length > 0,
	);
	if (valid.length === 0) return;
	ensureDom();
	items = valid;
	if (!opened) lastActive = document.activeElement;
	opened = true;
	if (root) {
		root.hidden = false;
		requestAnimationFrame(() => root?.classList.add("is-open"));
	}
	document.documentElement.classList.add("lb-open");
	document.addEventListener("keydown", onKeydown);
	show(options.startIndex ?? 0);
	closeBtn.focus({ preventScroll: true });
}

export function closeLightbox(): void {
	if (!opened) return;
	opened = false;
	stopDragging?.();
	document.removeEventListener("keydown", onKeydown);
	document.documentElement.classList.remove("lb-open");
	if (root) {
		root.classList.remove("is-open");
		root.hidden = true;
	}
	imageEl?.classList.remove("is-dragging");
	if (lastActive instanceof HTMLElement)
		lastActive.focus({ preventScroll: true });
	lastActive = null;
}

export function isLightboxOpen(): boolean {
	return opened;
}
