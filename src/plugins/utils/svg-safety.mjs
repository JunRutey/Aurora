/**
 * 轻量自包含 SVG 安全校验器（替代 @mermanjs/web 的 assertSelfContainedSvgForDom）。
 *
 * 构建期 Mermaid 图表由 merman 生成后直接内联进 HTML，这里拒绝常见的脚本、
 * 事件处理器、外部资源与危险 URL，只允许文档内片段引用（#id）。
 */

const BANNED_ELEMENT =
	/<\s*(?:svg:)?(script|iframe|object|embed|applet|base|link|meta|form|input|button|textarea|select|option|audio|video|source|track|canvas|img|picture)\b/i;

const EVENT_ATTRIBUTE = /\s+on[a-z][\w:-]*\s*=/i;

const HREF_ATTRIBUTE =
	/\b(?:xlink:href|href)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi;

const URL_FUNCTION = /url\(\s*(['"]?)([^)]*?)\1\s*\)/gi;

const DANGEROUS_SCHEME = /(?:javascript|vbscript|data\s*:\s*text\/html)/i;

/**
 * 断言给定的 SVG 字符串只包含自包含内容，可安全内联到页面 DOM。
 * @param {string} svg
 * @returns {void}
 */
export function assertSelfContainedSvgForDom(svg) {
	if (typeof svg !== "string" || !svg.trim()) {
		throw new Error("Merman rendered empty SVG.");
	}

	// 去掉 XML 声明、DOCTYPE 与注释后，根元素必须是 <svg>
	const cleaned = svg
		.replace(/^\s*<\?xml[^>]*\?>/i, "")
		.replace(/^\s*<!DOCTYPE[^>]*>/i, "")
		.replace(/^(\s*<!--[\s\S]*?-->\s*)+/i, "")
		.trim();
	if (!/^<svg(?:\s|>)/i.test(cleaned) || !/<\/svg>\s*$/i.test(cleaned)) {
		throw new Error("Merman rendered content is not a complete SVG document.");
	}

	const elementMatch = cleaned.match(BANNED_ELEMENT);
	if (elementMatch) {
		throw new Error(`Unsafe Mermaid SVG element: <${elementMatch[1]}>`);
	}

	if (EVENT_ATTRIBUTE.test(cleaned)) {
		throw new Error(
			"Unsafe Mermaid SVG: inline event handler attribute found.",
		);
	}

	if (DANGEROUS_SCHEME.test(cleaned)) {
		throw new Error("Unsafe Mermaid SVG: dangerous URL scheme found.");
	}

	if (/@import\b/i.test(cleaned)) {
		throw new Error("Unsafe Mermaid SVG: @import is not allowed.");
	}

	for (const match of cleaned.matchAll(HREF_ATTRIBUTE)) {
		const value = (match[1] ?? match[2] ?? match[3] ?? "").trim();
		if (!value.startsWith("#")) {
			throw new Error(
				`Unsafe Mermaid SVG: external reference "${value}" is not allowed.`,
			);
		}
	}

	for (const match of cleaned.matchAll(URL_FUNCTION)) {
		const value = (match[2] ?? "").trim();
		if (!value.startsWith("#")) {
			throw new Error(
				`Unsafe Mermaid SVG: external url(${value}) is not allowed.`,
			);
		}
	}

	if (/\b(?:src|srcdoc)\s*=/i.test(cleaned)) {
		throw new Error("Unsafe Mermaid SVG: src/srcdoc attribute is not allowed.");
	}
}
