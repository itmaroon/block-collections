import { initTextEffects } from "./textEffects";
import { renderLoginLabel } from "./loginLabel";
import { initMarqueeTitles } from "./marquee";
import { __ } from "@wordpress/i18n";
import { initCircleTitles } from "./circleText";
import { getTitleAnimationType } from "./titleAnimation";
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => { initCircleTitles(); initMarqueeTitles(); initTextEffects(); });
else { initCircleTitles(); initMarqueeTitles(); initTextEffects(); }
// Blocks inserted by query/slider rendering receive independent path IDs too.
new MutationObserver((records) => {
	if (records.some(record => record.type === "attributes" || [...record.removedNodes].some(node => node instanceof Element && (node.matches(".wp-block-itmar-design-title") || node.querySelector(".wp-block-itmar-design-title"))))) requestAnimationFrame(() => {initMarqueeTitles();initTextEffects();});
	if (records.some((record) => [...record.addedNodes].some((node) => node instanceof Element && (node.matches(".wp-block-itmar-design-title") || node.querySelector(".wp-block-itmar-design-title"))))) { initCircleTitles(); initMarqueeTitles(); initTextEffects(); }
}).observe(document.documentElement, { childList: true, subtree: true, attributes:true, attributeFilter:["data-attributes"] });

import apiFetch from "@wordpress/api-fetch";
import { styleDataApply } from "itmar-block-packages/front";
import { MOBILE_QUERY } from "../breakpoints";
import { localizeInternalUrl } from "../langUrl";
import { currentViewLang } from "./langCore";
import {
	charAnimeVars,
	normalizeCharAnime,
	splitCharsHtml,
	type CharAnime,
} from "./charAnime";

import {
	createTitleInnerScope,
	createTitleStyleCss,
} from "./StyleWapper";
import type { CurrentUserResponse, SiteInfoResponse, TitleAttributes } from "./types";

declare const itmar_block_option: {
	logout_base_url: string;
	login_url: string;
	home_url: string;
};

const HOME_URL_TOKEN = "[home_url]";

const resolveHomeUrl = (storedUrl: string): string => {
	const value = String(storedUrl ?? "").trim();

	if (!value || !value.startsWith(HOME_URL_TOKEN)) {
		return value;
	}

	const homeUrl = String(itmar_option.home_url ?? "")
		.trim()
		.replace(/\/+$/, "");

	if (!homeUrl) {
		return "";
	}

	const suffix = value.slice(HOME_URL_TOKEN.length);

	if (!suffix || suffix === "/") {
		return homeUrl;
	}

	if (suffix.startsWith("?") || suffix.startsWith("#")) {
		return `${homeUrl}${suffix}`;
	}

	return `${homeUrl}/${suffix.replace(/^\/+/, "")}`;
};

const createTitleFrontendCss = (
	attributes: TitleAttributes,
	rootScope: string,
): string =>
	createTitleStyleCss(attributes, {
		root: rootScope,
		inner: createTitleInnerScope(rootScope),
	});

//保存済み属性から、React非依存のスコープ付きCSSを適用
styleDataApply(createTitleFrontendCss, ".wp-block-itmar-design-title", {
	target: "self",
	classPrefix: "itmar-title-style-",
	observe: true,
});


/* ------------------------------
  サブメニューのはみ出し防止
  ------------------------------
  .submenu-block は position:absolute で、menu_pos に応じて left:100% などで
  開く。メニュー自体が画面の端に寄っていると、開いた先が画面外になり
  横スクロールバーが出る。幅を測って、収まらない側に開こうとしていたら
  反対側へ反転させる（.is-flipped）。

  transform: scale(0) で畳まれていても offsetWidth はレイアウト上の幅を返すので、
  開く前に測れる。 */
const SUBMENU_VIEWPORT_MARGIN = 8;

const flipSubmenuIfOverflow = (submenu: HTMLElement): void => {
	//モバイルはアコーディオン／全幅スライドなので反転しない
	if (window.matchMedia(MOBILE_QUERY).matches) {
		submenu.classList.remove("is-flipped");
		return;
	}

	const anchor = submenu.offsetParent as HTMLElement | null;
	if (!anchor) return;

	const measure = () => {
		const anchorLeft = anchor.getBoundingClientRect().left;
		const left = anchorLeft + submenu.offsetLeft;
		return { left, right: left + submenu.offsetWidth };
	};

	//いったん素の状態で測る
	submenu.classList.remove("is-flipped");
	const normal = measure();
	const limit = document.documentElement.clientWidth - SUBMENU_VIEWPORT_MARGIN;

	if (normal.right <= limit && normal.left >= SUBMENU_VIEWPORT_MARGIN) return;

	//反転して収まるなら反転を採用、どちらもだめなら元に戻す
	submenu.classList.add("is-flipped");
	const flipped = measure();
	const fitsFlipped =
		flipped.right <= limit && flipped.left >= SUBMENU_VIEWPORT_MARGIN;
	if (!fitsFlipped) submenu.classList.remove("is-flipped");
};

const updateAllSubmenus = (): void => {
	document
		.querySelectorAll<HTMLElement>(".wp-block-itmar-design-title .submenu-block")
		.forEach(flipSubmenuIfOverflow);
};

/* ------------------------------
  モバイルでのサブメニュー展開
  ------------------------------

  サブメニューはデスクトップでは :hover で開くが、タッチ端末に hover は無い。
  モバイル幅では見出しを押して .visible を付け外しする。

  見出しがリンクを兼ねている場合、1回目のタップで展開し、2回目で遷移させる
  （閉じているサブメニューの親を押しただけでページが変わると操作できないため）。 */

const SUBMENU_OPEN_CLASS = "visible";

/** アコーディオンの高さ。CSSの max-height は固定値しか書けず、中身が
 *  それを超えると（overflow:hidden で）切れてしまう。実測値を入れて過不足をなくす。 */
const setAccordionHeight = (submenu: HTMLElement, open: boolean): void => {
	if (!submenu.classList.contains("mobile_virtical")) return;
	if (open) submenu.style.maxHeight = `${submenu.scrollHeight}px`;
	else submenu.style.removeProperty("max-height");
};

const closeOtherSubmenus = (keep: Element | null): void => {
	document
		.querySelectorAll<HTMLElement>(`.submenu-block.${SUBMENU_OPEN_CLASS}`)
		.forEach((el) => {
			if (el !== keep) {
				el.classList.remove(SUBMENU_OPEN_CLASS);
				setAccordionHeight(el, false);
				el.parentElement?.setAttribute("aria-expanded", "false");
			}
		});
};

const initSubmenuTouchToggle = (): void => {
	document.addEventListener(
		"click",
		(e) => {
			if (!window.matchMedia(MOBILE_QUERY).matches) return;
			const target = e.target;
			if (!(target instanceof Element)) return;

			//メニューの外を押したら、開いているサブメニューを畳む
			if (
				!target.closest(
					".submenu-block, .wp-block-itmar-design-title:has(> .submenu-block)",
				)
			) {
				closeOtherSubmenus(null);
				return;
			}

			//サブメニューの中身を押したときは何もしない（そのまま遷移させる）
			if (target.closest(".submenu-block")) return;

			const block = target.closest(".wp-block-itmar-design-title");
			if (!block) return;
			const submenu = block.querySelector<HTMLElement>(":scope > .submenu-block");
			if (!submenu) return;

			const isOpen = submenu.classList.contains(SUBMENU_OPEN_CLASS);
			if (!isOpen) {
				//1回目：展開だけして遷移は止める
				e.preventDefault();
				closeOtherSubmenus(submenu);
				submenu.classList.add(SUBMENU_OPEN_CLASS);
				setAccordionHeight(submenu, true);
				block.setAttribute("aria-expanded", "true");
				return;
			}
			//2回目でリンクを踏んでいなければ畳む
			if (!target.closest("a")) {
				e.preventDefault();
				submenu.classList.remove(SUBMENU_OPEN_CLASS);
				setAccordionHeight(submenu, false);
				block.setAttribute("aria-expanded", "false");
			}
		},
		true,
	);

	//デスクトップへ戻ったら開きっぱなしを解除する
	window
		.matchMedia(MOBILE_QUERY)
		.addEventListener("change", (ev) => {
			if (!ev.matches) {
				closeOtherSubmenus(null);
				//デスクトップでは絶対配置に戻るので、実測で入れた高さを外す
				document
					.querySelectorAll<HTMLElement>(".submenu-block")
					.forEach((el) => el.style.removeProperty("max-height"));
			}
		});
};

const initSubmenuOverflowGuard = (): void => {
	updateAllSubmenus();

	//サブメニュー内の画像は DOMContentLoaded の時点では寸法が確定していない。
	//読み込み完了後と、以後の寸法変化でも測り直す。
	window.addEventListener("load", updateAllSubmenus);

	//寸法の変化を追う（画像の読み込み、フォントの差し替えなど）
	const resizeObserver =
		typeof ResizeObserver !== "undefined"
			? new ResizeObserver((entries) =>
					entries.forEach((entry) =>
						flipSubmenuIfOverflow(entry.target as HTMLElement),
					),
			  )
			: null;

	const observed = new WeakSet<Element>();
	const observeAll = () => {
		document
			.querySelectorAll<HTMLElement>(
				".wp-block-itmar-design-title .submenu-block",
			)
			.forEach((el) => {
				if (!observed.has(el)) {
					observed.add(el);
					resizeObserver?.observe(el);
				}
				//既知の要素も測り直す（表示状態やレイアウトが後から変わるため）
				flipSubmenuIfOverflow(el);
			});
	};
	observeAll();

	//ログオンバーなど、RESTの応答後に差し込まれるメニューを拾う
	let mutationTimer = 0;
	new MutationObserver(() => {
		window.clearTimeout(mutationTimer);
		mutationTimer = window.setTimeout(observeAll, 200);
	}).observe(document.body, { childList: true, subtree: true });

	//開く直前にも測り直す（中身が遅れて入る場合があるため）
	document.addEventListener(
		"pointerenter",
		(e) => {
			const target = e.target;
			if (!(target instanceof Element)) return;
			const block = target.closest(".wp-block-itmar-design-title");
			if (!block) return;
			block
				.querySelectorAll<HTMLElement>(".submenu-block")
				.forEach(flipSubmenuIfOverflow);
		},
		true,
	);

	let resizeTimer = 0;
	window.addEventListener("resize", () => {
		window.clearTimeout(resizeTimer);
		resizeTimer = window.setTimeout(updateAllSubmenus, 150);
	});
};

/* ------------------------------
  表示言語の切り替え
  ------------------------------
  言語ごとの文字を持つタイトルは、保存された HTML に既定の言語の文字を入れ、
  全言語の文字を data-lang-texts に持つ。言語は URL（/en/ など。サーバーが <html data-itmar-lang> で知らせる）が先で、
  URL で決めていないサイトでは Cookie に覚えた言語を使い、その言語の文字に差し替える。リンクタイプが「言語切替」のタイトル（.lang_switch_btn）を押すと、
  その data-lang の言語に切り替える。 */
const LANG_COOKIE = "itmar_lang";
const DEFAULT_LANG = "JP";
//言語コードと <html lang> の値（slug-translater の言語一覧と同じ。ないコードは、小文字にして使う）
const LANG_HTML_LANG: Record<string, string> = {
	JP: "ja",
	EN: "en",
	ZH: "zh-CN",
	"ZH-TW": "zh-TW",
	KO: "ko",
	FR: "fr",
	DE: "de",
	ES: "es",
};

const readLangCookie = (): string => {
	const match = document.cookie.match(
		new RegExp(`(?:^|; )${LANG_COOKIE}=([^;]*)`),
	);
	return match ? decodeURIComponent(match[1]) : "";
};

/** サーバー（slug-translater）が URL から決めた言語。多言語の URL を使っていないサイトでは空 */
const readUrlLang = (): string =>
	document.documentElement.dataset.itmarLang ?? "";

/** 指定した言語でいまのページを開く URL（サーバーが rel="itmar-lang" で知らせる） */
const findLangUrl = (lang: string): string => {
	const link = Array.from(
		document.querySelectorAll<HTMLLinkElement>('link[rel="itmar-lang"]'),
	).find((el) => el.dataset.itmarLang === lang);
	return link?.href ?? "";
};

/** 言語を切り替えて見出しの文字を差し替えたとき、文字ごとのアニメーションに、分割し直すよう伝える */
const CHAR_RETEXT_EVENT = "itmar:title-retext";

const TITLE_TEXT_SELECTOR = ":scope > .itmar-wrap, :scope > a > .itmar-wrap";

const applyLang = (lang: string): void => {
	if (!lang) return;
	document
		.querySelectorAll<HTMLElement>(".wp-block-itmar-design-title[data-lang-texts]")
		.forEach((title) => {
			let texts: Record<string, string> = {};
			try {
				texts = JSON.parse(title.dataset.langTexts || "{}");
			} catch (e) {
				return;
			}
			const text = texts[lang];
			//その言語の文字がないときは、保存された文字（既定の言語）のまま
			if (text === undefined) return;
			const wrap = title.querySelector<HTMLElement>(TITLE_TEXT_SELECTOR);
			const heading = wrap?.querySelector<HTMLElement>("h1,h2,h3,h4,h5,h6,p");
			//文字ごとのアニメーションで分割済みの見出しは、分割されているので、毎回入れ直して、分割し直してもらう
			const isSplit = !!heading?.classList.contains("itmar-char-anime");
			if (heading && (isSplit || heading.innerHTML !== text)) {
				heading.innerHTML = text;
				if (isSplit) title.dispatchEvent(new CustomEvent(CHAR_RETEXT_EVENT));
			}
		});
	document.documentElement.lang = LANG_HTML_LANG[lang] ?? lang.toLowerCase();
};

/** 言語切替ボタンのうち、今の表示言語のものに目印を付ける（装飾はテーマ側で行う） */
const markCurrentLang = (lang: string): void => {
	document
		.querySelectorAll<HTMLElement>(".lang_switch_btn")
		.forEach((button) => {
			const isCurrent = button.dataset.lang === lang;
			button.classList.toggle("is-current-lang", isCurrent);
			if (isCurrent) button.setAttribute("aria-current", "true");
			else button.removeAttribute("aria-current");
		});
};

const switchLang = (lang: string): void => {
	document.cookie = `${LANG_COOKIE}=${encodeURIComponent(lang)}; path=/; max-age=31536000; SameSite=Lax`;
	//言語を URL で決めているサイトは、その言語のページへ移る
	if (readUrlLang()) {
		const url = findLangUrl(lang);
		if (url) {
			window.location.href = url;
			return;
		}
	}
	applyLang(lang);
	markCurrentLang(lang);
};

const initLangSwitch = (): void => {
	//URL の言語が先。なければ Cookie、それもなければ既定の言語（保存された HTML の言語）
	const current = readUrlLang() || readLangCookie() || DEFAULT_LANG;
	applyLang(current);
	markCurrentLang(current);

	const langFromEvent = (target: EventTarget | null): string => {
		if (!(target instanceof Element)) return "";
		return (
			target.closest<HTMLElement>(".lang_switch_btn")?.dataset.lang ?? ""
		);
	};
	document.addEventListener("click", (e) => {
		const lang = langFromEvent(e.target);
		if (lang) switchLang(lang);
	});
	//キーボード（Enter / Space）でも押せるようにする
	document.addEventListener("keydown", (e) => {
		if (e.key !== "Enter" && e.key !== " ") return;
		const lang = langFromEvent(e.target);
		if (!lang) return;
		e.preventDefault();
		switchLang(lang);
	});
};

const initSubmenus = (): void => {
	initSubmenuOverflowGuard();
	initSubmenuTouchToggle();
};

if (document.readyState === "loading") {
	document.addEventListener("DOMContentLoaded", initSubmenus);
	document.addEventListener("DOMContentLoaded", initLangSwitch);
} else {
	initSubmenus();
	initLangSwitch();
}

jQuery(function ($) {
	/* ------------------------------
    .spinner と .particles が出力
     ------------------------------ */
	$(".wp-block-itmar-design-title").each(function () {
		const $title = $(this);
		const attributes = JSON.parse(
			$title.attr("data-attributes") || "{}",
		) as Partial<TitleAttributes>;

		if (!attributes.is_waiting) return;

		const $wrap = $title.children(".itmar-wrap").first();
		const state = attributes.waiting_state || "hold";

		if (!$wrap.children(".spinner").length) {
			$wrap.append(`<div class="spinner ${state}" aria-hidden="true"></div>`);
		}

		if (!$wrap.children(".particles").length) {
			$wrap.append(`
			<div class="particles ${state}" aria-hidden="true">
				${"<i></i>".repeat(8)}
			</div>
		`);
		}
	});
	/* ------------------------------
    design-titleの処理
     ------------------------------ */
	{
		//サイトタイトル・キャッチフレーズの読込
		if ($(".itmar_site_title").length || $(".itmar_catch_title").length) {
			// '.itmar_site_title' クラスを持つ要素が読み込まれたときの処理
			const fetchSiteInfo = async () => {
				try {
					//表示している言語のサイト名・説明を読む（多言語プラグインがなければ、言語の指定は無視される）
					const lang = currentViewLang();
					const response = (await apiFetch({
						path: lang === "JP" ? "/" : `/?lang=${encodeURIComponent(lang)}`,
					})) as SiteInfoResponse;
					$(".itmar_site_title").text(response.name ?? "");
					$(".itmar_catch_title").text(response.description ?? "");
				} catch (error) {
					console.error("Error fetching data:", error);
				}
			};
			fetchSiteInfo();
		}
		//ログインユーザーの読込
		let isLogin = Boolean(itmar_option.isLoggedIn);
		const $loginButtons = $('[id="itmar_logon_btn"]');
		const renderLoginButtons = () => $loginButtons.each(function () {
			renderLoginLabel(this, isLogin, {
				login: __("Login", "block-collections"),
				logout: __("Logout", "block-collections"),
			});
		});
		renderLoginButtons();
		if ($(".itmar_user_title").length || $loginButtons.length) {
			// '.itmar_site_title' クラスを持つ要素が読み込まれたときの処理
			const fetchUserName = async () => {
				try {
					const res = (await apiFetch({
						path: "/itmar/v1/current-user",
					})) as CurrentUserResponse;

					isLogin = Boolean(res.is_logged_in); //ログイン状態の捕捉
					//ボタンの表示切替
					renderLoginButtons();

					const name = res.is_logged_in
						? res.display_name ?? ""
						: __("Guest", "block-collections");
					const userFormat = $(".itmar_user_title")
						.closest(".wp-block-itmar-design-title")
						.data("free_format");
					$(".itmar_user_title").text(String(userFormat ?? "%s").replace("%s", name));
					$(".itmar_avatar_url").attr("src", res.avatar_url ?? "");
				} catch (error) {
					console.error("Error fetching data:", error);
				}
			};
			fetchUserName();
		}
		//保存された[home_url]を現在サイトのURLへ置き換える
		$(".wp-block-itmar-design-title a").each(function () {
			const storedHref = $(this).attr("href") ?? "";
			const resolvedHref = localizeInternalUrl(
				resolveHomeUrl(storedHref),
				itmar_option.home_url,
			);

			if (resolvedHref && resolvedHref !== storedHref) {
				$(this).attr("href", resolvedHref);
			}
		});

		//ログアウト・ログインの処理
		$loginButtons.on("keydown", function (event) {
			if (event.key === "Enter" || event.key === " ") {
				event.preventDefault();
				$(this).trigger("click");
			}
		});
		$loginButtons.on("click", async function (event) {
			event.preventDefault();
			if (isLogin) {
				// EC連携時はサーバー側に保存したIDトークンでShopifyログアウトURLを生成する。
				const headlessShopId = $(".wp-block-itmar-product-block").data(
					"shop_id",
				);

				if (headlessShopId) {
					try {
						const response = (await apiFetch({
							path: "/itmar-ec-relate/v1/customer/logout-url",
							method: "POST",
							data: { redirect_url: window.location.href },
						})) as { success?: boolean; logout_url?: string };
						if (response.success && response.logout_url) {
							window.location.href = response.logout_url;
							return;
						}
					} catch (error) {
						console.warn("Shopify logout could not be started.", error);
					}
					window.location.href = itmar_block_option.logout_base_url;
				} else {
					//それ以外のログアウト処理
					window.location.href = itmar_block_option.logout_base_url;
				}
			} else {
				const loginUrl = String($(this).data("logon_url") ?? "");
				if (loginUrl.startsWith('#')) {
					const modal = document.getElementById(loginUrl.slice(1));
					if (modal && !modal.dispatchEvent(new CustomEvent('itmar:open-auth-modal', { bubbles: true, cancelable: true }))) return;
				}
				const pattern = new RegExp(
					`^${"[home_url]".replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}/?$`,
				);

				if (pattern.test(loginUrl)) {
					//ビルトインのログイン画面
					window.location.href = itmar_block_option.login_url;
				} else {
					//カスタムログイン画面
					const loginPageUrl = resolveHomeUrl(loginUrl);
					//リダイレクト情報
					const redirectUrl = window.location.href;
					//その他付加情報
					const ec_block = $(".wp-block-itmar-product-block");
					let shop_id = "";
				let headless_id = "";
				if (ec_block.length > 0) {
					shop_id = String(ec_block.data("shop_id") || "");
					headless_id = String(ec_block.data("headless_id") || "");
				}

					// クエリパラメータを構築
					const params = new URLSearchParams();
					params.append("redirect_to", redirectUrl);
					if (shop_id) params.append("shop_id", shop_id);
					if (headless_id) params.append("headless_id", headless_id);

					// リダイレクト
					window.location.href = loginPageUrl + "?" + params.toString();
				}
			}
		});
		//モーダルオープンの処理
		const openElm = $(".modal_open_btn");
		if (openElm.length > 0) {
			// 親にカーソル:pointerを付与
			openElm.parent().css("cursor", "pointer");
			// クリックイベント
			openElm.parent().on("click", function () {
				const modalId = String(openElm.data("modal_id") ?? "");
				const $modal = $("#" + modalId);
				if ($modal.length > 0) {
					$modal.parent().parent().show(); // display:none → block など
				}
			});
		}
	}
});

/* ------------------------------
  文字ごとのアニメーション（順次表示・せり上がり）
  ------------------------------
  見出しの文字を 1 文字ずつの span に分け、条件がそろったら .is-char-playing を付ける（動きは style.scss）。
    visible: 画面に入ったとき（1 回だけ）
    slide  : 入っているスライドが表示されている間（離れると戻し、次に表示されたときにまた動く）
  オープニングがあるときは、終わるまで待つ。
  Swiper のループで複製されたスライドは、あとから増えるので、少し遅れてもう一度探す。 */
jQuery(function ($) {
	const TITLE_ATTR = `.wp-block-itmar-design-title[data-attributes*='"charAnime"']`;
	const HEADING = "h1,h2,h3,h4,h5,h6,p";
	const SLIDE = ".swiper-slide";
	const SLIDE_ACTIVE = "swiper-slide-active";
	const PLAYING = "is-char-playing";

	if (!document.querySelector(TITLE_ATTR)) return;

	const reduceMotion = window.matchMedia(
		"(prefers-reduced-motion: reduce)",
	).matches;
	const $fixbg = $(".fixbg");
	let ready = $fixbg.length === 0 || !!$fixbg.data("openAnimationEnded");

	interface Item {
		heading: HTMLElement;
		trigger: "visible" | "slide";
		slide: Element | null;
		visible: boolean;
		played: boolean;
	}
	const items: Item[] = [];
	const registered = new WeakSet<Element>();
	const slideObservers = new WeakMap<Element, MutationObserver>();

	const setPlaying = (item: Item, on: boolean): void => {
		const h = item.heading;
		if (on === h.classList.contains(PLAYING)) return;
		if (on) {
			//戻した状態を一度描画してから、動かす（同じフレームだと transition が走らない）
			requestAnimationFrame(() => {
				requestAnimationFrame(() => h.classList.add(PLAYING));
			});
		} else {
			h.classList.remove(PLAYING);
		}
	};

	const sync = (item: Item): void => {
		if (!ready) return;
		if (item.trigger === "visible") {
			if (item.visible && !item.played) {
				item.played = true;
				setPlaying(item, true);
			}
			return;
		}
		const active = !!item.slide?.classList.contains(SLIDE_ACTIVE);
		setPlaying(item, active);
	};

	const io =
		"IntersectionObserver" in window
			? new IntersectionObserver(
					(entries) => {
						entries.forEach((entry) => {
							const item = items.find((i) => i.heading === entry.target);
							if (!item) return;
							item.visible = entry.isIntersecting;
							sync(item);
						});
					},
					{ threshold: 0.2 },
				)
			: null;

	const watchSlide = (item: Item): void => {
		if (!item.slide) return;
		const slide = item.slide;
		if (slideObservers.has(slide)) return;
		const mo = new MutationObserver(() => {
			items.filter((i) => i.slide === slide).forEach(sync);
		});
		mo.observe(slide, { attributes: true, attributeFilter: ["class"] });
		slideObservers.set(slide, mo);
	};

	const prepare = (item: Item, cfg: CharAnime): void => {
		const h = item.heading;
		const text = (h.textContent ?? "").trim();
		h.classList.add("itmar-char-anime");
		if (!text) return;
		if (reduceMotion) {
			h.classList.add("is-char-static");
			return;
		}
		//元の文字は、読み上げ用に残す
		h.setAttribute("aria-label", text);
		h.innerHTML = splitCharsHtml(h.innerHTML).html;
		h.dataset.charAnime = cfg.pattern;
		Object.entries(charAnimeVars(cfg)).forEach(([k, v]) =>
			h.style.setProperty(k, String(v)),
		);
	};

	const register = (title: HTMLElement): void => {
		if (title.querySelector(".itmar-title-circle")) return;
		if (registered.has(title)) return;
		registered.add(title);
		let cfg: CharAnime | null = null;
		try {
			const attributes = JSON.parse(title.dataset.attributes ?? "{}");
			if (["rotate", "marquee"].includes(getTitleAnimationType(attributes))) return;
			cfg = normalizeCharAnime(attributes.charAnime);
		} catch {
			return;
		}
		const heading = title
			.querySelector<HTMLElement>(TITLE_TEXT_SELECTOR)
			?.querySelector<HTMLElement>(HEADING);
		if (!cfg || !heading) return;

		const slide = title.closest(SLIDE);
		const item: Item = {
			heading,
			//スライドの外にあるタイトルに「スライド表示時」が選ばれていても、動かなくならないよう、画面に入ったときにする
			trigger: cfg.trigger === "slide" && slide ? "slide" : "visible",
			slide,
			visible: false,
			played: false,
		};
		items.push(item);
		//Swiper が複製したスライドの見出しは、すでに分割されている
		if (!heading.classList.contains("itmar-char-anime")) {
			prepare(item, cfg);
		}

		//言語切替で文字が差し替わったら、分割し直して、動かし直す
		title.addEventListener(CHAR_RETEXT_EVENT, () => {
			heading.classList.remove(PLAYING);
			item.played = false;
			prepare(item, cfg);
			sync(item);
		});

		if (item.trigger === "slide") watchSlide(item);
		else if (io) io.observe(heading);
		else item.visible = true;
		sync(item);
	};

	const scan = (): void => {
		document.querySelectorAll<HTMLElement>(TITLE_ATTR).forEach(register);
	};

	scan();
	//ループの複製や、あとから描かれるスライドを拾う
	setTimeout(scan, 600);
	setTimeout(scan, 2500);

	if (!ready) {
		$fixbg.on("openAnimationEnd", () => {
			ready = true;
			items.forEach(sync);
		});
	}
});
