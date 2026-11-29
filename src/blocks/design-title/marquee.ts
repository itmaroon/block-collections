import type { TitleAttributes } from "./types";
import { getTitleAnimationType } from "./titleAnimation";
export interface TitleMarquee { direction?: "left" | "right"; speed?: number; gap?: number; pauseOnHover?: boolean; }
const number = (value: unknown, fallback: number, min: number, max: number) => {
	const n = Number(value ?? fallback);
	return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
};
export const normalizeMarquee = (value?: TitleMarquee): Required<TitleMarquee> => ({
	direction: value?.direction === "right" ? "right" : "left",
	speed: number(value?.speed, 60, 10, 400), gap: number(value?.gap, 48, 0, 400),
	pauseOnHover: value?.pauseOnHover !== false,
});
/** Keep the original semantic heading untouched. Repeated copies are visual only. */
export const mountMarquee = (root: HTMLElement, value?: TitleMarquee) => {
	const wrap = root.querySelector<HTMLElement>(".itmar-wrap");
	const heading = wrap?.querySelector<HTMLElement>("h1,h2,h3,h4,h5,h6,p");
	if (!wrap || !heading) return () => {};
	const cfg = normalizeMarquee(value), doc = root.ownerDocument, win = doc.defaultView!;
	const reduced = win.matchMedia("(prefers-reduced-motion: reduce)");
	const viewport = doc.createElement("div"), track = doc.createElement("div");
	viewport.className = "itmar-title-marquee"; track.className = "itmar-marquee-track";
	viewport.setAttribute("aria-hidden", "true"); viewport.append(track); wrap.append(viewport);
	let animation: Animation | undefined, disposed = false, queued = 0, paused = false;
	const sourceClass = heading.classList.contains("itmar-marquee-source");
	const rootClass = root.classList.contains("has-itmar-marquee");
	const build = () => {
		if (disposed) return;
		animation?.cancel(); animation = undefined;
		track.replaceChildren();
		root.classList.remove("has-itmar-marquee"); heading.classList.remove("itmar-marquee-source");
		if (reduced.matches) { viewport.hidden = true; return; }
		const textSource = heading.cloneNode(true) as HTMLElement;
		textSource.querySelectorAll("br").forEach(br => br.replaceWith(doc.createTextNode(" ")));
		const text = (textSource.textContent || "").replace(/\s+/g, " ").trim();
		if (!text) { viewport.hidden = true; return; }
		viewport.hidden = false;
		const style = win.getComputedStyle(heading);
		// Decoration padding uses em, so its reference must match the actual text.
		viewport.style.fontSize = style.fontSize;
		const item = doc.createElement("span"); item.className = "itmar-marquee-item"; item.textContent = text;
		for (const key of ["fontFamily","fontSize","fontWeight","fontStyle","fontStretch","fontVariant","lineHeight","letterSpacing","wordSpacing","textTransform","color","textDecoration"] as const)
			item.style[key] = style[key];
		const segment = doc.createElement("div"); segment.className = "itmar-marquee-segment";
		segment.style.columnGap = `${cfg.gap}px`; segment.style.paddingRight = `${cfg.gap}px`;
		segment.append(item); track.append(segment);
		heading.classList.add("itmar-marquee-source"); root.classList.add("has-itmar-marquee");
		const itemWidth = parseFloat(win.getComputedStyle(item).width);
		const step = Math.max(1, itemWidth + cfg.gap);
		// Each segment covers the viewport, even with short text or zero spacing.
		const count = Math.max(1, Math.ceil(viewport.clientWidth / step) + 1);
		for (let i = 1; i < count; i++) segment.append(item.cloneNode(true));
		track.append(segment.cloneNode(true));
		const segmentStyle = win.getComputedStyle(segment);
		// The trailing gap belongs to the loop distance too. Computed width is
		// content-box only; using it alone produces a jump at every repeat.
		const distance = parseFloat(segmentStyle.width) + (parseFloat(segmentStyle.paddingRight) || 0);
		if (!distance) return;
		viewport.dataset.distance = String(distance); viewport.dataset.copies = String(count);
		const from = cfg.direction === "right" ? -distance : 0;
		const to = cfg.direction === "right" ? 0 : -distance;
		animation = track.animate([{transform:`translateX(${from}px)`},{transform:`translateX(${to}px)`}],
			{duration:distance / cfg.speed * 1000,iterations:Infinity,easing:"linear"});
		if (paused) animation.pause();
	};
	const schedule = () => { if (!queued && !disposed) queued = win.requestAnimationFrame(() => {queued = 0; build();}); };
	const resize = new ResizeObserver(schedule); resize.observe(root);
	const changes = new MutationObserver(schedule);
	changes.observe(heading,{childList:true,subtree:true,characterData:true});
	// Theme/font-size changes arrive on the block or its generated stylesheet.
	const rootChanges = new MutationObserver(records => {if(records.some(r => r.attributeName === "style")) schedule();});
	rootChanges.observe(root,{attributes:true,attributeFilter:["style"]});
	const hover = () => {if(cfg.pauseOnHover){paused=true; animation?.pause();}};
	const leave = () => {paused=false; animation?.play();};
	root.addEventListener("pointerenter",hover); root.addEventListener("pointerleave",leave);
	root.addEventListener("focusin",hover); root.addEventListener("focusout",leave);
	reduced.addEventListener("change",schedule); win.addEventListener("resize",schedule);
	doc.fonts?.addEventListener("loadingdone",schedule); doc.fonts?.ready.then(schedule);
	build();
	return () => {
		disposed=true; if(queued)win.cancelAnimationFrame(queued); animation?.cancel();
		resize.disconnect(); changes.disconnect(); rootChanges.disconnect();
		root.removeEventListener("pointerenter",hover); root.removeEventListener("pointerleave",leave);
		root.removeEventListener("focusin",hover); root.removeEventListener("focusout",leave);
		reduced.removeEventListener("change",schedule); win.removeEventListener("resize",schedule);
		doc.fonts?.removeEventListener("loadingdone",schedule); viewport.remove();
		if(!sourceClass)heading.classList.remove("itmar-marquee-source");
		if(!rootClass)root.classList.remove("has-itmar-marquee");
	};
};
const mounted = new Map<HTMLElement,{key:string;destroy:()=>void}>();
export const initMarqueeTitles = () => {
	for(const [root,item] of mounted)if(!root.isConnected){item.destroy();mounted.delete(root);}
	document.querySelectorAll<HTMLElement>('.wp-block-itmar-design-title[data-attributes]').forEach(root=>{
		let attrs: TitleAttributes;try{attrs=JSON.parse(root.dataset.attributes||"{}");}catch{return;}
		const active = getTitleAnimationType(attrs)==="marquee" && root.dataset.title_type==="plaine";
		const key=active?JSON.stringify(attrs):""; const old=mounted.get(root);
		if(old?.key===key)return; old?.destroy(); mounted.delete(root);
		if(active)mounted.set(root,{key,destroy:mountMarquee(root,attrs.marquee)});
	});
};
