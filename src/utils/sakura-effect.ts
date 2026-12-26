/**
 * 透明背景樱花飘落引擎。
 *
 * 花瓣 / 整朵花的几何、渐变、脉络与三级景深精灵均来自
 * sakura-fall.html 的透明模式；不包含天空、山景、光斑、地面、
 * 素材特写、导出或主题切换。
 *
 * 博客交互差异：
 * - 完整花瓣固定为全部粒子的 35%，重生时保持原类别；
 * - 点击处以小圆形范围向外推开已有花瓣，不再额外撒花；
 * - 鼠标只要在页面上滑动就会带动阵风，不需要按住左键；
 * - 页面隐藏或系统开启“减少动态效果”时停止渲染。
 */

import { pushSakuraParticles, SAKURA_PUSH_DAMPING } from "./sakura-physics";
import {
	getDefaultSakuraSettings,
	getSourceFallSpeed,
	getStoredSakuraSettings,
	normalizeSakuraSlider,
	SAKURA_INTACT_RATIO,
	SAKURA_PARTICLE_COUNT,
	SAKURA_RUNNING_EVENT,
	SAKURA_SETTINGS_EVENT,
	type SakuraRuntimeSettings,
} from "./sakura-settings";

// ── 樱花几何（与原版 HTML / draw_sakura.py / sakura-petal.svg 同一套数据）──────
const PETAL_SEGS = [
	[100, 228, 74, 224, 34, 196, 20, 146],
	[20, 146, 10, 100, 34, 48, 72, 30],
	[72, 30, 87, 24, 96, 31, 100, 48],
	[100, 48, 104, 31, 113, 26, 128, 34],
	[128, 34, 166, 52, 190, 102, 178, 146],
	[178, 146, 166, 196, 126, 224, 100, 228],
];
const PETAL_PATH = `M${PETAL_SEGS[0].slice(0, 2).join(" ")}${PETAL_SEGS.map((s) => ` C${s.slice(2).join(" ")}`).join("")} Z`;

// [x0,y0, x1,y1, x2,y2, x3,y3, 线宽, 不透明度]（三次贝塞尔，基部 → 瓣尖）
const VEINS = [
	[100, 224, 99, 172, 101, 112, 100, 54, 1.7, 0.52],
	[100, 224, 96, 182, 86, 104, 72, 44, 1.25, 0.42],
	[100, 224, 104, 182, 114, 104, 128, 46, 1.25, 0.42],
	[100, 224, 88, 188, 66, 128, 46, 80, 1.05, 0.34],
	[100, 224, 112, 188, 134, 128, 154, 82, 1.05, 0.34],
	[100, 224, 84, 198, 54, 160, 30, 126, 0.9, 0.28],
	[100, 224, 116, 198, 146, 160, 170, 128, 0.9, 0.28],
	[88, 146, 78, 134, 68, 122, 58, 108, 0.7, 0.24],
	[112, 146, 122, 134, 132, 122, 142, 108, 0.7, 0.24],
	[92, 104, 86, 92, 80, 80, 74, 66, 0.6, 0.22],
	[108, 104, 114, 92, 120, 80, 126, 68, 0.6, 0.22],
	[68, 120, 58, 116, 48, 110, 38, 102, 0.55, 0.2],
	[132, 120, 142, 116, 152, 110, 162, 102, 0.55, 0.2],
];

// 整朵花（300×300，花心在 (150,150)）：每片花瓣的 [旋转角, 缩放]
const FLOWER_PETALS = [
	[-90, 0.62],
	[-18, 0.6],
	[54, 0.63],
	[126, 0.61],
	[198, 0.62],
];
// 花蕊：[角度, 长度, 药粒大小, 药粒倾角]
const STAMENS = Array.from(
	{ length: 26 },
	(_, index): [number, number, number, number] => [
		index * (360 / 26) + 7 * Math.sin(index * 1.7),
		22 + 8 * Math.sin(index * 2.3),
		3.1 + 0.5 * Math.cos(index * 1.3),
		30 * Math.sin(index * 0.9),
	],
);

function drawPetal(g: CanvasRenderingContext2D, backFace: boolean): void {
	const path = new Path2D(PETAL_PATH);
	const grad = g.createLinearGradient(0, 228, 0, 26);
	if (backFace) {
		grad.addColorStop(0, "#fff8fa");
		grad.addColorStop(0.24, "#ffe0ec");
		grad.addColorStop(0.58, "#ffc0d8");
		grad.addColorStop(0.88, "#f9a2c4");
		grad.addColorStop(1, "#ee85b0");
	} else {
		grad.addColorStop(0, "#fffbfc");
		grad.addColorStop(0.24, "#ffe9f1");
		grad.addColorStop(0.58, "#ffd0e1");
		grad.addColorStop(0.88, "#ffb3cf");
		grad.addColorStop(1, "#f993bb");
	}
	g.fillStyle = grad;
	g.fill(path);

	g.save();
	g.clip(path);
	// 瓣缘内侧加深，模拟薄瓣微微卷曲
	const rim = g.createRadialGradient(100, 132, 40, 100, 132, 96);
	rim.addColorStop(0, "rgba(226,104,152,0)");
	rim.addColorStop(1, "rgba(226,104,152,.2)");
	g.fillStyle = rim;
	g.fillRect(0, 0, 200, 240);
	// 瓣面漫反射高光（偏左下方光源）
	const glow = g.createRadialGradient(83, 162, 4, 83, 162, 96);
	glow.addColorStop(0, "rgba(255,255,255,.62)");
	glow.addColorStop(0.55, "rgba(255,255,255,.16)");
	glow.addColorStop(1, "rgba(255,255,255,0)");
	g.fillStyle = glow;
	g.fillRect(0, 0, 200, 240);
	// 缺口处的柔和阴影
	const notch = g.createRadialGradient(100, 46, 2, 100, 46, 20);
	notch.addColorStop(0, "rgba(223,102,151,.28)");
	notch.addColorStop(1, "rgba(223,102,151,0)");
	g.fillStyle = notch;
	g.fillRect(60, 10, 80, 80);

	// 脉络：线宽与不透明度都向瓣尖渐收，末梢自然消失
	g.lineCap = "butt";
	const segments = 22;
	for (const [x0, y0, x1, y1, x2, y2, x3, y3, width, alpha] of VEINS) {
		let px = x0;
		let py = y0;
		for (let i = 1; i <= segments; i++) {
			const t = i / segments;
			const u = 1 - t;
			const x =
				u * u * u * x0 +
				3 * u * u * t * x1 +
				3 * u * t * t * x2 +
				t * t * t * x3;
			const y =
				u * u * u * y0 +
				3 * u * u * t * y1 +
				3 * u * t * t * y2 +
				t * t * t * y3;
			g.strokeStyle = `rgba(206,92,140,${alpha * (1 - 0.45 * t)})`;
			g.lineWidth = width * (1 - 0.55 * t);
			g.beginPath();
			g.moveTo(px, py);
			g.lineTo(x, y);
			g.stroke();
			px = x;
			py = y;
		}
	}
	g.restore();
	// 瓣缘细描边
	g.strokeStyle = "rgba(226,104,152,.55)";
	g.lineWidth = 1.1;
	g.stroke(path);
}

function rotatePoint(x: number, y: number, degrees: number): [number, number] {
	const angle = (degrees * Math.PI) / 180;
	const dx = x - 150;
	const dy = y - 150;
	return [
		150 + dx * Math.cos(angle) - dy * Math.sin(angle),
		150 + dx * Math.sin(angle) + dy * Math.cos(angle),
	];
}

function drawFlower(g: CanvasRenderingContext2D, backFace: boolean): void {
	g.fillStyle = "rgba(125,47,71,.9)";
	for (const [angle] of FLOWER_PETALS) {
		const a = angle + 36;
		const tip = rotatePoint(150, 150 - 34, a);
		const base1 = rotatePoint(141, 145, a);
		const base2 = rotatePoint(159, 145, a);
		g.beginPath();
		g.moveTo(base1[0], base1[1]);
		g.lineTo(tip[0], tip[1]);
		g.lineTo(base2[0], base2[1]);
		g.closePath();
		g.fill();
	}
	for (const [angle, scale] of FLOWER_PETALS) {
		g.save();
		g.translate(150, 150);
		g.rotate((angle * Math.PI) / 180);
		g.scale(scale, scale);
		g.translate(-100, -228);
		drawPetal(g, backFace);
		g.restore();
	}
	g.lineCap = "round";
	g.strokeStyle = "rgba(217,128,159,.8)";
	g.lineWidth = 0.8;
	for (const [angle, radius] of STAMENS) {
		const a = (angle * Math.PI) / 180;
		g.beginPath();
		g.moveTo(150 + Math.sin(a) * 3, 150 - Math.cos(a) * 3);
		g.lineTo(150 + Math.sin(a) * radius, 150 - Math.cos(a) * radius);
		g.stroke();
	}
	for (const [angle, radius, size, tilt] of STAMENS) {
		const a = (angle * Math.PI) / 180;
		g.save();
		g.translate(150 + Math.sin(a) * radius, 150 - Math.cos(a) * radius);
		g.rotate(((angle + tilt) * Math.PI) / 180);
		g.fillStyle = "#f7cf4a";
		g.strokeStyle = "#e0a63a";
		g.lineWidth = 0.4;
		g.beginPath();
		g.ellipse(0, 0, size, size * 0.66, 0, 0, Math.PI * 2);
		g.fill();
		g.stroke();
		g.restore();
	}
	g.fillStyle = "#c0486c";
	g.beginPath();
	g.arc(150, 150, 7, 0, Math.PI * 2);
	g.fill();
	g.fillStyle = "#dfe8b8";
	g.beginPath();
	g.arc(150, 150, 2.6, 0, Math.PI * 2);
	g.fill();
}

function sprite(
	width: number,
	height: number,
	scale: number,
	draw: (g: CanvasRenderingContext2D) => void,
): HTMLCanvasElement {
	const canvas = document.createElement("canvas");
	canvas.width = width * scale;
	canvas.height = height * scale;
	const g = canvas.getContext("2d");
	if (!g) throw new Error("Unable to create sakura sprite context");
	g.scale(scale, scale);
	g.imageSmoothingEnabled = true;
	g.imageSmoothingQuality = "high";
	draw(g);
	return canvas;
}

// 柔焦景深：降采样后由主画布放大，避免 ctx.filter 在半透明边缘产生白点。
function softFocus(
	source: HTMLCanvasElement,
	divisor: number,
): HTMLCanvasElement {
	const small = document.createElement("canvas");
	small.width = Math.max(1, Math.round(source.width / divisor));
	small.height = Math.max(1, Math.round(source.height / divisor));
	const g = small.getContext("2d");
	if (!g) throw new Error("Unable to create sakura soft-focus context");
	g.imageSmoothingEnabled = true;
	g.imageSmoothingQuality = "high";
	g.drawImage(source, 0, 0, small.width, small.height);
	return small;
}

function resampleSprite(
	source: HTMLCanvasElement,
	width: number,
	height: number,
): HTMLCanvasElement {
	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = height;
	const g = canvas.getContext("2d");
	if (!g) throw new Error("Unable to create sakura resampled sprite context");
	g.imageSmoothingEnabled = true;
	g.imageSmoothingQuality = "high";
	g.drawImage(source, 0, 0, width, height);
	return canvas;
}

interface SakuraSprites {
	petals: [front: HTMLCanvasElement, back: HTMLCanvasElement][];
	flowers: HTMLCanvasElement[];
}

let spriteCache: SakuraSprites | null = null;

function getSprites(): SakuraSprites {
	if (spriteCache) return spriteCache;
	const front = sprite(200, 240, 3, (g) => drawPetal(g, false));
	const back = sprite(200, 240, 3, (g) => drawPetal(g, true));
	const flower = sprite(300, 300, 3, (g) => drawFlower(g, false));
	spriteCache = {
		petals: [
			[softFocus(front, 6), softFocus(back, 6)], // 远景柔焦
			// 中景清晰：预缩到接近实际绘制尺寸，避免每帧从 3x 大图高质量降采样
			[resampleSprite(front, 300, 360), resampleSprite(back, 300, 360)],
			[softFocus(front, 3.6), softFocus(back, 3.6)], // 近景微虚
		],
		flowers: [
			softFocus(flower, 6),
			resampleSprite(flower, 450, 450),
			softFocus(flower, 3.4),
		],
	};
	return spriteCache;
}

// ── 粒子 ────────────────────────────────────────────────────────────────
const rand = (min: number, max: number): number =>
	min + Math.random() * (max - min);

interface SakuraParticle {
	x: number;
	y: number;
	z: number;
	layer: 0 | 1 | 2;
	/** 0 = 完整花瓣，1 = 整朵花 */
	kind: 0 | 1;
	size: number;
	fall: number;
	wing: number;
	freq: number;
	phase: number;
	tilt: number;
	tiltFreq: number;
	rot: number;
	rotV: number;
	tumble: number;
	tumbleV: number;
	alpha: number;
	flipped: boolean;
	/** 点击推开产生的冲量速度（px/s） */
	vx: number;
	vy: number;
}

function createParticle(kind: 0 | 1, x: number, y: number): SakuraParticle {
	const z = rand(0.32, 1.28);
	const layer: 0 | 1 | 2 = z < 0.62 ? 0 : z > 1.08 ? 2 : 1;
	return {
		x,
		y,
		z,
		layer,
		kind,
		size: kind
			? rand(0.12, 0.2) * (0.55 + z * 0.65)
			: rand(0.15, 0.27) * (0.55 + z * 0.65),
		fall: kind ? rand(1.0, 1.5) : rand(0.7, 1.35),
		wing: kind ? rand(10, 26) : rand(18, 54),
		freq: rand(0.65, 1.55),
		phase: rand(0, Math.PI * 2),
		tilt: rand(0.25, 0.7),
		tiltFreq: rand(1.1, 2.4),
		rot: rand(0, Math.PI * 2),
		rotV: rand(-0.55, 0.55),
		tumble: rand(0, Math.PI * 2),
		tumbleV: rand(0.3, 0.9),
		alpha: rand(0.72, 0.98) * (0.58 + z * 0.42),
		flipped: Math.random() < 0.5,
		vx: 0,
		vy: 0,
	};
}

// ── 引擎状态 ────────────────────────────────────────────────────────────
let initialized = false;
let canvas: HTMLCanvasElement | null = null;
let ctx: CanvasRenderingContext2D | null = null;
let motionQuery: MediaQueryList | null = null;
let currentSettings: SakuraRuntimeSettings = getDefaultSakuraSettings();
let particles: SakuraParticle[] = [];
let particlesReady = false;
let lastNotifiedRunning: boolean | null = null;
let width = 0;
let height = 0;
let devicePixelRatio = 1;
let rafId: number | null = null;
let lastFrameTime = 0;
let elapsed = 0;
let gust = 0;
let lastPointerX: number | null = null;

function normalizeRuntimeSettings(
	input: Partial<SakuraRuntimeSettings> | undefined,
): SakuraRuntimeSettings {
	const defaults = getDefaultSakuraSettings();
	return {
		enabled:
			typeof input?.enabled === "boolean" ? input.enabled : defaults.enabled,
		wind: normalizeSakuraSlider(input?.wind, defaults.wind),
		fallSpeed: normalizeSakuraSlider(input?.fallSpeed, defaults.fallSpeed),
	};
}

function updateSettingsDataset(): void {
	if (!canvas) return;
	const running = rafId !== null;
	canvas.dataset.sakuraEnabled = String(currentSettings.enabled);
	canvas.dataset.sakuraWind = String(currentSettings.wind);
	canvas.dataset.sakuraFallSpeed = String(currentSettings.fallSpeed);
	canvas.dataset.sakuraSourceFallSpeed = getSourceFallSpeed(
		currentSettings.fallSpeed,
	).toFixed(3);
	canvas.dataset.sakuraRunning = String(running);
	if (lastNotifiedRunning !== running) {
		lastNotifiedRunning = running;
		window.dispatchEvent(
			new CustomEvent(SAKURA_RUNNING_EVENT, { detail: { running } }),
		);
	}
}

function updateCountDataset(): void {
	if (!canvas) return;
	const total = particles.length;
	let intact = 0;
	for (const particle of particles) {
		if (particle.kind === 0) intact++;
	}
	canvas.dataset.sakuraParticleCount = String(total);
	canvas.dataset.sakuraIntactCount = String(intact);
	canvas.dataset.sakuraFlowerCount = String(total - intact);
	canvas.dataset.sakuraIntactRatio = (
		total > 0 ? intact / total : SAKURA_INTACT_RATIO
	).toFixed(4);
}

function ensureCanvasSize(): void {
	if (!canvas || !ctx) return;
	devicePixelRatio = Math.min(2, window.devicePixelRatio || 1);
	width = Math.max(1, window.innerWidth);
	height = Math.max(1, window.innerHeight);
	const pixelWidth = Math.max(1, Math.round(width * devicePixelRatio));
	const pixelHeight = Math.max(1, Math.round(height * devicePixelRatio));
	if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
		canvas.width = pixelWidth;
		canvas.height = pixelHeight;
	}
	ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
	ctx.imageSmoothingEnabled = true;
	// 精灵已离线高质量绘制；主画布逐帧缩放用 low（双线性）即可，
	// high 会在每帧对 85 个旋转精灵做昂贵的重采样并明显掉帧。
	ctx.imageSmoothingQuality = "low";
}

function clearCanvas(): void {
	if (!canvas || !ctx) return;
	ctx.save();
	ctx.setTransform(1, 0, 0, 1, 0, 0);
	ctx.clearRect(0, 0, canvas.width, canvas.height);
	ctx.restore();
}

/**
 * 先按四舍五入确定完整花瓣数，再随机打乱类别顺序。
 * 之后任何粒子重生都沿用原 kind，因此任意时刻占比都保持不变。
 */
function resetParticles(): void {
	const total = SAKURA_PARTICLE_COUNT;
	const intactCount = Math.round(total * SAKURA_INTACT_RATIO);
	const kinds: (0 | 1)[] = [];
	for (let i = 0; i < total; i++) {
		kinds.push(i < intactCount ? 0 : 1);
	}
	for (let i = kinds.length - 1; i > 0; i--) {
		const j = (Math.random() * (i + 1)) | 0;
		[kinds[i], kinds[j]] = [kinds[j], kinds[i]];
	}
	particles = kinds.map((kind) =>
		createParticle(kind, Math.random() * width, rand(-40, height)),
	);
	particlesReady = true;
	updateCountDataset();
}

function renderFrame(dt: number): void {
	if (!ctx) return;
	elapsed += dt;
	const sprites = getSprites();
	const baseWind = currentSettings.wind + gust;
	const fallSpeed = getSourceFallSpeed(currentSettings.fallSpeed);
	const impulseDecay = Math.exp(-SAKURA_PUSH_DAMPING * dt);
	gust *= 0.06 ** dt;

	ctx.clearRect(0, 0, width, height);

	for (const particle of particles) {
		const glide =
			0.78 + 0.32 * Math.sin(elapsed * particle.freq * 0.7 + particle.phase);
		particle.y +=
			particle.fall * fallSpeed * (0.42 + particle.z * 0.62) * glide * dt;
		const sway =
			Math.sin(elapsed * particle.freq + particle.phase) * particle.wing;
		particle.x +=
			(baseWind * (0.25 + particle.z * 0.9) + sway) * dt + particle.vx * dt;
		particle.y += particle.vy * dt;
		particle.vx *= impulseDecay;
		particle.vy *= impulseDecay;
		if (Math.abs(particle.vx) < 0.01) particle.vx = 0;
		if (Math.abs(particle.vy) < 0.01) particle.vy = 0;
		particle.rot +=
			(particle.rotV +
				Math.cos(elapsed * particle.tiltFreq + particle.phase) * 0.35) *
			dt;
		particle.tumble += particle.tumbleV * dt;

		if (particle.y > height + 100) {
			Object.assign(
				particle,
				createParticle(particle.kind, rand(-60, width + 60), rand(-160, -20)),
			);
		}
		if (particle.x < -140) particle.x = width + 120;
		else if (particle.x > width + 140) particle.x = -120;
	}

	// 按景深从远到近绘制，遮挡关系自然
	particles.sort((a, b) => a.z - b.z);
	for (const particle of particles) {
		// 3D 翻面：横向压缩 + 正反面 + 明暗
		const cosine = Math.cos(particle.tumble);
		const minFlip = particle.kind ? 0.34 : 0.5;
		const flip = Math.sign(cosine || 1) * Math.max(minFlip, Math.abs(cosine));
		const showBack = cosine < 0 !== particle.flipped;
		const image = particle.kind
			? sprites.flowers[particle.layer]
			: sprites.petals[particle.layer][showBack ? 1 : 0];
		const light = 0.86 + 0.14 * Math.abs(cosine);

		ctx.save();
		ctx.globalAlpha = Math.min(1, particle.alpha * light);
		ctx.translate(particle.x, particle.y);
		ctx.rotate(
			particle.rot +
				Math.sin(elapsed * particle.tiltFreq + particle.phase) * particle.tilt,
		);
		ctx.scale(flip * particle.size, particle.size);
		if (particle.kind) {
			ctx.drawImage(image, -150, -150, 300, 300);
		} else {
			ctx.drawImage(image, -100, -120, 200, 240);
		}
		ctx.restore();
	}
}

function canAnimate(): boolean {
	return Boolean(
		canvas &&
			ctx &&
			currentSettings.enabled &&
			document.visibilityState !== "hidden" &&
			!motionQuery?.matches,
	);
}

function frame(now: number): void {
	if (!canAnimate()) {
		rafId = null;
		updateSettingsDataset();
		return;
	}
	const dt = Math.min(0.05, Math.max(0, (now - lastFrameTime) / 1000));
	lastFrameTime = now;
	renderFrame(dt);
	rafId = requestAnimationFrame(frame);
}

function stopLoop(): void {
	if (rafId !== null) {
		cancelAnimationFrame(rafId);
		rafId = null;
	}
	updateSettingsDataset();
}

function startLoop(): void {
	if (!canvas || !ctx || rafId !== null) return;
	if (!particlesReady) {
		ensureCanvasSize();
		resetParticles();
	}
	lastFrameTime = performance.now();
	rafId = requestAnimationFrame(frame);
	updateSettingsDataset();
}

function resetInteraction(): void {
	lastPointerX = null;
	gust = 0;
}

function syncRunningState(): void {
	if (!canvas || !ctx) return;
	const reducedMotion = motionQuery?.matches ?? false;
	if (!currentSettings.enabled || reducedMotion) {
		stopLoop();
		resetInteraction();
		particles = [];
		particlesReady = false;
		updateCountDataset();
		clearCanvas();
		canvas.style.visibility = "hidden";
		return;
	}

	canvas.style.visibility = "visible";
	if (document.visibilityState === "hidden") {
		resetInteraction();
		stopLoop();
		return;
	}
	startLoop();
}

function applySettings(
	input: Partial<SakuraRuntimeSettings> | undefined,
): void {
	currentSettings = normalizeRuntimeSettings(input);
	updateSettingsDataset();
	syncRunningState();
}

// ── 交互：点击推开 + 鼠标滑动造风 ─────────────────────────────────────────
function handlePointerDown(event: PointerEvent): void {
	if (
		!currentSettings.enabled ||
		!canvas ||
		!event.isPrimary ||
		event.button !== 0 ||
		!canAnimate() ||
		!particlesReady
	) {
		return;
	}
	const result = pushSakuraParticles(particles, event.clientX, event.clientY);
	canvas.dataset.sakuraLastPushAffected = String(result.affected);
	canvas.dataset.sakuraLastPushRadius = String(result.radius);
	// 触屏没有悬停：按下后从该点开始累计拖动风向
	lastPointerX = event.clientX;
}

function handlePointerMove(event: PointerEvent): void {
	if (!currentSettings.enabled || !canAnimate()) return;
	// 触屏没有悬停移动；只有按住拖动时才产生风
	if (event.pointerType === "touch" && event.buttons === 0) return;
	const previousX = lastPointerX;
	lastPointerX = event.clientX;
	if (previousX === null) return;
	gust += (event.clientX - previousX) * 2.2;
}

function handlePointerCancel(): void {
	lastPointerX = null;
}

function handlePointerUp(event: PointerEvent): void {
	// 触屏抬手后清空参照点，避免之后换成鼠标时第一下移动产生跳变阵风
	if (event.pointerType === "touch") lastPointerX = null;
}

function handlePointerLeave(event: PointerEvent): void {
	if (event.pointerType !== "touch") lastPointerX = null;
}

function handleWindowBlur(): void {
	lastPointerX = null;
}

function handleResize(): void {
	if (!currentSettings.enabled || !particlesReady) return;
	ensureCanvasSize();
}

function handleVisibilityChange(): void {
	syncRunningState();
}

function handleMotionChange(): void {
	syncRunningState();
}

function handleSettingsEvent(event: Event): void {
	const customEvent = event as CustomEvent<
		Partial<SakuraRuntimeSettings> | undefined
	>;
	applySettings(customEvent.detail);
}

/** 初始化全站唯一的透明樱花画布；重复调用安全，由 Layout 启动一次。 */
export function initSakuraEffect(): void {
	if (initialized || typeof window === "undefined") return;
	initialized = true;
	const element = document.getElementById("sakura-effect");
	if (!(element instanceof HTMLCanvasElement)) return;
	const context = element.getContext("2d", { alpha: true });
	if (!context) return;

	canvas = element;
	ctx = context;
	ctx.imageSmoothingEnabled = true;
	ctx.imageSmoothingQuality = "low";
	motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
	currentSettings = normalizeRuntimeSettings(getStoredSakuraSettings());

	window.addEventListener("resize", handleResize, { passive: true });
	window.addEventListener("pointerdown", handlePointerDown, {
		passive: true,
		capture: true,
	});
	window.addEventListener("pointermove", handlePointerMove, { passive: true });
	window.addEventListener("pointerup", handlePointerUp, { passive: true });
	window.addEventListener("pointercancel", handlePointerCancel, {
		passive: true,
	});
	document.documentElement.addEventListener(
		"pointerleave",
		handlePointerLeave,
		{
			passive: true,
		},
	);
	window.addEventListener("blur", handleWindowBlur);
	window.addEventListener(SAKURA_SETTINGS_EVENT, handleSettingsEvent);
	document.addEventListener("visibilitychange", handleVisibilityChange);
	if (motionQuery.addEventListener) {
		motionQuery.addEventListener("change", handleMotionChange);
	} else {
		motionQuery.addListener(handleMotionChange);
	}

	syncRunningState();
}
