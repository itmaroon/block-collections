/** Ordinary layout supplies the destination position and the size at 100% scale. */
export interface ScrollMotion {
	origin?: "center" | "offset" | "none";
	x?: string;
	y?: string;
	opacity?: number;
	scaleStart?: number;
	scaleEnd?: number;
	start?: number;
	end?: number;
	easing?: "linear" | "smooth";
	mobile?: boolean;
}
const bounded = (v: unknown, fallback: number, min: number, max: number) => {
	const n = Number(v ?? fallback);
	return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};
const length = (v: unknown) =>
	typeof v === "string" &&
	/^-?(?:\d+(?:\.\d+)?|\.\d+)(?:px|%|vw|vh|svh|lvh|dvh|rem|em|vmin|vmax)$/.test(
		v.trim(),
	)
		? v.trim()
		: "0px";
export const normalizeScrollMotion = (
	value?: ScrollMotion,
): Required<ScrollMotion> => {
	const start = bounded(value?.start, 0, 0, 99);
	return {
		origin:
			value?.origin === "offset" || value?.origin === "none"
				? value.origin
				: "center",
		x: length(value?.x),
		y: length(value?.y),
		opacity: bounded(value?.opacity, 1, 0, 1),
		scaleStart: bounded(value?.scaleStart, 100, 0, 400),
		scaleEnd: bounded(value?.scaleEnd, 100, 0, 400),
		start,
		end: bounded(value?.end, 50, start + 1, 100),
		easing: value?.easing === "linear" ? "linear" : "smooth",
		mobile: value?.mobile !== false,
	};
};
export type MotionConfig = ReturnType<typeof normalizeScrollMotion>;
export type MotionState = {
	el: HTMLElement;
	config: MotionConfig;
	centerX: number;
	last: number;
	lastStatic?: boolean;
	prior: { translate: string; scale: string; opacity: string; willChange: string };
	baseScale: string;
	baseOpacity: number;
};
export const createMotionState = (
	el: HTMLElement,
	value?: ScrollMotion,
): MotionState => ({
	el,
	config: normalizeScrollMotion(value),
	centerX: 0,
	last: -1,
	prior: {
		translate: el.style.translate,
		scale: el.style.scale,
		opacity: el.style.opacity,
		willChange: el.style.willChange,
	},
	baseScale: el.ownerDocument.defaultView!.getComputedStyle(el).scale || "none",
	baseOpacity:
		Number(el.ownerDocument.defaultView!.getComputedStyle(el).opacity) || 0,
});
export const restoreMotion = (state: MotionState) => {
	state.el.style.translate = state.prior.translate;
	state.el.style.scale = state.prior.scale;
	state.el.style.opacity = state.prior.opacity;
	state.el.style.willChange = state.prior.willChange;
};
const hasScale = (state: MotionState) => state.config.scaleStart !== 100 || state.config.scaleEnd !== 100;
const applyScale = (state: MotionState, progress: number) => {
	if (!hasScale(state)) return;
	const factor = Number(((state.config.scaleStart + (state.config.scaleEnd - state.config.scaleStart) * progress) / 100).toFixed(6));
	if (factor === 1) {
		state.el.style.scale = state.prior.scale;
		return;
	}
	const base = state.baseScale === "none" ? ["1"] : state.baseScale.trim().split(/\s+/);
	state.el.style.scale = base.map((v, i) => i < 2 ? `calc(${v} * ${factor})` : v).join(" ");
};
export const motionProgress = (value: number, config: MotionConfig) => {
	const p = Math.min(
		1,
		Math.max(0, (value - config.start) / (config.end - config.start)),
	);
	return config.easing === "smooth" ? p * p * (3 - 2 * p) : p;
};
/** No layout reads here: the shared scheduler completes all geometry reads before writing. */
export const renderMotion = (
	state: MotionState,
	percent: number,
	staticLayout = false,
) => {
	const p = staticLayout ? 1 : motionProgress(percent, state.config);
	const rounded = Math.round(p * 10000) / 10000;
	if (rounded === state.last && staticLayout === state.lastStatic) return;
	state.last = rounded;
	state.lastStatic = staticLayout;
	if (staticLayout || rounded === 1) {
		restoreMotion(state);
		if (!staticLayout) applyScale(state, 1);
		return;
	}
	const left = Number((1 - rounded).toFixed(4));
	// Promote only during an actual transition, then release the hint at the end.
	const hints = [state.config.origin !== "none" ? "translate" : "", state.config.opacity !== 1 ? "opacity" : "", hasScale(state) ? "scale" : ""].filter(Boolean);
	state.el.style.willChange = rounded > 0 && hints.length ? hints.join(", ") : state.prior.willChange;
	applyScale(state, rounded);
	if (state.config.origin === "center")
		state.el.style.translate = `${Number(
			(state.centerX * left).toFixed(3),
		)}px 0px`;
	else if (state.config.origin === "offset")
		state.el.style.translate = `calc(${state.config.x} * ${left}) calc(${state.config.y} * ${left})`;
	if (state.config.opacity !== 1)
		state.el.style.opacity = String(
			Number(
				(
					state.baseOpacity *
					(state.config.opacity + (1 - state.config.opacity) * rounded)
				).toFixed(4),
			),
		);
};
/** Explicit editor preview only; ordinary editing keeps the final, readable layout. */
export const previewScrollMotion = (
	el: HTMLElement,
	value: ScrollMotion,
	percent: number,
	mobile: boolean,
) => {
	const state = createMotionState(el, value),
		win = el.ownerDocument.defaultView!;
	const r = el.getBoundingClientRect();
	state.centerX = (win.innerWidth - r.width) / 2 - r.left;
	renderMotion(state, percent, mobile && !state.config.mobile);
	return () => restoreMotion(state);
};
