/**
 * 客户端 HTTP 传输层
 *
 * 统一处理超时、错误信息、状态码白名单与并发请求去重。
 * 上层（services/*）只关心“拿到什么数据”，不再各自拼 fetch / AbortSignal / 错误判断。
 */

export class HttpError extends Error {
	readonly status: number;
	readonly url: string;

	constructor(message: string, status: number, url: string) {
		super(message);
		this.name = "HttpError";
		this.status = status;
		this.url = url;
	}
}

export interface RequestOptions {
	/** 超时毫秒数；不传时使用默认 15000ms，0 表示不设置超时 */
	timeoutMs?: number;
	/** 外部取消信号，会与超时信号合并 */
	signal?: AbortSignal;
	/** 允许被视为“成功”的非 2xx 状态码（例如条件请求的 304） */
	allowStatuses?: number[];
}

function createSignal(
	timeoutMs: number | undefined,
	external?: AbortSignal | null,
): AbortSignal | undefined {
	const signals: AbortSignal[] = [];
	if (external) signals.push(external);
	if (timeoutMs && timeoutMs > 0) signals.push(AbortSignal.timeout(timeoutMs));
	if (signals.length === 0) return undefined;
	if (signals.length === 1) return signals[0];
	return AbortSignal.any(signals);
}

/** 发送请求并返回 Response；非成功状态会抛出 HttpError（可在 allowStatuses 中放行） */
export async function request(
	url: string,
	init: RequestInit = {},
	options: RequestOptions = {},
): Promise<Response> {
	const timeoutMs = options.timeoutMs ?? 15000;
	const response = await fetch(url, {
		...init,
		signal: createSignal(timeoutMs, options.signal ?? init.signal ?? undefined),
	});
	if (!response.ok && !options.allowStatuses?.includes(response.status)) {
		const detail = await response.text().catch(() => "");
		const suffix = detail ? `: ${detail.slice(0, 200)}` : "";
		throw new HttpError(
			`HTTP ${response.status} from ${url}${suffix}`,
			response.status,
			url,
		);
	}
	return response;
}

/** 请求并解析 JSON；默认带 Accept: application/json 与 15s 超时 */
export async function fetchJson<T>(
	url: string,
	init: RequestInit = {},
	options: RequestOptions = {},
): Promise<T> {
	const headers = new Headers(init.headers);
	if (!headers.has("Accept")) headers.set("Accept", "application/json");
	const response = await request(url, { ...init, headers }, options);
	try {
		return (await response.json()) as T;
	} catch {
		throw new Error(`Invalid JSON response from ${url}`);
	}
}

/** 同一 key 的并发请求只执行一次；结束后自动清理，失败不会缓存 */
export function dedupeRequest<T>(
	inflight: Map<string, Promise<T>>,
	key: string,
	task: () => Promise<T>,
): Promise<T> {
	const existing = inflight.get(key);
	if (existing) return existing;
	const promise = task().finally(() => {
		if (inflight.get(key) === promise) inflight.delete(key);
	});
	inflight.set(key, promise);
	return promise;
}
