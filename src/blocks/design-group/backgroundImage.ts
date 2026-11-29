export interface BackgroundDisplay {
	size?: "cover" | "contain" | "auto" | "custom";
	repeat?: "no-repeat" | "repeat" | "repeat-x" | "repeat-y";
	x?: number;
	y?: number;
	opacity?: number;
	width?: number;
}
export interface GroupBackgroundImage extends BackgroundDisplay {
	/** Media is nested so portable work packages can remap its ID and URL together. */
	media?: {id: number; url: string; alt?: string};
	mobile?: BackgroundDisplay;
}
const bounded = (value: unknown, fallback: number, min: number, max: number) => {
	const n = Number(value ?? fallback);
	return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
};
export const normalizeBackgroundDisplay = (value?: BackgroundDisplay): Required<BackgroundDisplay> => ({
	size: ["cover","contain","auto","custom"].includes(value?.size || "") ? value!.size! : "cover",
	repeat: ["no-repeat","repeat","repeat-x","repeat-y"].includes(value?.repeat || "") ? value!.repeat! : "no-repeat",
	x: bounded(value?.x,50,0,100), y: bounded(value?.y,50,0,100),
	opacity: bounded(value?.opacity,1,0,1), width: bounded(value?.width,400,16,3000),
});
const safeUrl = (value: unknown): string => {
	if (typeof value !== "string" || !value || /[\u0000-\u001f\u007f]/.test(value)) return "";
	try {
		const url = new URL(value,"https://itmar.invalid");
		return ["http:","https:"].includes(url.protocol) && (/^https?:\/\//i.test(value) || /^\/(?!\/)/.test(value)) ? value : "";
	} catch { return ""; }
};
const displayCss = (d: Required<BackgroundDisplay>) =>
	`background-size:${d.size === "custom" ? `${d.width}px auto` : d.size};background-position:${d.x}% ${d.y}%;background-repeat:${d.repeat};opacity:${d.opacity};`;
export const groupBackgroundCss = (scope: string, value?: GroupBackgroundImage): string => {
	const url = safeUrl(value?.media?.url);
	if (!url) return "";
	const desktop = normalizeBackgroundDisplay(value);
	const mobile = normalizeBackgroundDisplay({...desktop,...value?.mobile});
	const box = `${scope} > .wp-block-itmar-design-group`;
	// Isolation layers the decoration above the existing background but below
	// content, without introducing another positioning ancestor for absolute blocks.
	return `${box}{isolation:isolate;}
	${box}::before{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;border-radius:inherit;border:inherit;border-color:transparent;box-sizing:border-box;background-clip:padding-box;background-origin:padding-box;background-image:url(${JSON.stringify(url)});${displayCss(desktop)}}
	@media(max-width:767px){${box}::before{${displayCss(mobile)}}}`;
};
