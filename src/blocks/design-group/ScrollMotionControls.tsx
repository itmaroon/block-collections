import { __ } from "@wordpress/i18n";
import {
	PanelBody,
	ToggleControl,
	SelectControl,
	RangeControl,
	Button,
	__experimentalUnitControl as UnitControl,
} from "@wordpress/components";
import { normalizeScrollMotion, type ScrollMotion } from "./scrollMotion";
import type { GroupAttributes } from "./types";

type Props = {
	attributes: GroupAttributes;
	setAttributes: (attrs: Partial<GroupAttributes>) => void;
	preview: number | null;
	setPreview: (value: number | null) => void;
};
export function ScrollMotionControls({
	attributes,
	setAttributes,
	preview,
	setPreview,
}: Props) {
	const cfg = normalizeScrollMotion(attributes.scrollMotion);
	const change = (patch: ScrollMotion) =>
		setAttributes({ scrollMotion: { ...cfg, ...patch } });
	return (
		<PanelBody title={__("Scroll-linked effects", "block-collections")} initialOpen={false}>
			<ToggleControl
				label={__("Use as the scroll scene", "block-collections")}
				checked={!!attributes.scrollScene}
				onChange={(checked) =>
					setAttributes({ scrollScene: checked ? true : undefined })
				}
				help={__("The height of this group minus one screen is the 0-100% range of the effect. Set the height in the normal layout settings.", "block-collections")}
			/>
			{attributes.scrollScene && (
				<p>
					{__("For example, set the height to 200vh and place a Design Group inside with a height of 100vh, sticky position and top 0, to keep the screen in place during the effect. Turn off \"Clip overflowing content\" and inner scrolling on ancestor groups.", "block-collections")}
				</p>
			)}
			<ToggleControl
				label={__("Move with scrolling", "block-collections")}
				checked={attributes.scrollMotion !== undefined}
				onChange={(checked) => {
					setPreview(null);
					setAttributes({
						scrollMotion: checked
							? {
									origin: "center",
									start: 0,
									end: 50,
									opacity: 1,
									mobile: true,
							  }
							: undefined,
					});
				}}
				help={__("Set the parent Design Group as the scroll scene. The normal layout settings become the final position and the size at 100% scale.", "block-collections")}
			/>
			{attributes.scrollMotion !== undefined && (
				<>
					<SelectControl
						label={__("Start position", "block-collections")}
						value={cfg.origin}
						options={[
							{ label: __("From the center of the screen to the current layout", "block-collections"), value: "center" },
							{ label: __("From a set offset to the current layout", "block-collections"), value: "offset" },
							{ label: __("Keep the position", "block-collections"), value: "none" },
						]}
						onChange={(origin) =>
							change({ origin: origin as ScrollMotion["origin"] })
						}
					/>
					{cfg.origin === "offset" && (
						<>
							{(["x", "y"] as const).map((axis) => (
								<UnitControl
									key={axis}
									label={
										axis === "x"
											? __("Horizontal offset at start", "block-collections")
											: __("Vertical offset at start", "block-collections")
									}
									value={cfg[axis]}
									units={[
										{ value: "px", label: "px" },
										{ value: "%", label: "%" },
										{ value: "vw", label: "vw" },
										{ value: "vh", label: "vh" },
										{ value: "rem", label: "rem" },
									]}
									onChange={(value) => change({ [axis]: value || "0px" })}
								/>
							))}
						</>
					)}
					<RangeControl
						label={__("Start scale (%)", "block-collections")}
						value={cfg.scaleStart}
						min={0}
						max={400}
						step={1}
						onChange={(scaleStart) => change({ scaleStart: scaleStart ?? 100 })}
						help={__("100% is the normal width and height. Going from 50% to 100% grows from a small size to the normal size.", "block-collections")}
					/>
					<RangeControl
						label={__("End scale (%)", "block-collections")}
						value={cfg.scaleEnd}
						min={0}
						max={400}
						step={1}
						onChange={(scaleEnd) => change({ scaleEnd: scaleEnd ?? 100 })}
						help={__("This size is kept after the effect range. Only the appearance is scaled; the layout width and height do not change.", "block-collections")}
					/>
					<RangeControl
						label={__("Start opacity", "block-collections")}
						value={cfg.opacity}
						min={0}
						max={1}
						step={0.05}
						onChange={(opacity) => change({ opacity })}
						help={__("Set 0 to fade in gradually. The display returns to normal at the end.", "block-collections")}
					/>
					<RangeControl
						label={__("Effect start position (%)", "block-collections")}
						value={cfg.start}
						min={0}
						max={99}
						onChange={(start) => {
							const n = start ?? 0;
							change({ start: n, end: Math.max(n + 1, cfg.end) });
						}}
					/>
					<RangeControl
						label={__("Effect end position (%)", "block-collections")}
						value={cfg.end}
						min={cfg.start + 1}
						max={100}
						onChange={(end) => change({ end })}
					/>
					<SelectControl
						label={__("Easing", "block-collections")}
						value={cfg.easing}
						options={[
							{ label: __("Ease in and out", "block-collections"), value: "smooth" },
							{ label: __("Linear", "block-collections"), value: "linear" },
						]}
						onChange={(easing) =>
							change({ easing: easing as ScrollMotion["easing"] })
						}
					/>
					<ToggleControl
						label={__("Also animate on mobile", "block-collections")}
						checked={cfg.mobile}
						onChange={(mobile) => change({ mobile })}
						help={__("When off, mobile shows the normal mobile layout. The normal layout is also used when the visitor prefers reduced motion.", "block-collections")}
					/>
					<RangeControl
						label={__("Preview of this group (%)", "block-collections")}
						value={preview ?? 0}
						min={0}
						max={100}
						onChange={(value) => setPreview(value ?? 100)}
						help={preview === null ? __("The preview currently follows the editor scroll. Move the slider to check this group manually.", "block-collections") : __("0% is the start of the effect and 100% is the end. This value is not saved. Deselecting returns to scroll-linked preview.", "block-collections")}
					/>
					{preview !== null && <Button variant="secondary" onClick={() => setPreview(null)}>{__("Back to scroll-linked preview", "block-collections")}</Button>}
				</>
			)}
		</PanelBody>
	);
}
