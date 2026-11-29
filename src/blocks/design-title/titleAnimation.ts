import type { TitleAttributes } from "./types";

export type TitleAnimationType = "" | "fade" | "rise" | "rotate" | "marquee";
export const getTitleAnimationType = (
	attributes: Pick<
		TitleAttributes,
		"charAnime" | "circleText" | "titleRotation"
	>,
): TitleAnimationType => {
	const pattern = attributes.charAnime?.pattern;
	if (pattern === "marquee") return "marquee";
	// Existing circular titles keep their appearance without rewriting saved HTML.
	if (
		pattern === "rotate" ||
		attributes.circleText?.enabled ||
		(attributes.titleRotation?.direction &&
			attributes.titleRotation.direction !== "none")
	)
		return "rotate";
	return pattern === "fade" || pattern === "rise" ? pattern : "";
};
