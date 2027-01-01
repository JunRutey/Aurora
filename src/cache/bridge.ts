/**
 * 客户端缓存系统 — 运行时桥接层
 *
 * 仅给内联 <script> / 未走模块 import 的 DOM 脚本提供 window.__cache；
 * 模块代码请直接 import "@/cache/settings-cache" 等模块，不要依赖全局对象。
 */

import { getSettingsCache } from "./settings-cache";

export const ARTICLE_PASSWORD_PREFIX = "pw:";

/** 加密文章密码只在当前标签页会话内有效（与 head 中的 Bootstrap 脚本保持同 key） */
export function getArticlePassword(slug: string): string | null {
	try {
		return sessionStorage.getItem(`${ARTICLE_PASSWORD_PREFIX}${slug}`);
	} catch {
		return null;
	}
}

export function setArticlePassword(slug: string, password: string): void {
	try {
		sessionStorage.setItem(`${ARTICLE_PASSWORD_PREFIX}${slug}`, password);
	} catch {
		/* 存储不可用时静默降级 */
	}
}

export interface CacheBridge {
	/** 用户偏好 */
	settings: {
		get(key: string): string | null;
		set(key: string, value: unknown): void;
		getTyped<T>(key: string, fallback: T): T;
	};
	/** 加密文章密码（会话级） */
	content: {
		getPassword(slug: string): string | null;
		setPassword(slug: string, password: string): void;
	};
}

/** 用完整运行时实现替换 CacheBootstrap 安装的最小 window.__cache */
export function installBridge(): void {
	if (typeof window === "undefined") return;
	const settings = getSettingsCache();
	window.__cache = {
		settings: {
			get: (key: string) => settings.get(key),
			set: (key: string, value: unknown) => settings.set(key, value),
			getTyped: <T>(key: string, fallback: T) =>
				settings.getTyped(key, fallback),
		},
		content: {
			getPassword: getArticlePassword,
			setPassword: setArticlePassword,
		},
	} satisfies CacheBridge;
}
