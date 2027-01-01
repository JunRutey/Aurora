/**
 * 自研 Memos Markdown 渲染器（替代 marked，约 60KB）
 *
 * 仅覆盖 Memos 动态会用到的常用语法：标题、段落/换行、加粗、斜体、删除线、
 * 行内代码、围栏代码块、引用、无序/有序列表、链接、图片提取。
 * 所有文本先按 HTML 转义，链接/图片地址只允许安全协议，避免把 API 内容当 HTML 执行。
 */

export interface MemosMarkdownImage {
	alt: string;
	src: string;
	title?: string;
}

export interface ParsedMemosMarkdown {
	html: string;
	images: MemosMarkdownImage[];
}

const IMAGE_RE =
	/!\[([^\]]*)\]\(\s*<?([^\s)>]+)>?(?:\s+["']([^"']*)["'])?\s*\)/g;

const HTML_ESCAPE: Record<string, string> = {
	"&": "&amp;",
	"<": "&lt;",
	">": "&gt;",
	'"': "&quot;",
	"'": "&#39;",
};

function escapeHtml(input: string): string {
	return input.replace(/[&<>"']/g, (char) => HTML_ESCAPE[char] ?? char);
}

function escapeAttr(input: string): string {
	return escapeHtml(input);
}

function isSafeUrl(raw: string, allowRelative: boolean): boolean {
	const url = raw.trim();
	if (!url) return false;
	if (
		allowRelative &&
		(url.startsWith("#") ||
			url.startsWith("/") ||
			url.startsWith("./") ||
			url.startsWith("../"))
	) {
		return true;
	}
	try {
		const parsed = new URL(url, "https://example.invalid");
		return ["http:", "https:", "mailto:", "tel:"].includes(parsed.protocol);
	} catch {
		return false;
	}
}

function resolveImageSrc(raw: string, baseUrl: string): string {
	const src = raw.trim();
	if (/^(?:https?:)?\/\//i.test(src) || src.startsWith("data:image/"))
		return src;
	return `${baseUrl}${src.startsWith("/") ? "" : "/"}${src}`;
}

export function extractMemosImages(
	markdown: string,
	baseUrl: string,
): MemosMarkdownImage[] {
	const images: MemosMarkdownImage[] = [];
	for (const match of markdown.matchAll(IMAGE_RE)) {
		const src = match[2];
		if (!src) continue;
		images.push({
			alt: match[1] || "",
			src: resolveImageSrc(src, baseUrl),
			title: match[3] || undefined,
		});
	}
	return images;
}

function renderEmphasis(escaped: string): string {
	return escaped
		.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>")
		.replace(/__([^_\n]+)__/g, "<strong>$1</strong>")
		.replace(/(^|[^\w*])\*([^*\n]+)\*(?!\*)/g, "$1<em>$2</em>")
		.replace(/(^|[^\w_])_([^_\n]+)_(?!\w)/g, "$1<em>$2</em>")
		.replace(/~~([^~\n]+)~~/g, "<del>$1</del>");
}

function renderInline(raw: string): string {
	const stash: string[] = [];
	const token = (html: string): string => {
		stash.push(html);
		return `\uE000${stash.length - 1}\uE001`;
	};
	const restore = (input: string): string => {
		let output = input;
		for (let i = 0; i < 4; i++) {
			const next = output.replace(/\uE000(\d+)\uE001/g, (_, index: string) => {
				return stash[Number(index)] ?? "";
			});
			if (next === output) break;
			output = next;
		}
		return output;
	};

	let text = raw;
	// 行内代码先占位，内部不再解析任何 Markdown 语法
	text = text.replace(/`([^`\n]+)`/g, (_, code: string) =>
		token(`<code>${escapeHtml(code)}</code>`),
	);
	// 图片由 extractMemosImages 单独提取并渲染到图片区，正文中移除
	text = text.replace(IMAGE_RE, "");
	// Markdown 链接：[label](url "title")
	text = text.replace(
		/\[([^\]]+)\]\(\s*<?([^\s)>]+)>?(?:\s+["']([^"']*)["'])?\s*\)/g,
		(_match, label: string, url: string, title: string) => {
			if (!isSafeUrl(url, true)) return label;
			const titleAttr = title ? ` title="${escapeAttr(title)}"` : "";
			const labelHtml = renderEmphasis(escapeHtml(label));
			return token(
				`<a href="${escapeAttr(url)}"${titleAttr} target="_blank" rel="noopener noreferrer">${labelHtml}</a>`,
			);
		},
	);
	// 自动链接：<https://...> / <mailto:...>
	text = text.replace(
		/<((?:https?:\/\/|mailto:)[^\s<>]+)>/g,
		(_, url: string) => {
			if (!isSafeUrl(url, false)) return url;
			return token(
				`<a href="${escapeAttr(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(url)}</a>`,
			);
		},
	);
	text = escapeHtml(text);
	text = renderEmphasis(text);
	return restore(text);
}

function renderBlocks(markdown: string): string {
	const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
	const out: string[] = [];
	let paragraph: string[] = [];
	let list: { type: "ul" | "ol"; items: string[] } | null = null;
	let quote: string[] = [];
	let inCode = false;
	let codeLang = "";
	let codeLines: string[] = [];

	const flushParagraph = (): void => {
		if (paragraph.length === 0) return;
		out.push(`<p>${paragraph.map(renderInline).join("<br>")}</p>`);
		paragraph = [];
	};
	const flushList = (): void => {
		if (!list) return;
		const items = list.items
			.map((item) => `<li>${renderInline(item)}</li>`)
			.join("");
		out.push(`<${list.type}>${items}</${list.type}>`);
		list = null;
	};
	const flushQuote = (): void => {
		if (quote.length === 0) return;
		const content = quote
			.map((line) => `<p>${renderInline(line)}</p>`)
			.join("");
		out.push(`<blockquote>${content}</blockquote>`);
		quote = [];
	};
	const flushAll = (): void => {
		flushParagraph();
		flushList();
		flushQuote();
	};

	for (const line of lines) {
		if (inCode) {
			if (/^```/.test(line.trim())) {
				const langAttr = codeLang
					? ` class="language-${escapeAttr(codeLang)}"`
					: "";
				out.push(
					`<pre><code${langAttr}>${escapeHtml(codeLines.join("\n"))}</code></pre>`,
				);
				inCode = false;
				codeLang = "";
				codeLines = [];
			} else {
				codeLines.push(line);
			}
			continue;
		}

		const fence = line.match(/^\s*```\s*([\w+#.-]*)\s*$/);
		if (fence) {
			flushAll();
			inCode = true;
			codeLang = fence[1] || "";
			continue;
		}

		if (/^\s*$/.test(line)) {
			flushAll();
			continue;
		}

		const heading = line.match(/^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/);
		if (heading) {
			flushAll();
			const level = heading[1]?.length ?? 1;
			out.push(`<h${level}>${renderInline(heading[2] ?? "")}</h${level}>`);
			continue;
		}

		if (/^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/.test(line)) {
			flushAll();
			out.push("<hr>");
			continue;
		}

		const quoteLine = line.match(/^\s*>\s?(.*)$/);
		if (quoteLine) {
			flushParagraph();
			flushList();
			quote.push(quoteLine[1] ?? "");
			continue;
		}
		flushQuote();

		const unordered = line.match(/^\s*[-*+]\s+(.+)$/);
		const ordered = line.match(/^\s*\d+[.)]\s+(.+)$/);
		if (unordered || ordered) {
			flushParagraph();
			const type: "ul" | "ol" = ordered ? "ol" : "ul";
			if (!list || list.type !== type) {
				flushList();
				list = { type, items: [] };
			}
			list.items.push(unordered?.[1] ?? ordered?.[1] ?? "");
			continue;
		}
		flushList();

		paragraph.push(line.trim());
	}

	if (inCode) {
		const langAttr = codeLang
			? ` class="language-${escapeAttr(codeLang)}"`
			: "";
		out.push(
			`<pre><code${langAttr}>${escapeHtml(codeLines.join("\n"))}</code></pre>`,
		);
	}
	flushAll();
	return out.join("");
}

export function parseMemosMarkdown(
	markdown: string,
	baseUrl: string,
): ParsedMemosMarkdown {
	return {
		html: renderBlocks(markdown),
		images: extractMemosImages(markdown, baseUrl),
	};
}
