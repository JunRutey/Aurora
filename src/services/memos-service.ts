/**
 * Memos 数据服务（数据访问 + 领域转换）
 *
 * 分层：
 *   传输：services/http.ts（超时、错误、304 放行）
 *   缓存：cache/core.ts 的 CacheManager（按 apiUrl/parent/分页参数隔离作用域）
 *   转换：utils/memos-markdown.ts（安全 Markdown 渲染与图片提取）
 *
 * UI 只通过 services/dynamic-source.ts 调用；本模块仅在 memos.enable=true 时动态加载。
 */

import { CacheManager } from "@/cache/core";
import { dedupeRequest, request } from "@/services/http";
import type { DynamicEntry, DynamicImage } from "@/types/dynamic";
import { parseMemosMarkdown } from "@/utils/memos-markdown";

// ─── 原始 API 类型 ───────────────────────────────────────────

interface MemoAttachment {
	name: string;
	filename: string;
	type: string;
	externalLink: string;
}

interface MemoLocation {
	placeholder?: string;
}

interface Memo {
	name: string;
	state: string;
	creator: string;
	createTime: string;
	updateTime: string;
	content: string;
	visibility: string;
	pinned: boolean;
	attachments: MemoAttachment[];
	location?: MemoLocation;
}

interface MemosApiResponse {
	memos?: Memo[];
	nextPageToken?: string;
}

// ─── 缓存记录 ────────────────────────────────────────────────

interface SyncMeta {
	etag?: string;
	lastModified?: string;
	syncedAt: number;
}

interface CachedMemos {
	raw: Memo[];
	sync: SyncMeta;
}

export interface FetchMemosOptions {
	pageSize?: number;
	maxPages?: number;
	parent?: string;
	forceRefresh?: boolean;
}

const SYNC_INTERVAL_MS = 10 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 15000;
const cache = new CacheManager({
	version: 1,
	keyPrefix: "ff:memos:",
	defaultTTL: 0,
});
const inflight = new Map<string, Promise<CachedMemos>>();

function normalizeBaseUrl(apiUrl: string): string {
	return apiUrl.trim().replace(/\/+$/, "");
}

function scopeKey(apiUrl: string, options: FetchMemosOptions): string {
	return [
		normalizeBaseUrl(apiUrl),
		options.parent ?? "",
		String(options.pageSize ?? 10000),
		String(options.maxPages ?? 10),
	].join("|");
}

// ─── 领域转换 ────────────────────────────────────────────────

function extractPlainText(content: string): string {
	return content
		.replace(/!\[[^\]]*\]\([^)]+\)/g, " ")
		.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
		.replace(/<[^>]+>/g, " ")
		.replace(/[#>*_`~[\]()-]/g, " ")
		.replace(/\s+/g, " ")
		.trim();
}

function collectImages(
	memo: Memo,
	memosApiUrl: string,
	markdownImages: DynamicImage[],
): DynamicImage[] {
	const images: DynamicImage[] = [...markdownImages];
	if (memo.attachments) {
		for (const attachment of memo.attachments) {
			if (!attachment.type.startsWith("image/")) continue;
			const attachmentId = attachment.name.split("/").pop() || "";
			const src =
				attachment.externalLink ||
				`${memosApiUrl}/file/attachments/${attachmentId}/${attachment.filename}`;
			images.push({
				alt: attachment.filename,
				src,
				title: attachment.filename,
			});
		}
	}
	return images;
}

function transformMemos(
	rawMemos: Memo[],
	memosApiUrl: string,
	parent?: string,
): DynamicEntry[] {
	const filtered = parent
		? rawMemos.filter((memo) => memo.creator === parent)
		: rawMemos;
	return filtered
		.filter((memo) => memo.state === "NORMAL")
		.map((memo) => {
			const id = memo.name.split("/").pop() || "";
			const published = new Date(memo.createTime).getTime();
			const parsed = parseMemosMarkdown(memo.content, memosApiUrl);
			const images = collectImages(memo, memosApiUrl, parsed.images);
			const location = memo.location?.placeholder?.trim() || "";
			const searchText = [extractPlainText(memo.content), location]
				.filter(Boolean)
				.join(" ")
				.toLocaleLowerCase();
			const pinned = memo.pinned || false;
			return {
				id,
				published,
				html: parsed.html,
				images,
				searchText,
				pinned,
				location,
			};
		})
		.sort((a, b) => {
			if (a.pinned && !b.pinned) return -1;
			if (!a.pinned && b.pinned) return 1;
			return b.published - a.published;
		});
}

// ─── 数据访问：Memos API + 作用域缓存 ────────────────────────

/** 按原始记录 name 合并增量结果；旧记录仅在同一作用域内合并 */
function mergeRawMemos(oldRaw: Memo[], incoming: Memo[]): Memo[] {
	const byName = new Map<string, Memo>();
	for (const memo of oldRaw) byName.set(memo.name, memo);
	for (const memo of incoming) byName.set(memo.name, memo);
	return [...byName.values()];
}

async function syncMemos(
	key: string,
	apiUrl: string,
	options: FetchMemosOptions,
	cached: CachedMemos | null,
): Promise<CachedMemos> {
	return dedupeRequest(inflight, key, async () => {
		const baseUrl = normalizeBaseUrl(apiUrl);
		const pageSize = options.pageSize ?? 10000;
		const maxPages = options.maxPages ?? 10;
		const parent = options.parent ?? "";

		const headers: Record<string, string> = { Accept: "application/json" };
		if (cached?.sync.etag) headers["If-None-Match"] = cached.sync.etag;
		if (cached?.sync.lastModified) {
			headers["If-Modified-Since"] = cached.sync.lastModified;
		}

		const incoming: Memo[] = [];
		let pageToken = "";
		let etag = cached?.sync.etag;
		let lastModified = cached?.sync.lastModified;
		let notModified = false;

		for (let page = 0; page < maxPages; page++) {
			const url = new URL(`${baseUrl}/api/v1/memos`);
			url.searchParams.set("pageSize", String(pageSize));
			if (parent) url.searchParams.set("parent", parent);
			if (pageToken) url.searchParams.set("pageToken", pageToken);
			// 有上次同步时间时只拉取更新的记录，减少重复流量
			if (cached?.sync.syncedAt) {
				const since = new Date(cached.sync.syncedAt).toISOString();
				url.searchParams.set("filter", `update_time > "${since}"`);
			}

			const response = await request(
				url.toString(),
				{ headers },
				{ timeoutMs: REQUEST_TIMEOUT_MS, allowStatuses: [304] },
			);
			if (response.status === 304) {
				notModified = true;
				break;
			}
			// 条件请求只会发往第一页，因此只保存第一页的验证器，避免分页时错配
			if (page === 0) {
				etag = response.headers.get("etag") ?? etag;
				lastModified = response.headers.get("last-modified") ?? lastModified;
			}

			const data = (await response.json()) as MemosApiResponse;
			if (Array.isArray(data.memos)) incoming.push(...data.memos);
			if (!data.nextPageToken) break;
			pageToken = data.nextPageToken;
		}

		const syncedAt = Date.now();
		const record: CachedMemos =
			notModified && cached
				? { raw: cached.raw, sync: { etag, lastModified, syncedAt } }
				: {
						raw: cached ? mergeRawMemos(cached.raw, incoming) : incoming,
						sync: { etag, lastModified, syncedAt },
					};
		cache.set(key, record);
		return record;
	});
}

// ─── 公开 API ────────────────────────────────────────────────

/**
 * 获取 Memos 动态数据（stale-while-revalidate）
 * - 缓存新鲜：直接返回转换结果
 * - 缓存过期：立即返回旧数据 + 后台增量同步
 * - 无缓存或 forceRefresh：等待同步完成
 */
export async function fetchMemos(
	memosApiUrl: string,
	options: FetchMemosOptions = {},
): Promise<DynamicEntry[]> {
	const key = scopeKey(memosApiUrl, options);
	const cached = cache.get<CachedMemos>(key);
	const stale =
		!cached || Date.now() - cached.sync.syncedAt >= SYNC_INTERVAL_MS;

	if (!options.forceRefresh && cached) {
		if (stale) {
			void syncMemos(key, memosApiUrl, options, cached).catch(() => {});
		}
		return transformMemos(cached.raw, memosApiUrl, options.parent);
	}

	const record = await syncMemos(
		key,
		memosApiUrl,
		options,
		options.forceRefresh ? null : cached,
	);
	return transformMemos(record.raw, memosApiUrl, options.parent);
}
