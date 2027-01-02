import { visit } from "unist-util-visit";
import { isMediaRef, resolveMediaUrl } from "../utils/media-url.mjs";

/**
 * 把 Markdown 图片的 media: 引用改写为外置媒体基址下的 https 地址。
 * 必须注册在任何图片处理插件之前；原始 Markdown 仍保留 media: 写法。
 * 未使用 media: 时不会校验或依赖 PUBLIC_MEDIA_BASE_URL。
 */
export default function remarkMedia(options = {}) {
	const baseUrl = typeof options.baseUrl === "string" ? options.baseUrl : "";
	return (tree, file) => {
		const filePath =
			typeof file?.path === "string"
				? file.path
				: Array.isArray(file?.history) && file.history.length > 0
					? file.history[0]
					: "";
		const prefix = filePath ? `[remark-media] ${filePath}` : "[remark-media]";
		const rewrite = (node) => {
			if (typeof node.url !== "string" || !isMediaRef(node.url)) return;
			try {
				node.url = resolveMediaUrl(node.url, { baseUrl });
			} catch (error) {
				throw new Error(
					`${prefix}: 无法解析图片引用 "${node.url}"：${error.message}`,
				);
			}
		};
		visit(tree, (node) => {
			if (node.type === "image" || node.type === "definition") {
				rewrite(node);
			}
		});
	};
}
