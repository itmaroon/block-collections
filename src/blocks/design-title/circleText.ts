import { __, sprintf } from "@wordpress/i18n";
/** Use the title's percentage width, with a definite parent height as a prerequisite. */
import { getTitleAnimationType } from "./titleAnimation";
import { normalizeTextGradient } from "./textGradient";
import type { TitleAttributes } from "./types";
export interface CircleText {
	enabled?: boolean;
	/** Legacy geometry is preserved in stored blocks but no longer used. */
	diameter?: number;
	mobileDiameter?: number;
	radius?: number;
	startAngle?: number;
	fontSize?: number;
	mobileFontSize?: number;
	rotation?: "none" | "clockwise" | "counterclockwise";
	duration?: number;
}
export const normalizeCircleText = (value?: CircleText) => ({
	enabled: value?.enabled === true,
});
let serial = 0;
export const isCirclePercentageWidth = (value: unknown): value is string =>
	typeof value === "string" && /^\d+(?:\.\d+)?%$/.test(value) && parseFloat(value) > 0;
export interface CircleLayout {
	allowed: boolean;
	reason: string;
	width: number;
	height: number;
}
interface CircleOptions {
	groupAttributes?: Record<string, any>;
	mobile?: boolean;
	onLayout?: (layout: CircleLayout) => void;
}
export const mountCircleText = (
	root: HTMLElement,
	attributes: Partial<TitleAttributes>,
	options: CircleOptions = {},
): (() => void) => {
	const wrap = root.querySelector<HTMLElement>(".itmar-wrap");
	const heading = wrap?.querySelector<HTMLElement>("h1,h2,h3,h4,h5,h6,p");
	const group = root.parentElement?.closest<HTMLElement>(
		".wp-block-itmar-design-group",
	);
	const area = group?.querySelector<HTMLElement>(":scope > .group_contents");
	if (!wrap || !heading || !area) {
		options.onLayout?.({allowed:false,reason:__("To choose continuous rotation, place the title inside a Design Group.", "block-collections"),width:0,height:0});
		return () => {};
	}
	const rotating = getTitleAnimationType(attributes) === "rotate";
	const doc = root.ownerDocument,
		win = doc.defaultView!;
	const node = (name: string, attrs: Record<string, string>) => {
		const el = doc.createElementNS("http://www.w3.org/2000/svg", name);
		Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
		return el;
	};
	const id = `itmar-title-circle-${++serial}`;
	const svg = node("svg", {
		class: "itmar-title-circle",
		"aria-hidden": "true",
		focusable: "false",
	}) as SVGSVGElement;
	const defs = node("defs", {}),
		path = node("path", { id }),
		text = node("text", { fill: "currentColor", "xml:space": "preserve" }),
		textPath = node("textPath", { href: `#${id}` });
	defs.append(path);
	if (attributes.textGradient) {
		const g = normalizeTextGradient(attributes.textGradient);
		const rad = g.angle * Math.PI / 180;
		const dx = Math.sin(rad) * 50, dy = Math.cos(rad) * 50;
		const gradient = node("linearGradient", {id:`${id}-gradient`,x1:`${50-dx}%`,y1:`${50+dy}%`,x2:`${50+dx}%`,y2:`${50-dy}%`});
		gradient.append(node("stop",{offset:"0%","stop-color":g.start}),node("stop",{offset:"100%","stop-color":g.end}));
		defs.append(gradient); text.setAttribute("fill",`url(#${id}-gradient)`);
	}
	text.append(textPath);
	svg.append(defs, text);
	heading.classList.add("itmar-circle-source");
	root.classList.add("has-itmar-circle-text");
	if (rotating) wrap.append(svg);
	const originalHeight = root.style.height;
	let lastLayout = "";
	let width = 0,
		height = 0;
	const update = () => {
		const style = win.getComputedStyle(heading),
			box = win.getComputedStyle(area);
		const w =
			width ||
			Math.max(
				0,
				area.clientWidth -
					(parseFloat(box.paddingLeft) || 0) -
					(parseFloat(box.paddingRight) || 0),
			);
		const h =
			height ||
			Math.max(
				0,
				area.clientHeight -
					(parseFloat(box.paddingTop) || 0) -
					(parseFloat(box.paddingBottom) || 0),
			);
		const mobile = options.mobile ?? win.innerWidth <= 767;
		let groupAttributes = options.groupAttributes;
		if (!groupAttributes) {
			try { groupAttributes = JSON.parse(group?.dataset.attributes || "{}"); } catch { groupAttributes = {}; }
		}
		const groupSize = mobile ? groupAttributes?.mobile_val : groupAttributes?.default_val;
		const titleSize = mobile ? attributes.mobile_val : attributes.default_val;
		const percent = isCirclePercentageWidth(titleSize?.width) ? parseFloat(titleSize.width) : 0;
		const required = w * percent / 100;
		// A percentage/full height is only definite when its containing box is definite.
		// Reject intrinsic height here to prevent the square from creating its own permission.
		const heightValue = String(groupSize?.free_height || "").trim();
		const fixedHeight = groupSize?.height_val === "free" &&
			!!heightValue && CSS.supports("height", heightValue) &&
			!/auto|content|initial|inherit|unset|revert|%|var\(/i.test(heightValue);
		const reason = !percent ? __("To choose continuous rotation, set the Design Title width in %.", "block-collections") : !fixedHeight
			? __("To choose continuous rotation, give the parent Design Group a height as a number with a unit (fit, auto and % cannot be used).", "block-collections")
			: h + 0.5 < required ? sprintf(
				/* translators: 1: required width in px, 2: current height in px */
				__("To choose continuous rotation, make the inside of the parent high enough. Required width %1$dpx / height %2$dpx.", "block-collections"), Math.round(required), Math.round(h)) : "";
		const allowed = !reason && required > 0;
		const layout = {allowed,reason,width:Math.round(required * 100) / 100,height:Math.round(h * 100) / 100};
		const key = JSON.stringify(layout);
		if (lastLayout !== key) { lastLayout = key; options.onLayout?.(layout); }
		const nextHeight = rotating && allowed ? `${required}px` : originalHeight;
		if (root.style.height !== nextHeight) root.style.height = nextHeight;
		root.dataset.circleState = rotating && allowed ? "ready" : "inactive";
		const rootBox = win.getComputedStyle(root);
		const diameter = Math.max(0, required - (parseFloat(rootBox.borderLeftWidth)||0) - (parseFloat(rootBox.borderRightWidth)||0) - (parseFloat(rootBox.paddingLeft)||0) - (parseFloat(rootBox.paddingRight)||0));
		if (!rotating || !allowed || !diameter) {
			svg.style.display = "none";
			return;
		}
		svg.style.removeProperty("display");
		const size = parseFloat(style.fontSize) || 16,
			center = diameter / 2,
			r = Math.max(0, center - size * 1.2);
		svg.setAttribute("viewBox", `0 0 ${diameter} ${diameter}`);
		svg.style.width = `${diameter}px`;
		svg.style.height = `${diameter}px`;
		svg.dataset.diameter = String(diameter);
		path.setAttribute(
			"d",
			`M ${center} ${center - r} A ${r} ${r} 0 1 1 ${center} ${
				center + r
			} A ${r} ${r} 0 1 1 ${center} ${center - r}`,
		);
		for (const prop of [
			"fontFamily",
			"fontWeight",
			"fontStyle",
			"color",
		] as const)
			svg.style[prop] = style[prop];
		text.setAttribute("font-size", String(size));
		text.setAttribute(
			"letter-spacing",
			String(parseFloat(style.letterSpacing) || 0),
		);
		textPath.textContent = (heading.textContent || "")
			.replace(/\s+/g, " ")
			.trim();
	};
	update();
	const resize = new ResizeObserver((entries) => {
		const e = entries.find((e) => e.target === area);
		if (e) {
			width = e.contentRect.width;
			height = e.contentRect.height;
		}
		update();
	});
	resize.observe(area);
	resize.observe(root);
	const observer = new MutationObserver(update);
	observer.observe(heading, {
		subtree: true,
		childList: true,
		characterData: true,
		attributes: true,
	});
	observer.observe(root, {
		attributes: true,
		attributeFilter: ["style", "class"],
	});
	if (group) observer.observe(group, {attributes:true,attributeFilter:["data-attributes"]});
	win.addEventListener("resize", update);
	return () => {
		resize.disconnect();
		observer.disconnect();
		win.removeEventListener("resize", update);
		svg.remove();
		heading.classList.remove("itmar-circle-source");
		root.classList.remove("has-itmar-circle-text");
		delete root.dataset.circleState;
		root.style.height = originalHeight;
	};
};
const mounted = new WeakSet<HTMLElement>();
export const initCircleTitles = () => {
	document
		.querySelectorAll<HTMLElement>(
			".wp-block-itmar-design-title[data-attributes]",
		)
		.forEach((root) => {
			if (mounted.has(root)) return;
			let cfg: TitleAttributes;
			try {
				cfg = JSON.parse(root.dataset.attributes || "{}");
			} catch {
				return;
			}
			if (getTitleAnimationType(cfg) !== "rotate" || root.dataset.title_type !== "plaine") return;
			mounted.add(root);
			mountCircleText(root, cfg);
		});
};
