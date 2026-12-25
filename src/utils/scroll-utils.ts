import { navbarMode } from "@/config";
import { updateSidebarStickySpacing } from "@/utils/grid-layout-utils";

const backToTopBtn = document.getElementById("back-to-top-btn");
const navbarWrapper = document.getElementById("navbar-wrapper");

// 动态导航栏：记录上一次滚动位置，用于判断滚动方向（下滑隐藏 / 上滑显示）
let lastScrollTop = 0;

/** 优化的滚动处理函数（visit:end 切页后也会调用） */
export function scrollFunction(): void {
	if (document.documentElement.classList.contains("is-page-transitioning")) {
		return;
	}

	const scrollTop = document.documentElement.scrollTop;
	const navbar = document.getElementById("navbar");

	updateSidebarStickySpacing();

	const operations: (() => void)[] = [];

	if (backToTopBtn) {
		operations.push(() => {
			backToTopBtn.classList.toggle("hide", scrollTop <= 300);
		});
	}

	if (navbarWrapper && navbarMode === "fixed") {
		operations.push(() => {
			navbarWrapper.classList.remove("navbar-hidden");
		});
	} else if (navbarWrapper && navbarMode === "dynamic") {
		const delta = scrollTop - lastScrollTop;
		lastScrollTop = scrollTop;
		const menuOpen = document.body.classList.contains("menu-open");
		operations.push(() => {
			if (menuOpen || delta < 0 || scrollTop <= 80) {
				navbarWrapper.classList.remove("navbar-hidden");
			} else if (delta > 0 && scrollTop > 150) {
				navbarWrapper.classList.add("navbar-hidden");
			}
			document.body.classList.toggle(
				"dynamic-navbar-hidden",
				navbarWrapper.classList.contains("navbar-hidden"),
			);
		});
	} else if (navbarWrapper) {
		operations.push(() => {
			navbarWrapper.classList.remove("navbar-hidden");
		});
	}

	if (navbar) {
		operations.push(() => {
			navbar.classList.toggle("navbar-sticky-shadow", scrollTop > 8);
		});
	}

	if (operations.length > 0) {
		requestAnimationFrame(() => {
			operations.forEach((op) => {
				op();
			});
		});
	}
}

let scrollTimeout = 0;

/** 注册滚动监听并初始化滚动状态 */
export function initScroll(): void {
	window.addEventListener(
		"scroll",
		() => {
			if (scrollTimeout) {
				cancelAnimationFrame(scrollTimeout);
			}
			scrollTimeout = requestAnimationFrame(scrollFunction);
		},
		{ passive: true },
	);

	scrollFunction();
}
