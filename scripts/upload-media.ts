// 上传/同步图片到独立的 aurora-media 仓库（GitHub 图片外置方案）。
// 用法：pnpm media:upload <图片文件> [--max-width 1920] [--quality 82] [--push]
// 依赖环境变量 MEDIA_REPO_DIR 指向本地 clone 的 aurora-media 仓库目录。

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import sharp, { type Metadata, type OutputInfo } from "sharp";

const DEFAULT_MAX_WIDTH = 1920;
const DEFAULT_QUALITY = 82;
const SUPPORTED_INPUT_FORMATS = new Set([
	"jpeg",
	"png",
	"webp",
	"avif",
	"tiff",
	"heif",
]);

interface UploadOptions {
	file: string;
	maxWidth: number;
	quality: number;
	push: boolean;
}

function fail(message: string): never {
	console.error(`[media:upload] ${message}`);
	process.exit(1);
}

function parseInteger(raw: string, flag: string): number {
	if (!/^\d+$/.test(raw)) {
		fail(`${flag} 需要一个正整数，收到：${raw}`);
	}
	const value = Number.parseInt(raw, 10);
	if (!Number.isFinite(value) || value <= 0) {
		fail(`${flag} 需要一个正整数，收到：${raw}`);
	}
	return value;
}

function parseArgs(argv: string[]): UploadOptions {
	let file = "";
	let maxWidth = DEFAULT_MAX_WIDTH;
	let quality = DEFAULT_QUALITY;
	let push = false;

	for (let i = 0; i < argv.length; i++) {
		const arg = argv[i];
		if (arg === "--push") {
			push = true;
			continue;
		}
		if (arg === "--max-width" || arg.startsWith("--max-width=")) {
			const raw = arg.startsWith("--max-width=")
				? arg.slice("--max-width=".length)
				: argv[++i];
			if (raw === undefined) fail("--max-width 缺少参数值");
			maxWidth = parseInteger(raw, "--max-width");
			if (maxWidth < 16 || maxWidth > 16384)
				fail("--max-width 需在 16 到 16384 之间");
			continue;
		}
		if (arg === "--quality" || arg.startsWith("--quality=")) {
			const raw = arg.startsWith("--quality=")
				? arg.slice("--quality=".length)
				: argv[++i];
			if (raw === undefined) fail("--quality 缺少参数值");
			quality = parseInteger(raw, "--quality");
			if (quality < 1 || quality > 100) fail("--quality 需在 1 到 100 之间");
			continue;
		}
		if (arg.startsWith("-")) fail(`未知参数：${arg}`);
		if (file) fail("只能指定一个输入图片文件");
		file = arg;
	}

	if (!file) {
		fail(
			"用法：pnpm media:upload <图片文件> [--max-width 1920] [--quality 82] [--push]",
		);
	}
	return { file, maxWidth, quality, push };
}

function git(repoDir: string, args: string[], encoding: "utf8"): string;
function git(repoDir: string, args: string[]): Buffer;
function git(
	repoDir: string,
	args: string[],
	encoding?: "utf8",
): string | Buffer {
	if (encoding === "utf8") {
		return execFileSync("git", ["-C", repoDir, ...args], {
			encoding: "utf8",
			stdio: ["ignore", "pipe", "pipe"],
		});
	}
	return execFileSync("git", ["-C", repoDir, ...args], {
		stdio: ["ignore", "pipe", "pipe"],
	});
}

function resolveRepoDir(): string {
	const raw = process.env.MEDIA_REPO_DIR?.trim();
	if (!raw) {
		fail(
			"缺少环境变量 MEDIA_REPO_DIR，请指向本地 clone 的 aurora-media 仓库目录。",
		);
	}
	const repoDir = path.resolve(raw);
	let stat: fs.Stats;
	try {
		stat = fs.statSync(repoDir);
	} catch {
		fail(`MEDIA_REPO_DIR 指向的目录不存在：${repoDir}`);
	}
	if (!stat.isDirectory()) {
		fail(`MEDIA_REPO_DIR 不是目录：${repoDir}`);
	}
	try {
		const inside = git(
			repoDir,
			["rev-parse", "--is-inside-work-tree"],
			"utf8",
		).trim();
		if (inside !== "true") fail(`MEDIA_REPO_DIR 不是 git 仓库：${repoDir}`);
		const top = git(repoDir, ["rev-parse", "--show-toplevel"], "utf8").trim();
		const normalize = (value: string) =>
			fs
				.realpathSync(value)
				.replace(/\\/g, "/")
				.replace(/\/+$/, "")
				.toLowerCase();
		if (normalize(top) !== normalize(repoDir)) {
			fail(`MEDIA_REPO_DIR 必须指向仓库根目录：${repoDir}`);
		}
	} catch (error) {
		if (error instanceof Error && error.message.startsWith("[media:upload]")) {
			throw error;
		}
		fail(`MEDIA_REPO_DIR 不是有效的 git 仓库：${repoDir}`);
	}
	return repoDir;
}

function formatBytes(bytes: number): string {
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
	return `${(bytes / (1024 * 1024)).toFixed(2)} MiB`;
}

async function main(): Promise<void> {
	const options = parseArgs(process.argv.slice(2));
	const repoDir = resolveRepoDir();
	const inputPath = path.resolve(options.file);

	let inputStat: fs.Stats;
	try {
		inputStat = fs.statSync(inputPath);
	} catch {
		fail(`输入文件不存在：${options.file}`);
	}
	if (!inputStat.isFile()) fail(`输入路径不是文件：${options.file}`);

	let metadata: Metadata;
	try {
		metadata = await sharp(inputPath, { animated: false }).metadata();
	} catch (error) {
		fail(
			`无法读取图片 ${options.file}：${error instanceof Error ? error.message : String(error)}`,
		);
	}

	const format = (metadata.format ?? "").toLowerCase();
	if (format === "gif" || format === "svg") {
		fail(
			`不支持 ${format.toUpperCase()}（GIF/SVG 等不做转换）；请先转为静态 JPEG/PNG/WebP 图片。`,
		);
	}
	if (!SUPPORTED_INPUT_FORMATS.has(format)) {
		fail(
			`不支持的图片格式：${format || "未知"}；仅支持 JPEG/PNG/WebP/AVIF/TIFF/HEIF 静态图片。`,
		);
	}
	if ((metadata.pages ?? 1) > 1) {
		fail("不支持动图或多帧图片；请先转为单帧静态图片。");
	}

	let output: Buffer;
	let info: OutputInfo;
	try {
		const result = await sharp(inputPath, { animated: false })
			.rotate()
			.resize({ width: options.maxWidth, withoutEnlargement: true })
			.webp({ quality: options.quality })
			.toBuffer({ resolveWithObject: true });
		output = result.data;
		info = result.info;
	} catch (error) {
		fail(
			`图片转换失败：${error instanceof Error ? error.message : String(error)}`,
		);
	}
	if (output.length === 0) fail("图片转换结果为空");

	const hash = createHash("sha256").update(output).digest("hex").slice(0, 16);
	const filename = `${hash}.webp`;
	const relativePath = `images/${filename}`;
	const imagesDir = path.join(repoDir, "images");
	const destPath = path.join(imagesDir, filename);
	fs.mkdirSync(imagesDir, { recursive: true });

	if (fs.existsSync(destPath)) {
		const existing = fs.readFileSync(destPath);
		if (!existing.equals(output)) {
			fail(`目标文件已存在但内容不一致，拒绝覆盖：${destPath}`);
		}
		console.log(`图片已存在（内容一致，跳过写入）：${relativePath}`);
	} else {
		fs.writeFileSync(destPath, output);
		console.log(`已写入：${relativePath}`);
	}

	console.log(
		`尺寸：${info.width}x${info.height}，格式：${info.format}，大小：${formatBytes(output.length)}`,
	);
	const alt =
		path
			.basename(options.file, path.extname(options.file))
			.replace(/[[\]\r\n]+/g, " ")
			.trim() || "图片";
	const mediaRef = `media:${relativePath}`;
	console.log(`引用路径：${mediaRef}`);
	console.log(`Markdown：![${alt}](${mediaRef})`);

	if (!options.push) {
		console.log("默认未推送；确认后可使用 --push 或手动提交并推送。");
		return;
	}

	try {
		git(repoDir, ["add", "--", relativePath]);
		const staged = git(
			repoDir,
			["diff", "--cached", "--name-only", "--", relativePath],
			"utf8",
		).trim();
		if (!staged) {
			console.log("远程仓库无需更新：该图片已提交且内容未变化。");
			return;
		}
		git(repoDir, ["commit", "-m", `chore(media): add ${filename}`]);
		git(repoDir, ["push"]);
		console.log(`已提交并推送：${relativePath}`);
	} catch (error) {
		const details =
			error && typeof error === "object" && "stderr" in error
				? String((error as { stderr?: unknown }).stderr ?? "").trim()
				: "";
		fail(
			`提交或推送失败：${error instanceof Error ? error.message : String(error)}${details ? `\n${details}` : ""}`,
		);
	}
}

await main();
