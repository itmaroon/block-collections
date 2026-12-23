const originalLabels = new WeakMap<HTMLElement, string>();

/** Switch the label inside its heading, preserving the block's styled wrapper. */
export function renderLoginLabel(
	control: HTMLElement,
	isLoggedIn: boolean,
	fallback: { login: string; logout: string },
): void {
	const heading = control.querySelector<HTMLElement>("h1,h2,h3,h4,h5,h6") ?? control;
	if (!originalLabels.has(control)) originalLabels.set(control, heading.innerHTML);
	const parts = originalLabels.get(control)!.split(/<br\s*\/?\s*>/i);
	const label = parts[isLoggedIn ? 1 : 0];
	heading.innerHTML = label?.trim() ? label : isLoggedIn ? fallback.logout : fallback.login;
	control.setAttribute("role", "button");
	control.tabIndex = 0;
	control.setAttribute("aria-label", control.textContent?.trim() || (isLoggedIn ? fallback.logout : fallback.login));
}
