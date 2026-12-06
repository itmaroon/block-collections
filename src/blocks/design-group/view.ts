import {notifyScrollMotion} from "./scrollMotionLoader";
import { __ } from "@wordpress/i18n";
import { styleDataApply } from "itmar-block-packages/front";
import { MOBILE_QUERY } from "../breakpoints";
import { DEFAULT_LANG, currentViewLang, isLangMap } from "../design-title/langCore";

import { createGroupStyleCss } from "./StyleGroup";
import type { GroupAttributes } from "./types";

const MORE_ANIMATION_DURATION = 400;
const MORE_HEIGHT_TRANSITION = `max-height ${MORE_ANIMATION_DURATION}ms ease`;

/**
 * 既定の言語以外のページで、もっと見るボタンに使う文字（既定の言語は、サイトの言語の翻訳 __() を使う）。
 * ボタンのラベルに、その言語の文字が入っていれば、閉じているときの文字はそちらを優先する。
 */
const MORE_LABELS: Record<string, { more: string; less: string }> = {
	EN: { more: "See more...", less: "Collapse..." },
	ZH: { more: "查看更多...", less: "收起..." },
	"ZH-TW": { more: "查看更多...", less: "收合..." },
	KO: { more: "더 보기...", less: "접기..." },
	FR: { more: "Voir plus...", less: "Réduire..." },
	DE: { more: "Mehr anzeigen...", less: "Einklappen..." },
	ES: { more: "Ver más...", less: "Contraer..." },
};

const getMoreButtonLabel = (
	isExpanded: boolean,
	button?: Element | null,
): string => {
	const lang = currentViewLang();
	if (lang === DEFAULT_LANG) {
		return isExpanded
			? __("Collapse...", "block-collections")
			: __("See more...", "block-collections");
	}
	if (!isExpanded && button) {
		try {
			const host = button.closest(".wp-block-itmar-design-button");
			const attrs = JSON.parse(host?.getAttribute("data-attributes") || "{}");
			const own = isLangMap(attrs.labelContent) ? attrs.labelContent[lang] : "";
			if (own) return own;
		} catch (e) {
			//読めないときは、内蔵の文字
		}
	}
	const labels = MORE_LABELS[lang] ?? MORE_LABELS.EN;
	return isExpanded ? labels.less : labels.more;
};

//保存済み属性から、React非依存のスコープ付きCSSを適用
styleDataApply(createGroupStyleCss, ".wp-block-itmar-design-group", {
	selector: ".itmar-wrap",
	target: "outer",
	classPrefix: "itmar-group-style-",
	observe: true,
	decorateTarget: (
		target: Element,
		attributes: GroupAttributes,
	) => {
		notifyScrollMotion(target, attributes);
		const parallax = attributes.parallax_obj;
		if (!parallax?.type) return;

		const suffix = parallax.unit === "%" ? "%" : "";
		target.setAttribute(
			`data-swiper-parallax-${parallax.type}`,
			`${parallax.scale}${suffix}`,
		);
	},
});

jQuery(function ($) {
	/* ------------------------------
	core/paragraphのもっと見るボタンの処理
  ------------------------------ */
	//DOM要素（監視対象）ごとに作った ResizeObserver を紐づけて覚えておくための入れ物
	const roMap = new WeakMap<Element, ResizeObserver>();
	//DOM要素が追加されたされたときに呼び出されるコールバック関数
	function attachResizeObserverFromNode(node: Node): void {
		const $scope = $(node);

		// node自身が対象なら自身も、子孫にもいるなら子孫も拾う
		const $targets = $scope.is("p.itmar_ex_block[data-more_style]")
			? $scope
			: $scope.find("p.itmar_ex_block[data-more_style]");

		$targets.each(function () {
			const el = this;
			if (!(el instanceof HTMLElement)) return;
			const $element = $(el);
			if (roMap.has(el)) return; // もう監視済み
			//moreが適用されたときのcssオブジェクト
			let moreStyle = $(this).data("more_style");
			//もっと見るボタン
			let $button = $(this)
				.closest(".group_contents")
				.find(".more_btn button");

			let expand_flg = false; // 初期状態は非展開
			let isAnimating = false;
			let animationTimer: number | undefined;

			let $wrapper: JQuery<HTMLElement> | null = null;
			let $gradientOverlay: JQuery<HTMLElement> | null = null;

			// グラデーションオーバーレイ要素を作成する関数
			function createGradientOverlay(
				$target: JQuery<HTMLElement>,
			): JQuery<HTMLElement> {
				let effectiveBackgroundColor = $target.css("background-color");
				if (
					effectiveBackgroundColor === "rgba(0, 0, 0, 0)" ||
					effectiveBackgroundColor === "transparent"
				) {
					effectiveBackgroundColor = "white";
				} //レンダリングされた色が透明なら白にする

				let perGradient =
					window.innerWidth >= 768
						? moreStyle.defaultGradient
						: moreStyle.mobileGradient || 50; // デフォルト値を50%とする

				return $("<div>").css({
					position: "absolute",
					width: "100%",
					height: perGradient + "%",
					bottom: "0",
					left: "0",
					backgroundImage: `linear-gradient(to bottom, rgba(255,255,255,0) 0%, ${effectiveBackgroundColor} 70%)`,
					zIndex: "3",
				});
			}

			// 折りたたみ時のグラデーションとボタン表示を更新する関数
			function updateCollapsedDecoration(
				$target: JQuery<HTMLElement>,
				isTruncated: boolean,
			): void {
				const moreBtnDiv = $button.closest(".more_btn");

				if (isTruncated) {
					if (!$wrapper) {
						$wrapper = $(
							'<div class="itmar_ex_block_wrapper" style="position: relative;"></div>',
						);
						$target.wrap($wrapper);
					}
					if (!$gradientOverlay) {
						$gradientOverlay = createGradientOverlay($target);
						$target.after($gradientOverlay);
					}
					moreBtnDiv.removeClass("more_hide");
				} else {
					if ($gradientOverlay) {
						$gradientOverlay.remove();
						$gradientOverlay = null;
					}
					moreBtnDiv.addClass("more_hide");
				}
			}

			// スタイルを設定し、必要に応じてグラデーションオーバーレイを追加/削除する関数
			function setStyles(
				$target: JQuery<HTMLElement>,
				animate = false,
			): void {
				const target = $target[0];
				if (!target) return;

				let maxHeight =
					window.innerWidth >= 768
						? moreStyle.defaultMaxHeight
						: moreStyle.mobileMaxHeight;
				const fullHeight = target.scrollHeight;

				$target.off("transitionend.itmarMore");
				if (animationTimer !== undefined) {
					window.clearTimeout(animationTimer);
					animationTimer = undefined;
				}

				if (expand_flg) {
					if ($gradientOverlay) {
						$gradientOverlay.remove();
						$gradientOverlay = null;
					}

					if (!animate) {
						$target.css({
							"max-height": "none",
							overflow: "visible",
							transition: MORE_HEIGHT_TRANSITION,
						});
						if ($wrapper) {
							$target.unwrap();
							$wrapper = null;
						}
						return;
					}

					isAnimating = true;
					$target.css({
						"max-height": `${target.clientHeight}px`,
						overflow: "hidden",
						transition: "none",
						"will-change": "max-height",
					});
					void target.offsetHeight;
					$target.css({
						"max-height": `${fullHeight}px`,
						transition: MORE_HEIGHT_TRANSITION,
					});
				} else {
					// 一度アニメーションなしで折りたたみ後の高さを測る。
					$target.css({
						"max-height": maxHeight,
						overflow: "hidden",
						transition: "none",
						"will-change": "max-height",
					});
					const isTruncated = target.scrollHeight > target.clientHeight;
					updateCollapsedDecoration($target, isTruncated);

					if (!animate) {
						$target.css({ transition: MORE_HEIGHT_TRANSITION });
						return;
					}

					isAnimating = true;
					$target.css({ "max-height": `${fullHeight}px` });
					void target.offsetHeight;
					$target.css({
						"max-height": maxHeight,
						transition: MORE_HEIGHT_TRANSITION,
					});
				}

				const finishAnimation = (): void => {
					if (!isAnimating) return;
					isAnimating = false;
					if (animationTimer !== undefined) {
						window.clearTimeout(animationTimer);
						animationTimer = undefined;
					}
					$target.off("transitionend.itmarMore");

					if (expand_flg) {
						$target.css({ "max-height": "none", overflow: "visible" });
						if ($wrapper) {
							$target.unwrap();
							$wrapper = null;
						}
					}
				};

				$target.on("transitionend.itmarMore", (event) => {
					const transitionEvent = event.originalEvent as
						| TransitionEvent
						| undefined;
					if (
						event.target === target &&
						transitionEvent?.propertyName === "max-height"
					) {
						finishAnimation();
					}
				});
				animationTimer = window.setTimeout(
					finishAnimation,
					MORE_ANIMATION_DURATION + 100,
				);
			}

			// ボタンにクリックイベントリスナーを追加
			$button.on("click", function () {
				expand_flg = !expand_flg; // フラグを反転
				const $target_p = $(this).closest(".group_contents").find("p");
				setStyles($target_p, true); // スタイルを設定
				const translatedLabel = getMoreButtonLabel(expand_flg, this);
				$(this).text(translatedLabel);
			});

			const ro = new ResizeObserver(() => {
				if (!isAnimating) setStyles($element);
			});
			ro.observe(el);
			roMap.set(el, ro);

			setStyles($element);
			$button.text(getMoreButtonLabel(expand_flg, $button[0]));
		});
	}

	//pickup-postsがあればクローンの挿入を検出して初期化
	const container = document.querySelector(".wp-block-itmar-pickup-posts");
	if (container) {
		const mo = new MutationObserver((mutations) => {
			for (const m of mutations) {
				for (const node of m.addedNodes) {
					if (!(node instanceof Element)) continue;
					attachResizeObserverFromNode(node);
				}
			}
		});

		mo.observe(container, { childList: true, subtree: true });
	}
	//pickup-postsの外の要素を初期化
	attachResizeObserverFromNode(document);
	/* ------------------------------
 design-groupアニメーションイベント処理
 ------------------------------ */
	const anime_parm_trigger = (
		flg: boolean,
		trigger: string,
	): void => {
		$(".wp-block-itmar-design-group .group_contents")
			.filter(function () {
				// data-anime_prm属性が'visible'である要素を選択
				const prm = $(this).data("anime_prm");
				return prm && prm.trigger === trigger;
			})
			.each(function () {
				if ($(this).data("is_anime")) {
					const anime_pattern = $(this).data("anime_prm").pattern;
					if (flg) {
						$(this).addClass(anime_pattern);
					} else {
						$(this).removeClass(anime_pattern);
					}
				}
			});
	};

	//オープニングブロックがある場合とない場合で処理を分ける
	const $fixbg = $(".fixbg");
	const handler = () => anime_parm_trigger(true, "opend");

	//オープニングの処理がない場合のアニメーション
	$(document).ready(function () {
		if ($fixbg.length == 0) {
			handler();
		}
	});

	//オープニングの処理完了後のアニメーション
	// 先に受信できるよう登録
	$fixbg.on("openAnimationEnd", handler);
	// もし既に発火済みなら追いつき実行
	if ($fixbg.data("openAnimationEnded")) {
		handler();
	}

	//可視領域に入った時のアニメーション
	$(window).on("scroll", function () {
		$(".wp-block-itmar-design-group .group_contents")
			.filter(function () {
				// data-anime_prm属性が'visible'である要素を選択。アニメーションのスイッチ（is_anime）がオフなら対象にしない
				return (
					$(this).data("is_anime") &&
					$(this).data("anime_prm")?.trigger === "visible"
				);
			})
			.each(function () {
				const $element = $(this);
				const elementOffset = $element.offset();
				if (!elementOffset) return;
				const elementTop = elementOffset.top;

				const viewportHeight =
					$(window).height() ?? window.innerHeight;
				const scrollPosition =
					$(window).scrollTop() ?? window.scrollY;
				const animePattern = $element.data("anime_prm")
					?.pattern as string | undefined;
				if (!animePattern) return;
				// 要素がビューポート内に入ったかどうかを判定
				if (
					elementTop < viewportHeight + scrollPosition &&
					elementTop > scrollPosition
				) {
					// ここに要素がビューポートに入った時の処理
					$element.addClass(animePattern);
				} else {
					// ここに要素がビューポートから出た時の処理
					$element.removeClass(animePattern);
				}
			});
	});

	//スライドが表示された時のアニメーション
	//Swiperが付けるswiper-slide-activeクラスの増減を見るので、Swiperのイベントには依存しない。
	//ループ用の複製スライドのように、後から作られるスライドにも効く。
	const SLIDE_ACTIVE_CLASS = "swiper-slide-active";

	const getSlideAnimeGroups = (slide: Element): HTMLElement[] =>
		Array.from(
			slide.querySelectorAll<HTMLElement>(
				".wp-block-itmar-design-group .group_contents.fadeTrigger",
			),
		).filter((group) => {
			if (group.closest(".swiper-slide") !== slide) return false;
			try {
				const prm = JSON.parse(group.dataset.anime_prm ?? "{}");
				return prm.trigger === "slide" && !!prm.pattern;
			} catch {
				return false;
			}
		});

	//オープニングがある間は、終わるまで開始を待つ
	let slideAnimeReady =
		$fixbg.length === 0 || !!$fixbg.data("openAnimationEnded");

	const syncSlideAnime = (slide: Element): void => {
		const isActive = slide.classList.contains(SLIDE_ACTIVE_CLASS);
		getSlideAnimeGroups(slide).forEach((group) => {
			const pattern = JSON.parse(group.dataset.anime_prm ?? "{}").pattern;
			if (isActive && slideAnimeReady) {
				group.classList.add(pattern);
			} else {
				group.classList.remove(pattern);
			}
		});
	};

	const syncAllSlideAnime = (): void => {
		document
			.querySelectorAll(".swiper-slide")
			.forEach((slide) => syncSlideAnime(slide));
	};

	if (document.querySelector(".group_contents.fadeTrigger[data-anime_prm*='\"slide\"']")) {
		new MutationObserver((mutations) => {
			mutations.forEach((m) => {
				if (m.target instanceof Element && m.target.matches(".swiper-slide")) {
					syncSlideAnime(m.target);
				}
			});
		}).observe(document.body, {
			attributes: true,
			attributeFilter: ["class"],
			subtree: true,
		});

		$fixbg.on("openAnimationEnd", () => {
			slideAnimeReady = true;
			syncAllSlideAnime();
		});

		//すでにSwiperが初期化されていた場合に追いつく
		syncAllSlideAnime();
	}

});

/* ------------------------------
  design-group のメニュー（モバイルの引き出しパネル）
  ------------------------------

  開閉対象はボタンの aria-controls で名指しする。以前は
  `$(this).siblings("div")` で兄弟をたどっていたが、save() が
  ボタン・背景・メニュー本体をフラグメントで並べて出すため、同じ親に
  別のブロックがあるとそれも巻き込んで .open が付いていた。

  旧マークアップ（<div class="itmar_hamberger_btn"> で id 無し）は
  deprecated 経由でそのまま残るので、その場合だけ従来の兄弟探索に落とす。

  メニューの開き方は2通り。
    - ボタン（既定）: ハンバーガーボタンで開閉する。
    - イベント（menuTrigger = "event"）: ボタンを出さず、外からの合図で開閉する。
      document へ itmar:menu-open / itmar:menu-close を、detail に { id: メニューのID }
      を付けて送る。パネル内の閉じるボタン、背景のタップ、Esc でも閉じる。
      （例: 予約カレンダーの日付をクリックしたら、時間管理のパネルを開く） */

const MENU_OPEN_CLASS = "open";

const findMenuBody = (btn: HTMLElement): HTMLElement | null => {
	const id = btn.getAttribute("aria-controls");
	if (id) {
		const el = document.getElementById(id);
		if (el) return el;
	}
	//旧マークアップ向けのフォールバック：直後の .itmar-wrap
	let sib = btn.nextElementSibling;
	while (sib) {
		if (sib.classList.contains("itmar-wrap")) return sib as HTMLElement;
		sib = sib.nextElementSibling;
	}
	return null;
};

const findBackdrop = (
	btn: HTMLElement | null,
	body: HTMLElement | null,
): HTMLElement | null => {
	const id = btn?.getAttribute("aria-controls") ?? body?.id;
	if (id) {
		const el = document.querySelector<HTMLElement>(
			`.itmar_back_ground[data-menu-target="${CSS.escape(id)}"]`,
		);
		if (el) return el;
	}
	let sib = btn?.nextElementSibling ?? null;
	while (sib && sib !== body) {
		if (sib.classList.contains("itmar_back_ground")) return sib as HTMLElement;
		sib = sib.nextElementSibling;
	}
	return null;
};



const FOCUSABLE =
	'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

class HamburgerMenu {
	private btn: HTMLElement | null;
	private body: HTMLElement | null;
	private backdrop: HTMLElement | null;
	private mql: MediaQueryList;
	private open = false;
	private lastFocused: HTMLElement | null = null;

	constructor(
		btn: HTMLElement | null,
		body: HTMLElement | null,
		backdrop: HTMLElement | null,
	) {
		this.btn = btn;
		this.body = body;
		this.backdrop = backdrop;
		this.mql = window.matchMedia(MOBILE_QUERY);

		if (btn) {
			//save() には翻訳文字列を入れられない（言語を変えると検証エラーになる）ので実行時に付ける
			if (!btn.getAttribute("aria-label")) {
				btn.setAttribute("aria-label", __("Menu", "block-collections"));
			}
			if (btn.tagName !== "BUTTON") {
				//旧マークアップの <div> をキーボードで扱えるようにする
				btn.setAttribute("role", "button");
				btn.setAttribute("tabindex", "0");
				if (!btn.hasAttribute("aria-expanded"))
					btn.setAttribute("aria-expanded", "false");
			}
			btn.addEventListener("click", this.toggle);
			btn.addEventListener("keydown", this.onButtonKey);
		}

		//イベントで開くメニューの、パネル内の閉じるボタン
		const closeBtn = body?.querySelector<HTMLElement>(
			":scope > .itmar_menu_close",
		);
		if (closeBtn) {
			if (!closeBtn.getAttribute("aria-label")) {
				closeBtn.setAttribute("aria-label", __("Close", "block-collections"));
			}
			closeBtn.addEventListener("click", this.close);
		}

		this.backdrop?.addEventListener("click", this.close);
		document.addEventListener("keydown", this.onDocumentKey);
		this.mql.addEventListener("change", this.syncToViewport);

		this.syncToViewport();
	}

	/** 引き出しパネルとして動いているか（モバイル幅の引き出し） */
	isDrawer(): boolean {
		return this.mql.matches;
	}

	private setBodyScrollLock(lock: boolean) {
		document.body.style.overflow = lock ? "hidden" : "";
	}

	/** 引き出しとして動いているときだけ「閉じている＝画面外」になる。デスクトップの通常表示では常に見えているので
	 *  タブ順から外してはいけない。 */
	private syncToViewport = () => {
		if (!this.body) return;
		if (this.isDrawer()) {
			this.applyHiddenState(!this.open);
		} else {
			this.body.removeAttribute("aria-hidden");
			(this.body as HTMLElement & { inert?: boolean }).inert = false;
			this.backdrop?.setAttribute("hidden", "");
			this.setBodyScrollLock(false);
		}
	};

	private applyHiddenState(hidden: boolean) {
		if (!this.body) return;
		//画面外にあるだけの要素は読み上げとタブ順に残るので、閉じている間は外す
		(this.body as HTMLElement & { inert?: boolean }).inert = hidden;
		if (hidden) this.body.setAttribute("aria-hidden", "true");
		else this.body.removeAttribute("aria-hidden");
	}

	private toggle = (e: Event) => {
		e.preventDefault();
		this.open ? this.close() : this.openMenu();
	};

	private onButtonKey = (e: KeyboardEvent) => {
		//旧マークアップの <div> はEnter/Spaceが効かないので補う
		if (!this.btn || this.btn.tagName === "BUTTON") return;
		if (e.key === "Enter" || e.key === " ") {
			e.preventDefault();
			this.toggle(e);
		}
	};

	private onDocumentKey = (e: KeyboardEvent) => {
		if (!this.open) return;
		if (e.key === "Escape") {
			e.preventDefault();
			this.close();
			return;
		}
		if (e.key === "Tab") this.trapFocus(e);
	};

	private trapFocus(e: KeyboardEvent) {
		if (!this.body) return;
		const items = [
			...(this.btn ? [this.btn] : []),
			...Array.from(this.body.querySelectorAll<HTMLElement>(FOCUSABLE)),
		].filter((el) => el.offsetParent !== null || el === this.btn);
		if (!items.length) return;
		const first = items[0];
		const last = items[items.length - 1];
		if (e.shiftKey && document.activeElement === first) {
			e.preventDefault();
			last.focus();
		} else if (!e.shiftKey && document.activeElement === last) {
			e.preventDefault();
			first.focus();
		}
	}

	openMenu = () => {
		if (!this.body || this.open) return;
		this.open = true;
		this.lastFocused = document.activeElement as HTMLElement | null;
		this.btn?.classList.add(MENU_OPEN_CLASS);
		this.btn?.setAttribute("aria-expanded", "true");
		this.body.classList.add(MENU_OPEN_CLASS);
		if (this.backdrop) {
			this.backdrop.removeAttribute("hidden");
			this.backdrop.classList.add(MENU_OPEN_CLASS);
		}
		this.applyHiddenState(false);
		this.setBodyScrollLock(true);
		//ボタンのないメニュー（イベントで開く）は、閉じるボタンへ飛ばさずパネル自体へフォーカスする。
		//閉じるボタンへ移すと、マウス操作でも枠線が出てしまう。タブ操作ではボタンの枠線が出る。
		if (!this.btn) {
			this.body.setAttribute("tabindex", "-1");
			this.body.focus({ preventScroll: true });
			return;
		}
		const firstItem = this.body.querySelector<HTMLElement>(FOCUSABLE);
		(firstItem ?? this.btn)?.focus();
	};

	close = () => {
		if (!this.body || !this.open) return;
		this.open = false;
		this.btn?.classList.remove(MENU_OPEN_CLASS);
		this.btn?.setAttribute("aria-expanded", "false");
		this.body.classList.remove(MENU_OPEN_CLASS);
		if (this.backdrop) {
			this.backdrop.classList.remove(MENU_OPEN_CLASS);
			this.backdrop.setAttribute("hidden", "");
		}
		this.setBodyScrollLock(false);
		if (this.isDrawer()) this.applyHiddenState(true);
		//閉じたあとの行き先。開く前の位置が無ければボタンへ戻す（フォーカスを失わせない）
		const back =
			this.lastFocused && this.lastFocused !== document.body
				? this.lastFocused
				: this.btn;
		back?.focus?.();
	};
}

/*
 * ハンバーガーボタンを、指定した要素（data-follow-target）の高さの中央に追従させる。
 * ボタンは position:fixed なので、追従先がスクロールで動く間はボタンも一緒に動き、
 * 追従先が画面の上端に留まる（position: sticky など）と、設定した Top の位置で止まる。
 * 設定した Top の値（式でもよい）を下限にして、追従先の中央との大きいほうに置く。
 * 追従先が無い・表示されていない・ボタンが非表示のときは何もしない。
 */
const initHamburgerFollow = () => {
	document
		.querySelectorAll<HTMLElement>(".itmar_hamberger_btn[data-follow-target]")
		.forEach((btn) => {
			if (btn.dataset.itmarFollowBound) return;
			const selector = btn.dataset.followTarget;
			const baseTop = btn.style.top; //設定した位置（インライン）
			if (!selector || !baseTop || baseTop === "auto") return;
			btn.dataset.itmarFollowBound = "1";

			/*
			 * 下限（設定した Top）の計算用。ボタン自身の top を読むと、ボタンに transition が
			 * あるとき、動いている途中の値が返ってしまう。同じ値を持つ見えない要素で読む。
			 */
			const probe = document.createElement("div");
			probe.setAttribute("aria-hidden", "true");
			probe.style.cssText = `position:fixed;visibility:hidden;pointer-events:none;width:0;height:0;top:${baseTop};`;
			document.body.appendChild(probe);

			let queued = false;
			const update = () => {
				queued = false;
				const target = document.querySelector<HTMLElement>(selector);
				if (!target || getComputedStyle(btn).display === "none") {
					btn.style.top = baseTop;
					return;
				}
				const r = target.getBoundingClientRect();
				if (r.width === 0 && r.height === 0) {
					btn.style.top = baseTop;
					return;
				}
				probe.style.fontSize = getComputedStyle(btn).fontSize;
				const minTop = parseFloat(getComputedStyle(probe).top) || 0;
				const center = r.top + (r.height - btn.offsetHeight) / 2;
				btn.style.top =
					center > minTop ? `${Math.round(center * 10) / 10}px` : baseTop;
			};
			const schedule = () => {
				if (queued) return;
				queued = true;
				//描画の更新に頼らない（非表示のタブでも止まらないように）。1コマ分だけ待って、まとめて処理する
				setTimeout(update, 16);
			};
			window.addEventListener("scroll", schedule, { passive: true });
			window.addEventListener("resize", schedule);
			//追従先は、あとから描画されることがある（投稿一覧など）
			window.addEventListener("load", schedule);
			schedule();
			setTimeout(schedule, 800);
		});
};

//メニューのIDからメニューを引く（外からの合図で開閉するため）
const menuRegistry = new Map<string, HamburgerMenu>();

const initHamburgers = () => {
	//ボタンで開くメニュー
	document
		.querySelectorAll<HTMLElement>(".itmar_hamberger_btn")
		.forEach((btn) => {
			if (btn.dataset.itmarHamburgerBound) return;
			btn.dataset.itmarHamburgerBound = "1";
			const body = findMenuBody(btn);
			const menu = new HamburgerMenu(btn, body, findBackdrop(btn, body));
			if (body?.id) menuRegistry.set(body.id, menu);
		});

	//イベントで開くメニュー（ボタンがなく、背景だけがある）
	document
		.querySelectorAll<HTMLElement>(".itmar_back_ground[data-menu-target]")
		.forEach((backdrop) => {
			const id = backdrop.getAttribute("data-menu-target");
			if (!id || menuRegistry.has(id)) return;
			const body = document.getElementById(id);
			if (!body) return;
			menuRegistry.set(id, new HamburgerMenu(null, body, backdrop));
		});
};

if (document.readyState === "loading") {
	document.addEventListener("DOMContentLoaded", initHamburgers);
	document.addEventListener("DOMContentLoaded", initHamburgerFollow);
} else {
	initHamburgers();
	initHamburgerFollow();
}

//外からの合図。引き出しとして動いているときだけ開く（デスクトップの通常表示ではパネルは常に見えている）
document.addEventListener("itmar:menu-open", (event) => {
	const id = (event as CustomEvent<{ id?: string }>).detail?.id;
	const menu = id ? menuRegistry.get(id) : undefined;
	if (menu?.isDrawer()) menu.openMenu();
});
document.addEventListener("itmar:menu-close", (event) => {
	const id = (event as CustomEvent<{ id?: string }>).detail?.id;
	if (id) menuRegistry.get(id)?.close();
});

/* ------------------------------
  対象の要素が画面から外れたら、グループを拡大する（scrollScale）
  ハンバーガーを固定しておき、メニュー本体がスクロールで見えなくなったら、大きくして目立たせる使い方を想定している。
  位置は動かさず、独立した scale プロパティだけを変える。対象が見つからない、または表示されていないときは何もしない。
  ------------------------------ */
const initScrollScale = (): void => {
	const items: { wrap: HTMLElement; target: string; scale: number }[] = [];
	document
		.querySelectorAll<HTMLElement>(".wp-block-itmar-design-group[data-attributes]")
		.forEach((group) => {
			let attrs: { scrollScale?: { target?: string; scale?: number; duration?: number; origin?: string } };
			try {
				attrs = JSON.parse(group.getAttribute("data-attributes") ?? "{}");
			} catch {
				return;
			}
			const cfg = attrs.scrollScale;
			if (!cfg?.target) return;
			const wrap = group.closest<HTMLElement>(".itmar-wrap") ?? group;
			const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
			wrap.style.transformOrigin = cfg.origin ?? "center";
			wrap.style.transition = reduce ? "none" : `scale ${cfg.duration ?? 300}ms ease`;
			items.push({ wrap, target: cfg.target, scale: cfg.scale ?? 1.3 });
		});
	if (items.length === 0) return;

	const update = (): void => {
		items.forEach(({ wrap, target, scale }) => {
			let el: Element | null = null;
			try {
				el = document.querySelector(target);
			} catch {
				el = null;
			}
			let hidden = false;
			if (el && el.getClientRects().length > 0) {
				const rect = el.getBoundingClientRect();
				hidden = rect.bottom <= 0 || rect.top >= window.innerHeight;
			}
			wrap.style.scale = hidden ? String(scale) : "";
		});
	};
	let ticking = false;
	const onChange = (): void => {
		if (ticking) return;
		ticking = true;
		window.requestAnimationFrame(() => {
			ticking = false;
			update();
		});
	};
	window.addEventListener("scroll", onChange, { passive: true });
	window.addEventListener("resize", onChange, { passive: true });
	update();
};

if (document.readyState === "loading") {
	document.addEventListener("DOMContentLoaded", initScrollScale);
} else {
	initScrollScale();
}
