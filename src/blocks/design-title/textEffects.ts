import type { TitleAttributes } from "./types";
export interface TextOutline {
	color?: string;
	/** Visible outside thickness, relative to font size (0.02 = 2%). */
	width?: number;
	outer?: {color?: string; width?: number};
}
export interface TextShadow { color?: string; x?: number; y?: number; blur?: number; }
const bounded = (value: unknown, fallback: number, min: number, max: number) => {
	const n = Number(value ?? fallback);
	return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
};
const color = (value: unknown, fallback: string) =>
	typeof value === "string" && /^(#[\da-f]{3}|#[\da-f]{4}|#[\da-f]{6}|#[\da-f]{8}|rgba?\([\d\s.,%/]+\))$/i.test(value) ? value : fallback;
export const normalizeOutline = (value?: TextOutline) => ({
	color: color(value?.color,"#ffffff"), width: bounded(value?.width,.02,0,.15),
	outer: value?.outer ? {color:color(value.outer.color,"#5160e7"),width:bounded(value.outer.width,.008,0,.1)} : undefined,
});
export const normalizeTextShadow = (value?: TextShadow): Required<TextShadow> => ({
	color: color(value?.color,"rgba(0,0,0,0.55)"), x:bounded(value?.x,3,-60,60),
	y:bounded(value?.y,3,-60,60), blur:bounded(value?.blur,3,0,40),
});
export const textEffectsCss = (attrs: Partial<TitleAttributes>, inner: string, heading: string) => {
	if (!attrs.textOutline && !attrs.textShadow) return "";
	const o = attrs.textOutline ? normalizeOutline(attrs.textOutline) : undefined;
	const s = attrs.textShadow ? normalizeTextShadow(attrs.textShadow) : undefined;
	const filters = [o ? "var(--itmar-title-outline-filter, opacity(1))" : "",
		s ? `drop-shadow(${s.x}px ${s.y}px ${s.blur}px ${s.color})` : ""].filter(Boolean).join(" ") || "none";
	// Reserve vertical room for decoration within the marquee's clipping viewport.
	const pad = `calc(${(o ? o.width + (o.outer?.width || 0) : 0)}em + ${s ? Math.max(Math.abs(s.y),Math.abs(s.x)) + s.blur * 3 : 0}px)`;
	return `${heading},${inner} .itmar-marquee-item{filter:${filters};}
	${inner} .itmar-title-circle text{filter:${filters};}
	${inner} .itmar-title-marquee{padding-block:${pad};box-sizing:border-box;}`;
};
let serial = 0;
/** Grow glyph alpha behind the original fill, preserving gradients and counters. */
export const mountTextEffects = (root: HTMLElement, attrs: Partial<TitleAttributes>) => {
	const o = attrs.textOutline ? normalizeOutline(attrs.textOutline) : undefined;
	if (!o) return () => {};
	const heading = root.querySelector<HTMLElement>(".itmar-wrap h1,.itmar-wrap h2,.itmar-wrap h3,.itmar-wrap h4,.itmar-wrap h5,.itmar-wrap h6,.itmar-wrap p");
	if (!heading) return () => {};
	const doc = root.ownerDocument, win = doc.defaultView!, ns="http://www.w3.org/2000/svg";
	const node = (tag:string, a:Record<string,string>) => {const e=doc.createElementNS(ns,tag);Object.entries(a).forEach(([k,v])=>e.setAttribute(k,v));return e;};
	const id=`itmar-text-outline-${++serial}`;
	const svg=node("svg",{class:"itmar-text-effect-defs",width:"0",height:"0","aria-hidden":"true",focusable:"false"});
	const defs=node("defs",{}),filter=node("filter",{id,x:"-100%",y:"-100%",width:"300%",height:"300%","color-interpolation-filters":"sRGB"});
	const merge=node("feMerge",{});
	let outerDilate: SVGElement | undefined;
	if(o.outer){
		outerDilate=node("feMorphology",{in:"SourceAlpha",operator:"dilate",radius:"0",result:"outer-alpha"});
		filter.append(outerDilate,node("feFlood",{"flood-color":o.outer.color,result:"outer-color"}),node("feComposite",{in:"outer-color",in2:"outer-alpha",operator:"in",result:"outer-stroke"}));
		merge.append(node("feMergeNode",{in:"outer-stroke"}));
	}
	const dilate=node("feMorphology",{in:"SourceAlpha",operator:"dilate",radius:"0",result:"inner-alpha"});
	filter.append(dilate,node("feFlood",{"flood-color":o.color,result:"inner-color"}),node("feComposite",{in:"inner-color",in2:"inner-alpha",operator:"in",result:"inner-stroke"}));
	merge.append(node("feMergeNode",{in:"inner-stroke"}),node("feMergeNode",{in:"SourceGraphic"}));filter.append(merge);defs.append(filter);svg.append(defs);root.append(svg);
	const old=root.style.getPropertyValue("--itmar-title-outline-filter");
	root.style.setProperty("--itmar-title-outline-filter",`url(#${id})`);
	const update=()=>{const size=parseFloat(win.getComputedStyle(heading).fontSize)||16;dilate.setAttribute("radius",String(size * o.width));outerDilate?.setAttribute("radius",String(size * (o.width+(o.outer?.width||0))));};
	update();const resize=new ResizeObserver(update);resize.observe(root);
	const observer=new MutationObserver(update);observer.observe(heading,{attributes:true,attributeFilter:["style","class"]});
	win.addEventListener("resize",update);doc.fonts?.addEventListener("loadingdone",update);let disposed=false;doc.fonts?.ready.then(()=>{if(!disposed)update();});
	return()=>{disposed=true;resize.disconnect();observer.disconnect();win.removeEventListener("resize",update);doc.fonts?.removeEventListener("loadingdone",update);svg.remove();if(old)root.style.setProperty("--itmar-title-outline-filter",old);else root.style.removeProperty("--itmar-title-outline-filter");};
};
const mounted=new Map<HTMLElement,{key:string;destroy:()=>void}>();
export const initTextEffects=()=>{
	for(const [root,item] of mounted)if(!root.isConnected){item.destroy();mounted.delete(root);}
	document.querySelectorAll<HTMLElement>('.wp-block-itmar-design-title[data-attributes]').forEach(root=>{
		let attrs:TitleAttributes;try{attrs=JSON.parse(root.dataset.attributes||"{}");}catch{return;}
		const key=attrs.textOutline?JSON.stringify([attrs.textOutline,attrs.headingContent,attrs.headingSizeDesktop,attrs.headingSizeMobile,attrs.style]):"";
		const old=mounted.get(root);if(old?.key===key)return;old?.destroy();mounted.delete(root);
		if(key)mounted.set(root,{key,destroy:mountTextEffects(root,attrs)});
	});
};
