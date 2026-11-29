import {
	createMotionState,
	normalizeScrollMotion,
	renderMotion,
	restoreMotion,
	type MotionState,
	type ScrollMotion,
} from "./scrollMotion";

const GROUP = ".wp-block-itmar-design-group";
type Attrs = { scrollScene?: boolean; scrollMotion?: ScrollMotion };
type Scene = { el: HTMLElement; top: number; travel: number };
type Item = { state: MotionState; scene: Scene; key: string; percent: number | null };
const read = (el: HTMLElement): Attrs => {
	try {
		if (el.hasAttribute("data-itmar-scroll-scene") || el.hasAttribute("data-itmar-scroll-motion"))
			return {
				scrollScene: el.dataset.itmarScrollScene === "true",
				scrollMotion: el.dataset.itmarScrollPreview === "true" ? undefined : JSON.parse(el.dataset.itmarScrollMotion || "null"),
			};
		return JSON.parse(el.dataset.attributes || "{}");
	} catch {
		return {};
	}
};
const engines = new WeakMap<Document, ReturnType<typeof createEngine>>();

function createEngine(doc: Document) {
	const win = doc.defaultView!,
		reduced = win.matchMedia("(prefers-reduced-motion: reduce)");
	let items = new Map<HTMLElement, Item>(),
		scenes = new Map<HTMLElement, Scene>();
	let frame = 0,
		refreshFrame = 0,
		lastTime = 0,
		geometryDirty = true,
		listening = false;
	let resize: ResizeObserver | undefined,
		removals: MutationObserver | undefined;
	const schedule = () => {
		if (!frame && items.size) frame = win.requestAnimationFrame(update);
	};
	const invalidate = () => {
		geometryDirty = true;
		schedule();
	};
	const staticLayout = (state: MotionState) =>
		reduced.matches || (!state.config.mobile && win.innerWidth <= 767);
	function update(time: number) {
		frame = 0;
		const y = win.scrollY;
		const snap = geometryDirty;
		const elapsed = lastTime ? Math.max(0, time - lastTime) : 1000 / 60;
		lastTime = time;
		let settling = false;
		// Earlier async content can move a scene without changing its own size.
		// Read the current section position before any writes, including on scroll.
		scenes.forEach((scene) => {
			const r = scene.el.getBoundingClientRect();
			scene.top = r.top + y;
			scene.travel = r.height - win.innerHeight;
		});
		if (geometryDirty) {
			// Temporarily restore only our translate before measuring the final positions.
			items.forEach(({ state }) => {
				state.el.style.translate = state.prior.translate;
				state.el.style.scale = state.prior.scale;
				state.last = -1;
			});
			items.forEach(({ state }) => {
				if (state.config.origin === "center") {
					const r = state.el.getBoundingClientRect();
					state.centerX = (win.innerWidth - r.width) / 2 - r.left;
				}
			});
			geometryDirty = false;
		}
		items.forEach((item) => {
			const { state, scene } = item;
			const percent =
				scene.travel > 0
					? Math.min(100, Math.max(0, ((y - scene.top) / scene.travel) * 100))
					: 100;
			const target = Math.max(state.config.start, Math.min(state.config.end, percent));
			const isStatic = staticLayout(state);
			if (snap || item.percent === null || isStatic || state.config.easing === "linear") {
				item.percent = target;
			} else {
				// Smooth discrete wheel steps; stop requesting frames once the target settles.
				item.percent += (target - item.percent) * (1 - Math.exp(-elapsed / 110));
				if (Math.abs(target - item.percent) / (state.config.end - state.config.start) < 0.0001)
					item.percent = target;
				else settling = true;
			}
			renderMotion(state, item.percent, isStatic);
		});
		if (settling) schedule();
		else lastTime = 0;
	}
	function stop() {
		if (!listening) return;
		listening = false;
		win.removeEventListener("scroll", schedule);
		win.removeEventListener("resize", invalidate);
		reduced.removeEventListener("change", invalidate);
		doc.fonts?.removeEventListener("loadingdone", invalidate);
		resize?.disconnect();
		removals?.disconnect();
		resize = undefined;
		removals = undefined;
		if (frame) win.cancelAnimationFrame(frame);
		frame = 0;
		lastTime = 0;
	}
	function start() {
		if (listening) return;
		listening = true;
		win.addEventListener("scroll", schedule, { passive: true });
		win.addEventListener("resize", invalidate);
		reduced.addEventListener("change", invalidate);
		doc.fonts?.addEventListener("loadingdone", invalidate);
		resize = new ResizeObserver(invalidate);
		removals = new MutationObserver((records) => {
			if (
				records.some((r) => r.removedNodes.length) &&
				[...items].some(
					([el, item]) => !el.isConnected || !item.scene.el.isConnected,
				)
			)
				refresh();
		});
		removals.observe(doc.body, { childList: true, subtree: true });
	}
	function rebuild() {
		refreshFrame = 0;
		const next = new Map<HTMLElement, Item>(),
			nextScenes = new Map<HTMLElement, Scene>();
		doc
			.querySelectorAll<HTMLElement>(
				`${GROUP}[data-attributes*="scrollMotion"], ${GROUP}[data-itmar-scroll-motion]`,
			)
			.forEach((el) => {
				// Query Blocks clones these prototypes. Never copy transient motion styles
				// into a rendered card by animating its source template.
				if (el.closest(".template_unit")) return;
				const config = read(el).scrollMotion;
				if (!config || typeof config !== "object") return;
				let ancestor = el.parentElement,
					sceneEl: HTMLElement | null = null;
				while (ancestor) {
					if (ancestor.matches(GROUP) && read(ancestor).scrollScene === true) {
						sceneEl = ancestor.closest<HTMLElement>(".itmar-wrap") || ancestor;
						break;
					}
					ancestor = ancestor.parentElement;
				}
				if (!sceneEl) return; // Missing scene leaves content in its ordinary, visible layout.
				let scene = nextScenes.get(sceneEl);
				if (!scene) {
					scene = { el: sceneEl, top: 0, travel: 0 };
					nextScenes.set(sceneEl, scene);
				}
				const key = JSON.stringify(normalizeScrollMotion(config)),
					old = items.get(el);
				if (old && old.key === key) next.set(el, { ...old, scene });
				else {
					if (old) restoreMotion(old.state);
					next.set(el, { state: createMotionState(el, config), scene, key, percent: null });
				}
			});
		items.forEach((item, el) => {
			if (!next.has(el)) restoreMotion(item.state);
		});
		items = next;
		scenes = nextScenes;
		if (!items.size) {
			stop();
			return;
		}
		start();
		resize!.disconnect();
		resize!.observe(doc.body);
		scenes.forEach((scene) => resize!.observe(scene.el));
		geometryDirty = true;
		schedule();
	}
	function refresh(immediate = false) {
		if (immediate) {
			if (refreshFrame) win.cancelAnimationFrame(refreshFrame);
			rebuild();
			return;
		}
		if (!refreshFrame) refreshFrame = win.requestAnimationFrame(rebuild);
	}
	return { refresh };
}

/** Called by the existing styleDataApply observer: no second observer for inactive pages. */
export function refreshScrollMotion(doc: Document, immediate = false) {
	let engine = engines.get(doc);
	if (!engine) {
		engine = createEngine(doc);
		engines.set(doc, engine);
	}
	engine.refresh(immediate);
}
