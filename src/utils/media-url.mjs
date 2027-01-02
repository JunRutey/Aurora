/**
 * 外置媒体引用（media:）解析工具。
 *
 * 约定：
 * - 只有 `media:` 前缀会被改写为 `${baseUrl}/${path}`；http(s)、/、data: 等原样返回；
 * - `baseUrl` 来自 PUBLIC_MEDIA_BASE_URL，必须为空（未使用 media: 时）或 http(s) 绝对地址；
 * - 路径去掉前导斜杠、反斜杠统一为 /，拒绝空路径、`..` 段、`://`、协议相对地址、控制字符；
 * - 解析后的 URL 作为普通远程图片交给现有管线，不再进入本地 Astro 图片优化 / LQIP。
 */
export const MEDIA_PREFIX = "media:";

function hasControlChar(value) {
	for (let i = 0; i < value.length; i++) {
		const code = value.charCodeAt(i);
		if (code <= 0x1f || code === 0x7f) return true;
	}
	return false;
}

/** 判断一个值是否为外置媒体引用（仅小写 `media:` 前缀） */
export function isMediaRef(value) {
	return typeof value === "string" && value.startsWith(MEDIA_PREFIX);
}

/** 校验并规整媒体访问基址 */
function normalizeBaseUrl(baseUrl) {
	const raw = typeof baseUrl === "string" ? baseUrl.trim() : "";
	if (!raw) {
		throw new Error(
			"检测到 media: 图片引用，但 PUBLIC_MEDIA_BASE_URL 未设置；请把它配置为 http(s) 绝对地址，或移除 media: 引用。",
		);
	}
	if (hasControlChar(raw)) {
		throw new Error("PUBLIC_MEDIA_BASE_URL 包含非法控制字符。");
	}
	let parsed;
	try {
		parsed = new URL(raw);
	} catch {
		throw new Error(
			`PUBLIC_MEDIA_BASE_URL 不是合法的绝对 URL："${raw}"（示例：https://raw.githubusercontent.com/JunRutey/aurora-media/main）`,
		);
	}
	if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
		throw new Error(
			`PUBLIC_MEDIA_BASE_URL 必须以 http:// 或 https:// 开头，收到："${raw}"`,
		);
	}
	if (parsed.search || parsed.hash) {
		throw new Error(
			`PUBLIC_MEDIA_BASE_URL 不能包含查询串或片段，收到："${raw}"`,
		);
	}
	return raw.replace(/\/+$/, "");
}

/**
 * 把 `media:path` 改写为 `${baseUrl}/path`；非 media: 值原样返回。
 * @param {string} value
 * @param {{ baseUrl?: string }} [options]
 * @returns {string}
 */
export function resolveMediaUrl(value, options = {}) {
	if (!isMediaRef(value)) return value;
	const rawPath = value.slice(MEDIA_PREFIX.length);
	if (!rawPath) {
		throw new Error(`media: 引用缺少路径："${value}"`);
	}
	if (hasControlChar(rawPath)) {
		throw new Error(`media: 路径包含非法控制字符："${value}"`);
	}
	let pathPart = rawPath.replace(/\\/g, "/");
	if (pathPart.includes("://")) {
		throw new Error(`media: 路径不能包含协议或 "://"："${value}"`);
	}
	if (pathPart.startsWith("//")) {
		throw new Error(`media: 路径不能是协议相对地址："${value}"`);
	}
	pathPart = pathPart.replace(/^\/+/, "");
	if (!pathPart) {
		throw new Error(`media: 引用缺少路径："${value}"`);
	}
	const segments = pathPart.split("/");
	const encodedSegments = [];
	for (const segment of segments) {
		if (!segment || segment === "." || segment === "..") {
			throw new Error(
				`media: 路径包含空段或相对路径片段（. / ..）："${value}"`,
			);
		}
		let decoded;
		try {
			decoded = decodeURIComponent(segment);
		} catch {
			throw new Error(`media: 路径包含非法 URL 编码："${value}"`);
		}
		if (
			!decoded ||
			decoded === "." ||
			decoded === ".." ||
			decoded.includes("/") ||
			decoded.includes("\\") ||
			hasControlChar(decoded)
		) {
			throw new Error(`media: 路径包含非法片段："${value}"`);
		}
		encodedSegments.push(encodeURIComponent(decoded));
	}
	const normalizedBase = normalizeBaseUrl(options.baseUrl);
	return `${normalizedBase}/${encodedSegments.join("/")}`;
}
