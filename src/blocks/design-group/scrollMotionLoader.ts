let runtime: typeof import("./scrollMotionRuntime") | undefined;
let pending: Promise<typeof import("./scrollMotionRuntime")> | undefined;
export function notifyScrollMotion(
	target: Element,
	attributes: { scrollMotion?: unknown; scrollScene?: unknown },
) {
	if (runtime) {
		runtime.refreshScrollMotion(target.ownerDocument);
		return;
	}
	if (!attributes.scrollMotion) return;
	pending ??= import(
		/* webpackChunkName: "design-group-scroll-motion" */ "./scrollMotionRuntime"
	);
	void pending
		.then((module) => {
			runtime = module;
			module.refreshScrollMotion(target.ownerDocument);
		})
		.catch(() => {
			pending = undefined;
		});
}
