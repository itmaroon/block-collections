import type { TitleAttributes } from "./types";
import { getTitleAnimationType } from "./titleAnimation";
export interface TitleRotation {
	direction?: "none" | "clockwise" | "counterclockwise";
	duration?: number;
}
export const normalizeTitleRotation = (
	attributes: Pick<
		TitleAttributes,
		"charAnime" | "titleRotation" | "circleText"
	>,
): Required<TitleRotation> => {
	const legacy = attributes.circleText?.enabled
		? attributes.circleText
		: undefined;
	const direction = attributes.titleRotation?.direction ?? legacy?.rotation;
	const n = Number(
		attributes.titleRotation?.duration ?? legacy?.duration ?? 25,
	);
	return {
		direction:
			getTitleAnimationType(attributes) === "rotate"
				? direction === "counterclockwise"
					? "counterclockwise"
					: "clockwise"
				: "none",
		duration: Number.isFinite(n) ? Math.min(180, Math.max(2, n)) : 25,
	};
};
