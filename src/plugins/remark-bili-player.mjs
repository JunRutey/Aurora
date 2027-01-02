import { visit } from "unist-util-visit";
import { isMediaRef, resolveMediaUrl } from "../utils/media-url.mjs";

/**
 * 把 Markdown 的 :::bili-player 指令校验并规整为 <bili-player> 自定义元素。
 * 必须注册在 remark-directive 之后、parseDirectiveNode 之前。
 *
 * 示例：
 * :::bili-player{bvid="BV1xx411c7mD" page=1 title="演示视频" poster="/assets/images/cover.webp"}
 * :::
 */
const BVID_PATTERN = /^BV[0-9A-Za-z]{10}$/;
const POSITIVE_INT_PATTERN = /^[1-9]\d*$/;
const NON_NEGATIVE_INT_PATTERN = /^(0|[1-9]\d*)$/;
const SAFE_POSTER_PATTERN = /^https?:\/\//i;

function isSafePoster(value) {
	return (
		SAFE_POSTER_PATTERN.test(value) ||
		isMediaRef(value) ||
		(value.startsWith("/") && !value.startsWith("//"))
	);
}

function toBoolean(value, fallback) {
	if (value === undefined || value === null || value === "") return fallback;
	return value === "1" || value === "true";
}

export default function remarkBiliPlayer(options = {}) {
	const defaultDanmaku =
		typeof options.danmaku === "boolean" ? options.danmaku : false;
	const baseUrl = typeof options.baseUrl === "string" ? options.baseUrl : "";
	return (tree, file) => {
		const filePath =
			typeof file?.path === "string"
				? file.path
				: Array.isArray(file?.history) && file.history.length > 0
					? file.history[0]
					: "";
		const prefix = filePath
			? `[remark-bili-player] ${filePath}`
			: "[remark-bili-player]";

		visit(tree, (node) => {
			if (
				(node.type !== "containerDirective" && node.type !== "leafDirective") ||
				typeof node.name !== "string" ||
				node.name.toLowerCase() !== "bili-player"
			) {
				return;
			}

			if (!node.attributes) node.attributes = {};
			const attrs = node.attributes;
			const bvid = typeof attrs.bvid === "string" ? attrs.bvid.trim() : "";
			if (!BVID_PATTERN.test(bvid)) {
				throw new Error(
					`${prefix}: bili-player 需要合法的 bvid（应形如 BV1xx411c7mD），收到 "${bvid}"`,
				);
			}
			attrs.bvid = bvid;

			if (attrs.page !== undefined) {
				const page = String(attrs.page).trim();
				if (!POSITIVE_INT_PATTERN.test(page)) {
					throw new Error(`${prefix}: page 必须是正整数，收到 "${attrs.page}"`);
				}
				attrs.page = page;
			} else {
				attrs.page = "1";
			}

			const startTime = attrs["start-time"];
			if (startTime !== undefined) {
				const value = String(startTime).trim();
				if (!NON_NEGATIVE_INT_PATTERN.test(value)) {
					throw new Error(
						`${prefix}: start-time 必须是非负整数秒数，收到 "${startTime}"`,
					);
				}
				attrs["start-time"] = value;
			}

			if (attrs.poster !== undefined) {
				let poster = String(attrs.poster).trim();
				if (!isSafePoster(poster)) {
					throw new Error(
						`${prefix}: poster 必须是 http(s) 地址、站内绝对路径或 media: 引用，收到 "${attrs.poster}"`,
					);
				}
				if (isMediaRef(poster)) {
					try {
						poster = resolveMediaUrl(poster, { baseUrl });
					} catch (error) {
						throw new Error(`${prefix}: poster 解析失败：${error.message}`);
					}
				}
				attrs.poster = poster;
			}

			if (attrs.title !== undefined) {
				const title = String(attrs.title).trim();
				if (title) attrs["video-title"] = title;
				delete attrs.title;
			}

			attrs.danmaku = toBoolean(attrs.danmaku, defaultDanmaku) ? "1" : "0";

			// 指令不允许携带子内容，避免被当作容器而渲染无关内容
			node.children = [];
			node.name = "bili-player";
		});
	};
}
