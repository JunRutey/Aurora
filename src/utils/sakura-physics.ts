/**
 * 樱花点击推开的纯计算部分：只有以点击处为圆心、半径内的粒子会获得
 * 径向冲量，越靠近圆心受力越大；冲量随后在渲染循环中按指数衰减。
 */
export const SAKURA_PUSH_RADIUS = 132;
export const SAKURA_PUSH_IMPULSE = 540;
export const SAKURA_PUSH_DAMPING = 4.2;
export const SAKURA_PUSH_MAX_SPEED = 1200;

export interface SakuraImpulseBody {
	x: number;
	y: number;
	vx: number;
	vy: number;
}

export interface SakuraPushResult {
	x: number;
	y: number;
	radius: number;
	affected: number;
}

function clampSpeed(value: number): number {
	return Math.min(
		SAKURA_PUSH_MAX_SPEED,
		Math.max(-SAKURA_PUSH_MAX_SPEED, value),
	);
}

/**
 * 对圆形范围内的粒子施加向外冲量，返回受影响数量。
 * 点击只推开已有花瓣，不会生成新花瓣。
 */
export function pushSakuraParticles<T extends SakuraImpulseBody>(
	particles: readonly T[],
	x: number,
	y: number,
	random: () => number = Math.random,
): SakuraPushResult {
	const radius = SAKURA_PUSH_RADIUS;
	const radiusSquared = radius * radius;
	let affected = 0;

	for (const particle of particles) {
		const dx = particle.x - x;
		const dy = particle.y - y;
		const distanceSquared = dx * dx + dy * dy;
		if (distanceSquared > radiusSquared) continue;

		const distance = Math.sqrt(distanceSquared);
		let nx: number;
		let ny: number;
		if (distance > 0.0001) {
			nx = dx / distance;
			ny = dy / distance;
		} else {
			// 恰好在圆心时随机选一个方向，依然让它向外散开
			const angle = random() * Math.PI * 2;
			nx = Math.cos(angle);
			ny = Math.sin(angle);
		}

		const remaining = 1 - distance / radius;
		const strength = SAKURA_PUSH_IMPULSE * remaining * remaining;
		particle.vx = clampSpeed(particle.vx + nx * strength);
		particle.vy = clampSpeed(particle.vy + ny * strength);
		affected++;
	}

	return { x, y, radius, affected };
}
