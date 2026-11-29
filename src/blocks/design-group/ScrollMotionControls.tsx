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
		<PanelBody title="スクロール連動の演出" initialOpen={false}>
			<ToggleControl
				label="スクロール演出の基準にする"
				checked={!!attributes.scrollScene}
				onChange={(checked) =>
					setAttributes({ scrollScene: checked ? true : undefined })
				}
				help="このグループの高さから画面1枚分を引いた距離が、演出の0〜100%になります。高さは通常の配置設定で指定します。"
			/>
			{attributes.scrollScene && (
				<p>
					高さを例として200vhにし、内側に高さ100vh・追従（sticky）・上0のDesign
					Groupを配置すると、画面を保ちながら演出できます。祖先の「はみ出しを隠す」「内部スクロール」はOFFにしてください。
				</p>
			)}
			<ToggleControl
				label="スクロールに連動して動かす"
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
				help="親のDesign Groupを演出の基準にしてください。通常の配置設定が、移動後の位置と拡大率100%の大きさになります。"
			/>
			{attributes.scrollMotion !== undefined && (
				<>
					<SelectControl
						label="開始時の位置"
						value={cfg.origin}
						options={[
							{ label: "画面の中央から現在の配置へ", value: "center" },
							{ label: "指定した移動量から現在の配置へ", value: "offset" },
							{ label: "位置を変えない", value: "none" },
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
											? "開始時の横方向のずれ"
											: "開始時の縦方向のずれ"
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
						label="開始時の拡大率（%）"
						value={cfg.scaleStart}
						min={0}
						max={400}
						step={1}
						onChange={(scaleStart) => change({ scaleStart: scaleStart ?? 100 })}
						help="100%が通常の幅・高さです。50%から100%にすると、小さな表示から通常の大きさへ拡大します。"
					/>
					<RangeControl
						label="終了時の拡大率（%）"
						value={cfg.scaleEnd}
						min={0}
						max={400}
						step={1}
						onChange={(scaleEnd) => change({ scaleEnd: scaleEnd ?? 100 })}
						help="演出区間を過ぎても、この大きさを維持します。レイアウト上の幅・高さは変えず、見た目を拡大・縮小します。"
					/>
					<RangeControl
						label="開始時の不透明度"
						value={cfg.opacity}
						min={0}
						max={1}
						step={0.05}
						onChange={(opacity) => change({ opacity })}
						help="0にすると徐々に表示します。終了時は通常の表示に戻ります。"
					/>
					<RangeControl
						label="演出の開始位置（%）"
						value={cfg.start}
						min={0}
						max={99}
						onChange={(start) => {
							const n = start ?? 0;
							change({ start: n, end: Math.max(n + 1, cfg.end) });
						}}
					/>
					<RangeControl
						label="演出の終了位置（%）"
						value={cfg.end}
						min={cfg.start + 1}
						max={100}
						onChange={(end) => change({ end })}
					/>
					<SelectControl
						label="変化の仕方"
						value={cfg.easing}
						options={[
							{ label: "ゆっくり始まり、ゆっくり止まる", value: "smooth" },
							{ label: "一定", value: "linear" },
						]}
						onChange={(easing) =>
							change({ easing: easing as ScrollMotion["easing"] })
						}
					/>
					<ToggleControl
						label="モバイルでも動かす"
						checked={cfg.mobile}
						onChange={(mobile) => change({ mobile })}
						help="OFFのときは、モバイルの通常の配置で表示します。動きを減らす設定でも通常の配置になります。"
					/>
					<RangeControl
						label="このグループのプレビュー（%）"
						value={preview ?? 0}
						min={0}
						max={100}
						onChange={(value) => setPreview(value ?? 100)}
						help={preview === null ? "現在はエディターのスクロールに連動しています。スライダーを操作すると、このグループだけを手動確認できます。" : "0%が演出開始、100%が演出終了です。この値は保存されません。選択解除するとスクロール連動に戻ります。"}
					/>
					{preview !== null && <Button variant="secondary" onClick={() => setPreview(null)}>スクロール連動に戻す</Button>}
				</>
			)}
		</PanelBody>
	);
}
