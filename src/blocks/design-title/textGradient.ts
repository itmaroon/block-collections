export interface TextGradient { start?: string; end?: string; angle?: number; }
const color = (value: unknown, fallback: string) =>
	typeof value === "string" && /^(#[\da-f]{3}|#[\da-f]{4}|#[\da-f]{6}|#[\da-f]{8}|rgba?\([\d\s.,%/]+\))$/i.test(value) ? value : fallback;
export const normalizeTextGradient = (value?: TextGradient): Required<TextGradient> => ({
	start: color(value?.start, "#39c9ee"), end: color(value?.end, "#1754ac"),
	angle: Number.isFinite(Number(value?.angle)) ? Math.max(0, Math.min(360, Number(value?.angle))) : 180,
});
export const textGradientCss = (value?: TextGradient) => {
	if (!value) return "";
	const g = normalizeTextGradient(value);
	return `background-image:linear-gradient(${g.angle}deg,${g.start},${g.end});background-clip:text;-webkit-background-clip:text;-webkit-text-fill-color:transparent;`;
};
