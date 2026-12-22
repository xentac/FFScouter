// ==UserScript==
// @name         FF Scouter V2 beta
// @namespace    xentac-beta
// @version      3.6-beta3
// @author       xentac [3354782], MAVRI [2402357], rDacted [2670953], Weav3r [1853324], Glasnost [1844049]
// @description  Shows the expected Fair Fight score against targets and faction war status
// @license      GPLv3
// @copyright    2026, xentac
// @match        https://www.torn.com/*
// @require      https://www.torn.com/builds/react-umd/react-dom.19.2.0.93c06d8e.production.js
// @connect      ffscouter.com
// @grant        GM_xmlhttpRequest
// @grant        unsafeWindow
// @run-at       document-start
// ==/UserScript==

(function() {
	"use strict";
	var s = new Set();
	var _css = async (t) => {
		if (s.has(t)) return;
		s.add(t);
		((css) => {
			const style = document.createElement("style");
			style.textContent = css;
			(document.head || document.documentElement).appendChild(style);
		})(t);
	};
	_css(" ._ffscouter-attack-bounty-row_60dre_2{flex-wrap:wrap;align-items:center;gap:6px;margin-top:4px;font-size:12px;display:flex}._ffscouter-attack-bounty-row__label_60dre_11{font-weight:700}._ffscouter-attack-bounty-row__claim_60dre_15{background-color:var(--ffscouter-alt-bg-color);color:var(--ffscouter-text-color);border:1px solid var(--ffscouter-border-color);cursor:pointer;border-radius:3px;padding:2px 8px;font-size:12px}._ffscouter-attack-bounty-row__claim_60dre_15:disabled{opacity:.6;cursor:default}._ffscouter-info-line__label_aofgj_1{margin-right:6px;font-weight:700}._ffscouter-info-line__badge_aofgj_8{border-radius:4px;padding:2px 6px;font-weight:700;display:inline-block}._ffscouter-info-line__premium-upgrade_aofgj_15{white-space:nowrap;margin-top:4px;font-size:12px;font-style:normal;line-height:1.3;display:block}@media (width<=768px){._ffscouter-info-line__premium-upgrade_aofgj_15{white-space:normal;overflow-wrap:anywhere;margin-top:6px;line-height:1.35}}._ffscouter-info-line__freshness-trigger_aofgj_44{appearance:none!important;box-shadow:none!important;width:auto!important;min-width:0!important;min-height:0!important;font:inherit!important;color:inherit!important;text-transform:none!important;cursor:pointer!important;vertical-align:baseline!important;text-underline-offset:2px!important;background:0 0!important;border:none!important;margin:0!important;padding:0!important;-webkit-text-decoration:underline dotted!important;text-decoration:underline dotted!important;display:inline!important}._ffscouter-explainer-glyph_aofgj_64{appearance:none!important;box-shadow:none!important;vertical-align:middle!important;cursor:pointer!important;background:0 0!important;border:none!important;width:auto!important;min-width:0!important;min-height:0!important;margin:0 0 0 6px!important;padding:0!important;line-height:1!important;display:inline-flex!important}._ffscouter-explainer-glyph_aofgj_64 svg{width:14px!important;height:14px!important}._ffscouter-explainer-card_aofgj_90{background:var(--ffscouter-alt-bg-color)!important;border:1px solid var(--ffscouter-border-color)!important;color:var(--ffscouter-text-color)!important;text-align:left!important;border-radius:6px!important;margin:6px 0 0!important;padding:10px 30px 10px 12px!important;font-size:12px!important;font-style:normal!important;font-weight:400!important;line-height:1.5!important;display:block!important;position:relative!important}._ffscouter-explainer-card_aofgj_90 p{float:none!important;margin:0 0 8px!important;padding:0!important;display:block!important}._ffscouter-explainer-card_aofgj_90 p:last-child{margin-bottom:0!important}._ffscouter-explainer-card_aofgj_90 p:before,._ffscouter-explainer-card_aofgj_90 p:after{content:none!important}._ffscouter-explainer-card_aofgj_90 a{font:inherit!important;color:inherit!important;background:0 0!important;margin:0!important;padding:0!important;text-decoration:underline!important;display:inline!important;position:static!important}._ffscouter-explainer-card__close_aofgj_140{appearance:none!important;box-shadow:none!important;cursor:pointer!important;width:auto!important;min-width:0!important;min-height:0!important;color:inherit!important;background:0 0!important;border:none!important;margin:0!important;padding:4px!important;font-size:14px!important;line-height:1!important;position:absolute!important;top:2px!important;right:4px!important}@media (width<=784px){._ffscouter-explainer-card_aofgj_90{font-size:13px!important;line-height:1.55!important}}._ff-bounty-modal_13u5t_5,._ff-bounty-modal_13u5t_5 *,._ff-bounty-modal_13u5t_5 :before,._ff-bounty-modal_13u5t_5 :after{box-sizing:border-box}._ff-bounty-modal_13u5t_5{z-index:9999;background-color:var(--ffscouter-bg-color);width:420px;max-width:calc(100vw - 32px);max-height:70vh;color:var(--ffscouter-text-color);border:1px solid var(--ffscouter-border-color);border-radius:8px;flex-direction:column;font-family:Arial,sans-serif;font-size:13px;display:flex;position:fixed;box-shadow:0 4px 16px #0000004d}._ff-bounty-modal__header_13u5t_30{background-color:var(--ffscouter-alt-bg-color);border-bottom:1px solid var(--ffscouter-border-color);border-radius:7px 7px 0 0;justify-content:space-between;align-items:center;gap:8px;padding:8px 12px;display:flex}._ff-bounty-modal__header--drag_13u5t_43{cursor:move;touch-action:none;-webkit-user-select:none;user-select:none}._ff-bounty-modal--minimized_13u5t_49 ._ff-bounty-modal__header_13u5t_30{border-bottom:none;border-radius:7px}._ff-bounty-modal--in-flow_13u5t_57{z-index:auto;width:auto;max-width:100%;box-shadow:none;margin-bottom:10px;position:static}._ff-bounty-modal__header_13u5t_30 ._ff-bounty-modal__title_13u5t_67{margin:0;font-size:14px;font-weight:700}._ff-bounty-modal__header-btn_13u5t_73{color:inherit;cursor:pointer;background:0 0;border:none;padding:0 4px;font-size:16px;font-weight:700;line-height:1}._ff-bounty-modal__body_13u5t_84{padding:8px 12px 12px;overflow-y:auto}._ff-bounty-modal__notice_13u5t_89{margin:4px 0;line-height:1.4}._ff-bounty-modal__notice_13u5t_89 a{color:inherit;font-weight:700;text-decoration:underline}._ff-bounty-modal__primary-btn_13u5t_100{background-color:var(--ffscouter-alt-bg-color);color:var(--ffscouter-text-color);border:1px solid var(--ffscouter-border-color);cursor:pointer;border-radius:4px;margin-top:8px;padding:6px 10px;font-size:13px;font-weight:700}._ff-bounty-modal__primary-btn_13u5t_100:disabled{opacity:.6;cursor:default}._ff-bounty-modal__filters_13u5t_117{flex-wrap:wrap;gap:8px;margin-bottom:8px;display:flex}._ff-bounty-modal__filter_13u5t_117{align-items:center;gap:4px;display:flex}._ff-bounty-modal__filter_13u5t_117 input{background-color:var(--ffscouter-alt-bg-color);width:70px;color:var(--ffscouter-text-color);border:1px solid var(--ffscouter-input-color);border-radius:3px;padding:2px 4px;font-size:13px}._ff-bounty-modal__filter_13u5t_117 input[type=checkbox]{width:auto;padding:0}._ff-bounty-modal__list_13u5t_145,._ff-bounty-modal__member-list_13u5t_146,._ff-bounty-modal__tier-ladder_13u5t_147{margin:0;padding:0;list-style:none}._ff-bounty-modal__row_13u5t_153,._ff-bounty-modal__faction-card_13u5t_154{border-top:1px solid var(--ffscouter-border-color);padding:4px 0}._ff-bounty-modal__row-main_13u5t_159,._ff-bounty-modal__faction-header_13u5t_160{align-items:center;gap:6px;display:flex}._ff-bounty-modal__faction-header_13u5t_160{width:100%;color:inherit;text-align:left;cursor:pointer;background:0 0;border:none;padding:2px 0;font-size:13px}._ff-bounty-modal__member-list_13u5t_146{margin-left:12px}._ff-bounty-modal__name_13u5t_181{text-overflow:ellipsis;white-space:nowrap;min-width:0;color:inherit;flex:auto;font-weight:700;overflow:hidden}._ff-bounty-modal__status_13u5t_192{white-space:nowrap;flex:none;font-size:12px}._ff-bounty-modal__status--okay_13u5t_198{color:var(--ffscouter-status-okay-color)}._ff-bounty-modal__status--out_13u5t_202{color:var(--ffscouter-status-out-color)}._ff-bounty-modal__status--away_13u5t_206{color:var(--ffscouter-status-away-color)}._ff-bounty-modal__estimate_13u5t_210{text-align:center;background-color:var(--ffscouter-alt-bg-color);border-radius:4px;flex:none;min-width:44px;padding:1px 6px;font-weight:700}._ff-bounty-modal__tier-label_13u5t_220,._ff-bounty-modal__tier-toggle_13u5t_221,._ff-bounty-modal__pool_13u5t_222{white-space:nowrap;flex:none}._ff-bounty-modal__tier-toggle_13u5t_221{color:inherit;cursor:pointer;background:0 0;border:none;padding:0;font-size:13px}._ff-bounty-modal__tier-ladder_13u5t_147{margin:2px 0 2px 12px;font-size:12px}._ff-bounty-modal__action_13u5t_241{background-color:var(--ffscouter-alt-bg-color);color:var(--ffscouter-text-color);border:1px solid var(--ffscouter-border-color);cursor:pointer;border-radius:3px;flex:none;padding:2px 6px;font-size:12px}._ff-bounty-modal--own_13u5t_252{opacity:.6}._ff-bounty-modal--own_13u5t_252 ._ff-bounty-modal--own_13u5t_252{opacity:1}._ff-bounty-modal__own-label_13u5t_262{margin-top:2px;font-size:12px;font-style:italic;font-weight:700}._ff-bounty-modal__action_13u5t_241:disabled{opacity:.6;cursor:default}._ff-bounty-launcher_13u5t_276{z-index:9999;box-sizing:border-box;background-color:var(--ffscouter-alt-bg-color);width:40px;height:40px;color:var(--ffscouter-text-color);border:1px solid var(--ffscouter-border-color);cursor:pointer;touch-action:none;-webkit-user-select:none;user-select:none;border-radius:8px;padding:0;font-family:Arial,sans-serif;font-size:11px;font-weight:700;position:fixed;box-shadow:0 4px 16px #0000004d}._ff-filter-box_zoxj6_1,._ff-filter-box_zoxj6_1 *,._ff-filter-box_zoxj6_1 :before,._ff-filter-box_zoxj6_1 :after{box-sizing:border-box!important}._ff-filter-box_zoxj6_1{background-color:var(--ffscouter-bg-color);border:1px solid var(--ffscouter-border-color);color:var(--ffscouter-text-color);border-radius:8px;margin-bottom:16px;padding:12px 16px;font-family:Arial,sans-serif;box-shadow:0 2px 5px #0000000d}._ff-filter-box_zoxj6_1._ff-filter-box--no-borders_zoxj6_19{background-color:var(--default-bg-panel-color);border-top:1px solid var(--ffscouter-border-color);border-bottom:1px solid var(--ffscouter-border-color);box-shadow:none;border-left:none;border-right:none;border-radius:0;margin:0;padding:12px 10px}._ff-filter-box_zoxj6_1 summary{cursor:pointer;-webkit-user-select:none;user-select:none;outline:none;font-size:14px;font-weight:700}._ff-filter-box_zoxj6_1[open] summary{border-bottom:1px solid var(--ffscouter-border-color);margin-bottom:12px;padding-bottom:6px}._ff-filter-box_zoxj6_1 summary:focus-visible{outline:2px solid var(--ffscouter-glow-color);outline-offset:2px}._ff-filter-box__header_zoxj6_52{vertical-align:middle;justify-content:space-between;align-items:center;width:calc(100% - 24px);display:inline-flex}._ff-filter-box__header-actions_zoxj6_60{align-items:center;gap:6px;display:flex}._ff-filter-box_zoxj6_1 ._ff-filter-box__action-btn_zoxj6_66{background:var(--ffscouter-alt-bg-color);border:1px solid var(--ffscouter-border-color);color:var(--ffscouter-text-color);cursor:pointer;border-radius:4px;justify-content:center;align-items:center;width:24px;height:24px;padding:0;transition:background-color .2s,color .2s,opacity .2s;display:inline-flex}._ff-filter-box_zoxj6_1 ._ff-filter-box__action-btn_zoxj6_66:hover{background-color:var(--ffscouter-hover-color)}._ff-filter-box_zoxj6_1 ._ff-filter-box__action-btn_zoxj6_66._ff-filter-box__action-btn--active_zoxj6_88{color:var(--ffscouter-text-color);opacity:1}._ff-filter-box_zoxj6_1 ._ff-filter-box__action-btn_zoxj6_66._ff-filter-box__action-btn--inactive_zoxj6_93{color:var(--ffscouter-text-color);opacity:.4}._ff-filter-box_zoxj6_1 ._ff-filter-box__action-btn_zoxj6_66 svg{fill:currentColor;width:14px;height:14px}._ff-filter-box_zoxj6_1 ._ff-filter-box__action-btn_zoxj6_66._ff-filter-box__action-btn--reset_zoxj6_104 svg{transition:transform .25s ease-in-out}._ff-filter-box_zoxj6_1 ._ff-filter-box__action-btn_zoxj6_66._ff-filter-box__action-btn--reset_zoxj6_104:hover svg{transform:rotate(-180deg)}._ff-filter-box__grid_zoxj6_114{grid-template-columns:repeat(2,1fr);gap:12px;margin-top:12px;display:grid}._ff-filter-box__group--sort_zoxj6_121{order:1}._ff-filter-box__group--level_zoxj6_125{order:2}._ff-filter-box__group--activity_zoxj6_129{order:3}._ff-filter-box__group--status_zoxj6_133{order:4}._ff-filter-box__group--ff_zoxj6_137{order:5}._ff-filter-box__group--stats_zoxj6_141{order:6}._ff-filter-box__group--last-action_zoxj6_145{order:7}._ff-filter-box__group--columns_zoxj6_149{order:8}@media (width>=784px){._ff-filter-box__grid_zoxj6_114{grid-template-columns:repeat(3,1fr)}._ff-filter-box__grid_zoxj6_114>*{order:0}}._ff-filter-box__group_zoxj6_121{flex-direction:column;gap:2px;display:flex}._ff-filter-box__sort-controls_zoxj6_171{flex-direction:column;gap:8px;display:flex}._ff-filter-box__sort-controls_zoxj6_171 ._ff-filter-box__sort-btn_zoxj6_177{width:100%}._ff-filter-box__sort-controls_zoxj6_171 ._ff-filter-box__compare-btn_zoxj6_181{width:100%;height:32px}._ff-filter-box__display-select_zoxj6_186{border:1px solid var(--ffscouter-border-color);background:var(--ffscouter-alt-bg-color);color:var(--ffscouter-text-color);cursor:pointer;border-radius:4px;height:32px;padding:4px;font-size:11px}._ff-filter-box__options_zoxj6_197{flex-direction:column;display:flex}._ff-filter-box__options_zoxj6_197 label{cursor:pointer;align-items:center;gap:6px;font-size:12px;display:flex}._ff-filter-box__option--out-soon_zoxj6_212{margin-left:16px}._ff-filter-box__sr-only_zoxj6_218{clip:rect(0, 0, 0, 0);white-space:nowrap;border:0;width:1px;height:1px;margin:-1px;padding:0;position:absolute;overflow:hidden}._ff-filter-box__range-inputs_zoxj6_230{align-items:center;gap:4px;display:flex}._ff-filter-box__range-inputs_zoxj6_230 input{border:1px solid var(--ffscouter-border-color);background:var(--ffscouter-alt-bg-color);width:0;min-width:30px;max-width:80px;color:var(--ffscouter-text-color);text-align:center;border-radius:4px;flex:1;padding:4px;font-size:11px}._ff-filter-box_zoxj6_1 button{border:1px solid var(--ffscouter-border-color);background:var(--ffscouter-alt-bg-color);color:var(--ffscouter-text-color);cursor:pointer;border-radius:4px;justify-content:center;align-items:center;gap:6px;padding:6px 10px;font-size:12px;transition:background-color .2s;display:inline-flex}._ff-filter-box_zoxj6_1 button:hover{background-color:var(--ffscouter-hover-color)}._ff-od-insurance__row-btn_16td6_6{vertical-align:middle;background:var(--ffscouter-alt-bg-color);color:var(--ffscouter-text-color);border:1px solid var(--ffscouter-glow-color);white-space:nowrap;cursor:pointer;border-radius:4px;margin-left:8px;padding:1px 6px;font-family:Arial,sans-serif;font-size:11px;font-weight:700;line-height:16px}._ff-od-insurance__row-btn_16td6_6:hover{background:var(--ffscouter-hover-color)}._ff-od-insurance__row-btn-full_16td6_29{display:none}@media (width>=784px){._ff-od-insurance__row-btn-full_16td6_29{display:inline}._ff-od-insurance__row-btn-short_16td6_38{display:none}}._ff-od-insurance__overlay_16td6_43{z-index:10000;box-sizing:border-box;background:#0000008c;justify-content:center;align-items:center;padding:16px 10px 48px;display:flex;position:fixed;inset:0}._ff-od-insurance_16td6_6,._ff-od-insurance_16td6_6 *,._ff-od-insurance_16td6_6 :before,._ff-od-insurance_16td6_6 :after{box-sizing:border-box}._ff-od-insurance_16td6_6{background:var(--ffscouter-bg-color);width:420px;max-width:calc(100vw - 20px);height:480px;max-height:100%;color:var(--ffscouter-text-color);border:1px solid var(--ffscouter-border-color);border-radius:8px;flex-direction:column;margin:0;padding:0;font-family:Arial,sans-serif;font-size:13px;display:flex;position:static;box-shadow:0 4px 16px #0006}._ff-od-insurance_16td6_6 a{color:inherit;font-weight:700}._ff-od-insurance__header_16td6_90{background:var(--ffscouter-alt-bg-color);border-bottom:1px solid var(--ffscouter-border-color);border-radius:7px 7px 0 0;justify-content:space-between;align-items:center;gap:8px;padding:8px 12px;display:flex}._ff-od-insurance__title_16td6_101{margin:0;font-size:14px;font-weight:700;line-height:1.2}._ff-od-insurance__sub_16td6_108{opacity:.75;margin-top:1px;font-size:11px}._ff-od-insurance__close_16td6_114{color:inherit;cursor:pointer;background:0 0;border:none;flex:none;padding:2px 6px;font-size:18px;font-weight:700;line-height:1}._ff-od-insurance__body_16td6_126{flex:1;padding:8px 12px 12px;overflow-y:auto}._ff-od-insurance__intro_16td6_132{margin:4px 0 8px;line-height:1.4}._ff-od-insurance__plan_16td6_138{background:var(--ffscouter-alt-bg-color);min-width:0;color:var(--ffscouter-text-color);border:1px solid var(--ffscouter-border-color);border-radius:6px;margin:0 0 8px;padding:0}._ff-od-insurance__plan-open_16td6_148{text-align:left;width:100%;color:inherit;font:inherit;cursor:pointer;background:0 0;border:none;border-radius:6px 6px 0 0;margin:0;padding:8px 10px;display:block}._ff-od-insurance__plan-open_16td6_148:hover{background:var(--ffscouter-hover-color)}._ff-od-insurance__pick_16td6_166{border-top:1px solid var(--ffscouter-border-color);flex-wrap:wrap;align-items:center;gap:6px 10px;padding:6px 10px 4px;font-size:12px;display:flex}._ff-od-insurance__multiplier_16td6_176{background:var(--ffscouter-bg-color);width:4em;color:var(--ffscouter-text-color);border:1px solid var(--ffscouter-border-color);font:inherit;border-radius:3px;padding:2px 4px}._ff-od-insurance__button_16td6_186:disabled{cursor:not-allowed;opacity:.5}._ff-od-insurance__plan-name_16td6_191{font-weight:700;line-height:1.3;display:block}._ff-od-insurance__plan-meta_16td6_197{margin-top:2px;font-size:12px;line-height:1.4;display:block}._ff-od-insurance__button_16td6_186{background:var(--ffscouter-alt-bg-color);color:var(--ffscouter-text-color);border:1px solid var(--ffscouter-border-color);cursor:pointer;border-radius:4px;margin:0 0 4px;padding:3px 10px;font-size:12px;font-weight:700}._ff-od-insurance__row_16td6_6{flex-wrap:wrap;align-items:baseline;gap:6px;margin:4px 0;line-height:1.4;display:flex}._ff-od-insurance__row-label_16td6_225{flex:none;font-weight:700}._ff-od-insurance__code_16td6_231{background:var(--ffscouter-alt-bg-color);border:1px solid var(--ffscouter-border-color);overflow-wrap:anywhere;-webkit-user-select:all;user-select:all;border-radius:3px;padding:1px 5px;font-family:monospace}._ff-od-insurance__copy-status_16td6_242{-webkit-user-select:text;user-select:text;font-size:12px}._ff-od-insurance__note_16td6_248{margin:8px 0 0;font-size:12px;line-height:1.4}._ff-od-insurance__auto-od_16td6_254{margin:4px 0 8px;font-size:12px;font-weight:700;line-height:1.4}._ff-od-insurance__auto-od-on_16td6_261{color:var(--ffscouter-status-okay-color)}._ff-od-insurance__auto-od-off_16td6_265{color:var(--ffscouter-status-out-color)}._ff-od-insurance__footer_16td6_269{opacity:.75;margin-top:10px;font-size:11px;line-height:1.4}._ff-od-insurance__hide_16td6_276{background:var(--ffscouter-alt-bg-color);color:var(--ffscouter-text-color);border:1px solid var(--ffscouter-glow-color);cursor:pointer;border-radius:4px;margin-top:6px;padding:2px 8px;font-size:11px}._ff-od-insurance__hide_16td6_276:hover{background:var(--ffscouter-hover-color)}._ff-od-helper_16td6_293{z-index:9999;max-width:calc(100vw - 16px);color:var(--ffscouter-text-color);font-family:Arial,sans-serif;font-size:12px;position:fixed}._ff-od-helper__bar_16td6_302{background:var(--ffscouter-bg-color);border:1px solid var(--ffscouter-glow-color);border-radius:6px;align-items:stretch;display:flex;overflow:hidden;box-shadow:0 2px 8px #0006}._ff-od-helper_16td6_293[data-problem=true] ._ff-od-helper__bar_16td6_302{border-color:#c0392b}._ff-od-helper__grip_16td6_316,._ff-od-helper__press_16td6_317,._ff-od-helper__icon_16td6_318{color:inherit;font:inherit;cursor:pointer;background:0 0;border:none;margin:0;padding:6px 8px}._ff-od-helper__grip_16td6_316{cursor:grab;touch-action:none;opacity:.7}._ff-od-helper__press_16td6_317{text-align:left;overflow-wrap:anywhere;background:var(--ffscouter-alt-bg-color);flex:1;min-width:0;font-weight:700}._ff-od-helper__press_16td6_317:hover,._ff-od-helper__icon_16td6_318:hover{background:var(--ffscouter-hover-color)}._ff-od-helper__icon_16td6_318{font-weight:700}._ff-od-helper__steps_16td6_353{background:var(--ffscouter-bg-color);border:1px solid var(--ffscouter-border-color);border-radius:6px;margin:0 0 4px;padding:6px 10px;line-height:1.6;list-style:none}._ff-od-helper__current_16td6_363{font-weight:700}._ff-settings-panel__accordion_6bhvd_1{background-color:var(--ffscouter-bg-color);border:1px solid var(--ffscouter-border-color);color:var(--ffscouter-text-color);border-radius:5px;margin:10px 0;padding:15px}._ff-settings-panel__accordion_6bhvd_1._ff-settings-panel__accordion--glow_6bhvd_10{border-color:var(--ffscouter-glow-color);box-shadow:0 0 8px #4caf5080}._ff-settings-panel__accordion_6bhvd_1 summary{cursor:pointer;font-weight:700}._ff-settings-panel__body_6bhvd_20{margin-top:15px}._ff-settings-panel__input-row_6bhvd_24{flex-direction:column;gap:5px;margin-bottom:15px;display:flex}._ff-settings-panel__range-row_6bhvd_32{align-items:center;gap:10px;display:flex}._ff-settings-panel__blur_6bhvd_38{filter:blur(4px);transition:filter .2s}._ff-settings-panel__blur_6bhvd_38:hover,._ff-settings-panel__blur_6bhvd_38:focus{filter:blur()}._ff-settings-panel__error-msg_6bhvd_48{color:#f33;margin-top:5px;font-size:13px}._ff-settings-panel__accordion_6bhvd_1 input[type=text],._ff-settings-panel__accordion_6bhvd_1 input[type=number]{text-align:left;vertical-align:top;width:178px;margin-right:8px;padding:9px 10px;line-height:14px;display:inline-block;box-sizing:border-box!important;height:34px!important}._ff-settings-panel__accordion_6bhvd_1 input[type=number]._ff-settings-panel__number_6bhvd_67{width:80px}._ff-settings-panel__accordion_6bhvd_1 select{box-sizing:border-box;text-align:left;vertical-align:top;border:var(--input-border-color,1px solid var(--ffscouter-border-color));width:178px;height:34px;color:var(--input-color,var(--ffscouter-text-color));background:var(--input-background-color,var(--ffscouter-alt-bg-color));border-radius:5px;margin-right:8px;padding:8px 10px;font-family:Arial,serif;line-height:14px;display:inline-block}.dark-mode ._ff-settings-panel__accordion_6bhvd_1 select option{color:var(--input-color);background-color:#000}._ff-settings-panel__api-explanation_6bhvd_94{color:var(--ffscouter-text-color);margin-bottom:20px;font-size:13px;line-height:1.5}._ff-settings-panel__accordion_6bhvd_1 a{color:var(--ffscouter-success-color);text-decoration:underline}._ff-settings-panel__premium-badge_6bhvd_107{color:#fff;vertical-align:middle;border-radius:4px;padding:2px 8px;font-size:11px;font-weight:700;display:inline-block}._ff-settings-panel__premium-badge--enabled_6bhvd_117{background:#4caf50}._ff-settings-panel__premium-badge--disabled_6bhvd_121{background:#c62828}._ff-settings-panel__premium-badge--unknown_6bhvd_125{background:#f39c12}._ff-settings-panel__section_6bhvd_138{grid-template-columns:1fr;gap:12px;margin-bottom:15px;display:grid}@media (width>=784px){._ff-settings-panel__section_6bhvd_138{grid-template-columns:repeat(3,1fr)}}._ff-settings-panel__span_6bhvd_152{grid-column:1/-1;margin-bottom:0}._ff-settings-panel__cell_6bhvd_160{flex-direction:column;gap:5px;min-width:0;margin-bottom:0;display:flex}._ff-settings-panel__cell_6bhvd_160._ff-settings-panel__cell--checkbox_6bhvd_169{flex-direction:row;align-items:flex-start;gap:10px}._ff-settings-panel__cell_6bhvd_160 input[type=text]{width:100%;margin-right:0}._ff-settings-panel__cell_6bhvd_160 select{width:auto;max-width:100%;margin-right:0}._ff-settings-panel__api-block_6bhvd_193{flex-direction:column;gap:10px;display:flex}._ff-settings-panel__api-block_6bhvd_193 ._ff-settings-panel__cell_6bhvd_160 input[type=text]{max-width:360px}._ff-settings-panel__api-status-row_6bhvd_203{flex-wrap:wrap;align-items:center;gap:10px;display:flex}._ff-settings-panel__chain-suboptions_6bhvd_213{border-left:2px solid var(--ffscouter-border-color);grid-template-columns:repeat(2,1fr);margin-top:10px;padding-left:8px}._ff-settings-panel__chain-suboptions_6bhvd_213 ._ff-settings-panel__chain-wide_6bhvd_218{grid-column:1/-1}@media (width>=784px){._ff-settings-panel__chain-suboptions_6bhvd_213{grid-template-columns:repeat(3,1fr);padding-left:16px}._ff-settings-panel__chain-suboptions_6bhvd_213 ._ff-settings-panel__chain-wide_6bhvd_218{grid-column:auto}}._ff-settings-panel__group_6bhvd_242{background-color:var(--ffscouter-alt-bg-color);border:1px solid var(--ffscouter-border-color);border-radius:5px;margin-bottom:15px;padding:12px}._ff-settings-panel__group_6bhvd_242 h4{margin:0 0 12px}._ff-settings-panel__marker-size_6bhvd_256,._ff-settings-panel__marker-border-width_6bhvd_257{flex-direction:column;gap:5px;display:flex}._ff-settings-panel__marker-size-controls_6bhvd_263{flex-wrap:wrap;align-items:center;gap:10px;display:flex}._ff-settings-panel__marker-size-controls_6bhvd_263 input[type=range]{flex:120px;min-width:120px}._ff-settings-panel__color-scheme_6bhvd_276{flex-direction:column;gap:5px;display:flex}._ff-settings-panel__color-scheme-controls_6bhvd_282{flex-wrap:wrap;align-items:center;gap:10px;display:flex}._ff-settings-panel__accordion_6bhvd_1 .ffscouter-swatch-row{flex-wrap:wrap}._ff-settings-panel__actions_6bhvd_295{flex-wrap:wrap;justify-content:center;align-items:center;gap:10px;margin-top:20px;display:flex}._ff-settings-panel__saved-msg_6bhvd_304{color:#4caf50}\n/*$vite$:1*/ ");
	var __defProp = Object.defineProperty;
	var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
	var __getOwnPropNames = Object.getOwnPropertyNames;
	var __hasOwnProp = Object.prototype.hasOwnProperty;
	var __esmMin = (fn, res, err) => () => {
		if (err) throw err[0];
		try {
			return fn && (res = fn(fn = 0)), res;
		} catch (e) {
			throw err = [e], e;
		}
	};
	var __commonJSMin = (cb, mod) => () => (mod || (cb((mod = { exports: {} }).exports, mod, mod.exports), cb = null), mod.exports);
	var __exportAll = (all, no_symbols) => {
		let target = {};
		for (var name in all) __defProp(target, name, {
			get: all[name],
			enumerable: true
		});
		if (!no_symbols) __defProp(target, Symbol.toStringTag, { value: "Module" });
		return target;
	};
	var __copyProps = (to, from, except, desc) => {
		if (from && typeof from === "object" || typeof from === "function") for (var keys = __getOwnPropNames(from), i = 0, n = keys.length, key; i < n; i++) {
			key = keys[i];
			if (!__hasOwnProp.call(to, key) && key !== except) __defProp(to, key, {
				get: ((k) => from[k]).bind(null, key),
				enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable
			});
		}
		return to;
	};
	var __toCommonJS = (mod) => __hasOwnProp.call(mod, "module.exports") ? mod["module.exports"] : __copyProps(__defProp({}, "__esModule", { value: true }), mod);
	var StartTime = function(StartTime) {
		StartTime[StartTime["DocumentStart"] = 0] = "DocumentStart";
		StartTime[StartTime["DocumentBody"] = 1] = "DocumentBody";
		StartTime[StartTime["DocumentEnd"] = 2] = "DocumentEnd";
		return StartTime;
	}({});
	var unit = Object.create(null);
	var m = 6e4;
	var h = m * 60;
	var d = h * 24;
	var y = d * 365.25;
	unit.year = unit.yr = unit.y = y;
	unit.month = unit.mo = unit.mth = y / 12;
	unit.week = unit.wk = unit.w = d * 7;
	unit.day = unit.d = d;
	unit.hour = unit.hr = unit.h = h;
	unit.minute = unit.min = unit.m = m;
	unit.second = unit.sec = unit.s = 1e3;
	unit.millisecond = unit.millisec = unit.ms = 1;
	unit.microsecond = unit.microsec = unit.us = unit.µs = .001;
	unit.nanosecond = unit.nanosec = unit.ns = 1e-6;
	unit.group = ",";
	unit.decimal = ".";
	unit.placeholder = " _";
	var durationRE = /(\d+(?::\d+){1,2}(?:\.\d*)?|(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?)\s*([\p{L}]{0,14})/gu;
	parse.unit = unit;
	var groupRE;
	var placeholder = null;
	var group;
	var lookupUnit = (unit, name) => {
		name = String(name).toLowerCase();
		return unit[name] ?? (name.endsWith("s") ? unit[name.slice(0, -1)] : void 0);
	};
	var smaller = (unit, v) => {
		for (const u in unit) if (unit[u] < v) return unit[u];
	};
	function parse(str = "", format = "ms") {
		let result = null, prev, unit = parse.unit;
		if (unit.placeholder !== placeholder || unit.group !== group) groupRE = new RegExp(`(\\d)[${(placeholder = unit.placeholder) ?? ""}${(group = unit.group) ?? ""}](?=\\d)`, "g");
		str = String(str);
		let s = str.replace(groupRE, "$1");
		if (unit.decimal !== ".") s = s.replaceAll(unit.decimal, ".");
		durationRE.lastIndex = 0;
		for (let m; m = durationRE.exec(s);) {
			const segs = m[1].split(":");
			let v = m[2] ? lookupUnit(unit, m[2]) : segs.length > 1 ? 1e3 * 60 ** (segs.length - 1) : prev ? smaller(unit, prev) : lookupUnit(unit, format);
			for (const seg of segs) {
				if (typeof v == "number") result = (result || 0) + seg * v;
				prev = v, v = smaller(unit, v);
			}
		}
		return result && result / (lookupUnit(unit, format) || 1) * (str.trimStart()[0] === "-" ? -1 : 1);
	}
	function resolve_estimate(data) {
		const candidate = data.available_estimates?.[data.source];
		return {
			source: data.source,
			bs_estimate: candidate?.bs_estimate ?? data.bs_estimate,
			bs_estimate_human: candidate?.bs_estimate_human ?? data.bs_estimate_human,
			last_updated: candidate?.last_updated ?? data.last_updated,
			fair_fight: candidate?.fair_fight ?? data.fair_fight
		};
	}
	function extract_ff(data) {
		return resolve_estimate(data).fair_fight;
	}
	function extract_bs_estimate(data) {
		return resolve_estimate(data).bs_estimate;
	}
	function extract_bs_estimate_human(data) {
		return resolve_estimate(data).bs_estimate_human;
	}
	function extract_source(data) {
		return resolve_estimate(data).source;
	}
	function extract_last_updated(data) {
		return resolve_estimate(data).last_updated;
	}
	function getIdbProxyableTypes() {
		return idbProxyableTypes || (idbProxyableTypes = [
			IDBIndex,
			IDBObjectStore,
			IDBCursor,
			IDBDatabase,
			IDBTransaction
		]);
	}
	function getCursorAdvanceMethods() {
		return cursorAdvanceMethods || (cursorAdvanceMethods = [
			"advance",
			"continue",
			"continuePrimaryKey"
		].map((method) => IDBCursor.prototype[method]));
	}
	function promisifyRequest(request) {
		const promise = new Promise((resolve, reject) => {
			const unlisten = () => {
				request.removeEventListener("success", success);
				request.removeEventListener("error", error);
			};
			const success = () => {
				resolve(wrap(request.result));
				unlisten();
			};
			const error = () => {
				reject(request.error);
				unlisten();
			};
			request.addEventListener("success", success);
			request.addEventListener("error", error);
		});
		reverseTransformCache.set(promise, request);
		return promise;
	}
	function cacheDonePromiseForTransaction(tx) {
		if (transactionDoneMap.has(tx)) return;
		const done = new Promise((resolve, reject) => {
			const unlisten = () => {
				tx.removeEventListener("complete", complete);
				tx.removeEventListener("error", error);
				tx.removeEventListener("abort", error);
			};
			const complete = () => {
				resolve();
				unlisten();
			};
			const error = () => {
				reject(tx.error || new DOMException("AbortError", "AbortError"));
				unlisten();
			};
			tx.addEventListener("complete", complete);
			tx.addEventListener("error", error);
			tx.addEventListener("abort", error);
		});
		transactionDoneMap.set(tx, done);
	}
	function replaceTraps(callback) {
		idbProxyTraps = callback(idbProxyTraps);
	}
	function wrapFunction(func) {
		if (getCursorAdvanceMethods().includes(func)) return function(...args) {
			func.apply(unwrap(this), args);
			return wrap(this.request);
		};
		return function(...args) {
			return wrap(func.apply(unwrap(this), args));
		};
	}
	function transformCachableValue(value) {
		if (typeof value === "function") return wrapFunction(value);
		if (value instanceof IDBTransaction) cacheDonePromiseForTransaction(value);
		if (instanceOfAny(value, getIdbProxyableTypes())) return new Proxy(value, idbProxyTraps);
		return value;
	}
	function wrap(value) {
		if (value instanceof IDBRequest) return promisifyRequest(value);
		if (transformCache.has(value)) return transformCache.get(value);
		const newValue = transformCachableValue(value);
		if (!Object.is(newValue, value)) {
			transformCache.set(value, newValue);
			reverseTransformCache.set(newValue, value);
		}
		return newValue;
	}
	function openDB(name, version, { blocked, upgrade, blocking, terminated } = {}) {
		const request = indexedDB.open(name, version);
		const openPromise = wrap(request);
		if (upgrade) request.addEventListener("upgradeneeded", (event) => {
			upgrade(wrap(request.result), event.oldVersion, event.newVersion, wrap(request.transaction), event);
		});
		if (blocked) request.addEventListener("blocked", (event) => blocked(event.oldVersion, event.newVersion, event));
		openPromise.then((db) => {
			if (terminated) db.addEventListener("close", () => terminated());
			if (blocking) db.addEventListener("versionchange", (event) => blocking(event.oldVersion, event.newVersion, event));
		}).catch(() => {});
		return openPromise;
	}
	function deleteDB(name, { blocked } = {}) {
		const request = indexedDB.deleteDatabase(name);
		if (blocked) request.addEventListener("blocked", (event) => blocked(event.oldVersion, event));
		return wrap(request).then(() => void 0);
	}
	function getMethod(target, prop) {
		if (!(target instanceof IDBDatabase && !(prop in target) && typeof prop === "string")) return;
		if (cachedMethods[prop]) return cachedMethods[prop];
		const targetFuncName = prop.replace(/FromIndex$/, "");
		const useIndex = prop !== targetFuncName;
		const isWrite = writeMethods.includes(targetFuncName);
		if (!(targetFuncName in (useIndex ? IDBIndex : IDBObjectStore).prototype) || !(isWrite || readMethods.includes(targetFuncName))) return;
		const method = async function(storeName, ...args) {
			const tx = this.transaction(storeName, isWrite ? "readwrite" : "readonly");
			let target = tx.store;
			if (useIndex) target = target.index(args.shift());
			return (await Promise.all([target[targetFuncName](...args), isWrite && tx.done]))[0];
		};
		return cachedMethods[prop] = method;
	}
	async function* iterate(...args) {
		let cursor = this;
		if (!(cursor instanceof IDBCursor)) cursor = await cursor.openCursor(...args);
		if (!cursor) return;
		cursor = cursor;
		const proxiedCursor = new Proxy(cursor, cursorIteratorTraps);
		ittrProxiedCursorToOriginalProxy.set(proxiedCursor, cursor);
		reverseTransformCache.set(proxiedCursor, unwrap(cursor));
		while (cursor) {
			yield proxiedCursor;
			cursor = await (advanceResults.get(proxiedCursor) || cursor.continue());
			advanceResults.delete(proxiedCursor);
		}
	}
	function isIteratorProp(target, prop) {
		return prop === Symbol.asyncIterator && instanceOfAny(target, [
			IDBIndex,
			IDBObjectStore,
			IDBCursor
		]) || prop === "iterate" && instanceOfAny(target, [IDBIndex, IDBObjectStore]);
	}
	var instanceOfAny;
	var idbProxyableTypes;
	var cursorAdvanceMethods;
	var transactionDoneMap;
	var transformCache;
	var reverseTransformCache;
	var idbProxyTraps;
	var unwrap;
	var readMethods;
	var writeMethods;
	var cachedMethods;
	var advanceMethodProps;
	var methodMap;
	var advanceResults;
	var ittrProxiedCursorToOriginalProxy;
	var cursorIteratorTraps;
	var init_build = __esmMin((() => {
		instanceOfAny = (object, constructors) => constructors.some((c) => object instanceof c);
		transactionDoneMap = new WeakMap();
		transformCache = new WeakMap();
		reverseTransformCache = new WeakMap();
		idbProxyTraps = {
			get(target, prop, receiver) {
				if (target instanceof IDBTransaction) {
					if (prop === "done") return transactionDoneMap.get(target);
					if (prop === "store") return receiver.objectStoreNames[1] ? void 0 : receiver.objectStore(receiver.objectStoreNames[0]);
				}
				return wrap(target[prop]);
			},
			set(target, prop, value) {
				target[prop] = value;
				return true;
			},
			has(target, prop) {
				if (target instanceof IDBTransaction && (prop === "done" || prop === "store")) return true;
				return prop in target;
			}
		};
		unwrap = (value) => reverseTransformCache.get(value);
		readMethods = [
			"get",
			"getKey",
			"getAll",
			"getAllKeys",
			"count"
		];
		writeMethods = [
			"put",
			"add",
			"delete",
			"clear"
		];
		cachedMethods = {};
		replaceTraps((oldTraps) => ({
			...oldTraps,
			get: (target, prop, receiver) => getMethod(target, prop) || oldTraps.get(target, prop, receiver),
			has: (target, prop) => !!getMethod(target, prop) || oldTraps.has(target, prop)
		}));
		advanceMethodProps = [
			"advance",
			"continue",
			"continuePrimaryKey"
		];
		methodMap = {};
		advanceResults = new WeakMap();
		ittrProxiedCursorToOriginalProxy = new WeakMap();
		cursorIteratorTraps = { get(target, prop) {
			if (!advanceMethodProps.includes(prop)) return target[prop];
			let cachedFunc = methodMap[prop];
			if (!cachedFunc) cachedFunc = methodMap[prop] = function(...args) {
				advanceResults.set(this, ittrProxiedCursorToOriginalProxy.get(this)[prop](...args));
			};
			return cachedFunc;
		} };
		replaceTraps((oldTraps) => ({
			...oldTraps,
			get(target, prop, receiver) {
				if (isIteratorProp(target, prop)) return iterate;
				return oldTraps.get(target, prop, receiver);
			},
			has(target, prop) {
				return isIteratorProp(target, prop) || oldTraps.has(target, prop);
			}
		}));
	}));
	function isInPDA() {
		return typeof window !== "undefined" && typeof window.PDA_httpGet === "function";
	}
	var init_pda = __esmMin((() => {}));
	function isDOMNode(val) {
		return typeof val === "object" && val !== null && "nodeType" in val && typeof val.nodeType === "number" && "nodeName" in val && typeof val.nodeName === "string";
	}
	function formatDOMNode(node) {
		if (node.nodeType === 1) return `<${node.tagName.toLowerCase()}${node.id ? `#${node.id}` : ""}${node.className && typeof node.className === "string" && node.className.trim() ? `.${node.className.trim().split(WHITESPACE_REGEX).join(".")}` : ""}>`;
		return `[Node: ${node.nodeName}]`;
	}
	var LogLevel;
	var Logger;
	var WHITESPACE_REGEX;
	var logger_default;
	var init_logger = __esmMin((() => {
		init_pda();
		LogLevel = function(LogLevel) {
			LogLevel[LogLevel["DEBUG"] = 0] = "DEBUG";
			LogLevel[LogLevel["INFO"] = 1] = "INFO";
			LogLevel[LogLevel["WARN"] = 2] = "WARN";
			LogLevel[LogLevel["ERROR"] = 3] = "ERROR";
			LogLevel[LogLevel["NONE"] = 4] = "NONE";
			return LogLevel;
		}({});
		Logger = class Logger {
			constructor(prefix = "", defaultLevel = 1, state = {}) {
				this.isPDA = false;
				this.colors = {
					debug: "#7f8c8d",
					info: "#3498db",
					warn: "#f39c12",
					error: "#e74c3c"
				};
				this.prefix = prefix;
				this.defaultLevel = defaultLevel;
				this.state = state;
				this.detectPDA();
			}
			detectPDA() {
				this.isPDA = isInPDA();
			}
			setLevel(level) {
				this.state.explicitLevel = level;
			}
			getLevel() {
				return this.state.explicitLevel !== void 0 ? this.state.explicitLevel : this.defaultLevel;
			}
			debug(...args) {
				if (this.getLevel() <= 0) {
					if (this.isPDA) console.log(`${this.formatPrefix("DEBUG")}`, ...this.formatArgs(args));
					else console.log(`%c${this.formatPrefix("DEBUG")}`, `color: ${this.colors.debug}; font-weight: bold`, ...args);
				}
			}
			info(...args) {
				if (this.getLevel() <= 1) {
					if (this.isPDA) console.info(`${this.formatPrefix("INFO")}`, ...this.formatArgs(args));
					else console.info(`%c${this.formatPrefix("INFO")}`, `color: ${this.colors.info}; font-weight: bold`, ...args);
				}
			}
			warn(...args) {
				if (this.getLevel() <= 2) {
					if (this.isPDA) console.warn(`${this.formatPrefix("WARN")}`, ...this.formatArgs(args));
					else console.warn(`%c${this.formatPrefix("WARN")}`, `color: ${this.colors.warn}; font-weight: bold`, ...args);
				}
			}
			error(...args) {
				if (this.getLevel() <= 3) {
					if (this.isPDA) console.error(`${this.formatPrefix("ERROR")}`, ...this.formatArgs(args));
					else console.error(`%c${this.formatPrefix("ERROR")}`, `color: ${this.colors.error}; font-weight: bold`, ...args);
				}
			}
			group(label, collapsed = false) {
				if (this.getLevel() < 4) {
					if (collapsed) console.groupCollapsed(this.formatPrefix(""), label);
					else console.group(this.formatPrefix(""), label);
				}
			}
			groupEnd() {
				if (this.getLevel() < 4) console.groupEnd();
			}
			child(subPrefix) {
				const childPrefix = this.prefix ? `${this.prefix}:${subPrefix}` : subPrefix;
				return new Logger(childPrefix, this.defaultLevel, this.state);
			}
			formatPrefix(level) {
				const prefix = this.prefix ? `[${this.prefix}]` : "";
				return level ? `${prefix} - [${level}]: ` : `${prefix}: `;
			}
			formatArgs(args) {
				return args.map((arg) => {
					if (isDOMNode(arg)) return formatDOMNode(arg);
					if (typeof arg === "object" && arg !== null) try {
						const seen = new WeakSet();
						return JSON.stringify(arg, (_key, val) => {
							if (typeof val === "object" && val !== null) {
								if (seen.has(val)) return "[Circular]";
								seen.add(val);
							}
							if (isDOMNode(val)) return formatDOMNode(val);
							if (val instanceof Error) return {
								message: val.message,
								stack: val.stack,
								name: val.name
							};
							return val;
						}, 2);
					} catch {
						return String(arg);
					}
					return arg;
				});
			}
		};
		WHITESPACE_REGEX = /\s+/;
		logger_default = new Logger("FFSV2", 0);
	}));
	var log$28;
	var schedule_timeout;
	var IDLE_CLOSE_MS;
	var is_named;
	var IdbDatabase;
	var init_idb = __esmMin((() => {
		init_build();
		init_logger();
		log$28 = logger_default.child("storage");
		schedule_timeout = (fn, delay) => {
			const timer = setTimeout(fn, delay);
			return () => clearTimeout(timer);
		};
		IDLE_CLOSE_MS = 1e3;
		is_named = (err, name) => typeof err === "object" && err !== null && err.name === name;
		IdbDatabase = class {
			constructor(name, options) {
				this.db = null;
				this.active_operations = 0;
				this.cancel_close = null;
				this.open_promise = null;
				this.channel = null;
				this.state = "CLOSED";
				this.deletion_promise = null;
				this.resolve_deletion = null;
				this.listen = () => {
					if (typeof BroadcastChannel === "undefined" || this.channel) return;
					this.channel = new BroadcastChannel(`ffcache-channel-${this.name}`);
					this.channel.onmessage = (event) => {
						this.handle_broadcast(event.data);
					};
					if (typeof this.channel.unref === "function") this.channel.unref();
				};
				this.blocking = (currentVersion, blockedVersion, event) => {
					log$28.debug(`Can't open ${blockedVersion} because ${currentVersion} is open. Closing.`);
					this.close();
					if (event?.target && typeof event.target.close === "function") event.target.close();
				};
				this.open_versioned = () => {
					const migrations = this.migrations;
					const version = this.version;
					return openDB(this.name, version, {
						upgrade(db, oldVersion, newVersion, transaction) {
							log$28.info("Need to upgrade from", oldVersion, "to", newVersion);
							for (let i = (oldVersion ?? 0) + 1; i <= version; i++) {
								log$28.debug(`Migration: ${i}`);
								const m = migrations.get(i);
								if (m) m(db, transaction);
								else log$28.debug(`Migration not found: ${i}`);
								log$28.debug(`Migration complete: ${i}`);
							}
						},
						blocking: this.blocking
					});
				};
				this.open_existing = () => openDB(this.name, void 0, {
					upgrade(_db, _oldVersion, _newVersion, transaction) {
						transaction.done.catch(() => {});
						transaction.abort();
					},
					blocking: this.blocking
				});
				this.open_db = async () => {
					for (let attempt = 0;; attempt++) {
						try {
							return await this.open_versioned();
						} catch (err) {
							if (!is_named(err, "VersionError")) throw err;
							log$28.info(`${this.name} is newer than version ${this.version}. Opening it at its own version.`);
						}
						try {
							return await this.open_existing();
						} catch (err) {
							if (!is_named(err, "AbortError") || attempt > 0) throw err;
							log$28.debug(`${this.name} went away before the second open. Retrying.`);
						}
					}
				};
				this.open = async () => {
					if (this.db) return this.db;
					if (this.open_promise !== null) return this.open_promise;
					this.listen();
					this.open_promise = (async () => {
						try {
							const db = await this.open_db();
							this.db = db;
							this.state = "OPEN";
							return db;
						} catch (err) {
							log$28.error(`Could not open ${this.name}:`, err);
							throw err;
						} finally {
							this.open_promise = null;
						}
					})();
					return this.open_promise;
				};
				this.close = () => {
					if (this.db) {
						this.db.close();
						this.db = null;
					}
					this.state = "CLOSED";
				};
				this.start_op = async () => {
					if (this.state === "DELETING_LOCAL" || this.state === "DELETING_REMOTE") await this.wait_for_deletion_complete();
					this.active_operations++;
					if (this.cancel_close) {
						this.cancel_close();
						this.cancel_close = null;
					}
					try {
						return await this.open();
					} catch (err) {
						this.end_op();
						throw err;
					}
				};
				this.end_op = () => {
					this.active_operations = Math.max(0, this.active_operations - 1);
					if (this.active_operations === 0) {
						if (this.cancel_close) this.cancel_close();
						this.cancel_close = this.schedule(() => {
							this.close();
							this.cancel_close = null;
						}, IDLE_CLOSE_MS);
					}
				};
				this.delete_db = async () => {
					if (this.cancel_close) {
						this.cancel_close();
						this.cancel_close = null;
					}
					this.state = "DELETING_LOCAL";
					this.channel?.postMessage({ type: "deleting" });
					await this.wait_for_active_ops();
					this.close();
					try {
						await deleteDB(this.name, { blocked: () => {
							log$28.debug("deleteDB blocked callback called!");
						} });
						log$28.info(`Successfully deleted ${this.name} IndexedDB.`);
					} finally {
						this.channel?.postMessage({ type: "deleted" });
						this.state = "CLOSED";
						if (this.resolve_deletion) {
							this.resolve_deletion();
							this.resolve_deletion = null;
							this.deletion_promise = null;
						}
						if (this.channel) {
							this.channel.close();
							this.channel = null;
						}
					}
				};
				this.handle_broadcast = (data) => {
					if (data && typeof data === "object") {
						if (data.type === "deleting") {
							this.state = "DELETING_REMOTE";
							if (!this.deletion_promise) this.deletion_promise = new Promise((resolve) => {
								this.resolve_deletion = resolve;
							});
							this.close();
						} else if (data.type === "deleted") {
							this.state = "CLOSED";
							if (this.resolve_deletion) {
								this.resolve_deletion();
								this.resolve_deletion = null;
								this.deletion_promise = null;
							}
						}
					}
				};
				this.wait_for_deletion_complete = async () => {
					while (this.state === "DELETING_LOCAL" || this.state === "DELETING_REMOTE") if (this.deletion_promise !== null) await this.deletion_promise;
					else await new Promise((resolve) => setTimeout(resolve, 10));
				};
				this.wait_for_active_ops = async () => {
					if (this.open_promise !== null) try {
						await this.open_promise;
					} catch {}
					while (this.active_operations > 0) await new Promise((resolve) => setTimeout(resolve, 10));
				};
				this.name = name;
				this.version = options.version;
				this.migrations = options.migrations;
				this.schedule = options.schedule ?? schedule_timeout;
				this.listen();
			}
		};
	}));
	function v2_get(key) {
		return localStorage.getItem(V2_PREFIX + key);
	}
	function v3_has(key) {
		return localStorage.getItem(V3_PREFIX + key) !== null;
	}
	function v3_set(key, value) {
		localStorage.setItem(V3_PREFIX + key, JSON.stringify({
			value,
			expiration: null
		}));
	}
	function migrate_bool(old_key, new_key) {
		if (v3_has(new_key)) return;
		const v = v2_get(old_key);
		if (v !== null) v3_set(new_key, v === "true");
	}
	function migrate_string(old_key, new_key, valid) {
		if (v3_has(new_key)) return;
		const v = v2_get(old_key);
		if (v !== null && valid.includes(v)) v3_set(new_key, v);
	}
	function migrate_float(old_key, new_key) {
		if (v3_has(new_key)) return;
		const v = v2_get(old_key);
		if (v !== null) {
			const n = Number.parseFloat(v);
			if (Number.isFinite(n)) v3_set(new_key, n);
		}
	}
	function run_migration() {
		if (!v3_has("key")) {
			const old_key = localStorage.getItem("limited_key");
			if (old_key) v3_set("key", old_key);
		}
		migrate_bool("debug-logs", "debug_logs");
		migrate_bool("ff-history-enabled", "ff_history_enabled");
		migrate_bool("chain-button-enabled", "chain_button_enabled");
		migrate_string("factions-col-display", "factions_col_display", [
			"fair_fight",
			"battle_stats",
			"none"
		]);
		migrate_string("chain-link-type", "chain_link_type", ["attack", "profile"]);
		migrate_string("chain-tab-type", "chain_tab_type", ["newtab", "sametab"]);
		migrate_float("chain-ff-target", "chain_ff_target");
		if (!v3_has("low_ff_range") && !v3_has("high_ff_range") && !v3_has("max_ff_range")) {
			const raw = localStorage.getItem("ffscouterv2-ranges");
			if (raw) try {
				const { low, high, max } = JSON.parse(raw);
				if (typeof low === "number") v3_set("low_ff_range", low);
				if (typeof high === "number") v3_set("high_ff_range", high);
				if (typeof max === "number") v3_set("max_ff_range", max);
			} catch {}
		}
		if (!v3_has("faction_filter_state")) {
			const sort_order = v2_get((v2_get("factions-col-display") ?? "battle_stats") === "fair_fight" ? "factions-ff-sort-order" : "factions-est-sort-order");
			if (sort_order === "asc" || sort_order === "desc") v3_set("faction_filter_state", { sortBy: sort_order === "asc" ? "ff-asc" : "ff-desc" });
		}
	}
	function clear_v2_data() {
		localStorage.removeItem("limited_key");
		const to_delete = Object.keys(localStorage).filter((k) => k.startsWith(V2_PREFIX));
		for (const key of to_delete) localStorage.removeItem(key);
		try {
			indexedDB.deleteDatabase(V2_IDB_NAME);
		} catch {}
	}
	var V2_PREFIX;
	var V3_PREFIX;
	var V2_IDB_NAME;
	var init_migrate = __esmMin((() => {
		V2_PREFIX = "ffscouterv2-";
		V3_PREFIX = "ffsv3-config";
		V2_IDB_NAME = "ffscouter-cache";
	}));
	function is_cached_targets(v) {
		return is_object$1(v) && Array.isArray(v.targets) && v.targets.every((t) => is_object$1(t)) && is_finite_number(v.expiry) && (v.last_updated === void 0 || is_finite_number(v.last_updated)) && is_object$1(v.filters);
	}
	function read_setting(stored, key) {
		const entry = spec_of(key);
		if (stored.has(key)) {
			const value = stored.get(key);
			if (entry.valid(value)) return value;
		}
		if (entry.fallback_from !== void 0) return read_setting(stored, entry.fallback_from);
		return entry.default;
	}
	function read_legacy_settings(prefix) {
		const found = new Map();
		for (const key of SETTING_KEYS) {
			let raw;
			try {
				raw = localStorage.getItem(prefix + key);
			} catch {
				return found;
			}
			if (raw === null) continue;
			let item;
			try {
				item = JSON.parse(raw);
			} catch {
				continue;
			}
			if (!is_object$1(item)) continue;
			if (item.value === void 0) continue;
			if (is_finite_number(item.expiration) && Date.now() > item.expiration) continue;
			found.set(key, item.value);
		}
		return found;
	}
	function fire_updated() {
		if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(UPDATED_EVENT));
	}
	var log$27;
	var ChainLinkType;
	var ChainTabType;
	var WarQuickAttackAction;
	var FactionsColDisplay;
	var MiniProfileDisplay;
	var GaugeMarkerType;
	var GaugeMarkerJustify;
	var ColorScheme;
	var CONFIG_DEFAULTS;
	var is_finite_number;
	var is_boolean;
	var is_string;
	var is_string_array;
	var is_nullable_number;
	var is_object$1;
	var CONFIG;
	var spec;
	var enum_spec;
	var is_any;
	var D;
	var SCHEMA;
	var SETTING_KEYS;
	var spec_of;
	var SETTINGS_STORE;
	var MIGRATIONS_STORE;
	var MIGRATIONS$1;
	var DB_VERSION$1;
	var LOCALSTORAGE_MIGRATION;
	var UPDATED_EVENT;
	var same_value;
	var FFConfig;
	var ffconfig;
	var init_ffconfig = __esmMin((() => {
		init_idb();
		init_logger();
		init_migrate();
		log$27 = logger_default.child("config");
		ChainLinkType = function(ChainLinkType) {
			ChainLinkType["ATTACK"] = "attack";
			ChainLinkType["PROFILE"] = "profile";
			return ChainLinkType;
		}({});
		ChainTabType = function(ChainTabType) {
			ChainTabType["NEWTAB"] = "newtab";
			ChainTabType["SAMETAB"] = "sametab";
			return ChainTabType;
		}({});
		WarQuickAttackAction = function(WarQuickAttackAction) {
			WarQuickAttackAction["NEW_TAB"] = "new_tab";
			WarQuickAttackAction["CURRENT"] = "current";
			return WarQuickAttackAction;
		}({});
		FactionsColDisplay = function(FactionsColDisplay) {
			FactionsColDisplay["FAIR_FIGHT"] = "fair_fight";
			FactionsColDisplay["BATTLE_STATS"] = "battle_stats";
			FactionsColDisplay["NONE"] = "none";
			return FactionsColDisplay;
		}({});
		MiniProfileDisplay = function(MiniProfileDisplay) {
			MiniProfileDisplay["FAIR_FIGHT"] = "fair_fight";
			MiniProfileDisplay["BATTLE_STATS"] = "battle_stats";
			return MiniProfileDisplay;
		}({});
		GaugeMarkerType = function(GaugeMarkerType) {
			GaugeMarkerType["ARROW"] = "arrow";
			GaugeMarkerType["BUBBLE_FF"] = "bubble_ff";
			GaugeMarkerType["BUBBLE_ESTIMATE"] = "bubble_estimate";
			return GaugeMarkerType;
		}({});
		GaugeMarkerJustify = function(GaugeMarkerJustify) {
			GaugeMarkerJustify["GAUGE"] = "gauge";
			GaugeMarkerJustify["LEFT"] = "left";
			GaugeMarkerJustify["RIGHT"] = "right";
			return GaugeMarkerJustify;
		}({});
		ColorScheme = function(ColorScheme) {
			ColorScheme["CLASSIC"] = "classic";
			ColorScheme["COOL_DIVERGING"] = "cool_diverging";
			ColorScheme["NEON"] = "neon";
			ColorScheme["COLORBLIND_SAFE"] = "colorblind_safe";
			ColorScheme["GRAYSCALE"] = "grayscale";
			ColorScheme["GREEN_YELLOW_RED"] = "green_yellow_red";
			ColorScheme["BLUE_YELLOW_RED"] = "blue_yellow_red";
			ColorScheme["PLASMA"] = "plasma";
			ColorScheme["CUSTOM"] = "custom";
			return ColorScheme;
		}({});
		CONFIG_DEFAULTS = {
			low_ff_range: 2,
			high_ff_range: 4,
			max_ff_range: 8,
			chain_button_enabled: true,
			chain_link_type: "attack",
			chain_tab_type: "newtab",
			chain_ff_target: 2.5,
			ff_history_enabled: true,
			factions_col_display: "battle_stats",
			war_col_display: "battle_stats",
			mini_profile_display: "fair_fight",
			debug_logs: false,
			analytics_enabled: false,
			chain_min_level: null,
			chain_max_level: null,
			chain_inactive: true,
			chain_min_ff: null,
			chain_max_ff: 2.5,
			chain_factionless: false,
			gauge_marker_type: "arrow",
			gauge_marker_scale: 100,
			gauge_marker_border_width: 1,
			gauge_marker_justify: "gauge",
			war_quick_attack_action: "new_tab",
			network_interception_enabled: false,
			status_attack_links_enabled: true,
			debug_disable_pda_http: false,
			debug_force_react_fallback: false,
			color_scheme: "classic",
			custom_colors: null,
			settings_panel_own_profile_only: false,
			faction_filter_enabled: true,
			war_filter_enabled: true,
			stat_distribution_badge_enabled: true,
			bounty_board_enabled: true,
			od_insurance_enabled: true,
			bounty_attack_action: "new_tab"
		};
		is_finite_number = (v) => typeof v === "number" && Number.isFinite(v);
		is_boolean = (v) => typeof v === "boolean";
		is_string = (v) => typeof v === "string";
		is_string_array = (v) => Array.isArray(v) && v.every(is_string);
		is_nullable_number = (v) => v === null || is_finite_number(v);
		is_object$1 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
		CONFIG = function(CONFIG) {
			CONFIG["KEY"] = "key";
			CONFIG["LOW_FF_RANGE"] = "low_ff_range";
			CONFIG["HIGH_FF_RANGE"] = "high_ff_range";
			CONFIG["MAX_FF_RANGE"] = "max_ff_range";
			CONFIG["CHAIN_BUTTON_ENABLED"] = "chain_button_enabled";
			CONFIG["CHAIN_LINK_TYPE"] = "chain_link_type";
			CONFIG["CHAIN_TAB_TYPE"] = "chain_tab_type";
			CONFIG["CHAIN_FF_TARGET"] = "chain_ff_target";
			CONFIG["FF_HISTORY_ENABLED"] = "ff_history_enabled";
			CONFIG["FACTIONS_COL_DISPLAY"] = "factions_col_display";
			CONFIG["WAR_COL_DISPLAY"] = "war_col_display";
			CONFIG["MINI_PROFILE_DISPLAY"] = "mini_profile_display";
			CONFIG["DEBUG_LOGS"] = "debug_logs";
			CONFIG["ANALYTICS_ENABLED"] = "analytics_enabled";
			CONFIG["FACTION_FILTER_STATE"] = "faction_filter_state";
			CONFIG["FACTION_FILTER_COLLAPSED"] = "faction_filter_collapsed";
			CONFIG["WAR_FILTER_STATE"] = "war_filter_state";
			CONFIG["WAR_FILTER_COLLAPSED"] = "war_filter_collapsed";
			CONFIG["CHAIN_MIN_LEVEL"] = "chain_min_level";
			CONFIG["CHAIN_MAX_LEVEL"] = "chain_max_level";
			CONFIG["CHAIN_INACTIVE"] = "chain_inactive";
			CONFIG["CHAIN_MIN_FF"] = "chain_min_ff";
			CONFIG["CHAIN_MAX_FF"] = "chain_max_ff";
			CONFIG["CHAIN_FACTIONLESS"] = "chain_factionless";
			CONFIG["CHAIN_TARGETS"] = "chain_targets";
			CONFIG["CHAIN_TARGET_INDEX"] = "chain_target_index";
			CONFIG["GAUGE_MARKER_TYPE"] = "gauge_marker_type";
			CONFIG["GAUGE_MARKER_SCALE"] = "gauge_marker_scale";
			CONFIG["GAUGE_MARKER_BORDER_WIDTH"] = "gauge_marker_border_width";
			CONFIG["GAUGE_MARKER_JUSTIFY"] = "gauge_marker_justify";
			CONFIG["WAR_QUICK_ATTACK_ACTION"] = "war_quick_attack_action";
			CONFIG["NETWORK_INTERCEPTION_ENABLED"] = "network_interception_enabled";
			CONFIG["STATUS_ATTACK_LINKS_ENABLED"] = "status_attack_links_enabled";
			CONFIG["DEBUG_DISABLE_PDA_HTTP"] = "debug_disable_pda_http";
			CONFIG["DEBUG_FORCE_REACT_FALLBACK"] = "debug_force_react_fallback";
			CONFIG["COLOR_SCHEME"] = "color_scheme";
			CONFIG["CUSTOM_COLORS"] = "custom_colors";
			CONFIG["SETTINGS_PANEL_OWN_PROFILE_ONLY"] = "settings_panel_own_profile_only";
			CONFIG["FACTION_FILTER_ENABLED"] = "faction_filter_enabled";
			CONFIG["WAR_FILTER_ENABLED"] = "war_filter_enabled";
			CONFIG["STAT_DISTRIBUTION_BADGE_ENABLED"] = "stat_distribution_badge_enabled";
			CONFIG["BOUNTY_BOARD_ENABLED"] = "bounty_board_enabled";
			CONFIG["OD_INSURANCE_ENABLED"] = "od_insurance_enabled";
			CONFIG["BOUNTY_ATTACK_ACTION"] = "bounty_attack_action";
			return CONFIG;
		}({});
		spec = (default_value, valid, fallback_from) => ({
			default: default_value,
			valid,
			fallback_from
		});
		enum_spec = (members, default_value) => spec(default_value, (v) => Object.values(members).includes(v));
		is_any = (_v) => true;
		D = CONFIG_DEFAULTS;
		SCHEMA = {
			["key"]: spec("", is_string),
			["low_ff_range"]: spec(D.low_ff_range, is_finite_number),
			["high_ff_range"]: spec(D.high_ff_range, is_finite_number),
			["max_ff_range"]: spec(D.max_ff_range, is_finite_number),
			["chain_button_enabled"]: spec(D.chain_button_enabled, is_boolean),
			["chain_link_type"]: enum_spec(ChainLinkType, D.chain_link_type),
			["chain_tab_type"]: enum_spec(ChainTabType, D.chain_tab_type),
			["chain_ff_target"]: spec(D.chain_ff_target, is_finite_number),
			["ff_history_enabled"]: spec(D.ff_history_enabled, is_boolean),
			["factions_col_display"]: enum_spec(FactionsColDisplay, D.factions_col_display),
			["war_col_display"]: enum_spec(FactionsColDisplay, D.war_col_display),
			["mini_profile_display"]: enum_spec(MiniProfileDisplay, D.mini_profile_display),
			["debug_logs"]: spec(D.debug_logs, is_boolean),
			["analytics_enabled"]: spec(D.analytics_enabled, is_boolean),
			["faction_filter_state"]: spec(null, is_any),
			["faction_filter_collapsed"]: spec(false, is_boolean),
			["war_filter_state"]: spec(null, is_any),
			["war_filter_collapsed"]: spec(false, is_boolean),
			["chain_min_level"]: spec(D.chain_min_level, is_nullable_number),
			["chain_max_level"]: spec(D.chain_max_level, is_nullable_number),
			["chain_inactive"]: spec(D.chain_inactive, is_boolean),
			["chain_min_ff"]: spec(D.chain_min_ff, is_nullable_number),
			["chain_max_ff"]: spec(D.chain_max_ff, is_finite_number, "chain_ff_target"),
			["chain_factionless"]: spec(D.chain_factionless, is_boolean),
			["chain_targets"]: spec(null, (v) => v === null || is_cached_targets(v)),
			["chain_target_index"]: spec(0, is_finite_number),
			["gauge_marker_type"]: enum_spec(GaugeMarkerType, D.gauge_marker_type),
			["gauge_marker_scale"]: spec(D.gauge_marker_scale, is_finite_number),
			["gauge_marker_border_width"]: spec(D.gauge_marker_border_width, is_finite_number),
			["gauge_marker_justify"]: enum_spec(GaugeMarkerJustify, D.gauge_marker_justify),
			["war_quick_attack_action"]: enum_spec(WarQuickAttackAction, D.war_quick_attack_action),
			["network_interception_enabled"]: spec(D.network_interception_enabled, is_boolean),
			["status_attack_links_enabled"]: spec(D.status_attack_links_enabled, is_boolean),
			["debug_disable_pda_http"]: spec(D.debug_disable_pda_http, is_boolean),
			["debug_force_react_fallback"]: spec(D.debug_force_react_fallback, is_boolean),
			["color_scheme"]: enum_spec(ColorScheme, D.color_scheme),
			["custom_colors"]: spec(D.custom_colors, (v) => v === null || is_string_array(v)),
			["settings_panel_own_profile_only"]: spec(D.settings_panel_own_profile_only, is_boolean),
			["faction_filter_enabled"]: spec(D.faction_filter_enabled, is_boolean),
			["war_filter_enabled"]: spec(D.war_filter_enabled, is_boolean),
			["stat_distribution_badge_enabled"]: spec(D.stat_distribution_badge_enabled, is_boolean),
			["bounty_board_enabled"]: spec(D.bounty_board_enabled, is_boolean),
			["od_insurance_enabled"]: spec(D.od_insurance_enabled, is_boolean),
			["bounty_attack_action"]: enum_spec(WarQuickAttackAction, D.bounty_attack_action)
		};
		SETTING_KEYS = Object.values(CONFIG);
		spec_of = (key) => SCHEMA[key];
		SETTINGS_STORE = "settings";
		MIGRATIONS_STORE = "migrations";
		MIGRATIONS$1 = new Map([[1, (db) => {
			db.createObjectStore(SETTINGS_STORE, { keyPath: "key" });
			db.createObjectStore(MIGRATIONS_STORE, { keyPath: "id" });
		}]]);
		DB_VERSION$1 = 1;
		LOCALSTORAGE_MIGRATION = "localstorage-settings";
		UPDATED_EVENT = "ff-config-updated";
		same_value = (a, b) => Object.is(a, b) || JSON.stringify(a) === JSON.stringify(b);
		FFConfig = class {
			constructor(db_name = "ffscouter-config", options = {}) {
				this.channel = null;
				this.values = new Map();
				this.committed = new Map();
				this.loaded = false;
				this.load_promise = null;
				this.warned_early_read = false;
				this.change_count = 0;
				this.changed_at = new Map();
				this.load = () => {
					this.load_promise ??= (async () => {
						const started = this.change_count;
						const stored = await this.fetch(true);
						if (stored === null) log$27.error("Settings did not load. This tab uses the defaults.");
						else this.apply_fetched(stored, started);
						this.loaded = true;
						this.apply_log_level();
					})();
					return this.load_promise;
				};
				this.reload = async () => {
					if (!this.loaded) return;
					const started = this.change_count;
					const stored = await this.fetch(false);
					if (stored === null) return;
					const before = this.values;
					this.apply_fetched(stored, started);
					if (SETTING_KEYS.some((key) => before.has(key) !== this.values.has(key) || !same_value(before.get(key), this.values.get(key)))) {
						this.apply_log_level();
						fire_updated();
					}
				};
				this.get = async (key) => {
					await this.load();
					return read_setting(this.values, key);
				};
				this.get_many = async (keys) => {
					await this.load();
					const out = {};
					for (const key of keys) out[key] = read_setting(this.values, key);
					return out;
				};
				this.get_all = async () => this.get_many(SETTING_KEYS);
				this.update = async (patch) => {
					const changes = [];
					for (const [key, value] of Object.entries(patch)) if (value !== void 0) changes.push({
						key,
						value
					});
					if (changes.length === 0) return;
					await this.write(changes, true);
					fire_updated();
				};
				this.reset = async (keys) => {
					const targets = keys ?? SETTING_KEYS.filter((key) => key !== "key");
					if (targets.length === 0) return;
					await this.write(targets.map((key) => ({ key })), true);
					fire_updated();
				};
				this.write = (changes, notify) => {
					const mine = new Map();
					for (const change of changes) {
						this.set_local(change);
						mine.set(change.key, this.change_count);
					}
					this.apply_log_level(changes);
					return this.commit(changes).then(() => {
						this.set_committed(changes);
						this.channel?.postMessage({
							type: "settings",
							changes,
							notify
						});
					}, (err) => {
						const reverted = [];
						for (const { key } of changes) {
							if (this.changed_at.get(key) !== mine.get(key)) continue;
							const change = this.committed.has(key) ? {
								key,
								value: this.committed.get(key)
							} : { key };
							this.set_local(change);
							reverted.push(change);
						}
						this.apply_log_level(reverted);
						fire_updated();
						throw err;
					});
				};
				this.commit = async (changes) => {
					const db = await this.idb.start_op();
					try {
						const tx = db.transaction(SETTINGS_STORE, "readwrite");
						try {
							for (const change of changes) ("value" in change ? tx.store.put({
								key: change.key,
								value: change.value
							}) : tx.store.delete(change.key)).catch(() => {});
						} catch (err) {
							tx.done.catch(() => {});
							tx.abort();
							throw err;
						}
						await tx.done;
					} finally {
						this.idb.end_op();
					}
				};
				this.receive = (data) => {
					if (!is_object$1(data)) return;
					if (data.type !== "settings" || !Array.isArray(data.changes)) return;
					const changes = data.changes.filter((c) => is_object$1(c) && typeof c.key === "string");
					for (const change of changes) this.set_local(change);
					this.set_committed(changes);
					this.apply_log_level(changes);
					if (data.notify !== false) fire_updated();
				};
				this.fetch = async (migrate) => {
					let db;
					try {
						db = await this.idb.start_op();
					} catch {
						return null;
					}
					try {
						let records;
						if (migrate) {
							const tx = db.transaction([SETTINGS_STORE, MIGRATIONS_STORE], "readwrite");
							if (await tx.objectStore(MIGRATIONS_STORE).get("localstorage-settings") === void 0) {
								const settings = tx.objectStore(SETTINGS_STORE);
								const present = new Set(await settings.getAllKeys());
								for (const [key, value] of this.legacy_settings()) if (!present.has(key)) settings.put({
									key,
									value
								}).catch(() => {});
								tx.objectStore(MIGRATIONS_STORE).put({
									id: LOCALSTORAGE_MIGRATION,
									at: Date.now()
								}).catch(() => {});
								log$27.info("Copied the Settings from localStorage.");
							}
							records = await tx.objectStore(SETTINGS_STORE).getAll();
							await tx.done;
						} else records = await db.getAll(SETTINGS_STORE);
						return new Map(records.map((r) => [r.key, r.value]));
					} catch (err) {
						log$27.error("Could not read the Settings:", err);
						return null;
					} finally {
						this.idb.end_op();
					}
				};
				this.legacy_prefix = options.legacy_prefix ?? "ffsv3-config";
				this.idb = new IdbDatabase(db_name, {
					version: DB_VERSION$1,
					migrations: MIGRATIONS$1,
					schedule: options.schedule
				});
				if (typeof BroadcastChannel !== "undefined") {
					this.channel = new BroadcastChannel(`ffconfig-channel-${db_name}`);
					this.channel.onmessage = (event) => this.receive(event.data);
					if (typeof this.channel.unref === "function") this.channel.unref();
				}
				if (typeof document !== "undefined") document.addEventListener("visibilitychange", () => {
					if (document.visibilityState === "visible") this.reload();
				});
			}
			read(key) {
				if (!this.loaded && !this.warned_early_read && !this.values.has(key)) {
					this.warned_early_read = true;
					log$27.warn(`Setting ${key} was read before the Settings loaded.`);
				}
				return read_setting(this.values, key);
			}
			write_sync(patch) {
				const changes = Object.entries(patch).map(([key, value]) => ({
					key,
					value
				}));
				this.write(changes, false).catch((err) => {
					log$27.error("A Setting was not saved:", err);
				});
			}
			set_local(change) {
				if ("value" in change) this.values.set(change.key, change.value);
				else this.values.delete(change.key);
				this.change_count++;
				this.changed_at.set(change.key, this.change_count);
			}
			legacy_settings() {
				try {
					run_migration();
				} catch (err) {
					log$27.error("The v2 Settings migration failed:", err);
				}
				return read_legacy_settings(this.legacy_prefix);
			}
			set_committed(changes) {
				for (const change of changes) if ("value" in change) this.committed.set(change.key, change.value);
				else this.committed.delete(change.key);
			}
			apply_fetched(stored, started) {
				this.committed = new Map(stored);
				for (const [key, at] of this.changed_at) {
					if (at <= started) continue;
					if (this.values.has(key)) stored.set(key, this.values.get(key));
					else stored.delete(key);
				}
				this.values = stored;
			}
			apply_log_level(changes) {
				if (changes?.every((c) => c.key !== "debug_logs")) return;
				logger_default.setLevel(read_setting(this.values, "debug_logs") ? LogLevel.DEBUG : LogLevel.INFO);
			}
			get key() {
				return this.read("key");
			}
			set key(value) {
				this.write_sync({ key: value });
			}
			get low_ff_range() {
				return this.read("low_ff_range");
			}
			set low_ff_range(value) {
				this.write_sync({ low_ff_range: value });
			}
			get high_ff_range() {
				return this.read("high_ff_range");
			}
			set high_ff_range(value) {
				this.write_sync({ high_ff_range: value });
			}
			get max_ff_range() {
				return this.read("max_ff_range");
			}
			set max_ff_range(value) {
				this.write_sync({ max_ff_range: value });
			}
			get chain_button_enabled() {
				return this.read("chain_button_enabled");
			}
			set chain_button_enabled(value) {
				this.write_sync({ chain_button_enabled: value });
			}
			get chain_link_type() {
				return this.read("chain_link_type");
			}
			set chain_link_type(value) {
				this.write_sync({ chain_link_type: value });
			}
			get chain_tab_type() {
				return this.read("chain_tab_type");
			}
			set chain_tab_type(value) {
				this.write_sync({ chain_tab_type: value });
			}
			get chain_ff_target() {
				return this.read("chain_ff_target");
			}
			set chain_ff_target(value) {
				this.write_sync({ chain_ff_target: value });
			}
			get ff_history_enabled() {
				return this.read("ff_history_enabled");
			}
			set ff_history_enabled(value) {
				this.write_sync({ ff_history_enabled: value });
			}
			get factions_col_display() {
				return this.read("factions_col_display");
			}
			set factions_col_display(value) {
				this.write_sync({ factions_col_display: value });
			}
			get war_col_display() {
				return this.read("war_col_display");
			}
			set war_col_display(value) {
				this.write_sync({ war_col_display: value });
			}
			get mini_profile_display() {
				return this.read("mini_profile_display");
			}
			set mini_profile_display(value) {
				this.write_sync({ mini_profile_display: value });
			}
			get debug_logs() {
				return this.read("debug_logs");
			}
			set debug_logs(value) {
				this.write_sync({ debug_logs: value });
			}
			get analytics_enabled() {
				return this.read("analytics_enabled");
			}
			set analytics_enabled(value) {
				this.write_sync({ analytics_enabled: value });
			}
			get faction_filter_state() {
				return this.read("faction_filter_state");
			}
			set faction_filter_state(value) {
				this.write_sync({ faction_filter_state: value });
			}
			get faction_filter_collapsed() {
				return this.read("faction_filter_collapsed");
			}
			set faction_filter_collapsed(value) {
				this.write_sync({ faction_filter_collapsed: value });
			}
			get war_filter_state() {
				return this.read("war_filter_state");
			}
			set war_filter_state(value) {
				this.write_sync({ war_filter_state: value });
			}
			get war_filter_collapsed() {
				return this.read("war_filter_collapsed");
			}
			set war_filter_collapsed(value) {
				this.write_sync({ war_filter_collapsed: value });
			}
			get chain_min_level() {
				return this.read("chain_min_level");
			}
			set chain_min_level(value) {
				this.write_sync({ chain_min_level: value });
			}
			get chain_max_level() {
				return this.read("chain_max_level");
			}
			set chain_max_level(value) {
				this.write_sync({ chain_max_level: value });
			}
			get chain_inactive() {
				return this.read("chain_inactive");
			}
			set chain_inactive(value) {
				this.write_sync({ chain_inactive: value });
			}
			get chain_min_ff() {
				return this.read("chain_min_ff");
			}
			set chain_min_ff(value) {
				this.write_sync({ chain_min_ff: value });
			}
			get chain_max_ff() {
				return this.read("chain_max_ff");
			}
			set chain_max_ff(value) {
				this.write_sync({
					chain_max_ff: value,
					chain_ff_target: value
				});
			}
			get chain_factionless() {
				return this.read("chain_factionless");
			}
			set chain_factionless(value) {
				this.write_sync({ chain_factionless: value });
			}
			get chain_targets() {
				return this.read("chain_targets");
			}
			set chain_targets(value) {
				this.write_sync({ chain_targets: value });
			}
			get chain_target_index() {
				return this.read("chain_target_index");
			}
			set chain_target_index(value) {
				this.write_sync({ chain_target_index: value });
			}
			get gauge_marker_type() {
				return this.read("gauge_marker_type");
			}
			set gauge_marker_type(value) {
				this.write_sync({ gauge_marker_type: value });
			}
			get gauge_marker_scale() {
				return this.read("gauge_marker_scale");
			}
			set gauge_marker_scale(value) {
				this.write_sync({ gauge_marker_scale: value });
			}
			get gauge_marker_border_width() {
				return this.read("gauge_marker_border_width");
			}
			set gauge_marker_border_width(value) {
				this.write_sync({ gauge_marker_border_width: value });
			}
			get gauge_marker_justify() {
				return this.read("gauge_marker_justify");
			}
			set gauge_marker_justify(value) {
				this.write_sync({ gauge_marker_justify: value });
			}
			get war_quick_attack_action() {
				return this.read("war_quick_attack_action");
			}
			set war_quick_attack_action(value) {
				this.write_sync({ war_quick_attack_action: value });
			}
			get network_interception_enabled() {
				return this.read("network_interception_enabled");
			}
			set network_interception_enabled(value) {
				this.write_sync({ network_interception_enabled: value });
			}
			get status_attack_links_enabled() {
				return this.read("status_attack_links_enabled");
			}
			set status_attack_links_enabled(value) {
				this.write_sync({ status_attack_links_enabled: value });
			}
			get debug_disable_pda_http() {
				return this.read("debug_disable_pda_http");
			}
			set debug_disable_pda_http(value) {
				this.write_sync({ debug_disable_pda_http: value });
			}
			get debug_force_react_fallback() {
				return this.read("debug_force_react_fallback");
			}
			set debug_force_react_fallback(value) {
				this.write_sync({ debug_force_react_fallback: value });
			}
			get color_scheme() {
				return this.read("color_scheme");
			}
			set color_scheme(value) {
				this.write_sync({ color_scheme: value });
			}
			get custom_colors() {
				return this.read("custom_colors");
			}
			set custom_colors(value) {
				this.write_sync({ custom_colors: value });
			}
			get settings_panel_own_profile_only() {
				return this.read("settings_panel_own_profile_only");
			}
			set settings_panel_own_profile_only(value) {
				this.write_sync({ settings_panel_own_profile_only: value });
			}
			get faction_filter_enabled() {
				return this.read("faction_filter_enabled");
			}
			set faction_filter_enabled(value) {
				this.write_sync({ faction_filter_enabled: value });
			}
			get war_filter_enabled() {
				return this.read("war_filter_enabled");
			}
			set war_filter_enabled(value) {
				this.write_sync({ war_filter_enabled: value });
			}
			get stat_distribution_badge_enabled() {
				return this.read("stat_distribution_badge_enabled");
			}
			set stat_distribution_badge_enabled(value) {
				this.write_sync({ stat_distribution_badge_enabled: value });
			}
			get bounty_board_enabled() {
				return this.read("bounty_board_enabled");
			}
			set bounty_board_enabled(value) {
				this.write_sync({ bounty_board_enabled: value });
			}
			get od_insurance_enabled() {
				return this.read("od_insurance_enabled");
			}
			set od_insurance_enabled(value) {
				this.write_sync({ od_insurance_enabled: value });
			}
			get bounty_attack_action() {
				return this.read("bounty_attack_action");
			}
			set bounty_attack_action(value) {
				this.write_sync({ bounty_attack_action: value });
			}
		};
		ffconfig = new FFConfig("ffscouter-config");
	}));
	init_ffconfig();
	var DAY = 86400;
	var OLD_ESTIMATE_INTERVAL = 14 * DAY;
	var AGE_PHRASE_PREFIX_REGEX = /^\((.*) old\)$/;
	var SUFFIX_NUMBER_REGEX = /^(\d{1,3}(?:,\d{3})+|\d*)(?:\.(\d+))?\s*([kmbt])?$/;
	var SUFFIX_EXPONENT = {
		k: 3,
		m: 6,
		b: 9,
		t: 12
	};
	var DURATION_REGEX = new RegExp(`^(?:\\d+(?:\\.\\d+)?\\s*(?:years?|yrs?|y|months?|mos?|mths?|weeks?|wks?|w|days?|d|hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)(?![a-z])\\s*)+$|^\\d+(?:\\.\\d+)?$`);
	function get_source_marker(source) {
		switch (source) {
			case "spies": return {
				icon: "spy",
				label: "Faction spy data"
			};
			case "premium": return {
				icon: "premium",
				label: "Premium data"
			};
			case "bss": return null;
			default: return null;
		}
	}
	var SOURCE_MARKER_VIEWBOX = "0 0 20 20";
	var SPY_ICON_LENS = {
		cx: 8,
		cy: 8,
		r: 5
	};
	var SPY_ICON_HANDLE = {
		x1: 12,
		y1: 12,
		x2: 18,
		y2: 18
	};
	var SPY_ICON_COLOR = "#4a90d9";
	var PREMIUM_ICON_PATH_D = "M10,1 L12.47,6.6 L18.56,7.22 L13.99,11.3 L15.29,17.28 L10,14.2 L4.71,17.28 L6.01,11.3 L1.44,7.22 L7.53,6.6 Z";
	var PREMIUM_ICON_COLOR = "#d4af37";
	var STAT_ICON_GEOMETRY = {
		strength: {
			d: "M721.018,226.5a1.506,1.506,0,1,0,1.506-1.5A1.5,1.5,0,0,0,721.018,226.5Zm-1.712,2.517a.838.838,0,0,1-.856-.989l.255-1.708a1.05,1.05,0,0,0-1.009-.743.618.618,0,0,0-.678.743l-.493,2.3a2.77,2.77,0,0,0,2.662,1.961h.827a.812.812,0,0,1,.831.985l-.36,2.48-1.689,4c-.168.531.194.962.808.962a1.111,1.111,0,0,0,.955-.643l1.761-3.685h.376l1.79,3.687a1.118,1.118,0,0,0,.959.641c.614,0,.975-.43.805-.961l-1.709-4.063-.342-2.413a.816.816,0,0,1,.834-.986h.828a2.77,2.77,0,0,0,2.663-1.961l-.495-2.288a.625.625,0,0,0-.685-.751,1.062,1.062,0,0,0-1.02.751l.257,1.7a.837.837,0,0,1-.855.989Z",
			transform: "translate(-603.53, -215)",
			viewBox: "112.5 9.5 13 15"
		},
		defense: {
			d: "M916.08,233l-.886,3-.743,2.126a.63.63,0,0,0,.661.874,1.432,1.432,0,0,0,1.275-.874L917.13,236l.525-1.75,1.739.75-.381,3.1a.8.8,0,0,0,.841.9,1.08,1.08,0,0,0,1.063-.9l.381-3.1-1.838-3a1.244,1.244,0,0,1,1.05-1.234h.935a1.878,1.878,0,0,0,1.953-2l-.1-2.364a.9.9,0,0,0-.9-.693.6.6,0,0,0-.629.688L922,229h-3.79a1.4,1.4,0,0,0-1.3.97Zm1.05-6.5A1.577,1.577,0,1,0,918.7,225,1.539,1.539,0,0,0,917.13,226.5Z",
			transform: "translate(-868.4, -215)",
			viewBox: "45.5 9.5 10 15"
		},
		speed: {
			d: "M1116,226.5a1.5,1.5,0,1,0,1.5-1.5A1.5,1.5,0,0,0,1116,226.5Zm4,6.188s1-.252,1-1.108-1-1-1-1-1.65.08-1.82-.143a8.8,8.8,0,0,0-2.18-1.716c-1.04-.571-1.85-1.119-2.7-.944-.86.159-2.54,2.14-3.15,2.7s.21,1.681,1.23.9a14.436,14.436,0,0,0,1.78-1.6s.53-.349.59-.175a5.245,5.245,0,0,1-.56,1.253,22.382,22.382,0,0,0-1.21,1.918c-.46.539-.83,1.506-1.05,1.57a20.377,20.377,0,0,1-2.55-.952.878.878,0,0,0-1.26.334,1,1,0,0,0,.45,1.332s3.6,1.522,4.09,1.427,1.64-2.109,1.95-2.109a3.4,3.4,0,0,1,1.54.792c.02.175,0,3.013,0,3.013s-.17.824.87.824.9-.824.9-.824.1-3.679.11-4.012-1.58-1.363-1.93-1.442c.39-.6,1.05-1.855,1.22-1.776.15.1.56,1.293,1.1,1.445C1117.92,232.531,1120,232.688,1120,232.688Z",
			transform: "translate(-1097, -215)",
			viewBox: "9.5 9.5 15 15"
		},
		dexterity: {
			d: "M1315.748,233.172c0-1.188-1.713-2.818-1.713-2.818a5.12,5.12,0,0,0-2.3-1.785s-3.164-1.488-4.167-3.227a.679.679,0,0,0-.9-.262.611.611,0,0,0-.345.9,8.947,8.947,0,0,0,2.695,3.021c-1.661,1.051-2.308,4.288-2.308,4.288l-.167.758-1.755,4c-.178.531.2.962.835.962a1.154,1.154,0,0,0,.992-.643l1.838-3.685h.386l1.859,3.687a1.184,1.184,0,0,0,1,.641c.637,0,1.013-.43.836-.961L1310.755,234l-.178-.712a1.9,1.9,0,0,1,1.191-2.42,5.613,5.613,0,0,1,2.423,2.977l.073.155h1.149A2.038,2.038,0,0,0,1315.748,233.172Zm-3.426-6.672a1.568,1.568,0,1,0,1.567-1.5A1.533,1.533,0,0,0,1312.322,226.5Z",
			transform: "translate(-1224.75, -215)",
			viewBox: "79.5 9.5 12 15"
		}
	};
	var STAT_ICON_LABELS = {
		strength: "Strength",
		speed: "Speed",
		defense: "Defense",
		dexterity: "Dexterity"
	};
	var CLOSE_SECOND_THRESHOLD = 10;
	function get_stat_distribution_badges(dist) {
		const ranked = Object.entries(dist.stats_percentage).filter((entry) => entry[1] !== void 0).sort((a, b) => b[1] - a[1]);
		const top = ranked[0];
		if (!top) return [];
		const second = ranked[1];
		if (second && top[1] - second[1] <= CLOSE_SECOND_THRESHOLD) return [{
			stat: top[0],
			percent: top[1],
			position: "left"
		}, {
			stat: second[0],
			percent: second[1],
			position: "right"
		}];
		return [{
			stat: top[0],
			percent: top[1],
			position: "right"
		}];
	}
	function staleness_suffix(d) {
		const age = Date.now() / 1e3 - extract_last_updated(d);
		let suffix = "";
		if (age > OLD_ESTIMATE_INTERVAL) suffix = "?";
		return suffix;
	}
	function format_ff_score(d) {
		return `${extract_ff(d).toFixed(2)}${staleness_suffix(d)}`;
	}
	function format_bs_estimate(d) {
		return `${extract_bs_estimate_human(d)}${staleness_suffix(d)}`;
	}
	function format_difficulty_text(d) {
		const ff = extract_ff(d);
		if (ff <= 1) return "Extremely easy";
		else if (ff <= 2) return "Easy";
		else if (ff <= 3.5) return "Moderately difficult";
		else if (ff <= 4.5) return "Difficult";
		else return "May be impossible";
	}
	function format_relative_time(timestamp_sec) {
		const age = Date.now() / 1e3 - timestamp_sec;
		if (age < DAY) return "";
		else if (age < 31 * DAY) {
			const days = Math.round(age / DAY);
			if (days === 1) return "(1 day old)";
			else return `(${days} days old)`;
		} else if (age < 365 * DAY) {
			const months = Math.round(age / (31 * DAY));
			if (months === 1) return "(1 month old)";
			else return `(${months} months old)`;
		} else {
			const years = Math.round(age / (365 * DAY));
			if (years === 1) return "(1 year old)";
			else return `(${years} years old)`;
		}
	}
	function format_age_phrase(timestamp_sec) {
		return format_relative_time(timestamp_sec).replace(AGE_PHRASE_PREFIX_REGEX, "$1");
	}
	function format_duration_human(totalSeconds, compact) {
		const clampedSeconds = Math.max(0, Math.floor(totalSeconds));
		const hours = Math.floor(clampedSeconds / 3600);
		const minutes = Math.floor(clampedSeconds % 3600 / 60);
		const seconds = clampedSeconds % 60;
		const parts = [];
		if (hours > 0) parts.push(`${hours}h`);
		if (hours > 0 || minutes > 0) parts.push(`${minutes}m`);
		parts.push(`${seconds}s`);
		if (compact) return parts.join("");
		return parts.join(" ");
	}
	function format_short_age(age_seconds) {
		const age = Math.max(0, Math.floor(age_seconds));
		if (age < 60) return `${age}s`;
		if (age < 3600) return `${Math.floor(age / 60)}m`;
		return `${Math.floor(age / 3600)}h`;
	}
	function get_ff_colour(d) {
		return get_ff_arrow_colour(d);
	}
	var FF_ARROW_VIEWBOX = "0 0 20 13";
	var FF_ARROW_PATH_D = "M 0,0 H 13 20 L 10,12 Z";
	var NO_DATA_COLOR = "#000000";
	var BUILTIN_PALETTES = {
		[ColorScheme.CLASSIC]: [
			"#1734e8",
			"#1788e8",
			"#17dbe8",
			"#17e8a1",
			"#17e84e",
			"#34e817",
			"#88e817",
			"#dbe817",
			"#e8a117",
			"#e84e17",
			"#e81734"
		],
		[ColorScheme.COOL_DIVERGING]: [
			"#2166ac",
			"#2080a2",
			"#1f9497",
			"#1e8d75",
			"#1c8254",
			"#1b7837",
			"#2e8b1e",
			"#6c9e21",
			"#b1aa23",
			"#c47525",
			"#d73027"
		],
		[ColorScheme.NEON]: [
			"#0c50ff",
			"#0cb1ff",
			"#0cffec",
			"#0cff8a",
			"#0cff29",
			"#50ff0c",
			"#b1ff0c",
			"#ffec0c",
			"#ff8a0c",
			"#ff290c",
			"#ff0c50"
		],
		[ColorScheme.COLORBLIND_SAFE]: [
			"#440154",
			"#481a6c",
			"#472f7d",
			"#414487",
			"#39568c",
			"#2a788e",
			"#21908d",
			"#22a884",
			"#42be71",
			"#a8db34",
			"#fde725"
		],
		[ColorScheme.GRAYSCALE]: [
			"#f0f0f0",
			"#e0e0e0",
			"#cccccc",
			"#b3b3b3",
			"#999999",
			"#808080",
			"#666666",
			"#4d4d4d",
			"#333333",
			"#1a1a1a",
			"#000000"
		],
		[ColorScheme.GREEN_YELLOW_RED]: [
			"#73bf69",
			"#8ec55c",
			"#a9cb50",
			"#c4d243",
			"#dfd837",
			"#fade2a",
			"#f8c034",
			"#f7a23e",
			"#f58548",
			"#f46752",
			"#f2495c"
		],
		[ColorScheme.BLUE_YELLOW_RED]: [
			"#1f60c4",
			"#4c7ebb",
			"#799db3",
			"#a5bbaa",
			"#d2daa2",
			"#fff899",
			"#f3cb83",
			"#e79e6d",
			"#dc7056",
			"#d04340",
			"#c4162a"
		],
		[ColorScheme.PLASMA]: [
			"#0d0887",
			"#41049d",
			"#6a00a8",
			"#8f0da4",
			"#b12a90",
			"#cc4778",
			"#e16462",
			"#f2844b",
			"#fca636",
			"#fcce25",
			"#f0f921"
		]
	};
	function is_valid_custom_palette(colors) {
		return colors !== null && colors.length === 11 && colors.every((c) => typeof c === "string");
	}
	function get_palette_for_scheme(scheme, customColors = null) {
		if (scheme === ColorScheme.CUSTOM) {
			if (is_valid_custom_palette(customColors)) return customColors;
			return BUILTIN_PALETTES[ColorScheme.CLASSIC];
		}
		return BUILTIN_PALETTES[scheme];
	}
	function get_active_palette() {
		return get_palette_for_scheme(ffconfig.color_scheme, ffconfig.custom_colors);
	}
	function get_ff_arrow_colour(d) {
		if (d.no_data) return NO_DATA_COLOR;
		let ff = extract_ff(d);
		if (ff < 1) ff = 1;
		else if (ff > 5) ff = 5;
		const ratio = Math.floor((ff - 1) / 4 * 10);
		return get_active_palette()[ratio] ?? NO_DATA_COLOR;
	}
	function get_contrast_color(hex) {
		const r = Number.parseInt(hex.slice(1, 3), 16);
		const g = Number.parseInt(hex.slice(3, 5), 16);
		const b = Number.parseInt(hex.slice(5, 7), 16);
		return r * .299 + g * .587 + b * .114 > 126 ? "black" : "white";
	}
	function ff_to_percent(d) {
		const low_ff = ffconfig.low_ff_range;
		const high_ff = ffconfig.high_ff_range;
		const max_ff = ffconfig.max_ff_range;
		const low_mid_percent = 33;
		const mid_high_percent = 66;
		const ff_lower = Math.min(Math.max(extract_ff(d), 1), max_ff);
		let percent;
		if (ff_lower < low_ff) percent = (ff_lower - 1) / (low_ff - 1) * low_mid_percent;
		else if (ff_lower < high_ff) percent = (ff_lower - low_ff) / (high_ff - low_ff) * 33 + low_mid_percent;
		else percent = (ff_lower - high_ff) / (max_ff - high_ff) * 34 + mid_high_percent;
		return Math.min(Math.max(percent, 0), 100);
	}
	function format_timestamp(ts) {
		const d = new Date(ts * 1e3);
		return `${d.getHours() < 10 ? "0" : ""}${d.getHours()}:${d.getMinutes() < 10 ? "0" : ""}${d.getMinutes()}:${d.getSeconds() < 10 ? "0" : ""}${d.getSeconds()} - ${d.getDate() < 10 ? "0" : ""}${d.getDate()}/${d.getMonth() + 1 < 10 ? "0" : ""}${d.getMonth() + 1}/${d.getFullYear() - 2e3}`;
	}
	function parse_suffix_number(valStr) {
		const match = valStr.trim().toLowerCase().match(SUFFIX_NUMBER_REGEX);
		if (!match) return null;
		const [, whole = "", fraction, suffix] = match;
		if (!whole && !fraction) return null;
		const exponent = suffix ? SUFFIX_EXPONENT[suffix] ?? 0 : 0;
		const num = Number(`${whole.replace(/,/g, "") || "0"}.${fraction ?? "0"}e${exponent}`);
		return Number.isFinite(num) ? num : null;
	}
	function format_suffix_number(n) {
		const units = [
			[0xe8d4a51000, "t"],
			[1e9, "b"],
			[1e6, "m"],
			[1e3, "k"]
		];
		const round = (value) => Math.round(value * 100) / 100;
		let larger;
		for (const unit of units) {
			const [divisor, suffix] = unit;
			if (Math.abs(n) >= divisor) {
				const scaled = round(n / divisor);
				if (Math.abs(scaled) < 1e3 || !larger) return `${scaled}${suffix}`;
				return `${round(n / larger[0])}${larger[1]}`;
			}
			larger = unit;
		}
		return `${n}`;
	}
	function parse_duration_to_seconds(valStr) {
		const trimmed = valStr.trim().toLowerCase();
		if (!DURATION_REGEX.test(trimmed)) return null;
		const seconds = parse(trimmed, "s");
		return seconds !== null && Number.isFinite(seconds) ? seconds : null;
	}
	var attack_bounty_row_module_default = {
		"ffscouter-attack-bounty-row": "_ffscouter-attack-bounty-row_60dre_2",
		"ffscouter-attack-bounty-row__label": "_ffscouter-attack-bounty-row__label_60dre_11",
		"ffscouter-attack-bounty-row__claim": "_ffscouter-attack-bounty-row__claim_60dre_15"
	};
	var TornApiError;
	(function(TornApiError) {
		TornApiError[TornApiError["UNKNOWN_ERROR"] = 0] = "UNKNOWN_ERROR";
		TornApiError[TornApiError["KEY_EMPTY"] = 1] = "KEY_EMPTY";
		TornApiError[TornApiError["INCORRECT_KEY"] = 2] = "INCORRECT_KEY";
		TornApiError[TornApiError["WRONG_TYPE"] = 3] = "WRONG_TYPE";
		TornApiError[TornApiError["WRONG_FIELDS"] = 4] = "WRONG_FIELDS";
		TornApiError[TornApiError["TOO_MANY_REQUESTS"] = 5] = "TOO_MANY_REQUESTS";
		TornApiError[TornApiError["INCORRECT_ID"] = 6] = "INCORRECT_ID";
		TornApiError[TornApiError["INCORRECT_RELATION"] = 7] = "INCORRECT_RELATION";
		TornApiError[TornApiError["IP_BLOCK"] = 8] = "IP_BLOCK";
		TornApiError[TornApiError["API_DISABLED"] = 9] = "API_DISABLED";
		TornApiError[TornApiError["KEY_FEDERAL_JAIL"] = 10] = "KEY_FEDERAL_JAIL";
		TornApiError[TornApiError["KEY_CHANGE_ERROR"] = 11] = "KEY_CHANGE_ERROR";
		TornApiError[TornApiError["KEY_READ_ERROR"] = 12] = "KEY_READ_ERROR";
		TornApiError[TornApiError["KEY_TEMPORARILY_DISABLED_TO_INACTIVITY"] = 13] = "KEY_TEMPORARILY_DISABLED_TO_INACTIVITY";
		TornApiError[TornApiError["DAILY_READ_LIMIT_REACHED"] = 14] = "DAILY_READ_LIMIT_REACHED";
		TornApiError[TornApiError["TEMPORARY_ERROR"] = 15] = "TEMPORARY_ERROR";
		TornApiError[TornApiError["ACCESS_LEVEL_KEY_NOT_HIGH"] = 16] = "ACCESS_LEVEL_KEY_NOT_HIGH";
		TornApiError[TornApiError["BACKEND_ERROR_OCCURRED"] = 17] = "BACKEND_ERROR_OCCURRED";
		TornApiError[TornApiError["API_KEY_HAS_BEEN_PAUSED"] = 18] = "API_KEY_HAS_BEEN_PAUSED";
		TornApiError[TornApiError["MUST_BE_MIGRATED_TO_CRIMES"] = 19] = "MUST_BE_MIGRATED_TO_CRIMES";
		TornApiError[TornApiError["RACE_NOT_YET_FINISHED"] = 20] = "RACE_NOT_YET_FINISHED";
		TornApiError[TornApiError["INCORRECT_CATEGORY"] = 21] = "INCORRECT_CATEGORY";
		TornApiError[TornApiError["SELECTION_ONLY_AVAILABLE_API_V1"] = 22] = "SELECTION_ONLY_AVAILABLE_API_V1";
		TornApiError[TornApiError["SELECTION_ONLY_AVAILABLE_API_V2"] = 23] = "SELECTION_ONLY_AVAILABLE_API_V2";
		TornApiError[TornApiError["CLOSED_TEMPORARILY"] = 24] = "CLOSED_TEMPORARILY";
		TornApiError[TornApiError["INVALID_STAT_REQUESTED"] = 25] = "INVALID_STAT_REQUESTED";
		TornApiError[TornApiError["ONLY_CATEGORY_OR_STATS_CAN"] = 26] = "ONLY_CATEGORY_OR_STATS_CAN";
		TornApiError[TornApiError["MUST_BE_MIGRATED_TO_ORGANIZED"] = 27] = "MUST_BE_MIGRATED_TO_ORGANIZED";
		TornApiError[TornApiError["INCORRECT_LOG_ID"] = 28] = "INCORRECT_LOG_ID";
		TornApiError[TornApiError["CATEGORY_SELECTION_NOT_AVAILABLE_FOR"] = 29] = "CATEGORY_SELECTION_NOT_AVAILABLE_FOR";
	})(TornApiError || (TornApiError = {}));
	var HTTPClient = class {
		canAbort() {
			return false;
		}
	};
	var AbortableHTTPClient = class extends HTTPClient {
		canAbort() {
			return true;
		}
	};
	var FetchHTTPClient = class extends AbortableHTTPClient {
		async getJson(url, timeout = void 0) {
			let response;
			if (timeout !== void 0) {
				const controller = new AbortController();
				const timeoutId = setTimeout(() => controller.abort(), timeout);
				response = await fetch(url, { signal: controller.signal });
				clearTimeout(timeoutId);
			} else response = await fetch(url);
			return await response.json();
		}
	};
	var TornApiClient = class {
		httpClient;
		defaultComment;
		defaultTimeout;
		constructor(options = {}) {
			this.httpClient = options.httpClient ?? new FetchHTTPClient();
			this.defaultComment = options.defaultComment;
			this.defaultTimeout = options.defaultTimeout;
		}
		async getV1({ section, selections, id, params = {}, key, comment, cache, expiry, timeout }) {
			const cached = await cache?.get({
				section,
				selections,
				id,
				params,
				key
			});
			if (cached) return cached;
			let url = `https://api.torn.com/${section}/${id ?? ""}`;
			url = this.populateUrl(url, key, selections ?? [], comment, params ?? {});
			if (this.httpClient.canAbort() && typeof timeout === "number") return this.httpClient.getJson(url, timeout).then(addToCache).catch(this.handleError);
			else return this.httpClient.getJson(url).then(addToCache).catch(this.handleError);
			function addToCache(response) {
				if ("error" in response) return response;
				cache?.set({
					section,
					selections,
					id,
					params,
					key
				}, response, expiry ?? Date.now() + 3e4);
				return response;
			}
		}
		async getV2({ section, selections, id, params = {}, key, comment, cache, expiry, timeout }) {
			const cached = await cache?.get({
				section,
				selections,
				id,
				params,
				key
			});
			if (cached) return cached;
			let url = `https://api.torn.com/v2/${section}/${id ?? ""}`;
			url = this.populateUrl(url, key, selections ?? [], comment, params ?? {});
			if (this.httpClient.canAbort() && typeof timeout === "number") return this.httpClient.getJson(url, timeout).then(addToCache).catch(this.handleError);
			else return this.httpClient.getJson(url).then(addToCache).catch(this.handleError);
			function addToCache(response) {
				if ("error" in response) return response;
				cache?.set({
					section,
					selections,
					id,
					params,
					key
				}, response, expiry ?? Date.now() + 3e4);
				return response;
			}
		}
		handleError(error) {
			console.error(error);
			return { error: {
				code: -1,
				error: generateErrorString(error)
			} };
			function generateErrorString(e) {
				switch (typeof e) {
					case "string": return e;
					case "object":
						if (e instanceof Error) return e.message;
						return JSON.stringify(e);
					default: return e.toString();
				}
			}
		}
		populateUrl(url, key, selections, comment, params) {
			const allParams = {
				key,
				comment: comment ?? this.defaultComment,
				selections: selections.length ? selections.join(",") : void 0,
				...params
			};
			return `${url}?${Object.entries(allParams).filter((entry) => !!entry[1]).map(([key, value]) => `${key}=${value}`).join("&")}`;
		}
	};
	init_ffconfig();
	init_logger();
	init_pda();
	var FF_SCOUTER_BASE_URL = "https://ffscouter.com/api/v1";
	new TornApiClient({
		defaultComment: `FFScouterV2-3.6-beta3`,
		defaultTimeout: 30
	});
	async function gmRequest(options) {
		if (isInPDA() && !ffconfig.debug_disable_pda_http) {
			const url = options.url;
			const headers = options.headers ?? {};
			if ((options.method ?? "GET").toUpperCase() === "POST") {
				const httpPost = window.PDA_httpPost;
				if (!httpPost) throw new Error("PDA_httpPost is not available");
				return await httpPost(url, headers, options.data);
			}
			const httpGet = window.PDA_httpGet;
			if (!httpGet) throw new Error("PDA_httpGet is not available");
			return await httpGet(url, headers);
		}
		return new Promise((resolve, reject) => {
			GM_xmlhttpRequest({
				...options,
				onload: (response) => resolve(response),
				onerror: (err) => reject(err),
				ontimeout: () => reject(new Error("Timeout making GM_xmlhttpRequest"))
			});
		});
	}
	var redact_key = (url) => url.replace(/([?&]key=)[^&#]*/g, "$1***");
	var make_stats_url = (key, player_ids) => {
		return `${FF_SCOUTER_BASE_URL}/get-stats?${new URLSearchParams([["key", key], ["targets", player_ids.toString()]]).toString()}`;
	};
	var EMPTY_AVAILABLE_ESTIMATES = {
		bss: null,
		premium: null,
		spies: null
	};
	function is_ff_success(resp) {
		return resp.code === void 0;
	}
	function is_ff_check_success(resp) {
		return resp.code === void 0;
	}
	var FFApiError = class extends Error {
		constructor(message, options) {
			super(message, options);
			this.ff_api_limits = options?.ff_api_limits;
			this.ff_api_error = options?.ff_api_error;
			this.ff_http_status = options?.ff_http_status;
		}
	};
	function is_positive(value) {
		return typeof value === "number" && Number.isFinite(value) && value > 0;
	}
	function is_object(value) {
		return typeof value === "object" && value !== null && !Array.isArray(value);
	}
	var ESTIMATE_SOURCES = [
		"bss",
		"premium",
		"spies"
	];
	function read_stats_record(record, player_id) {
		const { fair_fight, last_updated, bs_estimate, bs_estimate_human, bss_public, source, distribution: raw_distribution } = record;
		if (!is_positive(fair_fight) || !is_positive(last_updated) || !is_positive(bs_estimate) || !is_positive(bss_public) || typeof bs_estimate_human !== "string" || !bs_estimate_human || typeof source !== "string" || !source) return {
			no_data: true,
			player_id
		};
		let distribution;
		if (is_object(raw_distribution)) {
			const percentage = is_object(raw_distribution.stats_percentage) ? raw_distribution.stats_percentage : void 0;
			distribution = {
				last_updated: raw_distribution.last_updated,
				distribution_human: raw_distribution.distribution_human,
				stats_percentage: {
					strength: percentage?.strength,
					speed: percentage?.speed,
					defense: percentage?.defense,
					dexterity: percentage?.dexterity
				}
			};
		}
		return {
			no_data: false,
			fair_fight,
			last_updated,
			bs_estimate,
			bs_estimate_human,
			bss_public,
			source: ESTIMATE_SOURCES.includes(source) ? source : "bss",
			premium_insights_available: record.premium_insights_available === true,
			distribution,
			available_estimates: is_object(record.available_estimates) ? record.available_estimates : EMPTY_AVAILABLE_ESTIMATES,
			spies: Array.isArray(record.spies) ? record.spies : [],
			player_id
		};
	}
	var query_stats = async (key, player_ids, requester = gmRequest) => {
		logger_default.debug("Calling query_stats with arguments", { player_ids });
		const url = make_stats_url(key, player_ids);
		const resp = await requester({
			method: "GET",
			url
		});
		if (!resp) return {
			result: new Map(),
			blank: true
		};
		const limits = parse_limit_headers(resp.responseHeaders);
		let ff_response;
		try {
			ff_response = JSON.parse(resp.responseText);
		} catch {
			logger_default.warn(`query_stats: unparseable response. status=${resp.status}, body=${resp.responseText?.slice(0, 200)}, url=${redact_key(url)}`);
			throw new FFApiError(`API request failed. Couldn't parse response. HTTP status code: ${resp.status}`, { ff_api_limits: limits });
		}
		if (ff_response == null) {
			logger_default.warn(`query_stats: null response after parse. status=${resp.status}, url=${redact_key(url)}`);
			throw new FFApiError(`API request failed. Response not set. HTTP status code: ${resp.status}`, { ff_api_limits: limits });
		}
		if (!is_ff_success(ff_response)) throw new FFApiError(`API request failed. Error: ${ff_response.error}; Code: ${ff_response.code}`, {
			ff_api_error: ff_response,
			ff_api_limits: limits
		});
		if (resp.status !== 200) {
			logger_default.warn(`query_stats: unexpected HTTP status. status=${resp.status}, body=${resp.responseText?.slice(0, 200)}, url=${redact_key(url)}`);
			throw new FFApiError(`API request failed. HTTP status code: ${resp.status}`, { ff_api_limits: limits });
		}
		if (!Array.isArray(ff_response)) {
			logger_default.warn(`query_stats: response is not a list. status=${resp.status}, body=${resp.responseText?.slice(0, 200)}, url=${redact_key(url)}`);
			throw new FFApiError(`API request failed. Response is not a list. HTTP status code: ${resp.status}`, { ff_api_limits: limits });
		}
		const requested = new Set(player_ids);
		const results = new Map();
		for (const record of ff_response) {
			const player_id = record?.player_id;
			if (!requested.has(player_id)) continue;
			results.set(player_id, read_stats_record(record, player_id));
		}
		for (const id of player_ids) if (!results.get(id)) results.set(id, {
			no_data: true,
			player_id: id
		});
		return {
			result: results,
			blank: false,
			limits
		};
	};
	var parse_limit_headers = (responseHeaders) => {
		if (typeof responseHeaders !== "string") return;
		const headerLines = responseHeaders.split("\n");
		const headers = new Map();
		for (const line of headerLines) {
			const [key, value] = line.split(":", 2);
			if (!key || !value) continue;
			headers.set(key.trim().toLowerCase(), value.trim());
		}
		const reset_time_str = headers.get("x-ratelimit-reset-timestamp");
		const remaining_str = headers.get("x-ratelimit-remaining");
		const rate_limit_str = headers.get("x-ratelimit-limit");
		if (!reset_time_str || !remaining_str || !rate_limit_str) return;
		const remaining = Number.parseInt(remaining_str, 10);
		const rate_limit = Number.parseInt(rate_limit_str, 10);
		const reset_time = new Date(Number.parseInt(reset_time_str, 10) * 1e3);
		if (!Number.isFinite(remaining) || !Number.isFinite(rate_limit) || Number.isNaN(reset_time.getTime())) return;
		return {
			reset_time,
			remaining,
			rate_limit,
			this_minute: rate_limit - remaining
		};
	};
	var check_key = async (key, requester = gmRequest) => {
		if (!key) return { blank: true };
		const url = `${FF_SCOUTER_BASE_URL}/check-key?${new URLSearchParams([["key", key]]).toString()}`;
		const resp = await requester({
			method: "GET",
			url
		});
		if (!resp) return { blank: true };
		const limits = parse_limit_headers(resp.responseHeaders);
		let ff_response;
		try {
			ff_response = JSON.parse(resp.responseText);
		} catch {
			logger_default.warn(`check_key: unparseable response. status=${resp.status}, body=${resp.responseText?.slice(0, 200)}, url=${redact_key(url)}`);
			throw new FFApiError(`API request failed. Couldn't parse response. HTTP status code: ${resp.status}`, { ff_api_limits: limits });
		}
		if (ff_response == null) {
			logger_default.warn(`check_key: null response after parse. status=${resp.status}, url=${redact_key(url)}`);
			throw new FFApiError(`API request failed. Response not set. HTTP status code: ${resp.status}`, { ff_api_limits: limits });
		}
		if (!is_ff_check_success(ff_response)) throw new FFApiError(`API request failed. Error: ${ff_response.error}; Code: ${ff_response.code}`, {
			ff_api_error: ff_response,
			ff_api_limits: limits
		});
		if (resp.status !== 200) {
			logger_default.warn(`check_key: unexpected HTTP status. status=${resp.status}, body=${resp.responseText?.slice(0, 200)}, url=${redact_key(url)}`);
			throw new FFApiError(`API request failed. HTTP status code: ${resp.status}`, { ff_api_limits: limits });
		}
		return {
			result: ff_response,
			blank: false,
			limits
		};
	};
	var make_flights_url = (key, target) => {
		return `${FF_SCOUTER_BASE_URL}/player-flights?${new URLSearchParams([["key", key], ["target", target.toString()]]).toString()}`;
	};
	function is_flight_success(resp) {
		return resp.code === void 0;
	}
	var query_flights = async (key, target, requester = gmRequest) => {
		logger_default.debug("Calling query_flights with arguments", { target });
		const url = make_flights_url(key, target);
		const resp = await requester({
			method: "GET",
			url
		});
		if (!resp) return { blank: true };
		const limits = parse_limit_headers(resp.responseHeaders);
		let ff_response;
		try {
			ff_response = JSON.parse(resp.responseText);
		} catch {
			logger_default.warn(`query_flights: unparseable response. status=${resp.status}, body=${resp.responseText?.slice(0, 200)}, url=${redact_key(url)}`);
			throw new FFApiError(`API request failed. Couldn't parse response. HTTP status code: ${resp.status}`, { ff_api_limits: limits });
		}
		if (ff_response == null) {
			logger_default.warn(`query_flights: null response after parse. status=${resp.status}, url=${redact_key(url)}`);
			throw new FFApiError(`API request failed. Response not set. HTTP status code: ${resp.status}`, { ff_api_limits: limits });
		}
		if (!is_flight_success(ff_response)) throw new FFApiError(`API request failed. Error: ${ff_response.error}; Code: ${ff_response.code}`, {
			ff_api_error: ff_response,
			ff_api_limits: limits
		});
		if (resp.status !== 200) {
			logger_default.warn(`query_flights: unexpected HTTP status. status=${resp.status}, body=${resp.responseText?.slice(0, 200)}, url=${redact_key(url)}`);
			throw new FFApiError(`API request failed. HTTP status code: ${resp.status}`, { ff_api_limits: limits });
		}
		return {
			result: ff_response,
			blank: false,
			limits
		};
	};
	var query_targets = async (key, params, requester = gmRequest) => {
		logger_default.debug("Calling query_targets with arguments", { params });
		const query = new URLSearchParams([["key", key]]);
		if (params.minlevel !== void 0 && params.minlevel !== null) query.append("minlevel", params.minlevel.toString());
		if (params.maxlevel !== void 0 && params.maxlevel !== null) query.append("maxlevel", params.maxlevel.toString());
		if (params.minff !== void 0 && params.minff !== null) query.append("minff", params.minff.toString());
		if (params.maxff !== void 0 && params.maxff !== null) query.append("maxff", params.maxff.toString());
		if (params.inactiveonly !== void 0 && params.inactiveonly !== null) query.append("inactiveonly", params.inactiveonly.toString());
		if (params.factionless !== void 0 && params.factionless !== null) query.append("factionless", params.factionless.toString());
		if (params.limit !== void 0 && params.limit !== null) query.append("limit", params.limit.toString());
		const resp = await requester({
			method: "GET",
			url: `${FF_SCOUTER_BASE_URL}/get-targets?${query.toString()}`
		});
		if (!resp) throw new Error("Empty response from get-targets");
		if (resp.status !== 200) {
			let errMessage = `API request failed with HTTP ${resp.status}`;
			try {
				const errJson = JSON.parse(resp.responseText);
				if (errJson?.error) errMessage = errJson.error;
			} catch {}
			throw new Error(errMessage);
		}
		let parsed;
		try {
			parsed = JSON.parse(resp.responseText);
		} catch {
			parsed = void 0;
		}
		if (!is_object(parsed)) throw new Error(`Unexpected response from get-targets. HTTP status code: ${resp.status}`);
		if (parsed.error) throw new Error(String(parsed.error));
		return parsed;
	};
	var parse_ff_response = (resp, label, ok_statuses = [200]) => {
		const limits = parse_limit_headers(resp.responseHeaders);
		let parsed;
		try {
			parsed = JSON.parse(resp.responseText);
		} catch {
			logger_default.warn(`${label}: unparseable response. status=${resp.status}, body=${resp.responseText?.slice(0, 200)}`);
			throw new FFApiError(`API request failed. Couldn't parse response. HTTP status code: ${resp.status}`, {
				ff_api_limits: limits,
				ff_http_status: resp.status
			});
		}
		if (parsed == null) {
			logger_default.warn(`${label}: null response after parse. status=${resp.status}`);
			throw new FFApiError(`API request failed. Response not set. HTTP status code: ${resp.status}`, {
				ff_api_limits: limits,
				ff_http_status: resp.status
			});
		}
		const maybe_error = parsed;
		if (maybe_error.code !== void 0) throw new FFApiError(`API request failed. Error: ${maybe_error.error}; Code: ${maybe_error.code}`, {
			ff_api_error: maybe_error,
			ff_api_limits: limits,
			ff_http_status: resp.status
		});
		if (!ok_statuses.includes(resp.status)) {
			logger_default.warn(`${label}: unexpected HTTP status. status=${resp.status}, body=${resp.responseText?.slice(0, 200)}`);
			throw new FFApiError(`API request failed. HTTP status code: ${resp.status}`, {
				ff_api_limits: limits,
				ff_http_status: resp.status
			});
		}
		return {
			result: parsed,
			limits
		};
	};
	var make_bounty_board_url = (key) => {
		return `${FF_SCOUTER_BASE_URL}/bounties/seller/board?${new URLSearchParams([["key", key]]).toString()}`;
	};
	var query_bounty_seller_board = async (key, requester = gmRequest) => {
		logger_default.debug("Calling query_bounty_seller_board");
		const resp = await requester({
			method: "GET",
			url: make_bounty_board_url(key)
		});
		if (!resp) return { blank: true };
		const { result, limits } = parse_ff_response(resp, "query_bounty_seller_board");
		return {
			result,
			blank: false,
			limits
		};
	};
	var post_bounty_json = (url, body, requester) => {
		return requester({
			method: "POST",
			url,
			headers: { "Content-Type": "application/json" },
			data: JSON.stringify(body)
		});
	};
	var BOUNTY_POLICY_URL = "https://ffscouter.com/claim-bounties";
	var accept_bounty_seller_policy = async (key, i_have_read_rules_and_data_policy, requester = gmRequest) => {
		logger_default.debug("Calling accept_bounty_seller_policy");
		const resp = await post_bounty_json(`${FF_SCOUTER_BASE_URL}/bounties/seller/policy/accept`, {
			key,
			i_have_read_rules_and_data_policy
		}, requester);
		if (!resp) return { blank: true };
		const { result, limits } = parse_ff_response(resp, "accept_bounty_seller_policy");
		return {
			result,
			blank: false,
			limits
		};
	};
	var BOUNTY_REFERRER_PLAYER_ID = 3354782;
	var submit_bounty_seller_claim = async (key, target, referrer_player_id = BOUNTY_REFERRER_PLAYER_ID, requester = gmRequest) => {
		logger_default.debug("Calling submit_bounty_seller_claim", { target });
		let hint = {};
		if (target?.target_player_id != null && target?.target_faction_id != null) logger_default.warn("submit_bounty_seller_claim: both target hints set; submitting without hints");
		else if (target?.target_player_id != null) hint = { target_player_id: target.target_player_id };
		else if (target?.target_faction_id != null) hint = { target_faction_id: target.target_faction_id };
		const resp = await post_bounty_json(`${FF_SCOUTER_BASE_URL}/bounties/seller/claims`, {
			key,
			...hint,
			referrer_player_id
		}, requester);
		if (!resp) return { blank: true };
		const { result, limits } = parse_ff_response(resp, "submit_bounty_seller_claim", [200, 201]);
		return {
			result,
			blank: false,
			limits
		};
	};
	var OD_INSURANCE_GUIDE_URL = "https://ffscouter.com/guides/od-insurance";
	var make_od_insurance_plans_url = () => {
		return `${FF_SCOUTER_BASE_URL}/od-insurance/plans`;
	};
	var is_int = (v) => Number.isInteger(v);
	var is_str = (v) => typeof v === "string";
	var is_nullable = (v, check) => v === null || check(v);
	var is_od_insurance_plan = (v) => {
		if (typeof v !== "object" || v === null) return false;
		const plan = v;
		const payment = plan.payment;
		const covered = plan.covered_item;
		return is_str(plan.name) && is_str(plan.plan_key) && is_int(plan.xanax_quantity) && is_int(plan.max_multiplier) && is_int(plan.duration_seconds) && is_str(plan.duration_label) && is_int(plan.standard_payout_xanax) && is_int(plan.overdose_payout_xanax) && typeof covered === "object" && covered !== null && is_nullable(covered.item_id, is_int) && is_nullable(covered.name, is_str) && typeof payment === "object" && payment !== null && is_nullable(payment.recipient_player_id, is_int) && is_nullable(payment.recipient_name, is_str) && is_int(payment.xanax_quantity) && is_str(payment.message) && payment.message !== "";
	};
	var query_od_insurance_plans = async (requester = gmRequest) => {
		logger_default.debug("Calling query_od_insurance_plans");
		const resp = await requester({
			method: "GET",
			url: make_od_insurance_plans_url()
		});
		if (!resp) return { blank: true };
		const { result, limits } = parse_ff_response(resp, "query_od_insurance_plans");
		if (!Array.isArray(result.plans)) throw new FFApiError("API request failed. Response has no plans list.", {
			ff_api_limits: limits,
			ff_http_status: resp.status
		});
		const plans = result.plans.filter((plan) => {
			if (is_od_insurance_plan(plan)) return true;
			logger_default.warn("query_od_insurance_plans: dropping malformed plan", plan);
			return false;
		});
		return {
			result: {
				manager_player_id: is_int(result.manager_player_id) ? result.manager_player_id : null,
				manager_name: is_str(result.manager_name) ? result.manager_name : null,
				plans
			},
			blank: false,
			limits
		};
	};
	function sort_tiers(tiers) {
		return [...tiers].sort((a, b) => b.price_per_hit - a.price_per_hit);
	}
	function covers(target, player_id) {
		if (target.target_faction_id != null) return (target.members ?? []).some((m) => m.player_id === player_id);
		return target.target_player_id === player_id;
	}
	function find_bounty_match(targets, player_id) {
		let best = null;
		for (const target of targets) {
			if (target.disabled || !covers(target, player_id)) continue;
			if (!best || target.max_price_per_hit > best.max_price_per_hit || target.max_price_per_hit === best.max_price_per_hit && target.target_faction_id == null) best = target;
		}
		if (!best) return null;
		return {
			claim_target: best.target_faction_id != null ? { target_faction_id: best.target_faction_id } : { target_player_id: player_id },
			tiers: sort_tiers(best.tiers),
			total_remaining: best.total_remaining
		};
	}
	function is_own_bounty(target) {
		return target.disabled && target.disabled_reason === "buyer";
	}
	function is_shown_target(target) {
		return !target.disabled || is_own_bounty(target);
	}
	var TIMED_STATES = new Set(["Hospital", "Jail"]);
	var UNAVAILABLE_STATES = new Set([
		"Hospital",
		"Jail",
		"Traveling",
		"Abroad",
		"Fallen"
	]);
	function resolve_board_status(status, now) {
		const state = status?.state;
		if (!state) return { kind: "unknown" };
		if (state === "Okay") return { kind: "okay" };
		const until = status.until;
		if (TIMED_STATES.has(state) && until != null && until > 0) {
			const remaining = until - now;
			if (remaining <= 0) return { kind: "okay_guess" };
			return {
				kind: "timed",
				state,
				remaining
			};
		}
		return {
			kind: "static",
			state,
			unavailable: UNAVAILABLE_STATES.has(state)
		};
	}
	function assertNever$1(value) {
		throw new Error(`Unhandled case: ${JSON.stringify(value)}`);
	}
	function is_status_available(view) {
		switch (view.kind) {
			case "unknown":
			case "okay":
			case "okay_guess": return true;
			case "timed": return false;
			case "static": return !view.unavailable;
			default: return assertNever$1(view);
		}
	}
	function format_tier_label(tier) {
		return `$${format_suffix_number(tier.price_per_hit)} × ${tier.quantity_remaining}`;
	}
	function row_passes_filters(row, ff_lookup, filters, now) {
		if (filters.hide_unavailable && !is_status_available(resolve_board_status(row.status, now))) return false;
		if (filters.stats_less_than !== null && row.estimate_available && row.estimate !== null && row.estimate >= filters.stats_less_than) return false;
		if (filters.ff_less_than !== null) {
			const ff = ff_lookup.get(row.player_id);
			if (ff && !ff.no_data && extract_ff(ff) >= filters.ff_less_than) return false;
		}
		return true;
	}
	function player_row(target) {
		if (target.target_player_id == null) return null;
		return {
			kind: "player",
			row_key: `p${target.target_player_id}`,
			player_id: target.target_player_id,
			name: target.target_name,
			estimate: target.estimate ?? null,
			estimate_available: target.estimate_available ?? false,
			status: target.status ?? null,
			status_last_checked: target.status_last_checked ?? null,
			tiers: sort_tiers(target.tiers),
			max_price_per_hit: target.max_price_per_hit,
			claim_target: { target_player_id: target.target_player_id },
			own_bounty: is_own_bounty(target)
		};
	}
	function faction_card(target) {
		const faction_id = target.target_faction_id;
		if (faction_id == null) return null;
		const tiers = sort_tiers(target.tiers);
		const own_bounty = is_own_bounty(target);
		const members = (target.members ?? []).map((member) => ({
			kind: "player",
			row_key: `f${faction_id}:m${member.player_id}`,
			player_id: member.player_id,
			name: member.name,
			estimate: member.estimate,
			estimate_available: member.estimate_available,
			status: member.status ?? null,
			status_last_checked: member.status_last_checked ?? null,
			tiers,
			max_price_per_hit: target.max_price_per_hit,
			claim_target: { target_faction_id: faction_id },
			own_bounty
		}));
		return {
			kind: "faction",
			row_key: `f${faction_id}`,
			faction_id,
			faction_name: target.target_faction_name ?? target.target_name,
			faction_tag: target.target_faction_tag ?? null,
			total_remaining: target.total_remaining,
			max_price_per_hit: target.max_price_per_hit,
			tiers,
			members,
			own_bounty
		};
	}
	function build_board_view(targets, ff_lookup, filters, now) {
		const rows = [];
		for (const target of targets) {
			if (!is_shown_target(target)) continue;
			if (target.target_faction_id != null) {
				const card = faction_card(target);
				if (!card) continue;
				const had_members = card.members.length > 0;
				card.members = card.members.filter((m) => row_passes_filters(m, ff_lookup, filters, now));
				if (had_members && card.members.length === 0) continue;
				rows.push(card);
			} else {
				const row = player_row(target);
				if (row && row_passes_filters(row, ff_lookup, filters, now)) rows.push(row);
			}
		}
		rows.sort((a, b) => b.max_price_per_hit - a.max_price_per_hit);
		return rows;
	}
	function ff_ids_to_load(targets, expanded_factions) {
		const expanded = new Set(expanded_factions);
		const ids = [];
		for (const target of targets) {
			if (target.disabled) continue;
			if (target.target_faction_id != null) {
				if (expanded.has(target.target_faction_id)) {
					const members = target.members ?? [];
					for (const member of members) ids.push(member.player_id);
				}
			} else if (target.target_player_id != null) ids.push(target.target_player_id);
		}
		return ids;
	}
	function api_error_message(err) {
		if (err instanceof FFApiError && err.ff_api_error?.error) return err.ff_api_error.error;
		if (err instanceof Error) return err.message;
		try {
			return String(err);
		} catch {
			return "Unknown error";
		}
	}
	var CODE_INVALID_KEY = 6;
	var CODE_CONSENT_REQUIRED = 86;
	function classify_board_error(err) {
		if (err instanceof FFApiError) {
			const code = err.ff_api_error?.code;
			if (code === CODE_CONSENT_REQUIRED) return { phase: "consent" };
			if (code === CODE_INVALID_KEY) return { phase: "key_unregistered" };
		} else if (err instanceof Error && err.message === "No API key configured") return { phase: "key_missing" };
		return {
			phase: "error",
			message: api_error_message(err)
		};
	}
	function unsafeWindowReact() {
		return unsafeWindow;
	}
	function requiredReact() {
		return globalThis;
	}
	function hasWorkingUnsafeWindowReact() {
		if (typeof unsafeWindow === "undefined") return false;
		const w = unsafeWindowReact();
		return Boolean(w.React && w.ReactDOM);
	}
	function getReact() {
		if (!ffconfig.debug_force_react_fallback && hasWorkingUnsafeWindowReact()) return unsafeWindowReact().React;
		return requiredReact().React;
	}
	function getReactDOM() {
		if (!ffconfig.debug_force_react_fallback && hasWorkingUnsafeWindowReact()) return unsafeWindowReact().ReactDOM;
		return requiredReact().ReactDOM;
	}
	var init_react_loader = __esmMin((() => {
		init_ffconfig();
	}));
	init_react_loader();
	var FRAGMENT_SENTINEL = Symbol("ReactFragment");
	var Fragment$1 = FRAGMENT_SENTINEL;
	function jsx(type, { children, ...props }, key) {
		const R = getReact();
		const createElement = R.createElement;
		const realType = type === FRAGMENT_SENTINEL ? R.Fragment : type;
		if (key !== void 0) props.key = key;
		if (children === void 0) return createElement(realType, props);
		return Array.isArray(children) ? createElement(realType, props, ...children) : createElement(realType, props, children);
	}
	var jsxs = jsx;
	var cls$5 = {
		row: attack_bounty_row_module_default["ffscouter-attack-bounty-row"],
		label: attack_bounty_row_module_default["ffscouter-attack-bounty-row__label"],
		claim: attack_bounty_row_module_default["ffscouter-attack-bounty-row__claim"]
	};
	var CLAIM_SUBMITTED = "Bounty claim submitted";
	function AttackBountyRow({ match, claimPending, claimed, onClaim }) {
		const top = match.tiers[0];
		const remaining = match.total_remaining;
		return jsxs("div", {
			id: "ffscouter-attack-bounty-row",
			className: cls$5.row,
			children: [
				jsx("span", {
					className: cls$5.label,
					children: "FFScouter Bounty:"
				}),
				top ? jsxs("span", {
					title: match.tiers.map(format_tier_label).join(", then "),
					children: [
						"$",
						format_suffix_number(top.price_per_hit),
						" per hit"
					]
				}) : null,
				jsxs("span", { children: [
					remaining,
					" ",
					remaining === 1 ? "hit" : "hits",
					" remaining"
				] }),
				jsx("button", {
					type: "button",
					className: cls$5.claim,
					disabled: claimPending,
					title: claimed ? CLAIM_SUBMITTED : void 0,
					onClick: onClaim,
					children: claimed ? "Claim ✓" : "Claim"
				})
			]
		});
	}
	init_idb();
	init_logger();
	var log$26 = logger_default.child("storage");
	var STORES = {
		CACHE: "cache",
		FLIGHTS: "flights",
		ANALYTICS: "analytics",
		BOUNTY_BOARD: "bounty_board"
	};
	var MIGRATIONS = new Map([
		[1, (db, _) => {
			db.createObjectStore(STORES.CACHE, { keyPath: "player_id" }).createIndex("expiry", "expiry", { unique: false });
		}],
		[2, (db, _) => {
			db.createObjectStore(STORES.FLIGHTS, { keyPath: "player_id" }).createIndex("expiry", "expiry", { unique: false });
		}],
		[3, (db, _) => {
			db.createObjectStore(STORES.ANALYTICS, {
				keyPath: "id",
				autoIncrement: true
			}).createIndex("timestamp", "timestamp", { unique: false });
		}],
		[4, (db, _) => {
			db.createObjectStore(STORES.BOUNTY_BOARD, { keyPath: "key" }).createIndex("expiry", "expiry", { unique: false });
		}]
	]);
	var DB_VERSION = 4;
	var FFCache = class {
		constructor(db_name, options = {}) {
			this.cache_interval = 36e5;
			this.last_clean = 0;
			this.open = () => this.idb.open();
			this.close = () => this.idb.close();
			this.delete_db = () => this.idb.delete_db();
			this.get = async (player_ids) => {
				const db = await this.idb.start_op();
				try {
					const tx = db.transaction(STORES.CACHE, "readonly");
					const requests = player_ids.map((id) => tx.store.get(id));
					const entries = await Promise.all(requests);
					await tx.done;
					const result = new Map();
					player_ids.forEach((id, idx) => {
						const value = entries[idx];
						result.set(id, !value || value.expiry <= this.now() ? null : value);
					});
					return result;
				} finally {
					this.idb.end_op();
				}
			};
			this.update = async (values) => {
				const db = await this.idb.start_op();
				try {
					const tx = db.transaction(STORES.CACHE, "readwrite");
					const requests = values.map((value) => {
						return {
							...value,
							expiry: this.now() + this.cache_interval
						};
					}).map((value) => {
						return tx.store.put(value);
					});
					await Promise.all(requests);
					await tx.done;
				} finally {
					this.idb.end_op();
				}
			};
			this.clean_expired = (force = false) => {
				const now = this.now();
				if (!force && now - this.last_clean < 36e5) return Promise.resolve();
				this.last_clean = now;
				const runClean = async () => {
					const db = await this.idb.start_op();
					try {
						{
							const tx = db.transaction(STORES.CACHE, "readwrite");
							const index = tx.store.index("expiry");
							const range = IDBKeyRange.upperBound(this.now());
							const r = await index.getAllKeys(range);
							log$26.info(`Found ${r.length} expired values to delete from cache.`);
							await Promise.all(r.map((id) => tx.store.delete(id)));
							await tx.done;
						}
						{
							const tx = db.transaction(STORES.FLIGHTS, "readwrite");
							const index = tx.store.index("expiry");
							const range = IDBKeyRange.upperBound(this.now());
							const r = await index.getAllKeys(range);
							log$26.info(`Found ${r.length} expired values to delete from flights.`);
							await Promise.all(r.map((id) => tx.store.delete(id)));
							await tx.done;
						}
						{
							const tx = db.transaction(STORES.ANALYTICS, "readwrite");
							const index = tx.store.index("timestamp");
							const thirty_days_ago = this.now() - 2592e6;
							const range = IDBKeyRange.upperBound(thirty_days_ago);
							const r = await index.getAllKeys(range);
							log$26.info(`Found ${r.length} expired values to delete from analytics.`);
							await Promise.all(r.map((id) => tx.store.delete(id)));
							await tx.done;
						}
						{
							const tx = db.transaction(STORES.BOUNTY_BOARD, "readwrite");
							const index = tx.store.index("expiry");
							const range = IDBKeyRange.upperBound(this.now());
							const r = await index.getAllKeys(range);
							log$26.info(`Found ${r.length} expired values to delete from bounty_board.`);
							await Promise.all(r.map((key) => tx.store.delete(key)));
							await tx.done;
						}
					} finally {
						this.idb.end_op();
					}
				};
				if (typeof window !== "undefined" && "requestIdleCallback" in window) return new Promise((resolve, reject) => {
					window.requestIdleCallback(() => {
						runClean().then(resolve, reject);
					});
				});
				return runClean();
			};
			this.get_flight = async (player_id) => {
				const db = await this.idb.start_op();
				try {
					const tx = db.transaction(STORES.FLIGHTS, "readonly");
					const entry = await tx.store.get(player_id);
					await tx.done;
					if (!entry || entry.expiry <= this.now()) return null;
					return entry;
				} finally {
					this.idb.end_op();
				}
			};
			this.update_flight = async (value, cache_interval = 6e4) => {
				const db = await this.idb.start_op();
				try {
					const tx = db.transaction(STORES.FLIGHTS, "readwrite");
					const value_expiry = {
						...value,
						expiry: this.now() + cache_interval
					};
					await tx.store.put(value_expiry);
					await tx.done;
				} finally {
					this.idb.end_op();
				}
			};
			this.delete_flight = async (player_id) => {
				const db = await this.idb.start_op();
				try {
					const tx = db.transaction(STORES.FLIGHTS, "readwrite");
					await tx.store.delete(player_id);
					await tx.done;
				} finally {
					this.idb.end_op();
				}
			};
			this.get_bounty_board = async (key) => {
				const db = await this.idb.start_op();
				try {
					const tx = db.transaction(STORES.BOUNTY_BOARD, "readonly");
					const entry = await tx.store.get(key);
					await tx.done;
					if (!entry || entry.expiry <= this.now()) return null;
					return entry;
				} finally {
					this.idb.end_op();
				}
			};
			this.put_bounty_board = async (key, value, expiry) => {
				const db = await this.idb.start_op();
				try {
					const tx = db.transaction(STORES.BOUNTY_BOARD, "readwrite");
					await tx.store.put({
						key,
						value,
						expiry
					});
					await tx.done;
				} finally {
					this.idb.end_op();
				}
			};
			this.delete_bounty_board = async (key) => {
				const db = await this.idb.start_op();
				try {
					const tx = db.transaction(STORES.BOUNTY_BOARD, "readwrite");
					await tx.store.delete(key);
					await tx.done;
				} finally {
					this.idb.end_op();
				}
			};
			this.add_analytics = async (entry) => {
				const db = await this.idb.start_op();
				try {
					const tx = db.transaction(STORES.ANALYTICS, "readwrite");
					const value = {
						...entry,
						timestamp: this.now()
					};
					await tx.store.add(value);
					await tx.done;
				} finally {
					this.idb.end_op();
				}
			};
			this.get_analytics = async () => {
				const db = await this.idb.start_op();
				try {
					const tx = db.transaction(STORES.ANALYTICS, "readonly");
					const res = await tx.store.getAll();
					await tx.done;
					return res;
				} finally {
					this.idb.end_op();
				}
			};
			this.clear_analytics = async () => {
				const db = await this.idb.start_op();
				try {
					const tx = db.transaction(STORES.ANALYTICS, "readwrite");
					await tx.store.clear();
					await tx.done;
				} finally {
					this.idb.end_op();
				}
			};
			this.dump = async () => {
				const db = await this.idb.start_op();
				try {
					const tx = db.transaction(STORES.CACHE, "readonly");
					const res = await tx.store.getAll();
					await tx.done;
					return res;
				} finally {
					this.idb.end_op();
				}
			};
			this.dump_flights = async () => {
				const db = await this.idb.start_op();
				try {
					const tx = db.transaction(STORES.FLIGHTS, "readonly");
					const res = await tx.store.getAll();
					await tx.done;
					return res;
				} finally {
					this.idb.end_op();
				}
			};
			this.now = options.now ?? Date.now;
			this.idb = new IdbDatabase(db_name, {
				version: DB_VERSION,
				migrations: MIGRATIONS,
				schedule: options.schedule
			});
		}
	};
	init_logger();
	var log$25 = logger_default.child("storage");
	var Time = function(Time) {
		Time[Time["Seconds"] = 1e3] = "Seconds";
		Time[Time["Minutes"] = 6e4] = "Minutes";
		Time[Time["Hours"] = 36e5] = "Hours";
		Time[Time["Days"] = 864e5] = "Days";
		Time[Time["Weeks"] = 6048e5] = "Weeks";
		Time[Time["Years"] = 31536e6] = "Years";
		return Time;
	}({});
	var Storage = class {
		constructor(prefix) {
			this.prefix = prefix;
		}
		set(key, value, expireConfig) {
			try {
				const item = {
					value,
					expiration: expireConfig ? Date.now() + expireConfig.amount * (expireConfig.unit || 6e4) : null
				};
				localStorage.setItem(this.prefix + key, JSON.stringify(item));
			} catch (error) {
				log$25.error(`Error storing item '${key}':`, error);
			}
		}
		get(key) {
			try {
				const itemStr = localStorage.getItem(this.prefix + key);
				if (!itemStr) return null;
				let parsed;
				try {
					parsed = JSON.parse(itemStr);
				} catch {
					parsed = void 0;
				}
				if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
					log$25.warn(`Key '${key}' has invalid JSON in it.`);
					this.remove(key);
					return null;
				}
				const item = parsed;
				if (item.expiration && Date.now() > item.expiration) {
					this.remove(key);
					log$25.debug(`Key ${key} has expired.`);
					return null;
				}
				return item.value === void 0 ? null : item.value;
			} catch (error) {
				log$25.error(`Error retrieving item '${key}':`, error);
				return null;
			}
		}
		remove(key) {
			try {
				localStorage.removeItem(this.prefix + key);
			} catch (error) {
				log$25.error(`Error removing item [${key}]:`, error);
			}
		}
		has(key) {
			return this.get(key) !== null;
		}
		clearAll() {
			try {
				Object.keys(localStorage).filter((key) => key.startsWith(this.prefix)).forEach((key) => {
					localStorage.removeItem(key);
				});
			} catch (error) {
				log$25.error("Error clearing storage:", error);
			}
		}
	};
	var storage_default = new Storage("ffscouterv3.");
	init_logger();
	init_ffconfig();
	var log$24 = logger_default.child("api");
	var CHECK_KEY = "check-key-status";
	var CheckKeyStatus = class {
		constructor(config, storage) {
			this.check_key_status = async (force = false) => {
				if (!force) {
					const cached = this.storage.get(CHECK_KEY);
					if (cached) return cached;
				}
				let result;
				try {
					result = await check_key(this.config.key);
				} catch (err) {
					log$24.error("Received error response querying ffscouter check-key api:", err);
					throw err;
				}
				if (result.blank) return null;
				this.storage.set(CHECK_KEY, result.result, {
					amount: 5,
					unit: Time.Minutes
				});
				return result.result;
			};
			this.is_premium = (force = false) => this.read_field("is_premium", force);
			this.is_registered = (force = false) => this.read_field("is_registered", force);
			this.auto_od_insurance_payouts = (force = false) => this.read_field("auto_od_insurance_payouts", force);
			this.clear = () => {
				this.storage.remove(CHECK_KEY);
			};
			this.config = config;
			this.storage = storage;
		}
		async read_field(field, force) {
			try {
				const status = await this.check_key_status(force);
				if (status === null) return null;
				return status[field] ?? null;
			} catch (err) {
				log$24.warn(`Failed to read ${field} from the status check:`, err);
				return null;
			}
		}
	};
	var check_key_status = new CheckKeyStatus(ffconfig, new Storage("ffsv3-check"));
	init_ffconfig();
	init_logger();
	var log$23 = logger_default.child("api");
	var DB_NAME = "FFSV3-cache";
	var RECHECK_RETRY_DELAY = 6e4;
	var RECHECK_WINDOW_DURATION = 18e4;
	var FINALIZED_NO_FLIGHT_TTL = 18e5;
	var FLIGHT_PACING_DELAY = 1e3;
	var GLOBAL_BUDGET_RESERVE = 50;
	function getParamFast(queryString, paramName) {
		if (!queryString) return null;
		const target = `${paramName}=`;
		if (!queryString.includes(target)) return null;
		let startIdx = 0;
		if (queryString.charCodeAt(0) === 63) startIdx = 1;
		let pos = queryString.indexOf(target, startIdx);
		while (pos !== -1) {
			if (pos === startIdx || queryString.charCodeAt(pos - 1) === 38 || queryString.charCodeAt(pos - 1) === 63) {
				const valStart = pos + target.length;
				let valEnd = queryString.indexOf("&", valStart);
				if (valEnd === -1) valEnd = queryString.length;
				const rawVal = queryString.slice(valStart, valEnd);
				if (rawVal.indexOf("%") === -1 && rawVal.indexOf("+") === -1) return rawVal;
				try {
					return decodeURIComponent(rawVal.replace(/\+/g, " "));
				} catch {
					return rawVal;
				}
			}
			pos = queryString.indexOf(target, pos + 1);
		}
		return null;
	}
	var FFScouter = class {
		constructor(config, cache, options = {}) {
			this.cache = new FFCache(DB_NAME);
			this.pending = new Map();
			this.flight_queue = [];
			this.flight_timer = null;
			this.flight_recheck_until = new Map();
			this.pending_flights = new Map();
			this.cache_queue = new Set();
			this.cache_delay = 10;
			this.cache_timer = null;
			this.api_queue = new Set();
			this.api_max_batch_size = 200;
			this.api_initial_delay = 100;
			this.api_default_delay = 1e3;
			this.api_timer = null;
			this.api_attempts = 5;
			this.schedule = (fn, delay) => {
				return setTimeout(fn, delay);
			};
			this.clear = (timer) => {
				if (timer) clearTimeout(timer);
			};
			this.get = (player_id) => {
				const p = this.pending.get(player_id);
				if (p) return p.promise;
				let resolve;
				let reject;
				const promise = new Promise((res, rej) => {
					resolve = res;
					reject = rej;
				});
				this.pending.set(player_id, {
					promise,
					resolve,
					reject,
					api_attempts: 0
				});
				if (!this.config.key) {
					this.resolve(player_id, {
						player_id,
						no_data: true
					});
					return promise;
				}
				this.enqueue_cache(player_id);
				return promise;
			};
			this.clear_flight_cache = async (player_id) => {
				try {
					await this.cache.delete_flight(player_id);
				} catch (err) {
					log$23.error("Failed to delete flight from cache", err);
				}
			};
			this.calculate_flight_cache_ttl = (result) => {
				if (result.current) {
					const now = this.now();
					const time_remaining = result.current.latest_arrival_time * 1e3 - now;
					if (time_remaining > 0) {
						const segment = Math.floor(time_remaining / 2);
						return Math.max(6e4, segment);
					}
				}
				return FINALIZED_NO_FLIGHT_TTL;
			};
			this.enqueue_flight_api = (player_id, recheck_until) => {
				let resolve;
				let reject;
				const promise = new Promise((res, rej) => {
					resolve = res;
					reject = rej;
				});
				if (recheck_until !== void 0) this.flight_recheck_until.set(player_id, recheck_until);
				const pending = this.pending_flights.get(player_id);
				if (pending) {
					pending.push({
						resolve,
						reject
					});
					return promise;
				}
				this.pending_flights.set(player_id, [{
					resolve,
					reject
				}]);
				this.flight_queue.push(player_id);
				this.schedule_flight_processor();
				return promise;
			};
			this.schedule_flight_processor = (delay = 0) => {
				if (this.flight_timer) return;
				this.flight_timer = this.schedule(this.process_flight_queue, delay);
			};
			this.process_flight_queue = async () => {
				this.flight_timer = null;
				if (this.flight_queue.length === 0) return;
				if (this.last_limits && this.last_limits.reset_time.getTime() > this.now() && this.last_limits.remaining <= GLOBAL_BUDGET_RESERVE) {
					log$23.warn(`Total API quota <= ${GLOBAL_BUDGET_RESERVE}. Deferring flight status checks to prioritize stats.`);
					this.schedule_flight_processor(5e3);
					return;
				}
				const player_id = this.flight_queue.shift();
				if (player_id === void 0) return;
				const pending = this.pending_flights.get(player_id);
				if (!pending) {
					this.schedule_flight_processor(0);
					return;
				}
				log$23.debug(`Querying paced flight API for player ${player_id}`);
				try {
					const response = await query_flights(this.config.key, player_id);
					if (response.blank) throw new Error(`Empty flight response returned for player ${player_id}`);
					if (response.limits) this.last_limits = response.limits;
					let finalResult = response.result;
					if (response.result.current) try {
						const ttl = this.calculate_flight_cache_ttl(response.result);
						await this.cache.update_flight(response.result, ttl);
					} catch (err) {
						log$23.error("Failed to update flight cache", err);
					}
					else {
						log$23.debug(`Start rechecking cycle for player ${player_id}`);
						const now = this.now();
						const next_retry_at = now + RECHECK_RETRY_DELAY;
						const recheck_until = this.flight_recheck_until.get(player_id) ?? now + RECHECK_WINDOW_DURATION;
						const rechecking_response = {
							player_id: response.result.player_id,
							current: null,
							recent_flights: response.result.recent_flights,
							rechecking: true,
							next_retry_at,
							recheck_until
						};
						try {
							const remaining_ttl = Math.max(0, recheck_until - now);
							await this.cache.update_flight(rechecking_response, remaining_ttl);
						} catch (err) {
							log$23.error("Failed to update flight cache during recheck", err);
						}
						finalResult = rechecking_response;
					}
					for (const job of pending) job.resolve(finalResult);
				} catch (err) {
					log$23.error(`Paced flight API query failed for ${player_id}:`, err);
					const apiErr = err;
					if (apiErr?.ff_api_limits) this.last_limits = apiErr.ff_api_limits;
					for (const job of pending) job.reject(err);
				} finally {
					this.pending_flights.delete(player_id);
					this.flight_recheck_until.delete(player_id);
					try {
						await this.cache.clean_expired();
					} catch (err) {
						log$23.error("Failed to clean expired cache entries", err);
					}
					if (this.flight_queue.length > 0) this.schedule_flight_processor(FLIGHT_PACING_DELAY);
				}
			};
			this.get_flights = async (player_id) => {
				log$23.debug(`get_flights called for ${player_id}`);
				if (!this.config.key) return {
					player_id,
					current: null,
					recent_flights: []
				};
				let cached = null;
				try {
					cached = await this.cache.get_flight(player_id);
				} catch (err) {
					log$23.error("Failed to query flight cache", err);
				}
				if (cached) {
					log$23.debug(`Flight cache hit for player ${player_id}`);
					if (cached.rechecking) {
						const now = this.now();
						if (cached.recheck_until && now >= cached.recheck_until) {
							log$23.debug(`Rechecking window expired for player ${player_id}. Finalizing no data.`);
							const final_response = {
								player_id: cached.player_id,
								current: null,
								recent_flights: cached.recent_flights,
								rechecking: false
							};
							try {
								await this.cache.update_flight(final_response, FINALIZED_NO_FLIGHT_TTL);
							} catch (err) {
								log$23.error("Failed to finalize flight cache", err);
							}
							return final_response;
						}
						if (cached.next_retry_at && now >= cached.next_retry_at) {
							log$23.debug(`Retrying API call for player ${player_id} during recheck window`);
							return await this.enqueue_flight_api(player_id, cached.recheck_until);
						}
						return {
							player_id: cached.player_id,
							current: cached.current,
							recent_flights: cached.recent_flights,
							rechecking: true,
							next_retry_at: cached.next_retry_at,
							recheck_until: cached.recheck_until
						};
					}
					return {
						player_id: cached.player_id,
						current: cached.current,
						recent_flights: cached.recent_flights
					};
				}
				log$23.debug(`Flight cache miss for player ${player_id}. Querying API paced.`);
				return await this.enqueue_flight_api(player_id);
			};
			this.complete = () => {
				this.process_cache();
			};
			this.enqueue_cache = (player_id) => {
				log$23.debug(`Enqueuing cache ${player_id}`);
				this.cache_queue.add(player_id);
				this.schedule_cache();
			};
			this.schedule_cache = () => {
				if (this.cache_timer) {
					log$23.debug(`schedule_cache called but job already scheduled`);
					return;
				}
				log$23.debug(`schedule_cache called and job scheduled for ${this.cache_delay} ms`);
				this.cache_timer = this.schedule(this.process_cache, this.cache_delay);
			};
			this.process_cache = async () => {
				if (this.cache_timer) {
					this.clear(this.cache_timer);
					this.cache_timer = null;
				}
				const ids = Array.from(this.cache_queue);
				this.cache_queue.clear();
				if (ids.length <= 0) return;
				let results;
				try {
					results = await this.cache.get(ids);
				} catch {
					results = new Map();
				}
				log$23.debug(`Received ${results.size} cache results`);
				for (const id of ids) {
					const v = results.get(id);
					if (v) {
						log$23.debug("Id", id, "found in cache. Resolving value.");
						this.resolve(id, v);
					} else {
						log$23.debug("Id", id, "not found in cache. Scheduling api call.");
						this.enqueue_api(id);
					}
				}
			};
			this.clear_cache = () => {
				this.cache.delete_db().catch((err) => {
					log$23.error("Failed to delete IndexedDB cache", err);
				});
				check_key_status.clear();
			};
			this.enqueue_api = (player_id) => {
				log$23.debug(`Enqueuing api ${player_id}`);
				this.api_queue.add(player_id);
				this.schedule_api();
			};
			this.schedule_api = (delay = this.api_initial_delay) => {
				if (this.api_timer) {
					log$23.debug(`schedule_api called but job already scheduled`);
					return;
				}
				log$23.debug(`schedule_api called and job scheduled for ${delay} ms`);
				this.api_timer = this.schedule(this.process_api, delay);
			};
			this.process_api = async () => {
				log$23.debug("process_api called");
				if (this.api_timer) {
					this.clear(this.api_timer);
					this.api_timer = null;
				}
				let ids = Array.from(this.api_queue);
				if (ids.length > this.api_max_batch_size) ids = ids.slice(0, this.api_max_batch_size);
				for (const id of ids) this.api_queue.delete(id);
				log$23.debug(`Processing ${ids} api requests`);
				if (ids.length <= 0) {
					log$23.debug("No ids found to query");
					return;
				}
				let next_run = this.api_default_delay;
				let results;
				try {
					log$23.debug(`Calling query_stats with key=*** ids=[${ids}]`);
					results = await this.query(this.config.key, ids);
				} catch (err) {
					log$23.error("Received error response querying ffscouter api:", err);
					for (const id of ids) this.reject(id, err);
					results = {
						result: new Map(),
						blank: true,
						limits: err.ff_api_limits
					};
				}
				log$23.debug(`Received api results: blank=${results.blank}, count=${results.result.size}`);
				if (results.blank) for (const id of ids) this.requeue_api(id);
				else {
					try {
						await this.cache.update(Array.from(results.result.values()));
					} catch (err) {
						log$23.error("Failed to update cache", err);
					}
					for (const id of ids) {
						const v = results.result.get(id);
						if (v) {
							log$23.debug("Id", id, "found in results. Resolving value.");
							this.resolve(id, v);
						} else {
							log$23.debug("Id", id, "not found in results. Resolving no_data.");
							this.resolve(id, {
								player_id: id,
								no_data: true
							});
						}
					}
				}
				if (results.limits) {
					this.last_limits = results.limits;
					next_run = this.calculate_next_api_run(results.limits);
				}
				this.schedule_api(next_run);
				try {
					await this.cache.clean_expired();
				} catch (err) {
					log$23.error("Failed to clean expired cache entries", err);
				}
			};
			this.calculate_next_api_run = (limits) => {
				const ms_left = limits.reset_time.getTime() - this.now();
				let delay;
				if (ms_left < 0) delay = this.api_initial_delay;
				else if (limits.remaining <= 0) delay = ms_left;
				else if (limits.rate_limit * .75 < limits.remaining) delay = this.api_default_delay;
				else delay = ms_left / limits.remaining;
				if (!Number.isFinite(delay)) return this.api_default_delay;
				return Math.max(0, delay);
			};
			this.resolve = (id, value) => {
				const entry = this.pending.get(id);
				if (!entry) return;
				entry.resolve(value);
				this.pending.delete(id);
			};
			this.reject = (id, err) => {
				const entry = this.pending.get(id);
				if (!entry) return;
				entry.reject(err);
				this.pending.delete(id);
			};
			this.requeue_api = (id) => {
				const entry = this.pending.get(id);
				if (!entry) return;
				entry.api_attempts++;
				if (entry.api_attempts > this.api_attempts) {
					this.reject(id, new Error(`Too many failed attempts to get stats for ${id}.`));
					return false;
				}
				this.enqueue_api(id);
				return true;
			};
			this.add_analytics_entry = async (feature, player_id, status) => {
				if (!this.config.analytics_enabled) return;
				try {
					const url = window.location.origin + window.location.pathname;
					const params = window.location.search;
					const hash = window.location.hash;
					await this.cache.add_analytics({
						feature,
						player_id,
						status,
						url,
						params,
						hash
					});
				} catch (err) {
					log$23.error("Failed to add analytics entry", err);
				}
			};
			this.get_analytics_entries = async () => {
				try {
					return await this.cache.get_analytics();
				} catch (err) {
					log$23.error("Failed to get analytics entries", err);
					return [];
				}
			};
			this.get_aggregated_analytics = async () => {
				const entries = await this.get_analytics_entries();
				const aggregationMap = new Map();
				for (const entry of entries) {
					let param = "";
					if (entry.params) param = getParamFast(entry.params, "sid") || getParamFast(entry.params, "step") || "";
					if (!param && entry.hash) {
						let hashClean = entry.hash;
						if (hashClean.startsWith("#/")) hashClean = hashClean.slice(2);
						else if (hashClean.startsWith("#") || hashClean.startsWith("/")) hashClean = hashClean.slice(1);
						if (!hashClean.startsWith("!") && !hashClean.startsWith("?")) hashClean = `?${hashClean}`;
						param = getParamFast(hashClean, "sid") || getParamFast(hashClean, "step") || "";
					}
					const key = `${entry.url}|${param}|${entry.feature}|${entry.status}`;
					const existing = aggregationMap.get(key);
					if (existing) existing.count++;
					else aggregationMap.set(key, {
						url: entry.url,
						param: param || "-",
						feature: entry.feature,
						status: entry.status,
						count: 1
					});
				}
				return Array.from(aggregationMap.values());
			};
			this.clear_analytics = async () => {
				try {
					await this.cache.clear_analytics();
				} catch (err) {
					log$23.error("Failed to clear analytics entries", err);
				}
			};
			this.config = config;
			this.now = options.now ?? (() => Date.now());
			this.query = options.query ?? ((key, ids) => query_stats(key, ids));
			if (cache) this.cache = cache;
		}
		get analytics_enabled() {
			return this.config.analytics_enabled;
		}
	};
	var ffscouter = new FFScouter(ffconfig);
	init_ffconfig();
	init_logger();
	var log$22 = logger_default.child("bounty-board");
	var BOUNTY_BOARD_FRESHNESS_FLOOR_MS = 6e4;
	var BOUNTY_BOARD_EXPIRY_MS = 6e5;
	var BOARD_CACHE_KEY = "board";
	var BOARD_FAILURE_KEY = "failure";
	var TRANSIENT_RETRY_BASE_MS = 3e4;
	var TRANSIENT_RETRY_CAP_MS = 48e4;
	var FAILURE_RECORD_LINGER_MS = 36e5;
	var rebuild_failure_error = (failure) => {
		return failure.ff_api_error ? new FFApiError(failure.message, { ff_api_error: failure.ff_api_error }) : new Error(failure.message);
	};
	var BountyBoardCache = class {
		constructor(config, options = {}) {
			this.inflight = null;
			this.board_writes = Promise.resolve();
			this.read = async (key) => {
				try {
					return await this.cache.get_bounty_board(key);
				} catch (err) {
					log$22.error(`Failed to read bounty board cache '${key}'`, err);
					return null;
				}
			};
			this.write = async (key, value, expiry) => {
				try {
					await this.cache.put_bounty_board(key, value, expiry);
				} catch (err) {
					log$22.error(`Failed to write bounty board cache '${key}'`, err);
				}
			};
			this.with_board_lock = (fn) => {
				const run = this.board_writes.then(fn);
				this.board_writes = run.catch(() => {});
				return run;
			};
			this.remove = async (key) => {
				try {
					await this.cache.delete_bounty_board(key);
				} catch (err) {
					log$22.error(`Failed to delete bounty board cache '${key}'`, err);
				}
			};
			this.get_board = async () => {
				if (this.inflight !== null) return this.inflight;
				this.inflight = this.load_board();
				try {
					return await this.inflight;
				} finally {
					this.inflight = null;
				}
			};
			this.load_board = async () => {
				const cached = (await this.read(BOARD_CACHE_KEY))?.value;
				if (cached && this.now() - cached.fetched_at < 6e4) return cached.response;
				const failure = (await this.read(BOARD_FAILURE_KEY))?.value;
				if (failure && this.now() < failure.next_retry_at) throw rebuild_failure_error(failure);
				return this.fetch_board();
			};
			this.submit_claim = async (target, referrer_player_id) => {
				if (!this.config.key) throw new Error("No API key configured");
				const resp = await this.submit(this.config.key, target, referrer_player_id);
				if (resp.blank) throw new Error("Empty bounty claim response");
				const fold = async () => {
					const cached = await this.read(BOARD_CACHE_KEY);
					if (cached) await this.write(BOARD_CACHE_KEY, {
						response: {
							board: cached.value.response.board,
							claims: resp.result.claims
						},
						fetched_at: cached.value.fetched_at
					}, cached.expiry);
				};
				await this.with_board_lock(fold);
				await this.remove(BOARD_FAILURE_KEY);
				return resp.result;
			};
			this.clear_failure = () => {
				return this.remove(BOARD_FAILURE_KEY);
			};
			this.refresh = async () => {
				try {
					await this.get_board();
				} catch (err) {
					log$22.error("Bounty board refresh failed", err);
				}
			};
			this.fetch_board = async () => {
				if (!this.config.key) throw new Error("No API key configured");
				try {
					const resp = await this.query(this.config.key);
					if (resp.blank) throw new Error("Empty bounty board response");
					const now = this.now();
					await this.with_board_lock(() => this.write(BOARD_CACHE_KEY, {
						response: resp.result,
						fetched_at: now
					}, now + BOUNTY_BOARD_EXPIRY_MS));
					await this.remove(BOARD_FAILURE_KEY);
					return resp.result;
				} catch (err) {
					await this.record_failure(err);
					throw err;
				}
			};
			this.record_failure = async (err) => {
				const api_error = err instanceof FFApiError ? err : null;
				const coded = api_error?.ff_api_error;
				const status = api_error?.ff_http_status;
				const rate_limited = coded?.code === 21;
				const persistent = !rate_limited && coded !== void 0 && (status === void 0 || status < 500);
				let fail_count = 0;
				let retry_delay;
				if (rate_limited) retry_delay = Math.max(BOUNTY_BOARD_FRESHNESS_FLOOR_MS, (coded?.retry_after_seconds ?? 0) * 1e3);
				else if (persistent) retry_delay = BOUNTY_BOARD_FRESHNESS_FLOOR_MS;
				else {
					const prev = (await this.read(BOARD_FAILURE_KEY))?.value;
					fail_count = (prev?.transient ? prev.fail_count : 0) + 1;
					retry_delay = Math.min(TRANSIENT_RETRY_BASE_MS * 2 ** (fail_count - 1), TRANSIENT_RETRY_CAP_MS);
				}
				const next_retry_at = this.now() + retry_delay;
				await this.write(BOARD_FAILURE_KEY, {
					message: err instanceof Error ? err.message : String(err),
					ff_api_error: coded,
					transient: !rate_limited && !persistent,
					fail_count,
					next_retry_at
				}, next_retry_at + FAILURE_RECORD_LINGER_MS);
			};
			this.config = config;
			this.now = options.now ?? Date.now;
			this.cache = options.cache ?? new FFCache("FFSV3-cache", { now: this.now });
			this.query = options.query ?? query_bounty_seller_board;
			this.submit = options.submit ?? submit_bounty_seller_claim;
		}
	};
	var bounty_board_cache = new BountyBoardCache(ffconfig);
	init_logger();
	var log$21 = logger_default.child("ui");
	var TOAST_LEVEL = function(TOAST_LEVEL) {
		TOAST_LEVEL[TOAST_LEVEL["DEBUG"] = 0] = "DEBUG";
		TOAST_LEVEL[TOAST_LEVEL["INFO"] = 1] = "INFO";
		TOAST_LEVEL[TOAST_LEVEL["WARNING"] = 2] = "WARNING";
		TOAST_LEVEL[TOAST_LEVEL["ERROR"] = 3] = "ERROR";
		return TOAST_LEVEL;
	}({});
	var TOAST_COLOURS = {
		[0]: "blue",
		[1]: "green",
		[2]: "orange",
		[3]: "#c62828"
	};
	function get_toast_colour(level) {
		return TOAST_COLOURS[level];
	}
	function toast(message, level = 1) {
		const existing = document.getElementById("ffscouter-toast");
		if (existing) existing.remove();
		const toast = document.createElement("div");
		toast.id = "ffscouter-toast";
		toast.style.position = "fixed";
		toast.style.bottom = "30px";
		toast.style.left = "50%";
		toast.style.transform = "translateX(-50%)";
		toast.style.color = "#fff";
		toast.style.padding = "8px 16px";
		toast.style.borderRadius = "8px";
		toast.style.fontSize = "14px";
		toast.style.boxShadow = "0 2px 12px rgba(0,0,0,0.2)";
		toast.style.zIndex = "2147483647";
		toast.style.opacity = "1";
		toast.style.transition = "opacity 0.5s";
		toast.style.display = "flex";
		toast.style.alignItems = "center";
		toast.style.gap = "10px";
		const closeBtn = document.createElement("button");
		closeBtn.textContent = "×";
		closeBtn.style.cursor = "pointer";
		closeBtn.style.marginLeft = "8px";
		closeBtn.style.fontWeight = "bold";
		closeBtn.style.fontSize = "18px";
		closeBtn.style.background = "none";
		closeBtn.style.border = "none";
		closeBtn.style.color = "inherit";
		closeBtn.style.padding = "0";
		closeBtn.style.lineHeight = "1";
		closeBtn.setAttribute("aria-label", "Close");
		closeBtn.onclick = () => toast.remove();
		toast.style.background = get_toast_colour(level);
		const msg = document.createElement("span");
		if (message === "Invalid API key. Please sign up at ffscouter.com to use this service") msg.innerHTML = "FairFight Scouter V2: Invalid API key. Please sign up at <a href=\"https://ffscouter.com\" target=\"_blank\" style=\"color: #fff; text-decoration: underline; font-weight: bold;\">ffscouter.com</a> to use this service. Register the API key with the script.";
		else msg.textContent = `FairFight Scouter V2: ${message}`;
		log$21.info("[FFScouter V2] Toast: ", message);
		toast.appendChild(msg);
		toast.appendChild(closeBtn);
		document.body.appendChild(toast);
		setTimeout(() => {
			if (toast.parentNode) {
				toast.style.opacity = "0";
				setTimeout(() => toast.remove(), 500);
			}
		}, 4e3);
	}
	function submit_claim_with_toast(target, success_message) {
		return bounty_board_cache.submit_claim(target).then(() => {
			toast(success_message);
			return true;
		}, (err) => {
			toast(api_error_message(err), TOAST_LEVEL.ERROR);
			return false;
		});
	}
	var react_exports = __exportAll({
		Children: () => Children,
		Fragment: () => Fragment,
		StrictMode: () => StrictMode,
		Suspense: () => Suspense,
		cloneElement: () => cloneElement,
		createContext: () => createContext,
		createElement: () => createElement,
		createRef: () => createRef,
		default: () => ReactProxy,
		isValidElement: () => isValidElement,
		memo: () => memo,
		startTransition: () => startTransition,
		useCallback: () => useCallback,
		useContext: () => useContext,
		useDebugValue: () => useDebugValue,
		useDeferredValue: () => useDeferredValue,
		useEffect: () => useEffect,
		useId: () => useId,
		useImperativeHandle: () => useImperativeHandle,
		useLayoutEffect: () => useLayoutEffect,
		useMemo: () => useMemo,
		useReducer: () => useReducer,
		useRef: () => useRef,
		useState: () => useState,
		useSyncExternalStore: () => useSyncExternalStore,
		useTransition: () => useTransition
	});
	var ReactProxy;
	var useState;
	var useEffect;
	var useLayoutEffect;
	var useRef;
	var useCallback;
	var useMemo;
	var useContext;
	var useReducer;
	var useId;
	var useDebugValue;
	var useDeferredValue;
	var useTransition;
	var useSyncExternalStore;
	var useImperativeHandle;
	var createElement;
	var createContext;
	var createRef;
	var memo;
	var cloneElement;
	var isValidElement;
	var startTransition;
	var Fragment;
	var StrictMode;
	var Suspense;
	var Children;
	var init_react = __esmMin((() => {
		init_react_loader();
		ReactProxy = new Proxy({}, { get(_, prop) {
			return getReact()[prop];
		} });
		useState = ((...args) => getReact().useState(...args));
		useEffect = ((...args) => getReact().useEffect(...args));
		useLayoutEffect = ((...args) => getReact().useLayoutEffect(...args));
		useRef = ((...args) => getReact().useRef(...args));
		useCallback = ((...args) => getReact().useCallback(...args));
		useMemo = ((...args) => getReact().useMemo(...args));
		useContext = ((...args) => getReact().useContext(...args));
		useReducer = ((...args) => getReact().useReducer(...args));
		useId = (() => getReact().useId());
		useDebugValue = ((...args) => getReact().useDebugValue(...args));
		useDeferredValue = ((...args) => getReact().useDeferredValue(...args));
		useTransition = (() => getReact().useTransition());
		useSyncExternalStore = ((...args) => getReact().useSyncExternalStore(...args));
		useImperativeHandle = ((...args) => getReact().useImperativeHandle(...args));
		createElement = ((...args) => getReact().createElement(...args));
		createContext = ((...args) => getReact().createContext(...args));
		createRef = (() => getReact().createRef());
		memo = ((...args) => getReact().memo(...args));
		cloneElement = ((...args) => getReact().cloneElement(...args));
		isValidElement = ((...args) => getReact().isValidElement(...args));
		startTransition = ((...args) => getReact().startTransition(...args));
		Fragment = new Proxy({}, { get: (_, prop) => getReact().Fragment[prop] });
		StrictMode = new Proxy({}, { get: (_, prop) => getReact().StrictMode[prop] });
		Suspense = new Proxy({}, { get: (_, prop) => getReact().Suspense[prop] });
		Children = new Proxy({}, { get: (_, prop) => getReact().Children[prop] });
	}));
	init_react();
	var info_line_module_default = {
		"ffscouter-info-line__label": "_ffscouter-info-line__label_aofgj_1",
		"ffscouter-info-line__badge": "_ffscouter-info-line__badge_aofgj_8",
		"ffscouter-info-line__premium-upgrade": "_ffscouter-info-line__premium-upgrade_aofgj_15",
		"ffscouter-info-line__freshness-trigger": "_ffscouter-info-line__freshness-trigger_aofgj_44",
		"ffscouter-explainer-glyph": "_ffscouter-explainer-glyph_aofgj_64",
		"ffscouter-explainer-card": "_ffscouter-explainer-card_aofgj_90",
		"ffscouter-explainer-card__close": "_ffscouter-explainer-card__close_aofgj_140"
	};
	var GUIDE_URL = "https://ffscouter.com/guides/fair-fight-explained";
	var FAQ_URL = "https://ffscouter.com/faq#profile-stats-old-inaccurate";
	var INFO_GLYPH_COLOR = "#607d8b";
	function ExplainerGlyphButton({ open, onToggle }) {
		return jsx("button", {
			type: "button",
			className: info_line_module_default["ffscouter-explainer-glyph"],
			"aria-expanded": open,
			"aria-label": "Explain this estimate",
			onClick: onToggle,
			children: jsxs("svg", {
				viewBox: "0 0 20 20",
				"aria-hidden": "true",
				children: [
					jsx("circle", {
						cx: 10,
						cy: 10,
						r: 9,
						fill: INFO_GLYPH_COLOR,
						stroke: "#000000",
						strokeWidth: 1.5
					}),
					jsx("circle", {
						cx: 10,
						cy: 5.8,
						r: 1.6,
						fill: "#ffffff"
					}),
					jsx("rect", {
						x: 8.6,
						y: 8.4,
						width: 2.8,
						height: 7.2,
						rx: 1.4,
						fill: "#ffffff"
					})
				]
			})
		});
	}
	function GuideLink$1() {
		return jsx("a", {
			href: GUIDE_URL,
			target: "_blank",
			rel: "noopener noreferrer",
			children: "Read how it works"
		});
	}
	function FaqLink() {
		return jsx("a", {
			href: FAQ_URL,
			target: "_blank",
			rel: "noopener noreferrer",
			children: "More in the FAQ"
		});
	}
	function dynamic_line(data) {
		const source = extract_source(data);
		const label = get_source_marker(source)?.label ?? (source === "bss" ? "Fair Fight data" : null);
		const age = format_age_phrase(extract_last_updated(data));
		const agePhrase = age === "" ? "less than a day old" : `${age} old`;
		return label ? `This player's estimate comes from ${label} and is ${agePhrase}.` : `This player's estimate is ${agePhrase}.`;
	}
	function EstimateExplainerCard({ data, onClose }) {
		return jsxs("div", {
			className: info_line_module_default["ffscouter-explainer-card"],
			children: [jsx("button", {
				type: "button",
				className: info_line_module_default["ffscouter-explainer-card__close"],
				"aria-label": "Close",
				onClick: onClose,
				children: "×"
			}), data ? jsxs(Fragment$1, { children: [
				jsx("p", { children: jsx("strong", { children: dynamic_line(data) }) }),
				jsxs("p", { children: [
					"Estimates come from Fair Fight scores recorded when FFScouter users attack this player. Only recent attacks with a Fair Fight score between roughly 1.05 and 3.00 count. If nobody has landed a qualifying attack lately, the estimate simply ages. ",
					jsx(GuideLink$1, {}),
					"."
				] }),
				jsxs("p", { children: [
					"Be more cautious with estimates over 28 days old and with brand-new players. ",
					jsx(FaqLink, {}),
					"."
				] })
			] }) : jsxs(Fragment$1, { children: [
				jsx("p", { children: jsx("strong", { children: "FFScouter has no estimate for this player yet." }) }),
				jsxs("p", { children: [
					"Estimates come from Fair Fight scores recorded when FFScouter users attack a player. Only recent attacks with a Fair Fight score between roughly 1.05 and 3.00 count, so there's no estimate when no FFScouter user has attacked this player, or when their fights fell outside that range. ",
					jsx(GuideLink$1, {}),
					"."
				] }),
				jsxs("p", { children: [
					"Brand-new players and rarely-attacked players often have no estimate at all. ",
					jsx(FaqLink, {}),
					"."
				] })
			] })]
		});
	}
	function SourceMarkerIcon({ marker, className }) {
		return jsxs("svg", {
			className: className ?? "ffscouter-inline-source-marker",
			viewBox: SOURCE_MARKER_VIEWBOX,
			role: "img",
			"aria-label": marker.label,
			children: [jsx("title", { children: marker.label }), marker.icon === "spy" ? jsxs(Fragment$1, { children: [jsx("circle", {
				cx: SPY_ICON_LENS.cx,
				cy: SPY_ICON_LENS.cy,
				r: SPY_ICON_LENS.r,
				fill: SPY_ICON_COLOR,
				stroke: "#000000",
				strokeWidth: 1.5
			}), jsx("line", {
				x1: SPY_ICON_HANDLE.x1,
				y1: SPY_ICON_HANDLE.y1,
				x2: SPY_ICON_HANDLE.x2,
				y2: SPY_ICON_HANDLE.y2,
				stroke: "#000000",
				strokeWidth: 2.5,
				strokeLinecap: "round"
			})] }) : jsx("path", {
				d: PREMIUM_ICON_PATH_D,
				fill: PREMIUM_ICON_COLOR,
				stroke: "#000000",
				strokeWidth: 1.2,
				strokeLinejoin: "round"
			})]
		});
	}
	init_logger();
	var log$20 = logger_default.child("ui");
	var PREMIUM_UPGRADE_URL$1 = "https://ffscouter.com/premium";
	function FFHeaderLine({ playerId, showExplainer = false }) {
		const [data, setData] = useState(null);
		const [isPremium, setIsPremium] = useState(null);
		const [premiumLoading, setPremiumLoading] = useState(false);
		const [explainerOpen, setExplainerOpen] = useState(false);
		const toggleExplainer = () => setExplainerOpen((open) => !open);
		useEffect(() => {
			let cancelled = false;
			ffscouter.get(playerId).then((result) => {
				if (!cancelled) setData(result);
			}).catch((err) => {
				log$20.error(err);
			});
			return () => {
				cancelled = true;
			};
		}, [playerId]);
		useEffect(() => {
			if (!data) return;
			setPremiumLoading(true);
			let cancelled = false;
			check_key_status.is_premium().then((premium) => {
				if (!cancelled) setIsPremium(premium);
			}).catch((err) => {
				log$20.error(err);
			}).finally(() => {
				if (!cancelled) setPremiumLoading(false);
			});
			return () => {
				cancelled = true;
			};
		}, [data]);
		if (data === null) return jsxs(Fragment$1, { children: [jsx("span", {
			className: info_line_module_default["ffscouter-info-line__label"],
			children: "FairFight:"
		}), jsx("span", {
			style: { fontStyle: "italic" },
			children: "Loading..."
		})] });
		if (data.no_data) return jsxs(Fragment$1, { children: [
			jsx("span", {
				className: info_line_module_default["ffscouter-info-line__label"],
				children: "FairFight:"
			}),
			jsx("span", {
				className: info_line_module_default["ffscouter-info-line__badge"],
				style: {
					background: "#444",
					color: "#fff"
				},
				children: "No data"
			}),
			showExplainer && jsxs(Fragment$1, { children: [jsx(ExplainerGlyphButton, {
				open: explainerOpen,
				onToggle: toggleExplainer
			}), explainerOpen && jsx(EstimateExplainerCard, {
				data: null,
				onClose: () => setExplainerOpen(false)
			})] })
		] });
		const ffString = format_ff_score(data);
		const difficulty = format_difficulty_text(data);
		const fresh = format_relative_time(extract_last_updated(data));
		const backgroundColor = get_ff_colour(data);
		const textColor = get_contrast_color(backgroundColor);
		const sourceMarker = get_source_marker(extract_source(data));
		let extraDetailsLine = null;
		if (data.distribution?.distribution_human) {
			const ageStr = format_relative_time(data.distribution.last_updated);
			extraDetailsLine = jsxs("span", {
				style: {
					display: "block",
					marginTop: "2px",
					fontSize: "12px",
					fontStyle: "normal"
				},
				children: [jsx("span", {
					className: info_line_module_default["ffscouter-info-line__label"],
					children: "Top Stats:"
				}), jsxs("span", {
					style: { fontWeight: "normal" },
					children: [
						data.distribution.distribution_human,
						" ",
						ageStr
					]
				})]
			});
		} else if (premiumLoading) extraDetailsLine = null;
		else if (isPremium === false && data.premium_insights_available) extraDetailsLine = jsx("span", {
			className: info_line_module_default["ffscouter-info-line__premium-upgrade"],
			children: jsx("a", {
				href: PREMIUM_UPGRADE_URL$1,
				target: "_blank",
				rel: "noopener noreferrer",
				style: {
					fontWeight: "bold",
					textDecoration: "underline"
				},
				children: "Premium Data Available - Upgrade To View"
			})
		});
		const freshNode = showExplainer && fresh !== "" ? jsx("button", {
			type: "button",
			className: info_line_module_default["ffscouter-info-line__freshness-trigger"],
			"aria-expanded": explainerOpen,
			onClick: toggleExplainer,
			children: fresh
		}) : fresh;
		return jsxs(Fragment$1, { children: [
			jsx("span", {
				className: info_line_module_default["ffscouter-info-line__label"],
				children: "FairFight:"
			}),
			jsxs("span", {
				className: info_line_module_default["ffscouter-info-line__badge"],
				style: {
					background: backgroundColor,
					color: textColor
				},
				children: [
					ffString,
					" (",
					difficulty,
					") ",
					freshNode
				]
			}),
			sourceMarker && jsx(SourceMarkerIcon, { marker: sourceMarker }),
			showExplainer && jsx(ExplainerGlyphButton, {
				open: explainerOpen,
				onToggle: toggleExplainer
			}),
			jsxs("span", {
				style: {
					fontSize: "11px",
					fontWeight: "normal",
					marginLeft: "6px",
					verticalAlign: "middle",
					fontStyle: "italic"
				},
				children: ["Est. Stats: ", jsx("span", { children: extract_bs_estimate_human(data) })]
			}),
			extraDetailsLine,
			showExplainer && explainerOpen && jsx(EstimateExplainerCard, {
				data,
				onClose: () => setExplainerOpen(false)
			})
		] });
	}
	var SILENCE_KEY = "bounty_attack_silenced";
	var SILENCE_DURATION = {
		amount: 1,
		unit: Time.Hours
	};
	SILENCE_DURATION.amount * SILENCE_DURATION.unit;
	function is_attack_bounty_silenced() {
		return storage_default.has(SILENCE_KEY);
	}
	function silence_attack_bounty() {
		storage_default.set(SILENCE_KEY, true, SILENCE_DURATION);
	}
	function clear_attack_bounty_silence() {
		storage_default.remove(SILENCE_KEY);
	}
	init_ffconfig();
	init_logger();
	var log$19 = logger_default.child("dom");
	var ID_PARAMS = ["XID", "user2ID"];
	var XID_TARGET_REGEX = /.*XID=(?<target_id>\d+)/;
	var USER_ID_TARGET_REGEX = /.*userId=(?<target_id>\d+)/;
	var ACTIVITY_STATUS_REGEX = / is (online|offline|idle)$/i;
	var GaugeAttachMode = function(GaugeAttachMode) {
		GaugeAttachMode["HONOR_BAR"] = "honor-bar";
		GaugeAttachMode["FALLBACK"] = "fallback";
		return GaugeAttachMode;
	}({});
	function extract_id_from_url(url) {
		let search;
		try {
			search = new URL(url).searchParams;
		} catch {
			return null;
		}
		for (const param of ID_PARAMS) {
			const v = search.get(param);
			if (!v) continue;
			const id = Number.parseInt(v, 10);
			if (Number.isSafeInteger(id) && id > 0) return id;
		}
		return null;
	}
	function torn_page(page, params = {}, match_hash = []) {
		if (!window.location.href.startsWith(`https://www.torn.com/${page}.php`)) return false;
		const search = new URLSearchParams(window.location.search);
		let sid_match = true;
		let step_match = true;
		let page_match = true;
		if (params.sid) {
			const page_sid = search.get("sid");
			sid_match = page_sid !== null && params.sid === page_sid;
		}
		if (params.step) {
			const page_step = search.get("step");
			step_match = page_step !== null && params.step === page_step;
		}
		if (params.page) {
			const page_page = search.get("page");
			page_match = page_page !== null && params.page === page_page;
		}
		if (!sid_match || !step_match || !page_match) return false;
		let hash_match = false;
		if (match_hash.length === 0) hash_match = true;
		else {
			const hash = window.location.hash;
			for (const h of match_hash) {
				if (h.endsWith("*")) {
					const stripped = h.slice(0, -1);
					if (hash.startsWith(stripped)) {
						hash_match = true;
						break;
					}
				}
				if (hash === h) {
					hash_match = true;
					break;
				}
			}
		}
		return sid_match && step_match && page_match && hash_match;
	}
	function make_arrow(d) {
		const fill = get_ff_arrow_colour(d);
		const div = document.createElement("div");
		div.innerHTML = `<svg version="1.2" id="Layer_1" x="0px" y="0px" width="20" height="13" viewBox="${FF_ARROW_VIEWBOX}" xml:space="preserve" xmlns:xlink="http://www.w3.org/1999/xlink" xmlns="http://www.w3.org/2000/svg" xmlns:svg="http://www.w3.org/2000/svg">
	<path fill-rule="evenodd" fill="${fill}" stroke="#000000" d="${FF_ARROW_PATH_D}" id="path1" style="display:inline;stroke-width:${ffconfig.gauge_marker_border_width};"/>
</svg>`;
		if (!div.firstChild || !(div.firstChild instanceof SVGElement)) throw new Error("Wasn't able to extract just created SVG out of div element");
		const svg = div.firstChild;
		svg.classList.add("ffscouter-arrow");
		return svg;
	}
	function make_source_marker_svg(marker, className) {
		const div = document.createElement("div");
		const inner = marker.icon === "spy" ? `<circle cx="${SPY_ICON_LENS.cx}" cy="${SPY_ICON_LENS.cy}" r="${SPY_ICON_LENS.r}" fill="${SPY_ICON_COLOR}" stroke="#000000" stroke-width="1.5" />
         <line x1="${SPY_ICON_HANDLE.x1}" y1="${SPY_ICON_HANDLE.y1}" x2="${SPY_ICON_HANDLE.x2}" y2="${SPY_ICON_HANDLE.y2}" stroke="#000000" stroke-width="2.5" stroke-linecap="round" />` : `<path d="${PREMIUM_ICON_PATH_D}" fill="${PREMIUM_ICON_COLOR}" stroke="#000000" stroke-width="1.2" stroke-linejoin="round" />`;
		div.innerHTML = `<svg class="${className}" viewBox="${SOURCE_MARKER_VIEWBOX}" role="img" aria-label="${marker.label}">
    <title>${marker.label}</title>
    ${inner}
  </svg>`;
		if (!div.firstChild || !(div.firstChild instanceof SVGElement)) throw new Error("Wasn't able to extract source marker SVG out of div element");
		return div.firstChild;
	}
	function make_source_marker_badge(d) {
		const marker = get_source_marker(extract_source(d));
		if (!marker) return null;
		return make_source_marker_svg(marker, "ffscouter-source-marker");
	}
	function make_stat_icon_svg(stat, fill, className) {
		const geo = STAT_ICON_GEOMETRY[stat];
		const label = STAT_ICON_LABELS[stat];
		const div = document.createElement("div");
		div.innerHTML = `<svg class="${className}" viewBox="${geo.viewBox}" role="img" aria-label="${label}">
    <title>${label}</title>
    <g transform="${geo.transform}"><path d="${geo.d}" fill="${fill}" /></g>
  </svg>`;
		if (!div.firstChild || !(div.firstChild instanceof SVGElement)) throw new Error("Wasn't able to extract stat icon SVG out of div element");
		return div.firstChild;
	}
	var BUBBLE_FONT_SIZE_PX = 8.5;
	var BUBBLE_MIN_WIDTH_EM = 2.5882;
	var BUBBLE_PADDING_EM = .4706;
	var BUBBLE_FONT_FAMILY = "Geneva, Arial, sans-serif";
	var BUBBLE_WIDTH_SAFETY_PX = 1;
	var measure_canvas_ctx;
	function get_measure_canvas_ctx() {
		if (measure_canvas_ctx === void 0) measure_canvas_ctx = document.createElement("canvas").getContext("2d");
		return measure_canvas_ctx;
	}
	var bubble_width_cache = new Map();
	function measure_bubble_width(text) {
		const scale = ffconfig.gauge_marker_scale / 100;
		const border_width = ffconfig.gauge_marker_border_width * scale;
		const cache_key = `${text}|${scale}|${border_width}`;
		const cached = bubble_width_cache.get(cache_key);
		if (cached !== void 0) return cached;
		const font_size = BUBBLE_FONT_SIZE_PX * scale;
		const ctx = get_measure_canvas_ctx();
		let text_width = 0;
		if (ctx) {
			ctx.font = `bold ${font_size}px ${BUBBLE_FONT_FAMILY}`;
			text_width = ctx.measureText(text).width;
		}
		const padding = BUBBLE_PADDING_EM * font_size;
		const min_width = BUBBLE_MIN_WIDTH_EM * font_size;
		const width = Math.max(min_width, text_width + padding * 2) + border_width * 2 + BUBBLE_WIDTH_SAFETY_PX;
		bubble_width_cache.set(cache_key, width);
		return width;
	}
	function measure_marker_width(marker) {
		const bubble = marker.querySelector(".ffscouter-bubble");
		if (!bubble) return null;
		return measure_bubble_width(bubble.textContent ?? "");
	}
	function make_marker(d) {
		const markerType = ffconfig.gauge_marker_type;
		let shape;
		if (markerType === GaugeMarkerType.BUBBLE_FF || markerType === GaugeMarkerType.BUBBLE_ESTIMATE) {
			const fill = get_ff_arrow_colour(d);
			const contrastColor = get_contrast_color(fill);
			const bubble = document.createElement("div");
			bubble.classList.add("ffscouter-bubble");
			bubble.style.backgroundColor = fill;
			bubble.style.color = contrastColor;
			bubble.style.borderWidth = `${ffconfig.gauge_marker_border_width * (ffconfig.gauge_marker_scale / 100)}px`;
			if (markerType === GaugeMarkerType.BUBBLE_FF) bubble.textContent = extract_ff(d).toFixed(2);
			else bubble.textContent = extract_bs_estimate_human(d) || "N/A";
			shape = bubble;
		} else shape = make_arrow(d);
		const wrapper = document.createElement("div");
		wrapper.classList.add("ffscouter-marker-wrapper");
		wrapper.appendChild(shape);
		const badge = make_source_marker_badge(d);
		if (badge) wrapper.appendChild(badge);
		return wrapper;
	}
	function add_ff_arrow(element, featureName, attachMode) {
		const player_id = get_player_id_in_element(element);
		if (!player_id) return;
		if (element.querySelector(".ffscouter-gauge") || element.classList.contains("ffscouter-gauge")) {
			ffscouter.add_analytics_entry(featureName, player_id, "ignored");
			return;
		}
		ffscouter.get(player_id).then((d) => {
			if (d.no_data) return;
			if (element.querySelector(".ffscouter-gauge") || element.classList.contains("ffscouter-gauge")) {
				ffscouter.add_analytics_entry(featureName, player_id, "ignored");
				return;
			}
			const isBubbleMarker = ffconfig.gauge_marker_type === GaugeMarkerType.BUBBLE_FF || ffconfig.gauge_marker_type === GaugeMarkerType.BUBBLE_ESTIMATE;
			let percent = ff_to_percent(d);
			if (isBubbleMarker) {
				if (ffconfig.gauge_marker_justify === GaugeMarkerJustify.LEFT) percent = 0;
				else if (ffconfig.gauge_marker_justify === GaugeMarkerJustify.RIGHT) percent = 100;
			}
			element.classList.add("ffscouter-gauge");
			element.style.setProperty("--band-percent", `${percent}`);
			element.setAttribute("data-ffscouter-attach-mode", attachMode);
			element.setAttribute("data-ffscouter-band-side", percent > 50 ? "right" : "left");
			document.body.style.setProperty("--ffscouter-marker-scale", `${ffconfig.gauge_marker_scale / 100}`);
			const existing = element.querySelector(".ffscouter-marker-wrapper");
			if (existing) existing.remove();
			const width = measure_marker_width(element.appendChild(make_marker(d)));
			if (width !== null) element.style.setProperty("--ffscouter-marker-actual-width", `${width}px`);
			ffscouter.add_analytics_entry(featureName, player_id, "applied");
		}).catch((err) => {
			log$19.error(err);
		});
	}
	function has_href(el) {
		return el instanceof HTMLAnchorElement;
	}
	function extract_target_id(href, r) {
		const groups = href.match(r)?.groups;
		if (groups?.target_id) return Number.parseInt(groups.target_id, 10);
		return null;
	}
	function get_player_id_in_element(element) {
		const parent = element.parentElement;
		if (has_href(parent)) {
			const xid = extract_target_id(parent.href, XID_TARGET_REGEX);
			if (xid) return xid;
		}
		const anchors = element.getElementsByTagName("a");
		for (const anchor of anchors) {
			const xid = extract_target_id(anchor.href, XID_TARGET_REGEX);
			if (xid) return xid;
			const userid = extract_target_id(anchor.href, USER_ID_TARGET_REGEX);
			if (userid) return userid;
		}
		if (has_href(element)) {
			const xid = extract_target_id(element.href, XID_TARGET_REGEX);
			if (xid) return xid;
			const userid = extract_target_id(element.href, USER_ID_TARGET_REGEX);
			if (userid) return userid;
		}
		const parent_anchor = element.closest("a");
		if (parent_anchor) {
			const xid = extract_target_id(parent_anchor.href, XID_TARGET_REGEX);
			if (xid) return xid;
			const userid = extract_target_id(parent_anchor.href, USER_ID_TARGET_REGEX);
			if (userid) return userid;
		}
		return null;
	}
	var seenUnknownActivityLabels = new Set();
	function get_activity_status(row) {
		const label = row.querySelector("[class*=\"userStatusWrap\"]")?.getAttribute("aria-label") || "";
		const status = label.match(ACTIVITY_STATUS_REGEX)?.[1];
		if (!status) {
			if (!seenUnknownActivityLabels.has(label)) {
				seenUnknownActivityLabels.add(label);
				log$19.warn(`Unrecognized activity aria-label: "${label}"`);
			}
			return "unknown";
		}
		return status.toLowerCase();
	}
	function apply_ff_gauge_selector(node_list, featureName, attachMode) {
		for (const node of node_list) add_ff_arrow(node, featureName, attachMode);
	}
	function apply_ff_gauge(element, featureName, attachMode) {
		if (!(element instanceof HTMLElement)) return;
		add_ff_arrow(element, featureName, attachMode);
	}
	async function wait_for_element(querySelector, timeout, root, options = {}) {
		const existingElement = document.querySelector(querySelector);
		if (existingElement) return existingElement;
		const { signal } = options;
		if (signal?.aborted) return null;
		return new Promise((resolve) => {
			let timer;
			const observer = new MutationObserver(() => {
				const element = document.querySelector(querySelector);
				if (element) {
					cleanup();
					resolve(element);
				}
			});
			const target_root = root ?? document.body;
			observer.observe(target_root, {
				childList: true,
				subtree: true
			});
			if (timeout) timer = setTimeout(() => {
				cleanup();
				resolve(null);
			}, timeout);
			const onAbort = () => {
				cleanup();
				resolve(null);
			};
			signal?.addEventListener("abort", onAbort);
			function cleanup() {
				observer.disconnect();
				if (timer) clearTimeout(timer);
				signal?.removeEventListener("abort", onAbort);
			}
		});
	}
	async function wait_for_body(timeout) {
		return await wait_for_element("body", timeout, document.documentElement) !== null;
	}
	var CREATE_ELEMENT_RETRY_DELAYS_MS = [
		0,
		50,
		150
	];
	async function create_ff_element(tagName) {
		const ctor = customElements.get(tagName);
		for (const delay of CREATE_ELEMENT_RETRY_DELAYS_MS) {
			if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));
			const element = document.createElement(tagName);
			if (!ctor || element instanceof ctor) return element;
			log$19.warn(`<${tagName}> construction produced a fallback element; retrying`);
		}
		log$19.error(`Failed to construct a working <${tagName}> after multiple attempts`);
		return null;
	}
	var MonitorElements = class {
		constructor(node_matcher, handler, root, continuous, options, _timeout) {
			this.options = {
				target: false,
				added: false,
				removed: false
			};
			this.started = false;
			this.timer = null;
			this.start = () => {
				if (this.started) return;
				let initial = false;
				for (const child of this.root.childNodes) if (child instanceof HTMLElement && this.node_matcher(child)) {
					this.handler({ added: child });
					initial = true;
				}
				if (!this.continuous && initial) {
					this.started = false;
					return;
				}
				this.observer.observe(this.root, { childList: true });
				this.timer = setInterval(() => {
					if (!this.root.isConnected) this.cleanup();
				}, 1e4);
				this.started = true;
			};
			this.cleanup = () => {
				this.observer.disconnect();
				if (this.timer) clearInterval(this.timer);
				this.timer = null;
			};
			this.node_matcher = node_matcher;
			this.handler = handler;
			this.root = root;
			this.continuous = continuous;
			this.options = options;
			this.observer = new MutationObserver(async (mutations) => {
				for (const mutation of mutations) {
					if (this.options.target && mutation.target instanceof HTMLElement && this.node_matcher(mutation.target)) this.handler({ target: mutation.target });
					if (this.options.added) {
						for (const node of mutation.addedNodes) if (node instanceof HTMLElement && this.node_matcher(node)) this.handler({ added: node });
					}
					if (this.options.removed) {
						for (const node of mutation.removedNodes) if (node instanceof HTMLElement && this.node_matcher(node)) this.handler({ removed: node });
					}
				}
			});
		}
	};
	async function getLocalUserId() {
		const name = await wait_for_element(".settings-menu > .link > a:first-child", 15e3);
		if (!name?.href) {
			log$19.debug("Failed to find the XID element.");
			return null;
		}
		try {
			return new URL(name.href).searchParams.get("XID");
		} catch {
			log$19.debug("User XID is malformed");
			return null;
		}
	}
	function create_info_line() {
		const info_line = document.createElement("div");
		info_line.className = "ffscouter-info-line";
		info_line.style.display = "block";
		info_line.style.clear = "both";
		info_line.style.margin = "5px 0";
		return info_line;
	}
	var NARROW_LAYOUT_QUERY = `not all and (min-width: 784px)`;
	function is_narrow_layout() {
		if (typeof window === "undefined") return false;
		if (typeof window.matchMedia === "function") return window.matchMedia(NARROW_LAYOUT_QUERY).matches;
		return window.innerWidth < 784;
	}
	function on_navigation(callback) {
		const nav = window.navigation;
		if (nav) {
			nav.addEventListener("currententrychange", callback);
			return () => {
				nav.removeEventListener("currententrychange", callback);
			};
		}
		const delayedCallback = () => {
			setTimeout(callback, 0);
		};
		window.addEventListener("popstate", delayedCallback);
		window.addEventListener("hashchange", delayedCallback);
		return () => {
			window.removeEventListener("popstate", delayedCallback);
			window.removeEventListener("hashchange", delayedCallback);
		};
	}
	function get_attack_url(playerId) {
		return `https://www.torn.com/page.php?sid=attack&user2ID=${playerId}`;
	}
	function open_attack_link(playerId, options) {
		const url = get_attack_url(playerId);
		if (options?.openInNewTab !== void 0 ? options.openInNewTab : ffconfig.war_quick_attack_action === "new_tab") window.open(url, "_blank");
		else window.location.href = url;
	}
	var SORT_ICON_CLASS_SETS = {
		sortIcon___wbOOi: {
			sortIcon: "sortIcon___wbOOi",
			activeIcon: "activeIcon___wmLLe",
			desc: "desc___wkA0A",
			asc: "asc___y_atw"
		},
		sortIcon___LNQ9D: {
			sortIcon: "sortIcon___LNQ9D",
			activeIcon: "activeIcon___SwNJj",
			desc: "desc___ZvHWf",
			asc: "asc___YAXFZ"
		},
		sortIcon___pMyNX: {
			sortIcon: "sortIcon___pMyNX",
			activeIcon: "activeIcon___dw8TK",
			desc: "desc___TLpPc",
			asc: "asc___Q3bz5"
		}
	};
	function detect_sort_icon_classes(root) {
		const existing = root.querySelector("[class*='sortIcon___']:not(.ffscouter-sort-icon)");
		if (!existing) return null;
		const classes = SORT_ICON_CLASS_SETS[Array.from(existing.classList).find((c) => c.startsWith("sortIcon___")) ?? ""];
		if (!classes) return null;
		const tab = Array.from(existing.parentElement?.classList ?? []).find((c) => c.startsWith("tab___")) ?? "";
		return {
			...classes,
			tab
		};
	}
	init_react_loader();
	new Proxy({}, { get(_, prop) {
		return getReactDOM()[prop];
	} });
	var createRoot = ((...args) => getReactDOM().createRoot(...args));
	function mountComponent(element, parent) {
		const container = document.createElement("div");
		container.style.display = "contents";
		parent.appendChild(container);
		const root = createRoot(container);
		root.render(element);
		return root;
	}
	var attack_exports = __exportAll({
		default: () => attack_default,
		unmount_bounty_row: () => unmount_bounty_row
	});
	init_ffconfig();
	init_logger();
	init_react();
	var log$18 = logger_default.child("feature:attack");
	var FIGHT_BUTTON = "[class*=\"dialogButtons\"] button";
	var attack_target = null;
	var bounty_row = null;
	var sync_generation = 0;
	var listening = false;
	function unmount_bounty_row() {
		if (!bounty_row) return;
		bounty_row.root.unmount();
		bounty_row.container.remove();
		bounty_row = null;
	}
	async function sync_bounty_row() {
		const gen = ++sync_generation;
		if (!attack_target || !ffconfig.bounty_board_enabled || !ffconfig.key || is_attack_bounty_silenced()) {
			unmount_bounty_row();
			return;
		}
		const { player_id, info_line } = attack_target;
		const [registered, result] = await Promise.all([check_key_status.is_registered().catch(() => null), bounty_board_cache.get_board().then((response) => ({
			ok: true,
			response
		}), (err) => ({
			ok: false,
			err
		}))]);
		if (gen !== sync_generation) return;
		let gate_failed = registered === false;
		if (!result.ok) {
			const phase = classify_board_error(result.err).phase;
			gate_failed ||= phase === "consent" || phase === "key_unregistered";
			if (!gate_failed) log$18.error("Bounty board read failed on the attack page", result.err);
		}
		if (gate_failed) silence_attack_bounty();
		const match = !gate_failed && result.ok ? find_bounty_match(result.response.board.targets, player_id) : null;
		if (!match) {
			unmount_bounty_row();
			return;
		}
		if (!bounty_row) {
			const container = document.createElement("div");
			bounty_row = {
				root: createRoot(container),
				container,
				match,
				in_flight: 0,
				claimed: false
			};
		}
		bounty_row.match = match;
		if (bounty_row.container.parentElement !== info_line) info_line.appendChild(bounty_row.container);
		render_bounty_row();
	}
	function render_bounty_row() {
		if (!bounty_row) return;
		bounty_row.root.render(createElement(AttackBountyRow, {
			match: bounty_row.match,
			claimPending: bounty_row.in_flight > 0,
			claimed: bounty_row.claimed,
			onClaim: () => void claim(`${CLAIM_SUBMITTED}.`)
		}));
	}
	async function claim(success_message) {
		const row = bounty_row;
		if (!row) return;
		row.in_flight++;
		render_bounty_row();
		const ok = await submit_claim_with_toast(row.match.claim_target, success_message);
		row.in_flight--;
		row.claimed ||= ok;
		if (row === bounty_row) render_bounty_row();
	}
	var FINISHING_MOVES = [
		"leave",
		"mug",
		"hospitalize"
	];
	function finishing_move(button) {
		const text = button.textContent?.trim().toLowerCase() ?? "";
		return FINISHING_MOVES.find((move) => move === text) ?? null;
	}
	function listen() {
		if (listening) return;
		listening = true;
		window.addEventListener("ff-config-updated", () => void sync_bounty_row());
		document.addEventListener("click", (event) => {
			if (!(event.target instanceof Element)) return;
			const button = event.target.closest(FIGHT_BUTTON);
			if (!button) return;
			const move = finishing_move(button);
			if (move === "hospitalize") claim(`${CLAIM_SUBMITTED} automatically.`);
			else if (!move) sync_bounty_row();
		}, true);
	}
	async function inject_info_line$1(info_line) {
		const h4 = await wait_for_element("h4", 1e4);
		if (!h4) return;
		h4.parentNode?.parentNode?.parentNode?.insertBefore(info_line, h4.parentNode?.parentNode?.nextSibling);
	}
	var attack_default = {
		name: "Attack FF display",
		description: "Shows FF on top left of any attack page",
		executionTime: StartTime.DocumentBody,
		async shouldRun() {
			return torn_page("page", { sid: "attack" });
		},
		async run() {
			const player_id = extract_id_from_url(window.location.href);
			if (!player_id) return;
			log$18.debug("On the attack page, found player_id", player_id);
			const info_line = create_info_line();
			mountComponent(createElement(FFHeaderLine, { playerId: player_id }), info_line);
			await inject_info_line$1(info_line);
			if (!info_line.isConnected) return;
			attack_target = {
				player_id,
				info_line
			};
			listen();
			await sync_bounty_row();
		},
		httpIntercept: {
			before(_url, _init) {},
			after(_bodyText, _response, _ctx) {}
		}
	};
	function get_current_time_seconds() {
		if (typeof window.getCurrentTimestamp === "function") return window.getCurrentTimestamp() / 1e3;
		return Date.now() / 1e3;
	}
	var bounty_board_module_default = {
		"ff-bounty-modal": "_ff-bounty-modal_13u5t_5",
		"ff-bounty-modal__header": "_ff-bounty-modal__header_13u5t_30",
		"ff-bounty-modal__header--drag": "_ff-bounty-modal__header--drag_13u5t_43",
		"ff-bounty-modal--minimized": "_ff-bounty-modal--minimized_13u5t_49",
		"ff-bounty-modal--in-flow": "_ff-bounty-modal--in-flow_13u5t_57",
		"ff-bounty-modal__title": "_ff-bounty-modal__title_13u5t_67",
		"ff-bounty-modal__header-btn": "_ff-bounty-modal__header-btn_13u5t_73",
		"ff-bounty-modal__body": "_ff-bounty-modal__body_13u5t_84",
		"ff-bounty-modal__notice": "_ff-bounty-modal__notice_13u5t_89",
		"ff-bounty-modal__primary-btn": "_ff-bounty-modal__primary-btn_13u5t_100",
		"ff-bounty-modal__filters": "_ff-bounty-modal__filters_13u5t_117",
		"ff-bounty-modal__filter": "_ff-bounty-modal__filter_13u5t_117",
		"ff-bounty-modal__list": "_ff-bounty-modal__list_13u5t_145",
		"ff-bounty-modal__member-list": "_ff-bounty-modal__member-list_13u5t_146",
		"ff-bounty-modal__tier-ladder": "_ff-bounty-modal__tier-ladder_13u5t_147",
		"ff-bounty-modal__row": "_ff-bounty-modal__row_13u5t_153",
		"ff-bounty-modal__faction-card": "_ff-bounty-modal__faction-card_13u5t_154",
		"ff-bounty-modal__row-main": "_ff-bounty-modal__row-main_13u5t_159",
		"ff-bounty-modal__faction-header": "_ff-bounty-modal__faction-header_13u5t_160",
		"ff-bounty-modal__name": "_ff-bounty-modal__name_13u5t_181",
		"ff-bounty-modal__status": "_ff-bounty-modal__status_13u5t_192",
		"ff-bounty-modal__status--okay": "_ff-bounty-modal__status--okay_13u5t_198",
		"ff-bounty-modal__status--out": "_ff-bounty-modal__status--out_13u5t_202",
		"ff-bounty-modal__status--away": "_ff-bounty-modal__status--away_13u5t_206",
		"ff-bounty-modal__estimate": "_ff-bounty-modal__estimate_13u5t_210",
		"ff-bounty-modal__tier-label": "_ff-bounty-modal__tier-label_13u5t_220",
		"ff-bounty-modal__tier-toggle": "_ff-bounty-modal__tier-toggle_13u5t_221",
		"ff-bounty-modal__pool": "_ff-bounty-modal__pool_13u5t_222",
		"ff-bounty-modal__action": "_ff-bounty-modal__action_13u5t_241",
		"ff-bounty-modal--own": "_ff-bounty-modal--own_13u5t_252",
		"ff-bounty-modal__own-label": "_ff-bounty-modal__own-label_13u5t_262",
		"ff-bounty-launcher": "_ff-bounty-launcher_13u5t_276"
	};
	var cls$4 = {
		modal: bounty_board_module_default["ff-bounty-modal"],
		modalMinimized: bounty_board_module_default["ff-bounty-modal--minimized"],
		inFlow: bounty_board_module_default["ff-bounty-modal--in-flow"],
		launcher: bounty_board_module_default["ff-bounty-launcher"],
		header: bounty_board_module_default["ff-bounty-modal__header"],
		dragHandle: bounty_board_module_default["ff-bounty-modal__header--drag"],
		title: bounty_board_module_default["ff-bounty-modal__title"],
		headerBtn: bounty_board_module_default["ff-bounty-modal__header-btn"],
		body: bounty_board_module_default["ff-bounty-modal__body"],
		notice: bounty_board_module_default["ff-bounty-modal__notice"],
		primaryBtn: bounty_board_module_default["ff-bounty-modal__primary-btn"],
		filters: bounty_board_module_default["ff-bounty-modal__filters"],
		filter: bounty_board_module_default["ff-bounty-modal__filter"],
		list: bounty_board_module_default["ff-bounty-modal__list"],
		row: bounty_board_module_default["ff-bounty-modal__row"],
		rowMain: bounty_board_module_default["ff-bounty-modal__row-main"],
		name: bounty_board_module_default["ff-bounty-modal__name"],
		estimate: bounty_board_module_default["ff-bounty-modal__estimate"],
		status: bounty_board_module_default["ff-bounty-modal__status"],
		statusOkay: bounty_board_module_default["ff-bounty-modal__status--okay"],
		statusOut: bounty_board_module_default["ff-bounty-modal__status--out"],
		statusAway: bounty_board_module_default["ff-bounty-modal__status--away"],
		tierLabel: bounty_board_module_default["ff-bounty-modal__tier-label"],
		tierToggle: bounty_board_module_default["ff-bounty-modal__tier-toggle"],
		tierLadder: bounty_board_module_default["ff-bounty-modal__tier-ladder"],
		action: bounty_board_module_default["ff-bounty-modal__action"],
		factionCard: bounty_board_module_default["ff-bounty-modal__faction-card"],
		factionHeader: bounty_board_module_default["ff-bounty-modal__faction-header"],
		pool: bounty_board_module_default["ff-bounty-modal__pool"],
		memberList: bounty_board_module_default["ff-bounty-modal__member-list"],
		own: bounty_board_module_default["ff-bounty-modal--own"],
		ownLabel: bounty_board_module_default["ff-bounty-modal__own-label"]
	};
	var OWN_LABEL = "Your bounty – not claimable by you";
	var OWN_TITLE = "You posted this bounty, so you can't attack or claim it.";
	function EstimatePill({ row, ff }) {
		const known = row.estimate_available && row.estimate !== null;
		const text = known ? format_suffix_number(row.estimate ?? 0) : "?";
		if (ff && !ff.no_data) {
			const background = get_ff_colour(ff);
			return jsx("span", {
				className: cls$4.estimate,
				style: {
					background,
					color: get_contrast_color(background)
				},
				title: `FF ${format_ff_score(ff)}`,
				children: text
			});
		}
		return jsx("span", {
			className: cls$4.estimate,
			title: known ? "FF unknown" : "No estimate available",
			children: text
		});
	}
	function StatusLabel({ row, now }) {
		const view = resolve_board_status(row.status, now);
		let text;
		let tone;
		let detail = row.status?.description ?? null;
		switch (view.kind) {
			case "unknown": return null;
			case "okay":
				text = "Okay";
				tone = "okay";
				break;
			case "okay_guess":
				text = "Okay?";
				tone = "okay";
				detail = "Timer ended, not re-checked yet";
				break;
			case "timed":
				text = `${short_state(view.state)} ${format_countdown(view.remaining)}`;
				tone = "out";
				break;
			case "static":
				text = short_state(view.state);
				if (view.state === "Traveling" || view.state === "Abroad") tone = "away";
				else tone = view.unavailable ? "out" : "other";
				break;
			default: return assertNever$1(view);
		}
		const checked = row.status_last_checked != null ? `checked ${format_short_age(now - row.status_last_checked)} ago` : null;
		const title = [detail, checked].filter(Boolean).join(" · ");
		return jsx("span", {
			className: `${cls$4.status} ${STATUS_TONE[tone]}`,
			title: title || void 0,
			children: text
		});
	}
	var SHORT_STATES = {
		Hospital: "Hosp",
		Traveling: "Trav"
	};
	function short_state(state) {
		return SHORT_STATES[state] ?? state;
	}
	function format_countdown(remaining) {
		if (remaining >= 3600) return `${Math.floor(remaining / 3600)}h+`;
		return format_duration_human(remaining, true);
	}
	var STATUS_TONE = {
		okay: cls$4.statusOkay,
		out: cls$4.statusOut,
		away: cls$4.statusAway,
		other: ""
	};
	function BountyRow({ row, ff, now, expanded, onToggleExpanded, onAttack, onClaim, claimPending }) {
		const [top, ...rest] = row.tiers;
		return jsxs("li", {
			className: row.own_bounty ? `${cls$4.row} ${cls$4.own}` : cls$4.row,
			children: [
				jsxs("div", {
					className: cls$4.rowMain,
					children: [
						jsx("a", {
							className: cls$4.name,
							href: `https://www.torn.com/profiles.php?XID=${row.player_id}`,
							children: row.name
						}),
						jsx(StatusLabel, {
							row,
							now
						}),
						jsx(EstimatePill, {
							row,
							ff
						}),
						rest.length > 0 ? jsxs("button", {
							type: "button",
							className: cls$4.tierToggle,
							"aria-expanded": expanded,
							"aria-label": `${expanded ? "Hide" : "Show"} all bounty tiers for ${row.name}`,
							onClick: () => onToggleExpanded(row.row_key),
							children: [
								top ? format_tier_label(top) : "",
								" ",
								expanded ? "▴" : "▾"
							]
						}) : jsx("span", {
							className: cls$4.tierLabel,
							children: top ? format_tier_label(top) : ""
						}),
						row.own_bounty ? null : jsxs(Fragment$1, { children: [jsx("button", {
							type: "button",
							className: cls$4.action,
							"aria-label": `Attack ${row.name}`,
							onClick: () => onAttack(row),
							children: "Attack"
						}), jsx("button", {
							type: "button",
							className: cls$4.action,
							"aria-label": `Claim bounty on ${row.name}`,
							disabled: claimPending,
							onClick: () => onClaim(row),
							children: "Claim"
						})] })
					]
				}),
				row.own_bounty ? jsx("div", {
					className: cls$4.ownLabel,
					title: OWN_TITLE,
					children: OWN_LABEL
				}) : null,
				expanded && rest.length > 0 ? jsx("ul", {
					className: cls$4.tierLadder,
					children: rest.map((tier) => jsxs("li", { children: ["then ", format_tier_label(tier)] }, tier.price_per_hit))
				}) : null
			]
		});
	}
	function FactionBountyCard({ card, expanded, onToggleExpanded, renderMember }) {
		const top = card.tiers[0];
		const label = card.faction_tag ? `[${card.faction_tag}] ${card.faction_name}` : card.faction_name;
		return jsxs("li", {
			className: card.own_bounty ? `${cls$4.factionCard} ${cls$4.own}` : cls$4.factionCard,
			children: [
				jsxs("button", {
					type: "button",
					className: cls$4.factionHeader,
					"aria-expanded": expanded,
					"aria-label": `${expanded ? "Collapse" : "Expand"} faction bounty on ${card.faction_name}`,
					onClick: () => onToggleExpanded(card.faction_id),
					children: [
						jsx("span", {
							className: cls$4.name,
							children: label
						}),
						jsx("span", {
							className: cls$4.tierLabel,
							children: top ? format_tier_label(top) : ""
						}),
						jsxs("span", {
							className: cls$4.pool,
							children: [
								card.total_remaining,
								" hits shared ",
								expanded ? "▴" : "▾"
							]
						})
					]
				}),
				card.own_bounty ? jsx("div", {
					className: cls$4.ownLabel,
					title: OWN_TITLE,
					children: OWN_LABEL
				}) : null,
				expanded ? jsx("ul", {
					className: cls$4.memberList,
					children: card.members.map(renderMember)
				}) : null
			]
		});
	}
	function find_chat_bar() {
		return (document.getElementById("people_panel_button") ?? document.getElementById("notes_panel_button"))?.parentElement ?? null;
	}
	function chat_bar_zone() {
		const bar = find_chat_bar();
		if (!bar) return null;
		return {
			left: 0,
			right: window.innerWidth,
			top: bar.getBoundingClientRect().top,
			bottom: window.innerHeight
		};
	}
	function find_header() {
		return document.getElementById("header-root");
	}
	function header_zone() {
		const header = find_header();
		if (!header) return null;
		const rect = header.getBoundingClientRect();
		if (rect.height <= 0) return null;
		const { position } = getComputedStyle(header);
		const bottom = position === "fixed" || position === "sticky" ? rect.bottom : rect.bottom + window.scrollY;
		if (bottom <= 0) return null;
		return {
			left: 0,
			right: window.innerWidth,
			top: 0,
			bottom
		};
	}
	var SHARED_KEEP_OUT_ZONES = Object.freeze([chat_bar_zone, header_zone]);
	function zone_elements() {
		return [find_chat_bar(), find_header()].filter((el) => el !== null);
	}
	var BAR_LOOKUP_MS = 1e3;
	function watch_zones(onChange) {
		const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => onChange());
		let watched = [];
		const refresh = () => {
			const elements = zone_elements();
			if (elements.length === watched.length && elements.every((el, i) => el === watched[i])) return false;
			observer?.disconnect();
			watched = elements;
			for (const el of elements) observer?.observe(el);
			return true;
		};
		refresh();
		const poll = setInterval(() => {
			if (refresh()) onChange();
		}, BAR_LOOKUP_MS);
		return {
			refresh,
			disconnect: () => {
				clearInterval(poll);
				observer?.disconnect();
			}
		};
	}
	function measure_zones(extra = []) {
		return [...SHARED_KEEP_OUT_ZONES, ...extra].map((zone) => zone()).filter((rect) => rect !== null);
	}
	init_react();
	var DEFAULT_SIDE = "right";
	var DEFAULT_BOTTOM = 64;
	function overlaps(a, b) {
		return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
	}
	function at_top(rect, top) {
		return {
			...rect,
			top,
			bottom: top + (rect.bottom - rect.top)
		};
	}
	function clamp(value, min, max) {
		return Math.max(min, Math.min(value, Math.max(min, max)));
	}
	function clamp_to_viewport(rect, viewport) {
		const width = rect.right - rect.left;
		const height = rect.bottom - rect.top;
		const left = clamp(rect.left, 0, viewport.width - width);
		const top = clamp(rect.top, 0, viewport.height - height);
		return {
			left,
			top,
			right: left + width,
			bottom: top + height
		};
	}
	function place_in_space(space, height, from) {
		const room = space.bottom - space.top - height;
		if (room < 0) return null;
		const gap_above = space.zone_above ? 8 : 0;
		const gap_below = space.zone_below ? 8 : 0;
		if (room >= gap_above + gap_below) return clamp(from, space.top + gap_above, space.bottom - gap_below - height);
		return space.top + Math.floor(room * gap_above / (gap_above + gap_below));
	}
	function escape_zones(rect, viewport, zones) {
		if (zones.every((zone) => !overlaps(rect, zone))) return rect;
		const height = rect.bottom - rect.top;
		const column = zones.filter((zone) => zone.left < rect.right && rect.left < zone.right).sort((a, b) => a.top - b.top);
		let best = rect;
		let space_top = 0;
		let zone_above = false;
		for (const zone of [...column, null]) {
			const top = place_in_space({
				top: space_top,
				bottom: zone ? Math.min(zone.top, viewport.height) : viewport.height,
				zone_above,
				zone_below: zone !== null
			}, height, rect.top);
			if (top !== null && (best === rect || Math.abs(top - rect.top) < Math.abs(best.top - rect.top))) best = at_top(rect, top);
			if (zone && zone.bottom > space_top) {
				space_top = zone.bottom;
				zone_above = true;
			}
		}
		return best;
	}
	function box_of(anchor, size, viewport) {
		const left = anchor.side === "left" ? anchor.inset : viewport.width - anchor.inset - size.width;
		return {
			left,
			top: anchor.top,
			right: left + size.width,
			bottom: anchor.top + size.height
		};
	}
	function default_anchor(size, viewport, zones) {
		const column = box_of({
			side: DEFAULT_SIDE,
			inset: 8,
			top: 0
		}, {
			width: size.width,
			height: viewport.height
		}, viewport);
		const below = zones.filter((zone) => overlaps(column, zone));
		return {
			side: DEFAULT_SIDE,
			inset: 8,
			top: below.length > 0 ? Math.min(...below.map((zone) => zone.top)) - 8 - size.height : viewport.height - DEFAULT_BOTTOM - size.height
		};
	}
	function resolve_box(anchor, size, viewport, zones) {
		return escape_zones(clamp_to_viewport(box_of(anchor ?? default_anchor(size, viewport, zones), size, viewport), viewport), viewport, zones);
	}
	function drop_anchor(dropped, viewport, zones, snap) {
		const placed = clamp_to_viewport(dropped, viewport);
		const side = (placed.left + placed.right) / 2 < viewport.width / 2 ? "left" : "right";
		const free_inset = side === "left" ? placed.left : viewport.width - placed.right;
		const inset = snap ? 8 : free_inset;
		const size = {
			width: placed.right - placed.left,
			height: placed.bottom - placed.top
		};
		return {
			side,
			inset,
			top: escape_zones(resolve_box({
				side,
				inset,
				top: placed.top
			}, size, viewport, []), viewport, zones).top
		};
	}
	function align_for(box, viewport) {
		return (box.top + box.bottom) / 2 > viewport.height / 2 ? "bottom" : "top";
	}
	function anchored_layout(box, side, align, viewport, zones) {
		const horizontal = side === "left" ? { left: box.left } : { right: viewport.width - box.right };
		if (align === "bottom") {
			let limit = 0;
			for (const zone of zones) if (zone.bottom < box.bottom) limit = Math.max(limit, zone.bottom);
			return {
				...horizontal,
				bottom: viewport.height - box.bottom,
				maxHeight: Math.max(160, box.bottom - 8 - limit)
			};
		}
		let limit = viewport.height;
		for (const zone of zones) if (zone.top > box.top) limit = Math.min(limit, zone.top);
		return {
			...horizontal,
			top: box.top,
			maxHeight: Math.max(160, limit - 8 - box.top)
		};
	}
	function edge_style(box, side, viewport) {
		return side === "left" ? {
			left: box.left,
			top: box.top
		} : {
			right: viewport.width - box.right,
			top: box.top
		};
	}
	var POSITIONS_KEY = "floating_positions";
	var DRAG_THRESHOLD = 5;
	var NO_ZONES = [];
	function load_anchor(id) {
		return storage_default.get(POSITIONS_KEY)?.[id] ?? null;
	}
	function save_anchor(id, anchor) {
		storage_default.set(POSITIONS_KEY, {
			...storage_default.get(POSITIONS_KEY),
			[id]: anchor
		});
	}
	function current_viewport() {
		return {
			width: window.innerWidth,
			height: window.innerHeight
		};
	}
	function measure(extra) {
		return {
			viewport: current_viewport(),
			zones: measure_zones(extra)
		};
	}
	function shifted(rect, dx, dy) {
		return {
			left: rect.left + dx,
			right: rect.right + dx,
			top: rect.top + dy,
			bottom: rect.bottom + dy
		};
	}
	function useFloatingDrag({ id, size, snap, zones: extra = NO_ZONES, onClick, enabled = true }) {
		const [anchor, setAnchor] = useState(() => load_anchor(id));
		const [measured, setMeasured] = useState(() => measure(extra));
		const [dragBox, setDragBox] = useState(null);
		const watcher = useRef(null);
		const endPress = useRef(null);
		const suppressClick = useRef(false);
		const extraZones = useRef(extra);
		useEffect(() => {
			extraZones.current = extra;
		});
		const remeasure = () => {
			watcher.current?.refresh();
			const now = measure(extraZones.current);
			setMeasured(now);
			return now;
		};
		useEffect(() => {
			if (!enabled) return;
			const watching = watch_zones(() => setMeasured(measure(extraZones.current)));
			watcher.current = watching;
			const onResize = () => {
				watching.refresh();
				setMeasured(measure(extraZones.current));
			};
			window.addEventListener("resize", onResize);
			onResize();
			return () => {
				window.removeEventListener("resize", onResize);
				watching.disconnect();
				watcher.current = null;
				endPress.current?.();
			};
		}, [enabled]);
		const { viewport, zones } = measured;
		const resting = resolve_box(anchor, size, viewport, zones);
		const box = dragBox ?? resting;
		const onPointerDown = (e) => {
			if (e.button !== 0) return;
			endPress.current?.();
			const handle = e.currentTarget;
			const pointerId = e.pointerId;
			handle.setPointerCapture?.(pointerId);
			const start = box;
			const startX = e.clientX;
			const startY = e.clientY;
			let dragging = false;
			const move = (ev) => {
				if (ev.pointerId !== pointerId) return;
				const dx = ev.clientX - startX;
				const dy = ev.clientY - startY;
				if (!dragging && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
				dragging = true;
				setDragBox(shifted(start, dx, dy));
			};
			const up = (ev) => {
				if (ev.pointerId !== pointerId) return;
				end();
				if (!dragging) return;
				suppressClick.current = true;
				setTimeout(() => {
					suppressClick.current = false;
				}, 0);
				const now = remeasure();
				const dropped = drop_anchor(shifted(start, ev.clientX - startX, ev.clientY - startY), now.viewport, now.zones, snap);
				save_anchor(id, dropped);
				setAnchor(dropped);
				setDragBox(null);
			};
			const cancel = (ev) => {
				if (ev.pointerId !== pointerId) return;
				end();
				setDragBox(null);
			};
			const end = () => {
				window.removeEventListener("pointermove", move);
				window.removeEventListener("pointerup", up);
				window.removeEventListener("pointercancel", cancel);
				if (handle.hasPointerCapture?.(pointerId)) handle.releasePointerCapture(pointerId);
				endPress.current = null;
			};
			window.addEventListener("pointermove", move);
			window.addEventListener("pointerup", up);
			window.addEventListener("pointercancel", cancel);
			endPress.current = end;
		};
		const handleClick = (e) => {
			if (suppressClick.current) {
				suppressClick.current = false;
				e.preventDefault();
				return;
			}
			remeasure();
			onClick?.();
		};
		return {
			box,
			resting,
			side: anchor?.side ?? DEFAULT_SIDE,
			viewport,
			zones,
			handleProps: {
				onPointerDown,
				onClick: handleClick
			}
		};
	}
	init_ffconfig();
	init_logger();
	init_react();
	var log$17 = logger_default.child("ui");
	var VIEW_STATE_KEY = "bounty_board_view";
	var DEFAULT_VIEW_STATE = {
		stats_less_than: "",
		ff_less_than: "",
		hide_unavailable: false,
		expanded_tiers: [],
		expanded_factions: [],
		minimized: false
	};
	function load_view_state() {
		return {
			...DEFAULT_VIEW_STATE,
			...storage_default.get(VIEW_STATE_KEY)
		};
	}
	function useViewState() {
		const [view, setView] = useState(load_view_state);
		const update = (patch) => {
			setView((prev) => ({
				...prev,
				...patch
			}));
		};
		useEffect(() => {
			storage_default.set(VIEW_STATE_KEY, view);
		}, [view]);
		return [view, update];
	}
	function toggle_in(list, item) {
		return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
	}
	function useTornNow() {
		const [now, setNow] = useState(get_current_time_seconds);
		useEffect(() => {
			const id = setInterval(() => setNow(get_current_time_seconds()), 1e3);
			return () => clearInterval(id);
		}, []);
		return now;
	}
	function parse_ff_limit(raw) {
		if (!raw.trim()) return null;
		const n = Number.parseFloat(raw);
		return Number.isNaN(n) ? null : n;
	}
	function handleAttack(row) {
		open_attack_link(row.player_id, { openInNewTab: ffconfig.bounty_attack_action === WarQuickAttackAction.NEW_TAB });
	}
	function assertNever(value) {
		throw new Error(`Unhandled case: ${JSON.stringify(value)}`);
	}
	function board_reducer(_state, action) {
		switch (action.type) {
			case "reload": return { phase: "loading" };
			case "loaded": return {
				phase: "ready",
				response: action.response
			};
			case "failed": return action.state;
			default: return assertNever(action);
		}
	}
	function initial_board_state() {
		return ffconfig.key ? { phase: "loading" } : { phase: "key_missing" };
	}
	function KeyNudge({ unregistered }) {
		const [href, setHref] = useState(null);
		useEffect(() => {
			let cancelled = false;
			getLocalUserId().then((id) => {
				if (id && !cancelled) setHref(`https://www.torn.com/profiles.php?XID=${id}#ff-scouter-api-key`);
			}).catch((err) => {
				log$17.error(err);
			});
			return () => {
				cancelled = true;
			};
		}, []);
		return jsxs("p", {
			className: cls$4.notice,
			children: [
				unregistered ? "Your FFScouter API key isn't registered. Check it in " : "FFScouter Bounties need your FFScouter API key. Enter it in ",
				href ? jsx("a", {
					href,
					target: "_blank",
					rel: "noopener noreferrer",
					children: "FFScouter Settings"
				}) : jsx("strong", { children: "FFScouter Settings" }),
				" ",
				"on your profile page."
			]
		});
	}
	function ConsentGate({ onAccepted }) {
		const [submitting, setSubmitting] = useState(false);
		const accept = async () => {
			setSubmitting(true);
			try {
				const resp = await accept_bounty_seller_policy(ffconfig.key, true);
				if (resp.blank || !resp.result.ok) throw new Error("Bounty policy acceptance was not recorded");
				await bounty_board_cache.clear_failure();
				clear_attack_bounty_silence();
				onAccepted();
			} catch (err) {
				toast(api_error_message(err), TOAST_LEVEL.ERROR);
			} finally {
				setSubmitting(false);
			}
		};
		return jsxs("div", { children: [jsxs("p", {
			className: cls$4.notice,
			children: [
				"FFScouter Bounties are a separate system from Torn's own bounties. To view and claim them, read the",
				" ",
				jsx("a", {
					href: BOUNTY_POLICY_URL,
					target: "_blank",
					rel: "noopener noreferrer",
					children: "Bounty Board Data Policy and Rules"
				}),
				"."
			]
		}), jsx("button", {
			type: "button",
			className: cls$4.primaryBtn,
			disabled: submitting,
			onClick: () => {
				accept();
			},
			children: "I have read the rules and data policy"
		})] });
	}
	function BountyBoardBody({ view, updateView }) {
		const [state, dispatch] = useReducer(board_reducer, void 0, initial_board_state);
		const [ffMap, setFfMap] = useState(() => new Map());
		const [claimPending, setClaimPending] = useState(() => new Set());
		const [ffRequested] = useState(() => new Set());
		useEffect(() => {
			if (state.phase !== "loading") return;
			let cancelled = false;
			Promise.all([check_key_status.is_registered().catch(() => null), bounty_board_cache.get_board().then((response) => ({
				ok: true,
				response
			}), (err) => ({
				ok: false,
				err
			}))]).then(([registered, result]) => {
				if (cancelled) return;
				if (registered === false) dispatch({
					type: "failed",
					state: { phase: "key_unregistered" }
				});
				else if (result.ok) dispatch({
					type: "loaded",
					response: result.response
				});
				else dispatch({
					type: "failed",
					state: classify_board_error(result.err)
				});
			});
			return () => {
				cancelled = true;
			};
		}, [state.phase]);
		const targets = state.phase === "ready" ? state.response.board.targets : null;
		const mounted = useRef(false);
		useEffect(() => {
			mounted.current = true;
			const cleanup = () => {
				mounted.current = false;
			};
			if (!targets) return cleanup;
			const ids = ff_ids_to_load(targets, view.expanded_factions).filter((id) => !ffRequested.has(id));
			if (ids.length === 0) return cleanup;
			for (const id of ids) ffRequested.add(id);
			const lookups = ids.map((id) => ffscouter.get(id));
			ffscouter.complete();
			Promise.all(lookups).then((results) => {
				if (!mounted.current) return;
				setFfMap((prev) => {
					const next = new Map(prev);
					for (const data of results) next.set(data.player_id, data);
					return next;
				});
			}).catch((err) => {
				log$17.error(err);
			});
			return cleanup;
		}, [
			targets,
			view.expanded_factions,
			ffRequested
		]);
		const filters = useMemo(() => ({
			stats_less_than: parse_suffix_number(view.stats_less_than),
			ff_less_than: parse_ff_limit(view.ff_less_than),
			hide_unavailable: view.hide_unavailable
		}), [
			view.stats_less_than,
			view.ff_less_than,
			view.hide_unavailable
		]);
		const now = useTornNow();
		const rows = useMemo(() => targets ? build_board_view(targets, ffMap, filters, now) : [], [
			targets,
			ffMap,
			filters,
			now
		]);
		const expandedFactions = useMemo(() => new Set(view.expanded_factions), [view.expanded_factions]);
		const expandedTiers = useMemo(() => new Set(view.expanded_tiers), [view.expanded_tiers]);
		const handleClaim = (row) => {
			setClaimPending((prev) => new Set(prev).add(row.row_key));
			submit_claim_with_toast(row.claim_target, `Bounty claim submitted for ${row.name}.`).finally(() => {
				setClaimPending((prev) => {
					const next = new Set(prev);
					next.delete(row.row_key);
					return next;
				});
			});
		};
		const renderRow = (row) => jsx(BountyRow, {
			row,
			ff: ffMap.get(row.player_id),
			now,
			expanded: expandedTiers.has(row.row_key),
			onToggleExpanded: (key) => updateView({ expanded_tiers: toggle_in(view.expanded_tiers, key) }),
			onAttack: handleAttack,
			onClaim: handleClaim,
			claimPending: claimPending.has(row.row_key)
		}, row.row_key);
		switch (state.phase) {
			case "loading": return jsx("p", {
				className: cls$4.notice,
				children: "Loading FFScouter Bounties…"
			});
			case "key_missing": return jsx(KeyNudge, { unregistered: false });
			case "key_unregistered": return jsx(KeyNudge, { unregistered: true });
			case "consent": return jsx(ConsentGate, { onAccepted: () => dispatch({ type: "reload" }) });
			case "error": return jsxs("p", {
				className: cls$4.notice,
				children: ["Couldn't load FFScouter Bounties: ", state.message]
			});
			case "ready": break;
			default: return assertNever(state);
		}
		const anyShown = state.response.board.targets.some(is_shown_target);
		return jsxs("div", { children: [jsxs("div", {
			className: cls$4.filters,
			children: [
				jsxs("label", {
					className: cls$4.filter,
					children: ["Stats less than", jsx("input", {
						type: "text",
						inputMode: "decimal",
						placeholder: "e.g. 2.5b",
						"aria-label": "Only show targets with stats less than",
						value: view.stats_less_than,
						onChange: (e) => updateView({ stats_less_than: e.target.value })
					})]
				}),
				jsxs("label", {
					className: cls$4.filter,
					children: ["FF less than", jsx("input", {
						type: "text",
						inputMode: "decimal",
						placeholder: "e.g. 3",
						"aria-label": "Only show targets with FF less than",
						value: view.ff_less_than,
						onChange: (e) => updateView({ ff_less_than: e.target.value })
					})]
				}),
				jsxs("label", {
					className: cls$4.filter,
					children: [jsx("input", {
						type: "checkbox",
						checked: view.hide_unavailable,
						onChange: (e) => updateView({ hide_unavailable: e.target.checked })
					}), "Hide unavailable"]
				})
			]
		}), rows.length === 0 ? jsx("p", {
			className: cls$4.notice,
			children: anyShown ? "No FFScouter Bounties match your filters." : "No open FFScouter Bounties right now."
		}) : jsx("ul", {
			className: cls$4.list,
			children: rows.map((row) => row.kind === "faction" ? jsx(FactionBountyCard, {
				card: row,
				expanded: expandedFactions.has(row.faction_id),
				onToggleExpanded: (id) => updateView({ expanded_factions: toggle_in(view.expanded_factions, id) }),
				renderMember: renderRow
			}, row.row_key) : renderRow(row))
		})] });
	}
	var SHELL = {
		modal: {
			className: cls$4.modal,
			collapse: "Minimize",
			expanded: "−"
		},
		section: {
			className: `${cls$4.modal} ${cls$4.inFlow}`,
			collapse: "Collapse",
			collapsed: "▾",
			expanded: "▴"
		}
	};
	var FLOATING_ID = "bounty_board";
	var LAUNCHER_SIZE = {
		width: 40,
		height: 40
	};
	function BountyBoard({ variant }) {
		const [view, updateView] = useViewState();
		const shell = SHELL[variant];
		const floating = variant === "modal";
		const drag = useFloatingDrag({
			id: FLOATING_ID,
			size: LAUNCHER_SIZE,
			snap: true,
			enabled: floating,
			onClick: () => updateView({ minimized: false })
		});
		if (floating && view.minimized) return jsx("button", {
			type: "button",
			className: cls$4.launcher,
			"aria-label": "Expand FFScouter Bounties",
			"aria-expanded": false,
			style: edge_style(drag.box, drag.side, drag.viewport),
			...drag.handleProps,
			children: "FFBB"
		});
		let style;
		if (floating) {
			const { maxHeight, ...edges } = anchored_layout(drag.box, drag.side, align_for(drag.resting, drag.viewport), drag.viewport, drag.zones);
			style = {
				...edges,
				maxHeight: `min(70vh, ${maxHeight}px)`
			};
		}
		const minimizedClass = view.minimized ? ` ${cls$4.modalMinimized}` : "";
		return jsxs("section", {
			className: `${shell.className}${minimizedClass}`,
			"aria-label": "FFScouter Bounties",
			style,
			children: [jsxs("div", {
				className: floating ? `${cls$4.header} ${cls$4.dragHandle}` : cls$4.header,
				onPointerDown: floating ? drag.handleProps.onPointerDown : void 0,
				children: [jsx("h2", {
					className: cls$4.title,
					children: "FFScouter Bounties"
				}), jsx("button", {
					type: "button",
					className: cls$4.headerBtn,
					onPointerDown: (e) => e.stopPropagation(),
					"aria-expanded": !view.minimized,
					"aria-label": view.minimized ? "Expand FFScouter Bounties" : `${shell.collapse} FFScouter Bounties`,
					onClick: () => updateView({ minimized: !view.minimized }),
					children: view.minimized ? shell.collapsed : shell.expanded
				})]
			}), view.minimized ? null : jsx("div", {
				className: cls$4.body,
				children: jsx(BountyBoardBody, {
					view,
					updateView
				})
			})]
		});
	}
	var bounties_exports = __exportAll({
		BOUNTY_LIST_TIMEOUT_MS: () => BOUNTY_LIST_TIMEOUT_MS,
		default: () => bounties_default,
		should_show_bounty_board: () => should_show_bounty_board,
		unmount_bounty_board: () => unmount_bounty_board
	});
	init_ffconfig();
	init_logger();
	init_react();
	var HASH_ROUTE_PREFIX = /^#\/?!?/;
	function is_bounty_main_route() {
		const route = new URLSearchParams(location.hash.replace(HASH_ROUTE_PREFIX, "")).get("p");
		return route === null || route === "main";
	}
	var CONTENT_WRAPPER = ".content-wrapper";
	var TEMPLATE = ".page-template-cont";
	var BOUNTY_ROWS = `${TEMPLATE} .bounties-list > li`;
	var BOUNTY_LIST_TIMEOUT_MS = 3e4;
	var log$16 = logger_default.child("feature:bounties");
	function should_show_bounty_board() {
		return ffconfig.bounty_board_enabled && torn_page("bounties") && is_bounty_main_route();
	}
	var mounted$1 = null;
	var page_observer$1 = null;
	var rows_wait = null;
	function create_container() {
		const container = document.createElement("div");
		container.id = "ffscouter-bounty-board";
		return container;
	}
	function render$1(variant) {
		if (!mounted$1 || mounted$1.rendered === variant) return;
		mounted$1.rendered = variant;
		mounted$1.root.render(createElement(BountyBoard, { variant }));
	}
	function watch_page() {
		page_observer$1 ??= new MutationObserver(() => sync$1());
		page_observer$1.disconnect();
		for (const selector of [CONTENT_WRAPPER, TEMPLATE]) {
			const el = document.querySelector(selector);
			if (el) page_observer$1.observe(el, { childList: true });
		}
	}
	function stop_watching() {
		rows_wait?.abort();
		rows_wait = null;
		page_observer$1?.disconnect();
	}
	function float_modal() {
		if (!mounted$1) return;
		if (mounted$1.container.parentElement !== document.body) document.body.appendChild(mounted$1.container);
		render$1("modal");
	}
	function place_section() {
		if (!mounted$1) return;
		const template = document.querySelector(TEMPLATE);
		if (template && document.querySelector(BOUNTY_ROWS)) {
			rows_wait?.abort();
			rows_wait = null;
			if (template.firstElementChild !== mounted$1.container) template.prepend(mounted$1.container);
			render$1("section");
			watch_page();
			return;
		}
		if (rows_wait) return;
		const wait = new AbortController();
		rows_wait = wait;
		wait_for_element(BOUNTY_ROWS, BOUNTY_LIST_TIMEOUT_MS, document.querySelector(CONTENT_WRAPPER) ?? void 0, { signal: wait.signal }).then((rows) => {
			if (wait.signal.aborted) return;
			rows_wait = null;
			if (rows) {
				sync$1();
				return;
			}
			log$16.warn("Torn's bounty list didn't render; floating FFScouter Bounties");
			float_modal();
			watch_page();
		});
	}
	function unmount_bounty_board() {
		stop_watching();
		if (!mounted$1) return;
		mounted$1.root.unmount();
		mounted$1.container.remove();
		mounted$1 = null;
	}
	function sync$1() {
		if (!should_show_bounty_board()) {
			unmount_bounty_board();
			return;
		}
		if (!mounted$1) {
			const container = create_container();
			mounted$1 = {
				root: createRoot(container),
				container,
				rendered: null
			};
		}
		if (is_narrow_layout()) place_section();
		else {
			stop_watching();
			float_modal();
		}
	}
	var bounties_default = {
		name: "FFScouter Bounties",
		description: "FFScouter Bounties board on Torn's bounties page, floating on desktop and in-flow on narrow layouts (separate from Torn's own bounties)",
		executionTime: StartTime.DocumentBody,
		async shouldRun() {
			return torn_page("bounties");
		},
		async run() {
			on_navigation(sync$1);
			window.addEventListener("ff-config-updated", sync$1);
			window.matchMedia?.(NARROW_LAYOUT_QUERY).addEventListener("change", sync$1);
			sync$1();
		}
	};
	var _deprecated_stub_exports = __exportAll({ default: () => null });
	var faction_filter_box_module_default = {
		"ff-filter-box": "_ff-filter-box_zoxj6_1",
		"ff-filter-box--no-borders": "_ff-filter-box--no-borders_zoxj6_19",
		"ff-filter-box__header": "_ff-filter-box__header_zoxj6_52",
		"ff-filter-box__header-actions": "_ff-filter-box__header-actions_zoxj6_60",
		"ff-filter-box__action-btn": "_ff-filter-box__action-btn_zoxj6_66",
		"ff-filter-box__action-btn--active": "_ff-filter-box__action-btn--active_zoxj6_88",
		"ff-filter-box__action-btn--inactive": "_ff-filter-box__action-btn--inactive_zoxj6_93",
		"ff-filter-box__action-btn--reset": "_ff-filter-box__action-btn--reset_zoxj6_104",
		"ff-filter-box__grid": "_ff-filter-box__grid_zoxj6_114",
		"ff-filter-box__group--sort": "_ff-filter-box__group--sort_zoxj6_121",
		"ff-filter-box__group--level": "_ff-filter-box__group--level_zoxj6_125",
		"ff-filter-box__group--activity": "_ff-filter-box__group--activity_zoxj6_129",
		"ff-filter-box__group--status": "_ff-filter-box__group--status_zoxj6_133",
		"ff-filter-box__group--ff": "_ff-filter-box__group--ff_zoxj6_137",
		"ff-filter-box__group--stats": "_ff-filter-box__group--stats_zoxj6_141",
		"ff-filter-box__group--last-action": "_ff-filter-box__group--last-action_zoxj6_145",
		"ff-filter-box__group--columns": "_ff-filter-box__group--columns_zoxj6_149",
		"ff-filter-box__group": "_ff-filter-box__group_zoxj6_121",
		"ff-filter-box__sort-controls": "_ff-filter-box__sort-controls_zoxj6_171",
		"ff-filter-box__sort-btn": "_ff-filter-box__sort-btn_zoxj6_177",
		"ff-filter-box__compare-btn": "_ff-filter-box__compare-btn_zoxj6_181",
		"ff-filter-box__display-select": "_ff-filter-box__display-select_zoxj6_186",
		"ff-filter-box__options": "_ff-filter-box__options_zoxj6_197",
		"ff-filter-box__option--out-soon": "_ff-filter-box__option--out-soon_zoxj6_212",
		"ff-filter-box__sr-only": "_ff-filter-box__sr-only_zoxj6_218",
		"ff-filter-box__range-inputs": "_ff-filter-box__range-inputs_zoxj6_230"
	};
	init_ffconfig();
	init_logger();
	init_react();
	var cls$3 = {
		box: faction_filter_box_module_default["ff-filter-box"],
		boxNoBorders: faction_filter_box_module_default["ff-filter-box--no-borders"],
		header: faction_filter_box_module_default["ff-filter-box__header"],
		headerActions: faction_filter_box_module_default["ff-filter-box__header-actions"],
		actionBtn: faction_filter_box_module_default["ff-filter-box__action-btn"],
		actionBtnActive: faction_filter_box_module_default["ff-filter-box__action-btn--active"],
		actionBtnInactive: faction_filter_box_module_default["ff-filter-box__action-btn--inactive"],
		actionBtnReset: faction_filter_box_module_default["ff-filter-box__action-btn--reset"],
		grid: faction_filter_box_module_default["ff-filter-box__grid"],
		group: faction_filter_box_module_default["ff-filter-box__group"],
		groupSort: faction_filter_box_module_default["ff-filter-box__group--sort"],
		groupLevel: faction_filter_box_module_default["ff-filter-box__group--level"],
		groupActivity: faction_filter_box_module_default["ff-filter-box__group--activity"],
		groupStatus: faction_filter_box_module_default["ff-filter-box__group--status"],
		groupFf: faction_filter_box_module_default["ff-filter-box__group--ff"],
		groupStats: faction_filter_box_module_default["ff-filter-box__group--stats"],
		groupLastAction: faction_filter_box_module_default["ff-filter-box__group--last-action"],
		groupColumns: faction_filter_box_module_default["ff-filter-box__group--columns"],
		sortControls: faction_filter_box_module_default["ff-filter-box__sort-controls"],
		sortBtn: faction_filter_box_module_default["ff-filter-box__sort-btn"],
		compareBtn: faction_filter_box_module_default["ff-filter-box__compare-btn"],
		displaySelect: faction_filter_box_module_default["ff-filter-box__display-select"],
		options: faction_filter_box_module_default["ff-filter-box__options"],
		optionOutSoon: faction_filter_box_module_default["ff-filter-box__option--out-soon"],
		rangeInputs: faction_filter_box_module_default["ff-filter-box__range-inputs"],
		srOnly: faction_filter_box_module_default["ff-filter-box__sr-only"]
	};
	var log$15 = logger_default.child("ui");
	var PROFILE_ID_RE = /[?&]ID=(\d+)/i;
	var DEFAULT_HIDDEN_COLUMNS = {
		level: false,
		status: false,
		score: false
	};
	var DEFAULT_STATE = {
		sortBy: "none",
		filterEnabled: true,
		activity: {
			online: true,
			idle: true,
			offline: true
		},
		status: {
			okay: true,
			traveling: true,
			hospital: true,
			jail: true,
			abroad: true,
			federal: true,
			fallen: true
		},
		outSoon: true,
		levelMin: null,
		levelMax: null,
		ffMin: null,
		ffMax: null,
		statsMin: null,
		statsMax: null,
		lastActionMin: null,
		lastActionMax: null,
		hiddenColumns: DEFAULT_HIDDEN_COLUMNS
	};
	var DEFAULT_FILTER_RESET = {
		activity: { ...DEFAULT_STATE.activity },
		status: { ...DEFAULT_STATE.status },
		outSoon: DEFAULT_STATE.outSoon,
		levelMin: null,
		levelMax: null,
		ffMin: null,
		ffMax: null,
		statsMin: null,
		statsMax: null,
		lastActionMin: null,
		lastActionMax: null
	};
	var SORT_CYCLE = {
		none: "ff-desc",
		"ff-desc": "ff-asc",
		"ff-asc": "none"
	};
	function sortButtonLabel(sortBy, sortText) {
		if (sortBy === "none") return "Sort: Default";
		return `Sort: ${sortText} ${sortBy === "ff-asc" ? "▲" : "▼"}`;
	}
	function getFilterBoxHandle(el) {
		if (!el) return null;
		return el.__ffHandle ?? null;
	}
	function buildFilterSnapshot(s, filteringDisabled, isWar, hasUntilData) {
		return {
			sortBy: s.sortBy,
			filterEnabled: filteringDisabled ? false : s.filterEnabled,
			activity: s.activity,
			status: isWar ? {
				...s.status,
				fallen: false
			} : s.status,
			outSoon: isWar && hasUntilData ? s.outSoon : false,
			levelMin: s.levelMin,
			levelMax: s.levelMax,
			ffMin: s.ffMin,
			ffMax: s.ffMax,
			statsMin: s.statsMin ? parse_suffix_number(s.statsMin) : null,
			statsMax: s.statsMax ? parse_suffix_number(s.statsMax) : null,
			lastActionMinSec: s.lastActionMin ? parse_duration_to_seconds(s.lastActionMin) : null,
			lastActionMaxSec: s.lastActionMax ? parse_duration_to_seconds(s.lastActionMax) : null
		};
	}
	function normalizeLoadedState(parsed, isMobile) {
		if (!parsed) return {
			...DEFAULT_STATE,
			hiddenColumns: {
				level: isMobile,
				status: DEFAULT_HIDDEN_COLUMNS.status,
				score: DEFAULT_HIDDEN_COLUMNS.score
			}
		};
		const savedSortBy = parsed.sortBy ?? "none";
		const hiddenColumns = isMobile ? {
			level: parsed.hiddenColumnsMobile?.level ?? true,
			status: parsed.hiddenColumnsMobile?.status ?? DEFAULT_HIDDEN_COLUMNS.status,
			score: parsed.hiddenColumnsMobile?.score ?? DEFAULT_HIDDEN_COLUMNS.score
		} : {
			level: parsed.hiddenColumns?.level ?? DEFAULT_HIDDEN_COLUMNS.level,
			status: parsed.hiddenColumns?.status ?? DEFAULT_HIDDEN_COLUMNS.status,
			score: parsed.hiddenColumns?.score ?? DEFAULT_HIDDEN_COLUMNS.score
		};
		return {
			sortBy: savedSortBy === "ff-asc" || savedSortBy === "ff-desc" ? savedSortBy : "none",
			filterEnabled: parsed.filterEnabled ?? true,
			activity: {
				...DEFAULT_STATE.activity,
				...parsed.activity
			},
			status: {
				...DEFAULT_STATE.status,
				...parsed.status
			},
			outSoon: parsed.outSoon ?? DEFAULT_STATE.outSoon,
			levelMin: parsed.levelMin ?? null,
			levelMax: parsed.levelMax ?? null,
			ffMin: parsed.ffMin ?? null,
			ffMax: parsed.ffMax ?? null,
			statsMin: parsed.statsMin ?? null,
			statsMax: parsed.statsMax ?? null,
			lastActionMin: parsed.lastActionMin ?? null,
			lastActionMax: parsed.lastActionMax ?? null,
			hiddenColumns
		};
	}
	function getSavedCollapsed(isWar) {
		return isWar ? ffconfig.war_filter_collapsed : ffconfig.faction_filter_collapsed;
	}
	function getSavedColDisplay(isWar) {
		return isWar ? ffconfig.war_col_display : ffconfig.factions_col_display;
	}
	function getSavedFilterState(isWar) {
		return isWar ? ffconfig.war_filter_state : ffconfig.faction_filter_state;
	}
	function persistCollapsed(mode, collapsed) {
		if (mode === "war") ffconfig.war_filter_collapsed = collapsed;
		else ffconfig.faction_filter_collapsed = collapsed;
	}
	function persistColDisplay(mode, display) {
		if (mode === "war") ffconfig.war_col_display = display;
		else ffconfig.factions_col_display = display;
	}
	function persistFilterState(state, isWar, isMobile) {
		const toSave = buildStateToSave(state, getSavedFilterState(isWar), isMobile);
		if (isWar) ffconfig.war_filter_state = toSave;
		else ffconfig.faction_filter_state = toSave;
	}
	function buildStateToSave(state, existing, isMobile) {
		const savedHiddenColumns = existing?.hiddenColumns;
		const savedHiddenColumnsMobile = existing?.hiddenColumnsMobile;
		const hiddenColumnsToSave = isMobile ? savedHiddenColumns ?? DEFAULT_HIDDEN_COLUMNS : state.hiddenColumns ?? DEFAULT_HIDDEN_COLUMNS;
		const hiddenColumnsMobileToSave = isMobile ? state.hiddenColumns ?? DEFAULT_HIDDEN_COLUMNS : savedHiddenColumnsMobile ?? {
			level: true,
			status: false,
			score: false
		};
		return {
			...state,
			hiddenColumns: hiddenColumnsToSave,
			hiddenColumnsMobile: hiddenColumnsMobileToSave
		};
	}
	function applyHiddenColumnAttributes(root, hiddenColumns) {
		const target = root?.closest(".faction-war");
		if (!(target instanceof HTMLElement)) return;
		for (const [col, isHidden] of Object.entries(hiddenColumns)) if (isHidden) target.setAttribute(`data-ffscouter-hide-${col}`, "true");
		else target.removeAttribute(`data-ffscouter-hide-${col}`);
	}
	function watchFilterBoxEvents(modeRef, wasMobileRef, reload, onColDisplayChange) {
		const onConfigUpdated = () => {
			onColDisplayChange(modeRef.current === "war" ? ffconfig.war_col_display : ffconfig.factions_col_display);
		};
		const onResize = () => {
			const isMobile = is_narrow_layout();
			if (isMobile !== wasMobileRef.current) {
				wasMobileRef.current = isMobile;
				reload();
			}
		};
		window.addEventListener("ff-config-updated", onConfigUpdated);
		window.addEventListener("resize", onResize);
		return () => {
			window.removeEventListener("ff-config-updated", onConfigUpdated);
			window.removeEventListener("resize", onResize);
		};
	}
	function openActivityComparison(root) {
		const container = root?.closest(".faction-war");
		const links = container ? Array.from(container.querySelectorAll("a[href*=\"step=profile\"]")) : [];
		const seen = new Set();
		const ids = [];
		const tryExtract = (link) => {
			try {
				const id = new URL(link.href, window.location.origin).searchParams.get("ID");
				if (id && !seen.has(id)) {
					seen.add(id);
					ids.push(id);
				}
			} catch {
				const match = (link.getAttribute("href") || "").match(PROFILE_ID_RE);
				if (match?.[1]) {
					const id = match[1];
					if (!seen.has(id)) {
						seen.add(id);
						ids.push(id);
					}
				}
			}
		};
		for (const link of links) tryExtract(link);
		if (ids.length < 2) {
			const docLinks = Array.from(document.querySelectorAll("a[href*=\"step=profile\"]"));
			for (const link of docLinks) tryExtract(link);
		}
		if (ids.length < 2) {
			log$15.warn("Could not find faction IDs to compare activity.");
			return;
		}
		const now = new Date();
		const start = new Date(now.getTime() - 6048e5);
		const formatUTC = (d) => {
			return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}T${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
		};
		const scouterUrl = `https://ffscouter.com/faction-activity-comparison?faction_id_1=${ids[0]}&faction_id_2=${ids[1]}&start_at=${encodeURIComponent(formatUTC(start))}&end_at=${encodeURIComponent(formatUTC(now))}&bucket_minutes=60`;
		window.open(scouterUrl, "_blank");
	}
	function createFilterBoxHandle({ applyStatePatch, getFilterSnapshot, dispatchChange, executeChangeImmediately, filterStateRef, hasLastActionDataRef, hasUntilDataRef, setHasLastActionData, setHasUntilData }) {
		return {
			setSortBy(val) {
				applyStatePatch({ sortBy: val });
				executeChangeImmediately();
			},
			getFilterSnapshot,
			get sortBy() {
				return filterStateRef.current.sortBy;
			},
			get activity() {
				return filterStateRef.current.activity;
			},
			get hasLastActionData() {
				return hasLastActionDataRef.current;
			},
			setHasLastActionData(val) {
				hasLastActionDataRef.current = val;
				setHasLastActionData(val);
			},
			get hasUntilData() {
				return hasUntilDataRef.current;
			},
			setHasUntilData(val) {
				hasUntilDataRef.current = val;
				setHasUntilData(val);
			},
			setFilterState(patch) {
				applyStatePatch(patch);
				dispatchChange();
			},
			dispatchChange,
			get ready() {
				return true;
			}
		};
	}
	function FilterHeaderActions({ filterEnabled, onToggleFilter, onResetFilters }) {
		return jsxs("div", {
			className: cls$3.headerActions,
			onClick: (e) => {
				e.preventDefault();
				e.stopPropagation();
			},
			children: [jsx("button", {
				type: "button",
				className: `${cls$3.actionBtn} ${filterEnabled ? cls$3.actionBtnActive : cls$3.actionBtnInactive}`,
				title: filterEnabled ? "Turn off filtering" : "Turn on filtering",
				onClick: onToggleFilter,
				children: filterEnabled ? jsx("svg", {
					viewBox: "0 0 16 16",
					"aria-hidden": "true",
					children: jsx("path", { d: "M1.5 1.5A.5.5 0 0 1 2 1h12a.5.5 0 0 1 .5.5v2a.5.5 0 0 1-.124.318l-4.5 5.5v4.682a.5.5 0 0 1-.168.373l-2.5 2a.5.5 0 0 1-.832-.373v-6.682l-4.5-5.5A.5.5 0 0 1 1.5 3.5v-2z" })
				}) : jsxs("svg", {
					viewBox: "0 0 16 16",
					"aria-hidden": "true",
					children: [jsx("path", { d: "M1.5 1.5A.5.5 0 0 1 2 1h12a.5.5 0 0 1 .5.5v2a.5.5 0 0 1-.124.318l-4.5 5.5v4.682a.5.5 0 0 1-.168.373l-2.5 2a.5.5 0 0 1-.832-.373v-6.682l-4.5-5.5A.5.5 0 0 1 1.5 3.5v-2z" }), jsx("line", {
						x1: "1.5",
						y1: "14.5",
						x2: "14.5",
						y2: "1.5",
						stroke: "currentColor",
						strokeWidth: "1.5"
					})]
				})
			}), jsx("button", {
				type: "button",
				className: `${cls$3.actionBtn} ${cls$3.actionBtnReset}`,
				title: "Reset filters to default",
				onClick: onResetFilters,
				children: jsxs("svg", {
					viewBox: "0 0 16 16",
					"aria-hidden": "true",
					children: [jsx("path", {
						fillRule: "evenodd",
						d: "M8 3a5 5 0 1 0 4.546 2.914.5.5 0 0 1 .908-.417A6 6 0 1 1 8 2v1z"
					}), jsx("path", { d: "M8 4.466V.534a.25.25 0 0 1 .41-.192l2.36 1.966c.12.1.12.284 0 .384L8.41 4.658A.25.25 0 0 1 8 4.466z" })]
				})
			})]
		});
	}
	function SortDisplayGroup({ mode, sortBy, colDisplay, onSortToggle, onDisplayChange, onCompareActivity }) {
		const sortText = colDisplay === FactionsColDisplay.BATTLE_STATS ? "Stats" : "FF";
		return jsxs("div", {
			className: `${cls$3.group} ${cls$3.groupSort}`,
			children: [jsx("strong", { children: "Sort & Display" }), jsxs("div", {
				className: cls$3.sortControls,
				children: [
					jsx("button", {
						type: "button",
						id: "sort-toggle-btn",
						className: cls$3.sortBtn,
						onClick: onSortToggle,
						children: sortButtonLabel(sortBy, sortText)
					}),
					jsxs("select", {
						id: mode === "war" ? "war-col-display-filter" : "factions-col-display-filter",
						value: colDisplay,
						onChange: onDisplayChange,
						className: cls$3.displaySelect,
						"aria-label": "Column to display",
						children: [
							jsx("option", {
								value: "fair_fight",
								children: "Show: FF Score"
							}),
							jsx("option", {
								value: "battle_stats",
								children: "Show: BS Estimate"
							}),
							jsx("option", {
								value: "none",
								children: "Show: None (Hide)"
							})
						]
					}),
					mode === "war" && jsx("button", {
						type: "button",
						id: "compare-faction-activity-btn",
						className: cls$3.compareBtn,
						onClick: onCompareActivity,
						children: "Compare Activity"
					})
				]
			})]
		});
	}
	function ActivityGroup({ activity, onActivityChange }) {
		return jsxs("div", {
			className: `${cls$3.group} ${cls$3.groupActivity}`,
			children: [jsx("strong", { children: "Activity" }), jsx("div", {
				className: cls$3.options,
				children: [
					["online", "Online"],
					["idle", "Idle"],
					["offline", "Offline"]
				].map(([key, label]) => jsxs("label", { children: [jsx("input", {
					type: "checkbox",
					checked: activity[key],
					onChange: (e) => onActivityChange(key, e.target.checked)
				}), label] }, key))
			})]
		});
	}
	function StatusGroup({ mode, status, outSoon, hasUntilData, onStatusChange, onOutSoonChange }) {
		return jsxs("div", {
			className: `${cls$3.group} ${cls$3.groupStatus}`,
			children: [jsx("strong", { children: "Status" }), jsx("div", {
				className: cls$3.options,
				children: [
					["okay", "Okay"],
					["hospital", "Hospital"],
					["jail", "Jail"],
					["abroad", "Abroad"],
					["traveling", "Traveling"],
					["federal", "Fedded"],
					["fallen", "Fallen"]
				].filter(([key]) => mode !== "war" || key !== "fallen").flatMap(([key, label]) => {
					const items = [jsxs("label", { children: [jsx("input", {
						type: "checkbox",
						checked: status[key],
						onChange: (e) => onStatusChange(key, e.target.checked)
					}), label] }, key)];
					if (key === "hospital" && mode === "war" && hasUntilData) items.push(jsxs("label", {
						className: cls$3.optionOutSoon,
						children: [jsx("input", {
							type: "checkbox",
							checked: outSoon,
							onChange: (e) => onOutSoonChange(e.target.checked)
						}), "Out soon"]
					}, "out-soon"));
					return items;
				})
			})]
		});
	}
	function RangeGroup({ className, title, inputType, step, inputTitle, minLabel, maxLabel, minValue, maxValue, onMinChange, onMaxChange }) {
		const id = useId();
		const minId = `${id}-min`;
		const maxId = `${id}-max`;
		return jsxs("div", {
			className: `${cls$3.group} ${className}`,
			children: [jsx("strong", { children: title }), jsxs("div", {
				className: cls$3.rangeInputs,
				children: [
					jsx("label", {
						htmlFor: minId,
						className: cls$3.srOnly,
						children: minLabel
					}),
					jsx("input", {
						id: minId,
						type: inputType,
						step,
						placeholder: "Min",
						title: inputTitle,
						value: minValue,
						onChange: (e) => onMinChange(e.target.value)
					}),
					jsx("span", { children: "to" }),
					jsx("label", {
						htmlFor: maxId,
						className: cls$3.srOnly,
						children: maxLabel
					}),
					jsx("input", {
						id: maxId,
						type: inputType,
						step,
						placeholder: "Max",
						title: inputTitle,
						value: maxValue,
						onChange: (e) => onMaxChange(e.target.value)
					})
				]
			})]
		});
	}
	function ColumnsGroup({ hiddenColumns, onColumnVisibilityChange }) {
		const cols = hiddenColumns ?? DEFAULT_HIDDEN_COLUMNS;
		return jsxs("div", {
			className: `${cls$3.group} ${cls$3.groupColumns}`,
			children: [jsx("strong", { children: "Visible Columns" }), jsx("div", {
				className: cls$3.options,
				children: [
					["level", "Level"],
					["status", "Status"],
					["score", "Score"]
				].map(([key, label]) => jsxs("label", { children: [jsx("input", {
					type: "checkbox",
					checked: !cols[key],
					onChange: (e) => onColumnVisibilityChange(key, !e.target.checked)
				}), label] }, key))
			})]
		});
	}
	function FilterBoxLayout({ rootRef, mode, collapsed, filterState, colDisplay, hasUntilData, hasLastActionData, onToggle, onToggleFilter, onResetFilters, onSortToggle, onDisplayChange, onCompareActivity, onActivityChange, onStatusChange, onOutSoonChange, onLevelChange, onFFChange, onStatsChange, onLastActionChange, onColumnVisibilityChange }) {
		const s = filterState;
		const warClass = mode === "war" ? ` ${cls$3.boxNoBorders}` : "";
		return jsxs("details", {
			ref: rootRef,
			className: `${cls$3.box}${warClass}`,
			open: !collapsed,
			onToggle,
			children: [jsx("summary", { children: jsxs("div", {
				className: cls$3.header,
				children: [jsx("span", { children: "FFScouter Filter & Sort Controls" }), jsx(FilterHeaderActions, {
					filterEnabled: s.filterEnabled,
					onToggleFilter,
					onResetFilters
				})]
			}) }), jsxs("div", {
				className: cls$3.grid,
				children: [
					jsx(SortDisplayGroup, {
						mode,
						sortBy: s.sortBy,
						colDisplay,
						onSortToggle,
						onDisplayChange,
						onCompareActivity
					}),
					jsx(ActivityGroup, {
						activity: s.activity,
						onActivityChange
					}),
					jsx(StatusGroup, {
						mode,
						status: s.status,
						outSoon: s.outSoon,
						hasUntilData,
						onStatusChange,
						onOutSoonChange
					}),
					jsx(RangeGroup, {
						className: cls$3.groupLevel,
						title: "Level Range",
						inputType: "number",
						minLabel: "Minimum level",
						maxLabel: "Maximum level",
						minValue: s.levelMin !== null ? String(s.levelMin) : "",
						maxValue: s.levelMax !== null ? String(s.levelMax) : "",
						onMinChange: (val) => onLevelChange("min", val),
						onMaxChange: (val) => onLevelChange("max", val)
					}),
					jsx(RangeGroup, {
						className: cls$3.groupFf,
						title: "FF Range",
						inputType: "number",
						step: "0.1",
						minLabel: "Minimum fair fight score",
						maxLabel: "Maximum fair fight score",
						minValue: s.ffMin !== null ? String(s.ffMin) : "",
						maxValue: s.ffMax !== null ? String(s.ffMax) : "",
						onMinChange: (val) => onFFChange("min", val),
						onMaxChange: (val) => onFFChange("max", val)
					}),
					jsx(RangeGroup, {
						className: cls$3.groupStats,
						title: "Stats Range",
						inputType: "text",
						minLabel: "Minimum battle stats",
						maxLabel: "Maximum battle stats",
						minValue: s.statsMin !== null ? s.statsMin : "",
						maxValue: s.statsMax !== null ? s.statsMax : "",
						onMinChange: (val) => onStatsChange("min", val),
						onMaxChange: (val) => onStatsChange("max", val)
					}),
					mode === "war" && hasLastActionData && jsx(RangeGroup, {
						className: cls$3.groupLastAction,
						title: "Last Action Range",
						inputType: "text",
						inputTitle: "e.g. \"10m\", \"1h\", \"4h2m15s\"",
						minLabel: "Minimum last action",
						maxLabel: "Maximum last action",
						minValue: s.lastActionMin !== null ? s.lastActionMin : "",
						maxValue: s.lastActionMax !== null ? s.lastActionMax : "",
						onMinChange: (val) => onLastActionChange("min", val),
						onMaxChange: (val) => onLastActionChange("max", val)
					}),
					mode === "war" && jsx(ColumnsGroup, {
						hiddenColumns: s.hiddenColumns,
						onColumnVisibilityChange
					})
				]
			})]
		});
	}
	function FFFactionFilterBox({ mode, onFilterChange, ref, initialHasLastActionData = false, initialHasUntilData = false, filteringDisabled = false, onReady }) {
		const [filterState, setFilterState] = useState(DEFAULT_STATE);
		const [collapsed, setCollapsed] = useState(() => getSavedCollapsed(mode === "war"));
		const [colDisplay, setColDisplay] = useState(FactionsColDisplay.FAIR_FIGHT);
		const [hasLastActionData, setHasLastActionData] = useState(initialHasLastActionData);
		const [hasUntilData, setHasUntilData] = useState(initialHasUntilData);
		const filterStateRef = useRef(filterState);
		const collapsedRef = useRef(collapsed);
		const hasLastActionDataRef = useRef(hasLastActionData);
		const hasUntilDataRef = useRef(hasUntilData);
		const modeRef = useRef(mode);
		const filteringDisabledRef = useRef(filteringDisabled);
		const onFilterChangeRef = useRef(onFilterChange);
		const onReadyRef = useRef(onReady);
		useEffect(() => {
			modeRef.current = mode;
			filteringDisabledRef.current = filteringDisabled;
			onFilterChangeRef.current = onFilterChange;
			onReadyRef.current = onReady;
		}, [
			mode,
			filteringDisabled,
			onFilterChange,
			onReady
		]);
		const debounceTimerRef = useRef(null);
		const [initialWasMobile] = useState(() => is_narrow_layout());
		const wasMobileRef = useRef(initialWasMobile);
		const rootRef = useRef(null);
		const applyStatePatch = (patch) => {
			const next = {
				...filterStateRef.current,
				...patch
			};
			filterStateRef.current = next;
			setFilterState(next);
		};
		const getFilterSnapshot = () => buildFilterSnapshot(filterStateRef.current, filteringDisabledRef.current, modeRef.current === "war", hasUntilDataRef.current);
		const dispatchChange = () => {
			onFilterChangeRef.current(getFilterSnapshot());
		};
		const saveState = (state) => {
			persistFilterState(state, modeRef.current === "war", is_narrow_layout());
		};
		const executeChangeImmediately = () => {
			if (debounceTimerRef.current) {
				clearTimeout(debounceTimerRef.current);
				debounceTimerRef.current = null;
			}
			saveState(filterStateRef.current);
			dispatchChange();
		};
		const queueChange = () => {
			if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
			debounceTimerRef.current = setTimeout(() => {
				saveState(filterStateRef.current);
				dispatchChange();
				debounceTimerRef.current = null;
			}, 250);
		};
		const loadState = () => {
			const isWar = modeRef.current === "war";
			const newCollapsed = getSavedCollapsed(isWar);
			collapsedRef.current = newCollapsed;
			setCollapsed(newCollapsed);
			setColDisplay(getSavedColDisplay(isWar));
			const next = normalizeLoadedState(getSavedFilterState(isWar), is_narrow_layout());
			filterStateRef.current = next;
			setFilterState(next);
			onFilterChangeRef.current(getFilterSnapshot());
		};
		useEffect(() => {
			loadState();
			const cleanupEvents = watchFilterBoxEvents(modeRef, wasMobileRef, loadState, setColDisplay);
			onReadyRef.current?.();
			return () => {
				if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
				cleanupEvents();
			};
		}, []);
		useEffect(() => {
			if (mode !== "war") return;
			applyHiddenColumnAttributes(rootRef.current, filterState.hiddenColumns ?? DEFAULT_HIDDEN_COLUMNS);
		}, [filterState.hiddenColumns, mode]);
		useImperativeHandle(ref, () => createFilterBoxHandle({
			applyStatePatch,
			getFilterSnapshot,
			dispatchChange,
			executeChangeImmediately,
			filterStateRef,
			hasLastActionDataRef,
			hasUntilDataRef,
			setHasLastActionData,
			setHasUntilData
		}), []);
		const onToggle = (e) => {
			const newCollapsed = !e.currentTarget.open;
			if (newCollapsed === collapsedRef.current) return;
			collapsedRef.current = newCollapsed;
			setCollapsed(newCollapsed);
			persistCollapsed(mode, newCollapsed);
		};
		const onSortToggle = () => {
			const next = SORT_CYCLE[filterStateRef.current.sortBy];
			applyStatePatch({ sortBy: next });
			executeChangeImmediately();
		};
		const onDisplayChange = (e) => {
			const val = e.target.value;
			setColDisplay(val);
			persistColDisplay(mode, val);
			window.dispatchEvent(new CustomEvent("ff-config-updated"));
			executeChangeImmediately();
		};
		const onToggleFilter = (e) => {
			e.preventDefault();
			e.stopPropagation();
			applyStatePatch({ filterEnabled: !filterStateRef.current.filterEnabled });
			executeChangeImmediately();
		};
		const onResetFilters = (e) => {
			e.preventDefault();
			e.stopPropagation();
			applyStatePatch(DEFAULT_FILTER_RESET);
			executeChangeImmediately();
		};
		const onActivityChange = (key, val) => {
			applyStatePatch({ activity: {
				...filterStateRef.current.activity,
				[key]: val
			} });
			executeChangeImmediately();
		};
		const onStatusChange = (key, val) => {
			applyStatePatch({ status: {
				...filterStateRef.current.status,
				[key]: val
			} });
			executeChangeImmediately();
		};
		const onOutSoonChange = (val) => {
			applyStatePatch({ outSoon: val });
			executeChangeImmediately();
		};
		const onLevelChange = (type, valStr) => {
			const val = valStr === "" ? null : Number.parseInt(valStr, 10);
			applyStatePatch(type === "min" ? { levelMin: val } : { levelMax: val });
			queueChange();
		};
		const onFFChange = (type, valStr) => {
			const val = valStr === "" ? null : Number.parseFloat(valStr);
			applyStatePatch(type === "min" ? { ffMin: val } : { ffMax: val });
			queueChange();
		};
		const onStatsChange = (type, valStr) => {
			const val = valStr.trim() === "" ? null : valStr;
			applyStatePatch(type === "min" ? { statsMin: val } : { statsMax: val });
			queueChange();
		};
		const onLastActionChange = (type, valStr) => {
			const val = valStr.trim() === "" ? null : valStr;
			applyStatePatch(type === "min" ? { lastActionMin: val } : { lastActionMax: val });
			queueChange();
		};
		const onColumnVisibilityChange = (key, val) => {
			applyStatePatch({ hiddenColumns: {
				...filterStateRef.current.hiddenColumns ?? DEFAULT_HIDDEN_COLUMNS,
				[key]: val
			} });
			executeChangeImmediately();
		};
		const onCompareActivity = () => {
			openActivityComparison(rootRef.current);
		};
		return jsx(FilterBoxLayout, {
			rootRef,
			mode,
			collapsed,
			filterState,
			colDisplay,
			hasUntilData,
			hasLastActionData,
			onToggle,
			onToggleFilter,
			onResetFilters,
			onSortToggle,
			onDisplayChange,
			onCompareActivity,
			onActivityChange,
			onStatusChange,
			onOutSoonChange,
			onLevelChange,
			onFFChange,
			onStatsChange,
			onLastActionChange,
			onColumnVisibilityChange
		});
	}
	init_ffconfig();
	var isApplying = new WeakMap();
	function is_applying(list) {
		return isApplying.get(list) ?? false;
	}
	function resolve_row_container(membersList) {
		return membersList.querySelector(".table-body") || membersList.querySelector(".members-list") || membersList;
	}
	function apply_filters_and_sort(membersList, filters) {
		if (isApplying.get(membersList)) return false;
		isApplying.set(membersList, true);
		let moved = false;
		try {
			const tbody = resolve_row_container(membersList);
			const rows = Array.from(tbody.querySelectorAll(":scope > .table-row, .enemy, .your"));
			for (const row of rows) {
				if (filters.filterEnabled === false) {
					show_row(row);
					continue;
				}
				const activity = get_activity_status(row);
				const matchesActivity = !filters.activity.online && !filters.activity.idle && !filters.activity.offline || activity === "unknown" || activity === "online" && filters.activity.online || activity === "idle" && filters.activity.idle || activity === "offline" && filters.activity.offline;
				if (!matchesActivity) {
					hide_row(row);
					continue;
				}
				let status = "okay";
				const statusCell = row.querySelector(".status");
				if (statusCell) {
					if (statusCell.classList.contains("traveling") || statusCell.querySelector(".traveling")) status = "traveling";
					else if (statusCell.classList.contains("hospital") || statusCell.querySelector(".hospital")) status = "hospital";
					else if (statusCell.classList.contains("jail") || statusCell.querySelector(".jail")) status = "jail";
					else if (statusCell.classList.contains("abroad") || statusCell.querySelector(".abroad")) status = "abroad";
					else if (statusCell.classList.contains("federal") || statusCell.querySelector(".federal")) status = "federal";
					else if (statusCell.classList.contains("fallen") || statusCell.querySelector(".fallen")) status = "fallen";
					else status = "okay";
				}
				const allStatusUnchecked = !filters.status.okay && !filters.status.traveling && !filters.status.hospital && !filters.status.jail && !filters.status.abroad && !filters.status.federal && !filters.status.fallen && !filters.outSoon;
				let matchesOutSoon = false;
				if (filters.outSoon && (status === "hospital" || status === "jail")) {
					const untilRaw = row.dataset["until"];
					const untilTs = untilRaw ? Number.parseInt(untilRaw, 10) : null;
					if (untilTs !== null && !Number.isNaN(untilTs) && untilTs !== 0) matchesOutSoon = untilTs - get_current_time_seconds() <= 300;
				}
				const matchesStatus = allStatusUnchecked || matchesOutSoon || status === "okay" && filters.status.okay || status === "traveling" && filters.status.traveling || status === "hospital" && filters.status.hospital || status === "jail" && filters.status.jail || status === "abroad" && filters.status.abroad || status === "federal" && filters.status.federal || status === "fallen" && filters.status.fallen;
				if (!matchesStatus) {
					hide_row(row);
					continue;
				}
				const levelCell = row.querySelector(".lvl:not(.ffscouter-cell), .level");
				const level = levelCell ? Number.parseInt(levelCell.textContent || "0", 10) : 0;
				const matchesLevel = (filters.levelMin === null || level >= filters.levelMin) && (filters.levelMax === null || level <= filters.levelMax);
				if (!matchesLevel) {
					hide_row(row);
					continue;
				}
				const ffVal = row.dataset["ffValue"] ? Number.parseFloat(row.dataset["ffValue"]) : null;
				const matchesFF = ffVal === null || (filters.ffMin === null || ffVal >= filters.ffMin) && (filters.ffMax === null || ffVal <= filters.ffMax);
				if (!matchesFF) {
					hide_row(row);
					continue;
				}
				const estVal = row.dataset["estValue"] ? Number.parseInt(row.dataset["estValue"], 10) : null;
				const matchesStats = estVal === null || (filters.statsMin === void 0 || filters.statsMin === null || estVal >= filters.statsMin) && (filters.statsMax === void 0 || filters.statsMax === null || estVal <= filters.statsMax);
				if (!matchesStats) {
					hide_row(row);
					continue;
				}
				const lastActionRaw = row.dataset["twseLastActionTimestamp"];
				const lastActionTs = lastActionRaw ? Number.parseInt(lastActionRaw, 10) : null;
				const lastActionAge = lastActionTs !== null && !Number.isNaN(lastActionTs) && lastActionTs !== 0 ? get_current_time_seconds() - lastActionTs : null;
				const matchesLastAction = lastActionAge === null || (filters.lastActionMinSec === void 0 || filters.lastActionMinSec === null || lastActionAge >= filters.lastActionMinSec) && (filters.lastActionMaxSec === void 0 || filters.lastActionMaxSec === null || lastActionAge <= filters.lastActionMaxSec);
				if (!matchesLastAction) {
					hide_row(row);
					continue;
				}
				if (matchesActivity && matchesStatus && matchesLevel && matchesFF && matchesStats && matchesLastAction) show_row(row);
				else hide_row(row);
			}
			if (filters.sortBy !== "none") {
				const valKey = filters.colDisplay === FactionsColDisplay.BATTLE_STATS ? "estValue" : "ffValue";
				const playerIds = new Map(rows.map((row) => [row, get_player_id_in_element(row) ?? Number.MAX_SAFE_INTEGER]));
				const domOrder = [...rows];
				rows.sort((a, b) => {
					const getVal = (row) => {
						const dataVal = row.dataset[valKey];
						const value = dataVal ? Number.parseFloat(dataVal) : NaN;
						return Number.isFinite(value) ? value : -1;
					};
					const valA = getVal(a);
					const valB = getVal(b);
					return (filters.sortBy.endsWith("asc") ? valA - valB : valB - valA) || playerIds.get(a) - playerIds.get(b);
				});
				moved = rows.some((row, i) => row !== domOrder[i]);
				if (moved) for (const row of rows) {
					const extra_tt_rows = [];
					let next_sibling = row.nextElementSibling;
					while (next_sibling && !next_sibling?.classList.contains("table-row") && !next_sibling?.classList.contains("enemy") && !next_sibling?.classList.contains("your")) {
						if (next_sibling.classList.contains("tt-last-action") || next_sibling.classList.contains("tt-stats-estimate")) extra_tt_rows.push(next_sibling);
						next_sibling = next_sibling.nextElementSibling;
					}
					tbody.appendChild(row);
					for (const r of extra_tt_rows) tbody.appendChild(r);
				}
			}
			if (is_filter_active(filters)) tbody.setAttribute("data-ffscouter-active-filter", "true");
			else tbody.removeAttribute("data-ffscouter-active-filter");
		} finally {
			isApplying.set(membersList, false);
		}
		return moved;
	}
	function update_header_sort_indicator(list, sortBy) {
		const header = list.querySelector(".ffscouter-header");
		if (!header) return;
		if (sortBy === "none") {
			header.removeAttribute("data-ffscouter-sort");
			header.querySelector(".ffscouter-sort-icon")?.remove();
			return;
		}
		header.setAttribute("data-ffscouter-sort", sortBy === "ff-asc" ? "asc" : "desc");
		const classes = detect_sort_icon_classes(list);
		if (!classes) return;
		if (classes.tab) header.classList.add(classes.tab);
		let icon = header.querySelector(".ffscouter-sort-icon");
		if (!icon) {
			icon = document.createElement("div");
			icon.classList.add("ffscouter-sort-icon", classes.sortIcon);
			if (classes.activeIcon) icon.classList.add(classes.activeIcon);
			header.appendChild(icon);
		}
		icon.classList.remove(classes.asc, classes.desc);
		icon.classList.add(sortBy === "ff-asc" ? classes.asc : classes.desc);
	}
	function is_tt_extra_row(el) {
		return el.classList.contains("tt-last-action") || el.classList.contains("tt-stats-estimate");
	}
	function toggle_tt_siblings(row, hidden) {
		let next = row.nextElementSibling;
		while (next && !next.classList.contains("table-row") && !next.classList.contains("enemy") && !next.classList.contains("your")) {
			if (is_tt_extra_row(next)) {
				if (hidden) next.setAttribute("data-ffscouter-hidden", "");
				else next.removeAttribute("data-ffscouter-hidden");
			}
			next = next.nextElementSibling;
		}
	}
	function hide_row(row) {
		row.setAttribute("data-ffscouter-hidden", "");
		toggle_tt_siblings(row, true);
	}
	function show_row(row) {
		row.removeAttribute("data-ffscouter-hidden");
		toggle_tt_siblings(row, false);
	}
	function is_filter_active(filters) {
		return filters.sortBy !== "none";
	}
	init_ffconfig();
	init_logger();
	var log$14 = logger_default.child("feature:faction");
	var PROFILE_XID_PATTERN = /.*XID=(?<player_id>\d+)/;
	async function poll_traveling_flights(membersList) {
		const travelingPlayers = Array.from(membersList.querySelectorAll(".enemy, .your")).map((row) => {
			const player_id = get_player_id_in_element(row);
			if (!player_id) return null;
			return {
				row,
				player_id,
				isTraveling: (row.querySelector(".status")?.textContent?.trim() || "") === "Traveling"
			};
		}).filter((item) => item !== null);
		for (const p of travelingPlayers) if (!p.isTraveling) {
			p.row.removeAttribute("data-earliest-arrival");
			p.row.removeAttribute("data-latest-arrival");
			ffscouter.clear_flight_cache(p.player_id);
		}
		const traveling = travelingPlayers.filter((p) => p.isTraveling);
		if (traveling.length === 0) return;
		if (!await check_key_status.is_premium()) {
			for (const p of traveling) {
				p.row.removeAttribute("data-earliest-arrival");
				p.row.removeAttribute("data-latest-arrival");
			}
			return;
		}
		await Promise.all(traveling.map(async (p) => {
			try {
				const current = (await ffscouter.get_flights(p.player_id))?.current;
				if (current) {
					const earliest = current.earliest_arrival_time;
					const latest = current.latest_arrival_time;
					p.row.setAttribute("data-earliest-arrival", String(earliest));
					p.row.setAttribute("data-latest-arrival", String(latest));
				} else {
					p.row.removeAttribute("data-earliest-arrival");
					p.row.removeAttribute("data-latest-arrival");
				}
			} catch (err) {
				log$14.error(`Failed to fetch flights for player ${p.player_id}`, err);
			}
		}));
	}
	async function apply_ff_columns(membersList) {
		const headerLvl = membersList.querySelector(".table-header > .lvl") || membersList.querySelector(".white-grad");
		if (!headerLvl) return;
		const isWar = membersList.closest(".faction-war") !== null;
		const colDisplay = isWar ? ffconfig.war_col_display : ffconfig.factions_col_display;
		const isEst = colDisplay === FactionsColDisplay.BATTLE_STATS;
		const isNone = colDisplay === FactionsColDisplay.NONE;
		const expectedText = isEst ? "Est" : "FF";
		(membersList.closest(".faction-war") ?? membersList).setAttribute("data-ffscouter-col-display", colDisplay);
		let headerLi = membersList.querySelector(".ffscouter-header");
		if (isNone) {
			if (headerLi) headerLi.remove();
		} else {
			if (headerLi && (isWar && headerLi.tagName !== "DIV" || !isWar && headerLi.tagName !== "LI")) {
				headerLi.remove();
				headerLi = null;
			}
			if (!headerLi) {
				if (isWar) {
					const headerLvlEl = membersList.querySelector(".white-grad > .level");
					if (headerLvlEl) {
						headerLi = document.createElement("div");
						headerLi.classList.add("left", "level", "ffscouter-header");
						headerLvlEl.after(headerLi);
					}
				} else {
					headerLi = document.createElement("li");
					headerLi.tabIndex = 0;
					headerLi.classList.add("table-cell", "lvl", "torn-divider", "divider-vertical", "ffscouter-header");
					headerLvl.after(headerLi);
				}
			}
			if (headerLi && headerLi.textContent !== expectedText) headerLi.textContent = expectedText;
		}
		const rowPlayers = Array.from(membersList.querySelectorAll(".table-body > .table-row, .enemy, .your")).map((row) => {
			const memberDiv = row.querySelector(".member");
			if (!memberDiv) return null;
			const profileLink = memberDiv.querySelector("a[href^=\"/profiles\"]");
			if (!profileLink || !(profileLink instanceof HTMLAnchorElement)) return null;
			const match = profileLink.href.match(PROFILE_XID_PATTERN);
			if (!match?.groups?.["player_id"]) return null;
			return {
				row,
				player_id: Number.parseInt(match.groups["player_id"], 10),
				memberDiv
			};
		}).filter((item) => item !== null);
		if (rowPlayers.length === 0) return;
		const dataPromises = rowPlayers.map((p) => p.player_id).map((id) => ffscouter.get(id));
		ffscouter.complete();
		const dataList = await Promise.all(dataPromises);
		const dataMap = new Map(dataList.map((d) => [d.player_id, d]));
		for (const rp of rowPlayers) {
			let cell = rp.row.querySelector(".ffscouter-cell");
			if (isNone) {
				if (cell) cell.remove();
			} else {
				if (!cell) {
					cell = document.createElement("div");
					if (isWar) {
						cell.classList.add("left", "level", "ffscouter-cell");
						const levelEl = rp.row.querySelector(".level, [class*='level__']");
						if (levelEl) levelEl.after(cell);
						else rp.memberDiv.after(cell);
					} else {
						cell.classList.add("table-cell", "lvl", "ffscouter-cell");
						const rowLvl = rp.row.querySelector(".lvl");
						if (rowLvl) rowLvl.after(cell);
						else rp.memberDiv.after(cell);
					}
				}
				cell.style.cursor = "pointer";
				cell.onclick = (e) => {
					e.preventDefault();
					e.stopPropagation();
					const freshPlayerId = get_player_id_in_element(rp.row);
					log$14.info("FF/Est cell click: id-binding cross-check:", {
						staleClosurePlayerId: rp.player_id,
						freshPlayerId,
						stale: freshPlayerId !== rp.player_id
					});
					const forceNewTab = e.ctrlKey || e.metaKey || e.button === 1;
					open_attack_link(rp.player_id, { openInNewTab: forceNewTab ? true : void 0 });
				};
			}
			const data = dataMap.get(rp.player_id);
			if (data && !data.no_data) {
				rp.row.dataset["ffValue"] = String(extract_ff(data));
				rp.row.dataset["estValue"] = String(extract_bs_estimate(data));
				if (cell) {
					const text = isEst ? extract_bs_estimate_human(data) : format_ff_score(data);
					const bg_color = get_ff_colour(data);
					const text_color = get_contrast_color(bg_color);
					cell.style.backgroundColor = bg_color;
					cell.style.color = text_color;
					cell.style.fontWeight = "bold";
					cell.textContent = text;
					if (data.distribution) {
						const ageStr = format_relative_time(data.distribution.last_updated);
						const agePart = ageStr ? ` ${ageStr}` : "";
						cell.title = `Top Stats: ${data.distribution.distribution_human}${agePart}`;
					} else cell.title = "";
					if (ffconfig.stat_distribution_badge_enabled && data.distribution) for (const badge of get_stat_distribution_badges(data.distribution)) cell.appendChild(make_stat_icon_svg(badge.stat, "currentColor", `ffscouter-stat-badge ffscouter-stat-badge--${badge.position}`));
				}
			} else {
				rp.row.dataset["ffValue"] = "";
				rp.row.dataset["estValue"] = "";
				if (cell) {
					cell.textContent = "-";
					cell.style.backgroundColor = "";
					cell.style.color = "";
					cell.style.fontWeight = "";
					cell.title = "";
				}
			}
		}
		const boxEl = (membersList.closest(".faction-war") || membersList.parentNode)?.querySelector("[data-ff-filter-box]");
		const handle = getFilterBoxHandle(boxEl);
		if (handle?.activity) apply_filters_and_sort(membersList, {
			...handle.getFilterSnapshot(),
			colDisplay
		});
		update_header_sort_indicator(membersList, handle?.sortBy ?? "none");
		poll_traveling_flights(membersList);
	}
	init_logger();
	var log$13 = logger_default.child("feature:faction");
	var MAX_REORDERS_PER_FRAME = 3;
	function watch_native_reorder(list, getFilters) {
		let reordersThisFrame = 0;
		let frameScheduled = false;
		let deferred = false;
		let warned = false;
		const resort = () => {
			const filters = getFilters();
			if (!filters || filters.sortBy === "none") return;
			if (!apply_filters_and_sort(list, filters)) return;
			reordersThisFrame++;
			if (!frameScheduled) {
				frameScheduled = true;
				requestAnimationFrame(on_frame);
			}
		};
		const on_frame = () => {
			frameScheduled = false;
			reordersThisFrame = 0;
			if (deferred) {
				deferred = false;
				resort();
			}
		};
		const observer = new MutationObserver(() => {
			if (deferred) return;
			if (reordersThisFrame >= MAX_REORDERS_PER_FRAME) {
				deferred = true;
				if (!warned) {
					warned = true;
					log$13.warn("Native reorder re-sorts exceeded the per-frame limit; deferring to animation frames", list);
				}
				return;
			}
			resort();
		});
		observer.observe(resolve_row_container(list), { childList: true });
		return () => observer.disconnect();
	}
	var faction_exports = __exportAll({
		default: () => faction_default,
		getFilterBoxHandle: () => getFilterBoxHandle,
		initialize_features: () => initialize_features,
		setup_war_features: () => setup_war_features,
		should_run_faction: () => should_run_faction
	});
	init_ffconfig();
	init_logger();
	init_react();
	var log$12 = logger_default.child("feature:faction");
	var FEATURE_NAME$4 = "faction";
	function cleanup_when_detached(el, dispose) {
		const cleanupInterval = setInterval(() => {
			if (!el.isConnected) {
				clearInterval(cleanupInterval);
				dispose();
			}
		}, 1e4);
	}
	function run_when_ready(root, isReady, onReady) {
		if (isReady()) {
			onReady();
			return;
		}
		const loadObserver = new MutationObserver((_mutations, obs) => {
			if (isReady()) {
				obs.disconnect();
				onReady();
			}
		});
		loadObserver.observe(root, {
			childList: true,
			subtree: true
		});
		cleanup_when_detached(root, () => loadObserver.disconnect());
	}
	var filterBoxRoots = new Map();
	function mountFilterBox(mode, onFilterChange) {
		filterBoxRoots.get(mode)?.unmount();
		const container = document.createElement("div");
		const filteringDisabled = mode === "war" ? !ffconfig.war_filter_enabled : !ffconfig.faction_filter_enabled;
		container.style.display = filteringDisabled ? "none" : "contents";
		container.setAttribute("data-ff-filter-box", "true");
		container.setAttribute("data-mode", mode);
		const ref = { current: null };
		let ready = false;
		let hasLastActionDataProp = false;
		let hasUntilDataProp = false;
		const pending = [];
		const runOrBuffer = (fn) => {
			if (ready && ref.current) fn(ref.current);
			else pending.push(fn);
		};
		const onReady = () => {
			ready = true;
			if (ref.current && pending.length > 0) {
				for (const fn of pending) fn(ref.current);
				pending.length = 0;
			}
		};
		container.__ffHandle = {
			get ready() {
				return ready;
			},
			get sortBy() {
				return ready ? ref.current?.sortBy ?? "none" : "none";
			},
			get activity() {
				return ready && ref.current ? ref.current.activity : {
					online: true,
					idle: true,
					offline: true
				};
			},
			get hasLastActionData() {
				return ready && ref.current ? ref.current.hasLastActionData : hasLastActionDataProp;
			},
			get hasUntilData() {
				return ready && ref.current ? ref.current.hasUntilData : hasUntilDataProp;
			},
			setSortBy: (val) => runOrBuffer((h) => h.setSortBy(val)),
			getFilterSnapshot: () => ready && ref.current ? ref.current.getFilterSnapshot() : {
				sortBy: "none",
				filterEnabled: !filteringDisabled,
				activity: {
					online: true,
					idle: true,
					offline: true
				},
				status: {
					okay: true,
					traveling: true,
					hospital: true,
					jail: true,
					abroad: true,
					federal: true,
					fallen: true
				},
				outSoon: false,
				levelMin: null,
				levelMax: null,
				ffMin: null,
				ffMax: null,
				statsMin: null,
				statsMax: null,
				lastActionMinSec: null,
				lastActionMaxSec: null
			},
			setHasLastActionData: (val) => {
				hasLastActionDataProp = val;
				runOrBuffer((h) => h.setHasLastActionData(val));
			},
			setHasUntilData: (val) => {
				hasUntilDataProp = val;
				runOrBuffer((h) => h.setHasUntilData(val));
			},
			setFilterState: (patch) => runOrBuffer((h) => h.setFilterState(patch)),
			dispatchChange: () => runOrBuffer((h) => h.dispatchChange())
		};
		const root = createRoot(container);
		filterBoxRoots.set(mode, root);
		root.render(createElement(FFFactionFilterBox, {
			mode,
			onFilterChange,
			ref,
			initialHasLastActionData: hasLastActionDataProp,
			initialHasUntilData: hasUntilDataProp,
			filteringDisabled,
			onReady
		}));
		return container;
	}
	function update_twse_presence_flags(list) {
		const scope = list.closest(".faction-war") || list;
		const boxEl = (list.closest(".faction-war") || list.parentNode)?.querySelector("[data-ff-filter-box]");
		const handle = getFilterBoxHandle(boxEl);
		if (!handle) return;
		handle.setHasLastActionData(!!scope.querySelector("[data-twse-last-action-timestamp]"));
		handle.setHasUntilData(!!scope.querySelector(".enemy[data-until], .your[data-until]"));
	}
	function setup_reapply_watcher(list, observeTarget, getColDisplay) {
		update_twse_presence_flags(list);
		let rafPending = false;
		const attributeObserver = new MutationObserver((mutations) => {
			if (is_applying(list)) return;
			let shouldReapply = false;
			for (const m of mutations) if (m.type === "attributes") {
				if (m.attributeName === "aria-label" && m.target instanceof HTMLElement && m.target.closest("[class*=\"userStatusWrap\"]")) {
					shouldReapply = true;
					break;
				}
				if (m.attributeName === "class" && m.target instanceof HTMLElement && m.target.closest(".status")) {
					shouldReapply = true;
					break;
				}
				if (m.attributeName === "data-twse-last-action-timestamp" || m.attributeName === "data-until") {
					shouldReapply = true;
					break;
				}
			}
			if (shouldReapply && !rafPending) {
				rafPending = true;
				requestAnimationFrame(() => {
					rafPending = false;
					update_twse_presence_flags(list);
					const boxEl = (list.closest(".faction-war") || list.parentNode)?.querySelector("[data-ff-filter-box]");
					const handle = getFilterBoxHandle(boxEl);
					if (handle?.activity) apply_filters_and_sort(list, {
						...handle.getFilterSnapshot(),
						colDisplay: getColDisplay()
					});
				});
			}
		});
		attributeObserver.observe(observeTarget, {
			attributes: true,
			attributeFilter: [
				"class",
				"aria-label",
				"data-twse-last-action-timestamp",
				"data-until"
			],
			subtree: true
		});
		const stopNativeReorderWatch = watch_native_reorder(list, () => {
			const handle = getFilterBoxHandle((list.closest(".faction-war") || list.parentNode)?.querySelector("[data-ff-filter-box]"));
			if (!handle?.ready) return null;
			return {
				...handle.getFilterSnapshot(),
				colDisplay: getColDisplay()
			};
		});
		const flightInterval = setInterval(() => {
			poll_traveling_flights(list).catch((err) => {
				log$12.error("Failed to poll traveling flights", err);
			});
			update_twse_presence_flags(list);
			const handle = getFilterBoxHandle((list.closest(".faction-war") || list.parentNode)?.querySelector("[data-ff-filter-box]"));
			if (handle?.ready) {
				const snapshot = handle.getFilterSnapshot();
				if (snapshot.filterEnabled !== false && snapshot.outSoon) apply_filters_and_sort(list, {
					...snapshot,
					colDisplay: getColDisplay()
				});
			}
		}, 3e4);
		cleanup_when_detached(list, () => {
			clearInterval(flightInterval);
			attributeObserver.disconnect();
			stopNativeReorderWatch();
		});
	}
	function inject_filter_box(membersList) {
		const parent = membersList.parentNode;
		if (!parent) return;
		if (parent.querySelector("[data-ff-filter-box]")) return;
		const container = mountFilterBox("faction", (snapshot) => {
			apply_filters_and_sort(membersList, {
				...snapshot,
				colDisplay: ffconfig.factions_col_display
			});
			update_header_sort_indicator(membersList, snapshot.sortBy);
		});
		parent.insertBefore(container, membersList);
	}
	function initialize_features(membersList) {
		if (membersList.hasAttribute("data-ffscouter-initialized")) return;
		membersList.setAttribute("data-ffscouter-initialized", "true");
		inject_filter_box(membersList);
		setup_header_click(membersList, ".table-header", "[role='button']");
		apply_ff_columns(membersList).catch((err) => {
			log$12.error(err);
		});
		setup_reapply_watcher(membersList, membersList.querySelector(".table-body") || membersList, () => ffconfig.factions_col_display);
	}
	function setup_faction_features(membersList) {
		run_when_ready(membersList, () => !!membersList.querySelector(".table-body")?.querySelector(".table-row"), () => initialize_features(membersList));
	}
	var watched_member_roots = new WeakSet();
	var watched_war_lists = new WeakSet();
	var monitor_member_list = (root = document.body, _dynamic = false) => {
		const membersList = root.classList.contains("members-list") ? root : root.querySelector(".members-list");
		if (membersList) setup_faction_features(membersList);
		else {
			apply_ff_members_list(root);
			if (watched_member_roots.has(root)) return;
			watched_member_roots.add(root);
			const loadObserver = new MutationObserver((mutations, obs) => {
				const foundList = root.classList.contains("members-list") ? root : root.querySelector(".members-list");
				if (foundList) {
					obs.disconnect();
					watched_member_roots.delete(root);
					setup_faction_features(foundList);
				} else {
					let shouldUpdate = false;
					for (const m of mutations) {
						for (const node of m.addedNodes) if (node instanceof HTMLElement && (node.querySelector(".honor-text-wrap") || node.querySelector(".member"))) {
							shouldUpdate = true;
							break;
						}
						if (shouldUpdate) break;
					}
					if (shouldUpdate) apply_ff_members_list(root);
				}
			});
			loadObserver.observe(root, {
				childList: true,
				subtree: true
			});
			cleanup_when_detached(root, () => {
				loadObserver.disconnect();
				watched_member_roots.delete(root);
			});
		}
	};
	var apply_ff_members_list = (root = document.body) => {
		const membersList = root.classList.contains("members-list") ? root : root.querySelector(".members-list");
		if (membersList) {
			setup_faction_features(membersList);
			return;
		}
		apply_ff_gauge_selector(root.querySelectorAll(".honor-text-wrap"), FEATURE_NAME$4, GaugeAttachMode.HONOR_BAR);
		apply_ff_gauge_selector(root.querySelectorAll(".member"), FEATURE_NAME$4, GaugeAttachMode.FALLBACK);
		for (const l of root.querySelectorAll(".members-list, .chain-attacks-list")) if (l instanceof HTMLElement) apply_ff_members_list(l);
	};
	function setup_header_click(list, headerAreaSelector, nativeTabSelector) {
		if (list.hasAttribute("data-ffscouter-header-click")) return;
		list.setAttribute("data-ffscouter-header-click", "true");
		list.addEventListener("click", (e) => {
			const target = e.target;
			if (!target.closest(headerAreaSelector)) return;
			const handle = getFilterBoxHandle((list.closest(".faction-war") ?? list.parentElement)?.querySelector("[data-ff-filter-box]"));
			if (!handle) return;
			if (target.closest(".ffscouter-header")) {
				e.preventDefault();
				e.stopPropagation();
				const newSort = handle.sortBy === "ff-desc" ? "ff-asc" : "ff-desc";
				handle.setSortBy(newSort);
			} else if (target.closest(nativeTabSelector) && handle.sortBy !== "none") handle.setSortBy("none");
		}, { capture: true });
	}
	function setup_war_features(factionWar) {
		run_when_ready(factionWar, () => factionWar.querySelectorAll(".enemy-faction, .your-faction").length > 0, () => initialize_war_features(factionWar, Array.from(factionWar.querySelectorAll(".enemy-faction, .your-faction"))));
	}
	function initialize_war_features(factionWar, lists) {
		if (factionWar.hasAttribute("data-ffscouter-initialized")) return;
		factionWar.setAttribute("data-ffscouter-initialized", "true");
		if (!factionWar.querySelector("[data-ff-filter-box][data-mode='war']")) {
			const container = mountFilterBox("war", (snapshot) => {
				const currentLists = Array.from(factionWar.querySelectorAll(".enemy-faction, .your-faction"));
				const colDisplay = ffconfig.war_col_display;
				for (const list of currentLists) {
					apply_filters_and_sort(list, {
						...snapshot,
						colDisplay
					});
					update_header_sort_indicator(list, snapshot.sortBy);
				}
			});
			factionWar.insertBefore(container, factionWar.firstChild);
		}
		for (const list of lists) setup_war_list(list);
	}
	function setup_war_list(list) {
		run_when_ready(list, () => !!list.querySelector(".enemy, .your"), () => initialize_war_list(list));
	}
	function initialize_war_list(list) {
		setup_header_click(list, ".white-grad", "[class*='tab___']");
		apply_ff_columns(list).catch((err) => {
			log$12.error(err);
		});
		setup_reapply_watcher(list, list, () => ffconfig.war_col_display);
	}
	var process_page = () => {
		wait_for_element(".members-list", 1e4).then((node) => {
			if (node instanceof HTMLElement) {
				log$12.debug("Found members-list!");
				monitor_member_list(node);
			}
		}).catch((err) => {
			log$12.error(err);
		});
		wait_for_element(".chain-attacks-list", 1e4).then((node) => {
			if (node instanceof HTMLElement) {
				log$12.debug("Found chain-attacks-list!");
				monitor_member_list(node, true);
			}
		}).catch((err) => {
			log$12.error(err);
		});
		wait_for_element("#faction_war_list_id", 1e4).then(async (node) => {
			if (!node) return;
			log$12.debug("Found faction_war_list_id");
			if (!watched_war_lists.has(node)) {
				watched_war_lists.add(node);
				watch_war_descriptions(node);
			}
			const existing_descriptions = node.querySelector(".descriptions");
			if (existing_descriptions) {
				const faction_war = await wait_for_element(" .faction-war", 1e4, existing_descriptions);
				if (faction_war instanceof HTMLElement) setup_war_features(faction_war);
			}
		}).catch((err) => {
			log$12.error(err);
		});
	};
	function watch_war_descriptions(node) {
		new MutationObserver(async (mutations) => {
			try {
				for (const mutation of mutations) for (const node of mutation.addedNodes) if (node instanceof HTMLElement && node.classList.contains("descriptions")) {
					log$12.debug("Observed mutation that included adding descriptions", node);
					const faction_war = await wait_for_element(".faction-war", 1e4);
					if (faction_war instanceof HTMLElement) setup_war_features(faction_war);
				}
			} catch (err) {
				log$12.error(err);
			}
		}).observe(node, { childList: true });
		log$12.debug(`Set up descriptions observer on <${node.tagName.toLowerCase()}> .${[...node.classList].join(".")}`);
	}
	function should_run_faction() {
		if (torn_page("factions", { step: "profile" })) return true;
		if (torn_page("factions", { step: "your" }) && (window.location.hash === "" || window.location.hash === "#" || window.location.hash === "#/" || window.location.hash.startsWith("#/war/") || window.location.hash === "#/tab=info")) return true;
		return false;
	}
	var API_KEY_NOTICE_ID = "ffscouter-api-key-notice";
	var apiKeyNoticeDismissed = false;
	var apiKeyNoticeQueue = Promise.resolve();
	function remove_api_key_notice() {
		document.getElementById(API_KEY_NOTICE_ID)?.remove();
	}
	function build_api_key_notice(message) {
		const banner = document.createElement("div");
		banner.id = API_KEY_NOTICE_ID;
		banner.style.cssText = [
			"background: var(--ffscouter-glow-color, #4caf50)",
			"color: #fff",
			"padding: 10px 16px",
			"font-size: 14px",
			"display: flex",
			"align-items: center",
			"justify-content: space-between",
			"gap: 12px",
			"z-index: 9999",
			"box-sizing: border-box",
			"width: 100%"
		].join(";");
		const msg = document.createElement("span");
		const link = document.createElement("a");
		link.textContent = "FFScouter Settings";
		link.style.cssText = "color: #fff; font-weight: bold; text-decoration: underline;";
		msg.append(message, link, " on your profile page.");
		getLocalUserId().then((id) => {
			if (id) {
				link.href = `https://www.torn.com/profiles.php?XID=${id}#ff-scouter-api-key`;
				link.target = "_blank";
				link.rel = "noopener noreferrer";
			}
		}).catch((err) => {
			log$12.error(err);
		});
		const closeBtn = document.createElement("button");
		closeBtn.textContent = "×";
		closeBtn.setAttribute("aria-label", "Dismiss");
		closeBtn.style.cssText = [
			"background: none",
			"border: none",
			"color: #fff",
			"font-size: 20px",
			"font-weight: bold",
			"cursor: pointer",
			"padding: 0",
			"line-height: 1",
			"flex-shrink: 0"
		].join(";");
		closeBtn.onclick = () => {
			apiKeyNoticeDismissed = true;
			banner.remove();
		};
		banner.appendChild(msg);
		banner.appendChild(closeBtn);
		return banner;
	}
	async function update_api_key_notice_impl() {
		if (!should_run_faction() || apiKeyNoticeDismissed) {
			remove_api_key_notice();
			return;
		}
		if (document.getElementById(API_KEY_NOTICE_ID)) return;
		let message;
		if (!ffconfig.key) message = "FFScouter needs your API key to show Fair Fight data here. Enter it in ";
		else {
			if (await check_key_status.is_registered() !== false) return;
			message = "Your FFScouter API key isn't registered. Check it in ";
		}
		if (!should_run_faction() || apiKeyNoticeDismissed) {
			remove_api_key_notice();
			return;
		}
		if (document.getElementById(API_KEY_NOTICE_ID)) return;
		const wrapper = await wait_for_element(".content-wrapper", 1e4);
		if (!wrapper) return;
		if (!should_run_faction() || apiKeyNoticeDismissed) {
			remove_api_key_notice();
			return;
		}
		if (document.getElementById(API_KEY_NOTICE_ID)) return;
		wrapper.prepend(build_api_key_notice(message));
	}
	function update_api_key_notice() {
		apiKeyNoticeQueue = apiKeyNoticeQueue.then(update_api_key_notice_impl).catch((err) => {
			log$12.error(err);
		});
	}
	var faction_default = {
		name: "Faction page FF display",
		description: "Shows FF arrows on both your faction and other faction pages.",
		executionTime: StartTime.DocumentBody,
		async shouldRun() {
			return torn_page("factions");
		},
		async run() {
			on_navigation(() => {
				if (should_run_faction()) process_page();
				update_api_key_notice();
			});
			window.addEventListener("ff-config-updated", () => {
				if (should_run_faction()) {
					const lists = document.querySelectorAll(".members-list, .chain-attacks-list, .enemy-faction, .your-faction");
					for (const list of lists) if (list instanceof HTMLElement) apply_ff_columns(list).catch((err) => {
						log$12.error(err);
					});
				}
				update_api_key_notice();
			});
			if (should_run_faction()) process_page();
			update_api_key_notice();
		}
	};
	var fallback_exports = __exportAll({ default: () => fallback_default });
	init_logger();
	var log$11 = logger_default.child("feature:fallback");
	var FEATURE_NAME_HONOR_BAR = "fallback-honor-bar";
	var FEATURE_NAME_USER_NAME = "fallback-user-name";
	var FEATURE_NAME$3 = "fallback";
	function is_excluded_page() {
		switch (true) {
			case torn_page("gym"):
			case torn_page("item"):
			case torn_page("city"):
			case torn_page("casino"):
			case torn_page("calendar"):
			case torn_page("preferences"):
			case torn_page("estateagents"):
			case torn_page("profiles"):
			case torn_page("pc"):
			case torn_page("citystats"):
			case torn_page("usersonline"):
			case torn_page("displaycase"):
			case torn_page("bank"):
			case torn_page("loan"):
			case torn_page("donator"):
			case torn_page("token_shop"):
			case torn_page("freebies"):
			case torn_page("bigalgunshop"):
			case torn_page("shops"):
			case torn_page("joblisting"):
			case torn_page("messageinc"):
			case torn_page("comics"):
			case torn_page("archives"):
			case torn_page("rules"):
			case torn_page("credits"):
			case torn_page("committee"):
			case torn_page("church"):
			case torn_page("christmas_town"):
			case torn_page("index", { page: "hunting" }):
			case torn_page("index", { page: "bank" }):
			case torn_page("page", { sid: "slotsLastRolls" }):
			case torn_page("page", { sid: "rouletteLastSpins" }):
			case torn_page("page", { sid: "highlowLastGames" }):
			case torn_page("page", { sid: "kenoLastGames" }):
			case torn_page("page", { sid: "crapsLastRolls" }):
			case torn_page("page", { sid: "blackjackLastGames" }):
			case torn_page("page", { sid: "spinTheWheelLastSpins" }):
			case torn_page("page", { sid: "bunker" }):
			case torn_page("page", { sid: "points" }):
			case torn_page("page", { sid: "itemsMods" }):
			case torn_page("page", { sid: "keepsakes" }):
			case torn_page("page", { sid: "ammo" }):
			case torn_page("page", { sid: "awards" }):
			case torn_page("page", { sid: "log" }):
			case torn_page("page", { sid: "events" }):
			case torn_page("page", { sid: "crimes" }):
			case torn_page("page", { sid: "crimesRecord" }):
			case torn_page("page", { sid: "factionWarfare" }):
			case torn_page("page", { sid: "travel" }):
			case torn_page("page", { sid: "missions" }):
			case torn_page("page", { sid: "stocks" }):
			case torn_page("page", { sid: "slots" }):
			case torn_page("page", { sid: "roulette" }):
			case torn_page("page", { sid: "highlow" }):
			case torn_page("page", { sid: "keno" }):
			case torn_page("page", { sid: "craps" }):
			case torn_page("page", { sid: "bookie" }):
			case torn_page("page", { sid: "blackjack" }):
			case torn_page("page", { sid: "spinTheWheel" }):
			case torn_page("page", { sid: "education" }):
			case torn_page("page", { sid: "itemMarket" }): return true;
			default:
				if (torn_page("factions", { step: "your" })) {
					const hash = window.location.hash;
					if (!(hash.startsWith("#/war/") || hash === "#/tab=info" || hash.startsWith("#/tab=controls"))) return true;
				}
				return false;
		}
	}
	async function find_mutation_target() {
		const content_wrapper = await wait_for_element(".content-wrapper", 1e4);
		if (content_wrapper) return content_wrapper;
		await wait_for_body(1e4);
		return document.body;
	}
	var fallback_default = {
		name: "Fallback mutation observer",
		description: "Catch all mutations and see if we can apply FF data",
		executionTime: StartTime.DocumentBody,
		async shouldRun() {
			return true;
		},
		async run() {
			const IGNORED_TAGS = new Set([
				"SCRIPT",
				"STYLE",
				"LINK",
				"META",
				"SVG",
				"PATH",
				"BR",
				"HR",
				"HEAD",
				"TITLE"
			]);
			const get_page_selectors = () => {
				const href = window.location.href;
				let page_specific = [];
				if (href.startsWith("https://www.torn.com/companies.php")) page_specific = [".employee", ".director"];
				else if (href.startsWith("https://www.torn.com/page.php?sid=competition#/team") || href.startsWith("https://www.torn.com/page.php?sid=elimination#/team")) page_specific = ["[class*=\"name__\"]"];
				else if (href.startsWith("https://www.torn.com/joblist.php")) page_specific = [".employee", ".director"];
				else if (torn_page("messages") || torn_page("index") || torn_page("page", { sid: "UserList" })) page_specific = [".name"];
				else if (href.startsWith("https://www.torn.com/bounties.php")) page_specific = [".target, .listed"];
				else if (href.startsWith("https://www.torn.com/page.php?sid=attackLog")) page_specific = ["ul.participants-list li"];
				else if (href.startsWith("https://www.torn.com/forums.php")) page_specific = [".last-poster, .starter, .last-post, .poster"];
				else if (href.includes("page.php?sid=hof") || torn_page("page", { sid: "list" }) || torn_page("factions", { step: "profile" }) || torn_page("factions", { step: "your" }, [
					"",
					"#",
					"#/",
					"#/tab=info",
					"#/war/*"
				])) page_specific = ["[class*=\"userInfoBox__\"]"];
				if (page_specific.length > 0) {
					const combined = [".honor-text-wrap", ...page_specific].join(", ");
					return {
						has_page_specific: true,
						page_specific_selectors: page_specific,
						combined_selector: combined
					};
				}
				return {
					has_page_specific: false,
					page_specific_selectors: [],
					combined_selector: ".honor-text-wrap, .user-wrap.user-name, .user.name"
				};
			};
			let current_config = get_page_selectors();
			let is_observing = false;
			const check_mutation = async (node) => {
				if (!node.querySelectorAll || IGNORED_TAGS.has(node.tagName)) return;
				if (!node.matches(current_config.combined_selector) && !node.querySelector(current_config.combined_selector)) return;
				const honor_bars = node.querySelectorAll(".honor-text-wrap");
				if (honor_bars.length > 0) apply_ff_gauge_selector(honor_bars, FEATURE_NAME_HONOR_BAR, GaugeAttachMode.HONOR_BAR);
				else if (current_config.has_page_specific) for (const selector of current_config.page_specific_selectors) apply_ff_gauge_selector(node.querySelectorAll(selector), FEATURE_NAME$3, GaugeAttachMode.FALLBACK);
				else {
					const userwrap = node.querySelectorAll(".user-wrap.user-name");
					if (userwrap.length > 0) {
						apply_ff_gauge_selector(userwrap, FEATURE_NAME_USER_NAME, GaugeAttachMode.FALLBACK);
						return;
					}
					const username = node.querySelectorAll(".user.name");
					if (username.length > 0) apply_ff_gauge_selector(username, FEATURE_NAME_USER_NAME, GaugeAttachMode.FALLBACK);
				}
				ffscouter.complete();
			};
			const ff_gauge_observer = new MutationObserver(async (mutations) => {
				for (const mutation of mutations) for (const node of mutation.addedNodes) if (node instanceof Element) check_mutation(node);
			});
			const update_observer_state = async () => {
				if (is_excluded_page()) {
					if (is_observing) {
						ff_gauge_observer.disconnect();
						is_observing = false;
						log$11.debug("Disconnected fallback MutationObserver (excluded page)");
					}
				} else {
					current_config = get_page_selectors();
					if (!is_observing) {
						const target = await find_mutation_target();
						ff_gauge_observer.observe(target, {
							attributes: false,
							childList: true,
							characterData: false,
							subtree: true
						});
						is_observing = true;
						log$11.debug("Connected fallback MutationObserver (included page)");
						if (target) check_mutation(target);
					}
				}
			};
			on_navigation(() => {
				log$11.debug("Navigation detected, re-evaluating fallback observer state");
				update_observer_state();
			});
			update_observer_state();
		},
		httpIntercept: {
			before(_url, _init) {},
			after(_bodyText, _response, _ctx) {}
		}
	};
	var ff_button_exports = __exportAll({
		CACHE_LIFETIME_MS: () => CACHE_LIFETIME_MS,
		POLL_INTERVAL_MS: () => POLL_INTERVAL_MS,
		create_chain_button: () => create_chain_button,
		default: () => ff_button_default,
		filters_changed: () => filters_changed,
		get_active_filters: () => get_active_filters,
		get_next_target_index: () => get_next_target_index,
		get_random_chain_target: () => get_random_chain_target,
		remove_chain_button: () => remove_chain_button,
		update_anchor_attributes: () => update_anchor_attributes,
		update_ff_targets: () => update_ff_targets
	});
	init_ffconfig();
	init_logger();
	var log$10 = logger_default.child("feature:ff-button");
	var CACHE_LIFETIME_MS = 6048e5;
	var POLL_INTERVAL_MS = 864e5;
	function get_active_filters() {
		return {
			minlevel: ffconfig.chain_min_level,
			maxlevel: ffconfig.chain_max_level,
			minff: ffconfig.chain_min_ff,
			maxff: ffconfig.chain_max_ff,
			inactive: ffconfig.chain_inactive,
			factionless: ffconfig.chain_factionless
		};
	}
	function filters_changed(a, b) {
		return a.minlevel !== b.minlevel || a.maxlevel !== b.maxlevel || a.minff !== b.minff || a.maxff !== b.maxff || a.inactive !== b.inactive || a.factionless !== b.factionless;
	}
	async function update_ff_targets(force = false) {
		const key = ffconfig.key;
		if (!key) {
			log$10.debug("API key not set, skipping target fetch");
			return;
		}
		const currentFilters = get_active_filters();
		const cached = ffconfig.chain_targets;
		const hasNoCacheOrExpired = !cached || Date.now() > cached.expiry;
		const filtersChanged = cached && filters_changed(cached.filters, currentFilters);
		const timeToRefresh = cached && (!cached.last_updated || Date.now() - cached.last_updated > 864e5);
		if (!force && !hasNoCacheOrExpired && !filtersChanged && !timeToRefresh) {
			log$10.debug("Using cached targets, not expired, filters match, and not time to poll yet");
			return;
		}
		try {
			const response = await query_targets(key, {
				minlevel: currentFilters.minlevel,
				maxlevel: currentFilters.maxlevel,
				minff: currentFilters.minff,
				maxff: currentFilters.maxff,
				inactiveonly: currentFilters.inactive ? 1 : 0,
				factionless: currentFilters.factionless ? 1 : 0,
				limit: 50
			});
			if (response?.targets) {
				ffconfig.chain_targets = {
					targets: response.targets,
					expiry: Date.now() + CACHE_LIFETIME_MS,
					last_updated: Date.now(),
					filters: currentFilters
				};
				ffconfig.chain_target_index = 0;
				log$10.info(`Chain targets updated successfully: ${response.targets.length} targets found`);
			}
		} catch (err) {
			log$10.error("Failed to update chain targets:", err);
		}
	}
	function stored_target_index() {
		const val = ffconfig.chain_target_index;
		return Number.isInteger(val) && val >= 0 ? val : 0;
	}
	function get_next_target_index(maxLen) {
		const stored = stored_target_index();
		const val = stored < maxLen ? stored : 0;
		let nextVal = val + 1;
		if (nextVal >= maxLen) nextVal = 0;
		ffconfig.chain_target_index = nextVal;
		return val;
	}
	function get_random_chain_target() {
		const cached = ffconfig.chain_targets;
		if (!cached?.targets || cached.targets.length === 0) return null;
		const index = get_next_target_index(cached.targets.length);
		return cached.targets[index] ?? null;
	}
	function remove_chain_button() {
		const button = document.getElementById("ff-scouter-chain-btn");
		if (button) button.remove();
	}
	function update_anchor_attributes(anchor) {
		const cached = ffconfig.chain_targets;
		if (!cached?.targets || cached.targets.length === 0) {
			anchor.href = "#";
			anchor.removeAttribute("target");
			return;
		}
		const idx = stored_target_index();
		const currentTarget = cached.targets[idx < cached.targets.length ? idx : 0];
		if (!currentTarget) {
			anchor.href = "#";
			anchor.removeAttribute("target");
			return;
		}
		anchor.href = ffconfig.chain_link_type === "profile" ? `https://www.torn.com/profiles.php?XID=${currentTarget.player_id}` : get_attack_url(currentTarget.player_id);
		anchor.target = ffconfig.chain_tab_type === "sametab" ? "_self" : "_blank";
	}
	function create_chain_button() {
		if (!ffconfig.chain_button_enabled || !ffconfig.key) {
			remove_chain_button();
			return;
		}
		const existing = document.getElementById("ff-scouter-chain-btn");
		if (existing) {
			update_anchor_attributes(existing);
			return;
		}
		const anchor = document.createElement("a");
		anchor.id = "ff-scouter-chain-btn";
		anchor.innerHTML = "FF";
		anchor.style.position = "fixed";
		anchor.style.top = "32%";
		anchor.style.right = "0%";
		anchor.style.zIndex = "9999";
		anchor.style.backgroundColor = "green";
		anchor.style.color = "white";
		anchor.style.border = "none";
		anchor.style.padding = "6px";
		anchor.style.borderRadius = "6px";
		anchor.style.cursor = "pointer";
		anchor.style.display = "block";
		anchor.style.textDecoration = "none";
		update_anchor_attributes(anchor);
		const handler = async (e) => {
			if (e instanceof KeyboardEvent) {
				if (e.key !== "Enter") return;
			} else if (e instanceof MouseEvent && e.button !== 0 && e.button !== 1 && e.button !== 2) return;
			const cached = ffconfig.chain_targets;
			if (!cached?.targets || cached.targets.length === 0) {
				e.preventDefault();
				if (e instanceof MouseEvent && e.button === 0 || e instanceof KeyboardEvent) {
					toast("No cached targets found. Fetching...", TOAST_LEVEL.WARNING);
					update_ff_targets(true).then(() => {
						const newCached = ffconfig.chain_targets;
						if (!newCached?.targets || newCached.targets.length === 0) {
							toast("No targets available matching your criteria.", TOAST_LEVEL.ERROR);
							return;
						}
						update_anchor_attributes(anchor);
						toast("Targets loaded. Click to navigate!", TOAST_LEVEL.INFO);
					});
				}
				return;
			}
			get_next_target_index(cached.targets.length);
			update_anchor_attributes(anchor);
		};
		anchor.addEventListener("mousedown", handler);
		anchor.addEventListener("keydown", handler);
		document.body.appendChild(anchor);
	}
	var ff_button_default = {
		name: "FF Target Finder Button",
		description: "Renders the floating green FF button to cycle through potential targets",
		executionTime: StartTime.DocumentBody,
		async shouldRun() {
			return true;
		},
		async run() {
			if (!ffconfig.chain_button_enabled || !ffconfig.key) {
				remove_chain_button();
				return;
			}
			update_ff_targets().then(() => {
				const button = document.getElementById("ff-scouter-chain-btn");
				if (button) update_anchor_attributes(button);
			});
			create_chain_button();
			window.addEventListener("ff-config-updated", async () => {
				if (!ffconfig.chain_button_enabled || !ffconfig.key) {
					remove_chain_button();
					return;
				}
				const cached = ffconfig.chain_targets;
				const currentFilters = get_active_filters();
				if (!cached || filters_changed(cached.filters, currentFilters)) {
					log$10.info("Target filters changed, refetching targets immediately");
					await update_ff_targets(true);
				}
				create_chain_button();
			});
		}
	};
	var item_market_exports = __exportAll({ default: () => item_market_default });
	init_logger();
	var FEATURE_NAME$2 = "item_market";
	var log$9 = logger_default.child(`feature:${FEATURE_NAME$2}`);
	var item_market_default = {
		name: "Item market FF display",
		description: "Shows FF on the item market page",
		executionTime: StartTime.DocumentBody,
		async shouldRun() {
			return torn_page("page", { sid: "ItemMarket" });
		},
		async run() {
			const root = await wait_for_element("[class*=\"marketWrapper__\"", 1e4);
			if (!root) return;
			log$9.info("Found item list wrapper!");
			log$9.debug("Root element:", root);
			const process = () => {
				apply_ff_gauge_selector(root.querySelectorAll("div.bazaar-listing-card div:first-child div:first-child > a"), FEATURE_NAME$2, GaugeAttachMode.FALLBACK);
				apply_ff_gauge_selector(root.querySelectorAll(".bazaar-card a"), FEATURE_NAME$2, GaugeAttachMode.FALLBACK);
				apply_ff_gauge_selector(root.querySelectorAll(".bazaar-card .bazaar-card-name"), FEATURE_NAME$2, GaugeAttachMode.FALLBACK);
				apply_ff_gauge_selector(root.querySelectorAll(".honor-text-wrap"), FEATURE_NAME$2, GaugeAttachMode.HONOR_BAR);
				apply_ff_gauge_selector(root.querySelectorAll("[class*=\"userInfoWrapper__\"]"), FEATURE_NAME$2, GaugeAttachMode.FALLBACK);
			};
			new MutationObserver(process).observe(root, {
				childList: true,
				subtree: true
			});
		},
		httpIntercept: {
			before(_url, _init) {},
			after(_bodyText, _response, _ctx) {}
		}
	};
	var mini_profile_exports = __exportAll({ default: () => mini_profile_default });
	init_ffconfig();
	init_logger();
	var log$8 = logger_default.child("feature:mini-profile");
	var FEATURE_NAME$1 = "mini-profile";
	var monitor_mini_profile_root$1 = () => {
		if (document.querySelector("#profile-mini-root")) {
			log$8.debug("profile-mini-root already exists.");
			setup_mini_observer();
			return;
		}
		const mini_body_observer = new MutationObserver((mutations) => {
			for (const mutation of mutations) for (const node of mutation.addedNodes) if (node instanceof HTMLElement && node.id === "profile-mini-root") {
				setup_mini_observer();
				mini_body_observer.disconnect();
			}
		});
		mini_body_observer.observe(document.body, { childList: true });
	};
	var setup_mini_observer = () => {
		const miniroot = document.querySelector("#profile-mini-root");
		if (!miniroot) return;
		let lastPlayerId = null;
		new MutationObserver((mutations) => {
			for (const mutation of mutations) {
				if (mutation.target instanceof HTMLElement && mutation.target.classList.contains("ffscouter-gauge")) return;
				if (Array.from(mutation.addedNodes).some((node) => node instanceof HTMLElement && node.classList.contains("ffscouter-mini-desc"))) return;
			}
			const player_id = get_player_id_in_element(miniroot);
			if (!player_id) {
				lastPlayerId = null;
				return;
			}
			if (player_id === lastPlayerId) return;
			lastPlayerId = player_id;
			ffscouter.get(player_id).then(async (d) => {
				if (get_player_id_in_element(miniroot) !== player_id) return;
				if (d.no_data) return;
				log$8.debug(`Found mini profile update for ${player_id}, adding ff data`);
				for (const bar of miniroot.querySelectorAll(".honor-text-wrap")) apply_ff_gauge(bar, FEATURE_NAME$1, GaugeAttachMode.HONOR_BAR);
				miniroot.querySelector(".ffscouter-mini-desc")?.remove();
				const value_string = ffconfig.mini_profile_display === MiniProfileDisplay.BATTLE_STATS ? `Est ${format_bs_estimate(d)}` : `FF ${format_ff_score(d)}`;
				const fresh = format_relative_time(extract_last_updated(d));
				const marker = get_source_marker(extract_source(d));
				const desc = document.createElement("span");
				desc.classList.add("ffscouter-mini-desc");
				desc.append(value_string);
				if (marker) desc.appendChild(make_source_marker_svg(marker, "ffscouter-inline-source-marker"));
				desc.append(` ${fresh}`);
				const lastaction = miniroot.querySelector(".last-action");
				lastaction?.appendChild(document.createElement("br"));
				lastaction?.appendChild(desc);
			}).catch((err) => {
				log$8.error(err);
			});
			ffscouter.complete();
		}).observe(miniroot, {
			childList: true,
			subtree: true
		});
	};
	var mini_profile_default = {
		name: "Fill mini profile",
		description: "Add FF data to mini profile",
		executionTime: StartTime.DocumentBody,
		async shouldRun() {
			return true;
		},
		async run() {
			monitor_mini_profile_root$1();
			log$8.debug("mini-profile installed");
		},
		httpIntercept: {
			before(_url, _init) {},
			after(_bodyText, _response, _ctx) {}
		}
	};
	init_logger();
	init_react();
	var log$7 = logger_default.child("ui");
	var PREMIUM_UPGRADE_URL = "https://ffscouter.com/premium";
	function format_tct_time(unixSeconds) {
		if (!Number.isFinite(unixSeconds)) return null;
		const d = new Date(unixSeconds * 1e3);
		return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
	}
	function PremiumUpgradeNotice() {
		return jsx("div", {
			className: "ff-scouter-profile-flight-info",
			children: jsx("a", {
				href: PREMIUM_UPGRADE_URL,
				target: "_blank",
				rel: "noopener noreferrer",
				style: {
					fontWeight: "bold",
					textDecoration: "underline"
				},
				children: "Upgrade to FFScouter Flight Tracking"
			})
		});
	}
	function landing_content(data, currentTimeSeconds, compact) {
		const current = data?.current;
		if (data?.rechecking) {
			const next = data.next_retry_at ?? 0;
			const seconds = Math.max(0, Math.ceil((next - Date.now()) / 1e3));
			return compact ? jsxs(Fragment$1, { children: [
				"No data.",
				jsx("br", {}),
				"Rechecking..."
			] }) : `No data. Rechecking in ${seconds} seconds.`;
		}
		if (!current || !current.earliest_arrival_time && !current.latest_arrival_time) return compact ? "Unavailable" : "Landing: unavailable for current route";
		const earliest = Number(current.earliest_arrival_time);
		const latest = Number(current.latest_arrival_time);
		if (!Number.isFinite(earliest) || !Number.isFinite(latest)) return compact ? "Unavailable" : "Landing: unavailable for current route";
		const earliestRemaining = earliest - currentTimeSeconds;
		const latestRemaining = latest - currentTimeSeconds;
		const earliestTct = format_tct_time(earliest);
		const latestTct = format_tct_time(latest);
		if (latestRemaining <= -300) return compact ? "Late" : jsxs(Fragment$1, { children: [
			"Landing: Late, probably flight delayed.",
			jsx("br", {}),
			"(",
			latestTct,
			" TCT latest)"
		] });
		if (latestRemaining <= 0) return compact ? jsxs(Fragment$1, { children: [
			"Just landed",
			jsx("br", {}),
			"(Latest: ",
			latestTct,
			" TCT)"
		] }) : jsxs(Fragment$1, { children: [
			"Landing: just landed",
			jsx("br", {}),
			"(",
			latestTct,
			" TCT latest)"
		] });
		if (earliestRemaining <= 0) return compact ? jsxs(Fragment$1, { children: [
			"Imminent",
			jsx("br", {}),
			format_duration_human(latestRemaining, compact),
			jsx("br", {})
		] }) : jsxs(Fragment$1, { children: [
			"Landing: imminent - ",
			format_duration_human(latestRemaining, compact),
			jsx("br", {}),
			"(Latest: ",
			latestTct,
			" TCT)"
		] });
		return compact ? jsxs(Fragment$1, { children: [
			format_duration_human(earliestRemaining, compact),
			jsx("br", {}),
			format_duration_human(latestRemaining, compact)
		] }) : jsxs(Fragment$1, { children: [
			"Landing: ",
			format_duration_human(earliestRemaining, compact),
			" -",
			" ",
			format_duration_human(latestRemaining, compact),
			jsx("br", {}),
			"(",
			earliestTct,
			" - ",
			latestTct,
			" TCT)"
		] });
	}
	function FFFlightProfileStatus({ playerId, compact = false }) {
		const [data, setData] = useState(null);
		const [isPremium, setIsPremium] = useState(null);
		const [loading, setLoading] = useState(true);
		const [error, setError] = useState(null);
		const [currentTimeSeconds, setCurrentTimeSeconds] = useState(get_current_time_seconds);
		const [prevPlayerId, setPrevPlayerId] = useState(playerId);
		if (playerId !== prevPlayerId) {
			setPrevPlayerId(playerId);
			setData(null);
			setError(null);
			setLoading(true);
			setIsPremium(null);
		}
		const dataRef = useRef(null);
		useEffect(() => {
			dataRef.current = data;
		}, [data]);
		useEffect(() => {
			if (!playerId) return;
			let active = true;
			const fetchData = async () => {
				if (!active) return;
				let isPremiumResult;
				try {
					isPremiumResult = await check_key_status.is_premium();
				} catch (err) {
					log$7.error("Failed to check premium status", err);
					if (active) setLoading(false);
					return;
				}
				if (!active) return;
				setIsPremium(isPremiumResult);
				if (!isPremiumResult) {
					setLoading(false);
					return;
				}
				try {
					const result = await ffscouter.get_flights(playerId);
					if (!active) return;
					setData(result);
					setError(null);
				} catch (err) {
					if (!active) return;
					log$7.error("Failed to fetch flight data", err);
					if (err instanceof FFApiError) {
						const code = err.ff_api_error?.code;
						if (code === 19) setIsPremium(false);
						else if (code === 2 || code === 10 || code === 12) setError("Invalid API key");
						else if (code === 20) setError("Rate limit exceeded. Retrying...");
						else setError(err.ff_api_error?.error ?? err.message ?? "Flight tracking unavailable");
					} else setError(err instanceof Error ? err.message : "Flight tracking unavailable");
				} finally {
					if (active) setLoading(false);
				}
			};
			fetchData();
			const tick = setInterval(() => {
				setCurrentTimeSeconds(get_current_time_seconds());
				const d = dataRef.current;
				if (d?.rechecking && d.next_retry_at && Date.now() >= d.next_retry_at) fetchData();
			}, 1e3);
			const fetchInterval = setInterval(() => {
				if (!dataRef.current?.rechecking) fetchData();
			}, 3e4);
			return () => {
				active = false;
				clearInterval(tick);
				clearInterval(fetchInterval);
			};
		}, [playerId]);
		if (!playerId) return null;
		if (isPremium === false) return jsx(PremiumUpgradeNotice, {});
		let content;
		if (error) content = jsxs("span", {
			style: { color: "#ff6b6b" },
			children: ["Error: ", error]
		});
		else if (loading && !data) content = compact ? "Estimating..." : "Landing: estimating...";
		else content = landing_content(data, currentTimeSeconds, compact);
		return jsx("div", {
			className: "ff-scouter-profile-flight-info",
			children: content
		});
	}
	var mini_profile_flights_exports = __exportAll({ default: () => mini_profile_flights_default });
	init_logger();
	init_react();
	var log$6 = logger_default.child("feature:mini-profile-flights");
	var FLIGHT_CONTAINER_CLASS = "ff-flight-element";
	function is_flying$1(status) {
		return status.classList.contains("travelling");
	}
	var monitor_mini_profile_root = () => {
		if (document.querySelector("#profile-mini-root")) {
			log$6.debug("profile-mini-root already exists.");
			setup_mini_flight_observer();
			return;
		}
		const mini_body_observer = new MutationObserver((mutations) => {
			for (const mutation of mutations) for (const node of mutation.addedNodes) if (node instanceof HTMLElement && node.id === "profile-mini-root") {
				setup_mini_flight_observer();
				mini_body_observer.disconnect();
			}
		});
		mini_body_observer.observe(document.body, { childList: true });
	};
	var setup_mini_flight_observer = async () => {
		const miniroot = document.querySelector("#profile-mini-root");
		if (!miniroot) return;
		const container = document.createElement("div");
		container.classList.add(FLIGHT_CONTAINER_CLASS);
		let root = null;
		let lastPlayerId = null;
		const renderForPlayer = (player_id) => {
			if (!root) root = createRoot(container);
			root.render(createElement(FFFlightProfileStatus, {
				playerId: player_id,
				compact: true
			}));
		};
		new MutationObserver((mutations) => {
			for (const mutation of mutations) if (Array.from(mutation.addedNodes).some((node) => node instanceof HTMLElement && (node.classList.contains(FLIGHT_CONTAINER_CLASS) || node.classList.contains("ff-scouter-profile-flight-info")))) return;
			const player_id = get_player_id_in_element(miniroot);
			if (!player_id) {
				lastPlayerId = null;
				return;
			}
			if (player_id === lastPlayerId) return;
			lastPlayerId = player_id;
			const status = miniroot.querySelector(".profile-container");
			if (!status) return;
			renderForPlayer(player_id);
			if (is_flying$1(status)) {
				const description = status.querySelector(".description");
				if (description && !description.contains(container)) {
					log$6.debug(`Player ${player_id} is flying, adding flight tracker to mini-profile`);
					description.appendChild(container);
				}
			} else {
				container.remove();
				ffscouter.clear_flight_cache(player_id);
			}
		}).observe(miniroot, {
			childList: true,
			subtree: true
		});
		const player_id = get_player_id_in_element(miniroot);
		const status = miniroot.querySelector(".profile-status");
		if (player_id && status) {
			renderForPlayer(player_id);
			lastPlayerId = player_id;
			if (is_flying$1(status)) {
				const description = status.querySelector(".description");
				if (description && !description.contains(container)) description.appendChild(container);
			}
		}
	};
	var mini_profile_flights_default = {
		name: "Mini profile flight tracking",
		description: "Display flight estimates on player mini-profiles if they're flying",
		executionTime: StartTime.DocumentBody,
		async shouldRun() {
			return true;
		},
		async run() {
			monitor_mini_profile_root();
			log$6.debug("mini-profile-flights installed");
		},
		httpIntercept: {
			before(_url, _init) {},
			after(_bodyText, _response, _ctx) {}
		}
	};
	init_logger();
	var log$5 = logger_default.child("clipboard");
	function copy_with_exec_command(text) {
		const field = document.createElement("textarea");
		field.value = text;
		field.readOnly = true;
		field.style.position = "fixed";
		field.style.top = "0";
		field.style.left = "-9999px";
		document.body.appendChild(field);
		try {
			field.focus();
			field.select();
			return document.execCommand("copy");
		} catch (err) {
			log$5.debug("execCommand copy threw", err);
			return false;
		} finally {
			field.remove();
		}
	}
	async function copy_text(text) {
		if (navigator.clipboard?.writeText) try {
			await navigator.clipboard.writeText(text);
			return true;
		} catch (err) {
			log$5.debug("Clipboard API refused, trying execCommand", err);
		}
		return copy_with_exec_command(text);
	}
	init_logger();
	var log$4 = logger_default.child("od-insurance");
	function payable_plans(response) {
		return response.plans.filter((plan) => plan.payment.recipient_player_id !== null);
	}
	function covered_item_ids(response) {
		const ids = new Set();
		for (const plan of payable_plans(response)) {
			const id = plan.covered_item.item_id;
			if (id !== null) ids.add(id);
		}
		return [...ids];
	}
	var OD_PLANS_STALE_LIMIT_MS = 864e5;
	var PLANS_KEY = "od-insurance-plans-v2";
	var OdInsurancePlansCache = class {
		constructor(options = {}) {
			this.inflight = null;
			this.storage = options.storage ?? storage_default;
			this.query = options.query ?? query_od_insurance_plans;
			this.now = options.now ?? Date.now;
		}
		read() {
			return this.storage.get(PLANS_KEY);
		}
		get() {
			const stored = this.read();
			if (stored && this.now() - stored.fetched_at < 6e5) return Promise.resolve({
				status: "fresh",
				response: stored.response
			});
			this.inflight ??= this.refresh().finally(() => {
				this.inflight = null;
			});
			return this.inflight;
		}
		async refresh() {
			try {
				const resp = await this.query();
				if (resp.blank) throw new Error("OD Insurance plans response was blank");
				this.storage.set(PLANS_KEY, {
					response: resp.result,
					fetched_at: this.now()
				}, {
					amount: 24,
					unit: Time.Hours
				});
				return {
					status: "fresh",
					response: resp.result
				};
			} catch (err) {
				log$4.warn("OD Insurance plans did not load", err);
			}
			const stored = this.read();
			if (stored && this.now() - stored.fetched_at <= OD_PLANS_STALE_LIMIT_MS) return {
				status: "stale",
				response: stored.response,
				fetched_at: stored.fetched_at
			};
			return { status: "failed" };
		}
	};
	var od_insurance_plans = new OdInsurancePlansCache();
	var require_react_dom_production = __commonJSMin(((exports) => {
		var React = (init_react(), __toCommonJS(react_exports));
		function formatProdErrorMessage(code) {
			var url = "https://react.dev/errors/" + code;
			if (1 < arguments.length) {
				url += "?args[]=" + encodeURIComponent(arguments[1]);
				for (var i = 2; i < arguments.length; i++) url += "&args[]=" + encodeURIComponent(arguments[i]);
			}
			return "Minified React error #" + code + "; visit " + url + " for the full message or use the non-minified dev environment for full errors and additional helpful warnings.";
		}
		var REACT_PORTAL_TYPE = Symbol.for("react.portal");
		var REACT_OPTIMISTIC_KEY = Symbol.for("react.optimistic_key");
		function createPortal$1(children, containerInfo, implementation) {
			var key = 3 < arguments.length && void 0 !== arguments[3] ? arguments[3] : null;
			return {
				$$typeof: REACT_PORTAL_TYPE,
				key: null == key ? null : key === REACT_OPTIMISTIC_KEY ? REACT_OPTIMISTIC_KEY : "" + key,
				children,
				containerInfo,
				implementation
			};
		}
		React.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
		exports.createPortal = function(children, container) {
			var key = 2 < arguments.length && void 0 !== arguments[2] ? arguments[2] : null;
			if (!container || 1 !== container.nodeType && 9 !== container.nodeType && 11 !== container.nodeType) throw Error(formatProdErrorMessage(299));
			return createPortal$1(children, container, null, key);
		};
	}));
	var import_react_dom = __commonJSMin(((exports, module) => {
		function checkDCE() {
			if (typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ === "undefined" || typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE !== "function") return;
			try {
				__REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE(checkDCE);
			} catch (err) {
				console.error(err);
			}
		}
		checkDCE();
		module.exports = require_react_dom_production();
	}))();
	var od_insurance_module_default = {
		"ff-od-insurance__row-btn": "_ff-od-insurance__row-btn_16td6_6",
		"ff-od-insurance__row-btn-full": "_ff-od-insurance__row-btn-full_16td6_29",
		"ff-od-insurance__row-btn-short": "_ff-od-insurance__row-btn-short_16td6_38",
		"ff-od-insurance__overlay": "_ff-od-insurance__overlay_16td6_43",
		"ff-od-insurance": "_ff-od-insurance_16td6_6",
		"ff-od-insurance__header": "_ff-od-insurance__header_16td6_90",
		"ff-od-insurance__title": "_ff-od-insurance__title_16td6_101",
		"ff-od-insurance__sub": "_ff-od-insurance__sub_16td6_108",
		"ff-od-insurance__close": "_ff-od-insurance__close_16td6_114",
		"ff-od-insurance__body": "_ff-od-insurance__body_16td6_126",
		"ff-od-insurance__intro": "_ff-od-insurance__intro_16td6_132",
		"ff-od-insurance__plan": "_ff-od-insurance__plan_16td6_138",
		"ff-od-insurance__plan-open": "_ff-od-insurance__plan-open_16td6_148",
		"ff-od-insurance__pick": "_ff-od-insurance__pick_16td6_166",
		"ff-od-insurance__multiplier": "_ff-od-insurance__multiplier_16td6_176",
		"ff-od-insurance__button": "_ff-od-insurance__button_16td6_186",
		"ff-od-insurance__plan-name": "_ff-od-insurance__plan-name_16td6_191",
		"ff-od-insurance__plan-meta": "_ff-od-insurance__plan-meta_16td6_197",
		"ff-od-insurance__row": "_ff-od-insurance__row_16td6_6",
		"ff-od-insurance__row-label": "_ff-od-insurance__row-label_16td6_225",
		"ff-od-insurance__code": "_ff-od-insurance__code_16td6_231",
		"ff-od-insurance__copy-status": "_ff-od-insurance__copy-status_16td6_242",
		"ff-od-insurance__note": "_ff-od-insurance__note_16td6_248",
		"ff-od-insurance__auto-od": "_ff-od-insurance__auto-od_16td6_254",
		"ff-od-insurance__auto-od-on": "_ff-od-insurance__auto-od-on_16td6_261",
		"ff-od-insurance__auto-od-off": "_ff-od-insurance__auto-od-off_16td6_265",
		"ff-od-insurance__footer": "_ff-od-insurance__footer_16td6_269",
		"ff-od-insurance__hide": "_ff-od-insurance__hide_16td6_276",
		"ff-od-helper": "_ff-od-helper_16td6_293",
		"ff-od-helper__bar": "_ff-od-helper__bar_16td6_302",
		"ff-od-helper__grip": "_ff-od-helper__grip_16td6_316",
		"ff-od-helper__press": "_ff-od-helper__press_16td6_317",
		"ff-od-helper__icon": "_ff-od-helper__icon_16td6_318",
		"ff-od-helper__steps": "_ff-od-helper__steps_16td6_353",
		"ff-od-helper__current": "_ff-od-helper__current_16td6_363"
	};
	init_react();
	var cls$2 = {
		rowBtn: od_insurance_module_default["ff-od-insurance__row-btn"],
		rowBtnFull: od_insurance_module_default["ff-od-insurance__row-btn-full"],
		rowBtnShort: od_insurance_module_default["ff-od-insurance__row-btn-short"],
		overlay: od_insurance_module_default["ff-od-insurance__overlay"],
		modal: od_insurance_module_default["ff-od-insurance"],
		header: od_insurance_module_default["ff-od-insurance__header"],
		title: od_insurance_module_default["ff-od-insurance__title"],
		sub: od_insurance_module_default["ff-od-insurance__sub"],
		close: od_insurance_module_default["ff-od-insurance__close"],
		body: od_insurance_module_default["ff-od-insurance__body"],
		intro: od_insurance_module_default["ff-od-insurance__intro"],
		plan: od_insurance_module_default["ff-od-insurance__plan"],
		planOpen: od_insurance_module_default["ff-od-insurance__plan-open"],
		pick: od_insurance_module_default["ff-od-insurance__pick"],
		multiplier: od_insurance_module_default["ff-od-insurance__multiplier"],
		planName: od_insurance_module_default["ff-od-insurance__plan-name"],
		planMeta: od_insurance_module_default["ff-od-insurance__plan-meta"],
		button: od_insurance_module_default["ff-od-insurance__button"],
		row: od_insurance_module_default["ff-od-insurance__row"],
		rowLabel: od_insurance_module_default["ff-od-insurance__row-label"],
		code: od_insurance_module_default["ff-od-insurance__code"],
		copyStatus: od_insurance_module_default["ff-od-insurance__copy-status"],
		note: od_insurance_module_default["ff-od-insurance__note"],
		autoOd: od_insurance_module_default["ff-od-insurance__auto-od"],
		autoOdOn: od_insurance_module_default["ff-od-insurance__auto-od-on"],
		autoOdOff: od_insurance_module_default["ff-od-insurance__auto-od-off"],
		footer: od_insurance_module_default["ff-od-insurance__footer"],
		hide: od_insurance_module_default["ff-od-insurance__hide"]
	};
	var slot_keys = new WeakMap();
	var next_slot_key = 0;
	function slot_key(slot) {
		let key = slot_keys.get(slot);
		if (key === void 0) {
			key = `od-slot-${next_slot_key++}`;
			slot_keys.set(slot, key);
		}
		return key;
	}
	function ExternalLink({ href, children }) {
		return jsx("a", {
			href,
			target: "_blank",
			rel: "noreferrer",
			children
		});
	}
	function GuideLink({ children }) {
		return jsx(ExternalLink, {
			href: OD_INSURANCE_GUIDE_URL,
			children
		});
	}
	function saved_age(fetched_at) {
		const minutes = Math.max(1, Math.round((Date.now() - fetched_at) / 6e4));
		if (minutes < 60) return `${minutes} min ago`;
		return `${Math.round(minutes / 60)} h ago`;
	}
	function DetailRow({ label, children }) {
		return jsxs("div", {
			className: cls$2.row,
			children: [jsx("span", {
				className: cls$2.rowLabel,
				children: label
			}), jsx("span", { children })]
		});
	}
	function CopyMessage({ message }) {
		const [status, setStatus] = useState("");
		const copy = async () => {
			const copied = await copy_text(message);
			setStatus(copied ? "Copied!" : "Copy failed, select the text");
		};
		return jsxs(Fragment$1, { children: [
			jsx("span", {
				className: cls$2.code,
				children: message
			}),
			" ",
			jsx("button", {
				type: "button",
				className: cls$2.button,
				onClick: copy,
				children: "Copy"
			}),
			" ",
			jsx("span", {
				className: cls$2.copyStatus,
				role: "status",
				children: status
			})
		] });
	}
	function PlanDetail({ plan, onBack }) {
		const pay = plan.payment;
		const id = pay.recipient_player_id;
		const recipient = pay.recipient_name ? `${pay.recipient_name} [${id}]` : `player [${id}]`;
		return jsxs("div", { children: [
			jsx("button", {
				type: "button",
				className: cls$2.button,
				onClick: onBack,
				children: "← Back to plans"
			}),
			jsx(DetailRow, {
				label: "Plan:",
				children: plan.name
			}),
			jsxs(DetailRow, {
				label: "Send:",
				children: [pay.xanax_quantity, "x Xanax"]
			}),
			jsx(DetailRow, {
				label: "To:",
				children: jsx(ExternalLink, {
					href: `https://www.torn.com/profiles.php?XID=${id}`,
					children: recipient
				})
			}),
			jsx(DetailRow, {
				label: "Message:",
				children: jsx(CopyMessage, { message: pay.message })
			}),
			jsx(DetailRow, {
				label: "Coverage:",
				children: plan.duration_label
			}),
			jsxs(DetailRow, {
				label: "Multiplier:",
				children: [
					"Up to ",
					plan.max_multiplier,
					"x"
				]
			}),
			jsxs(DetailRow, {
				label: "Standard payout:",
				children: [plan.standard_payout_xanax, " Xanax"]
			}),
			jsxs(DetailRow, {
				label: "Overdose X payout:",
				children: [plan.overdose_payout_xanax, " Xanax"]
			}),
			jsxs("p", {
				className: cls$2.note,
				children: [
					"Send the Xanax from your items with exactly that message. Your cover starts when ",
					recipient,
					" receives it."
				]
			})
		] });
	}
	var WHOLE_NUMBER = /^\d+$/;
	function parse_multiplier(value, max) {
		if (!WHOLE_NUMBER.test(value)) return null;
		const n = Number(value);
		return n >= 1 && n <= max ? n : null;
	}
	function HelperPick({ plan, onPick }) {
		const [value, setValue] = useState("1");
		const multiplier = parse_multiplier(value, plan.max_multiplier);
		return jsxs("div", {
			className: cls$2.pick,
			children: [
				jsxs("label", { children: [
					"Multiplier",
					" ",
					jsx("input", {
						type: "number",
						className: cls$2.multiplier,
						min: 1,
						max: plan.max_multiplier,
						step: 1,
						value,
						onChange: (e) => setValue(e.target.value)
					})
				] }),
				jsx("span", { children: multiplier === null ? `1 to ${plan.max_multiplier}` : `${plan.payment.xanax_quantity * multiplier} Xanax total` }),
				jsx("button", {
					type: "button",
					className: cls$2.button,
					disabled: multiplier === null,
					onClick: () => {
						if (multiplier !== null) onPick(plan, multiplier);
					},
					children: "Buy with helper"
				})
			]
		});
	}
	function PlanList({ plans, onSelect, onPick }) {
		return jsx(Fragment$1, { children: plans.map((plan) => jsxs("fieldset", {
			className: cls$2.plan,
			"aria-label": plan.name,
			children: [jsxs("button", {
				type: "button",
				className: cls$2.planOpen,
				onClick: () => onSelect(plan),
				children: [jsx("span", {
					className: cls$2.planName,
					children: plan.name
				}), jsxs("span", {
					className: cls$2.planMeta,
					children: [
						plan.xanax_quantity,
						"x Xanax · ",
						plan.duration_label,
						" · Standard payout ",
						plan.standard_payout_xanax,
						" Xanax · Overdose X payout",
						" ",
						plan.overdose_payout_xanax,
						" Xanax · Up to ",
						plan.max_multiplier,
						"x"
					]
				})]
			}), jsx(HelperPick, {
				plan,
				onPick
			})]
		}, plan.plan_key)) });
	}
	function ModalBody({ plans, autoOdPayouts, onRetry, onPick }) {
		const [selected, setSelected] = useState(null);
		if (plans === null) return jsx("p", {
			className: cls$2.intro,
			children: "Loading plans…"
		});
		if (plans.status === "failed") return jsxs(Fragment$1, { children: [
			jsx("p", {
				className: cls$2.intro,
				children: "Plans did not load."
			}),
			jsx("button", {
				type: "button",
				className: cls$2.button,
				onClick: onRetry,
				children: "Retry"
			}),
			" ",
			jsx(GuideLink, { children: "Read the OD Insurance guide" })
		] });
		const payable = payable_plans(plans.response);
		const plan = payable.find((p) => p.plan_key === selected);
		if (plan) return jsx(PlanDetail, {
			plan,
			onBack: () => setSelected(null)
		});
		return jsxs(Fragment$1, { children: [
			plans.status === "stale" && jsxs("p", {
				className: cls$2.note,
				children: [
					"The live list did not load. Showing plans saved",
					" ",
					saved_age(plans.fetched_at),
					"."
				]
			}),
			autoOdPayouts !== null && jsx("p", {
				className: `${cls$2.autoOd} ${autoOdPayouts ? cls$2.autoOdOn : cls$2.autoOdOff}`,
				role: "status",
				children: autoOdPayouts ? "Automatic OD detection is configured for your account." : jsxs(Fragment$1, { children: [
					"Your account is not configured for automatic OD detection. Register a new API key with the correct permissions",
					" ",
					jsx(ExternalLink, {
						href: "https://ffscouter.com/od-insurance",
						children: "here"
					}),
					"."
				] })
			}),
			payable.length > 0 ? jsxs(Fragment$1, { children: [jsx("p", {
				className: cls$2.intro,
				children: "Tap a plan to see how to buy it, or buy it with the helper. The helper walks you through the Xanax send, one tap for each change."
			}), jsx(PlanList, {
				plans: payable,
				onSelect: (p) => setSelected(p.plan_key),
				onPick
			})] }) : jsxs("p", {
				className: cls$2.intro,
				children: [
					"OD Insurance is not taking new policies right now.",
					" ",
					jsx(GuideLink, { children: "Read the OD Insurance guide" })
				]
			})
		] });
	}
	function OdInsuranceModal({ plans, autoOdPayouts = null, onClose, onRetry, onHide, onPick }) {
		useEffect(() => {
			const onKeydown = (e) => {
				if (e.key === "Escape") onClose();
			};
			document.addEventListener("keydown", onKeydown);
			return () => document.removeEventListener("keydown", onKeydown);
		}, [onClose]);
		const response = plans !== null && plans.status !== "failed" ? plans.response : null;
		const manager = response?.manager_player_id ?? null;
		return jsx("div", {
			className: cls$2.overlay,
			children: jsxs("dialog", {
				open: true,
				className: cls$2.modal,
				"aria-modal": "true",
				"aria-label": "OD Insurance",
				children: [jsxs("div", {
					className: cls$2.header,
					children: [jsxs("div", { children: [jsx("div", {
						className: cls$2.title,
						children: "OD Insurance"
					}), manager !== null && jsxs("div", {
						className: cls$2.sub,
						children: [
							"Managed by ",
							response?.manager_name ?? "",
							" [",
							manager,
							"]"
						]
					})] }), jsx("button", {
						type: "button",
						className: cls$2.close,
						"aria-label": "Close OD Insurance",
						onClick: onClose,
						children: "×"
					})]
				}), jsxs("div", {
					className: cls$2.body,
					children: [jsx(ModalBody, {
						plans,
						autoOdPayouts,
						onRetry,
						onPick
					}), jsxs("div", {
						className: cls$2.footer,
						children: [
							"OD Insurance is a paid ffscouter.com service.",
							" ",
							jsx(GuideLink, { children: "How it works" }),
							".",
							jsxs("div", { children: [
								jsx("button", {
									type: "button",
									className: cls$2.hide,
									onClick: onHide,
									children: "Hide OD Insurance"
								}),
								" ",
								"You can turn it back on in FFScouter Settings."
							] })
						]
					})]
				})]
			})
		});
	}
	function OdInsuranceButton({ onOpen }) {
		return jsxs("button", {
			type: "button",
			className: cls$2.rowBtn,
			"aria-label": "OD Insurance",
			onClick: (e) => {
				e.preventDefault();
				e.stopPropagation();
				onOpen();
			},
			children: [jsx("span", {
				className: cls$2.rowBtnFull,
				children: "OD Insurance"
			}), jsx("span", {
				className: cls$2.rowBtnShort,
				children: "OD Ins"
			})]
		});
	}
	function OdInsurance({ slots, load, onHide, autoOdPayouts = null, onPick = () => {}, helper = null }) {
		const [plans, setPlans] = useState(null);
		const [open, setOpen] = useState(false);
		const close = useCallback(() => setOpen(false), []);
		const refresh = () => {
			load().then(setPlans);
		};
		useEffect(() => {
			let live = true;
			load().then((state) => {
				if (live) setPlans(state);
			});
			return () => {
				live = false;
			};
		}, [load]);
		return jsxs(Fragment$1, { children: [
			!(plans !== null && plans.status !== "failed" && payable_plans(plans.response).length === 0) && slots.map((slot) => (0, import_react_dom.createPortal)(jsx(OdInsuranceButton, { onOpen: () => {
				setOpen(true);
				refresh();
			} }), slot, slot_key(slot))),
			open && jsx(OdInsuranceModal, {
				plans,
				autoOdPayouts,
				onClose: close,
				onRetry: () => {
					setPlans(null);
					refresh();
				},
				onHide,
				onPick: (plan, multiplier) => {
					setOpen(false);
					onPick(plan, multiplier);
				}
			}),
			helper
		] });
	}
	init_react();
	var cls$1 = {
		helper: od_insurance_module_default["ff-od-helper"],
		bar: od_insurance_module_default["ff-od-helper__bar"],
		grip: od_insurance_module_default["ff-od-helper__grip"],
		press: od_insurance_module_default["ff-od-helper__press"],
		icon: od_insurance_module_default["ff-od-helper__icon"],
		steps: od_insurance_module_default["ff-od-helper__steps"],
		current: od_insurance_module_default["ff-od-helper__current"]
	};
	var SEND_HELPER_POSITION_KEY = "od_send_helper_position";
	var DEFAULT_POSITION = {
		left: 8,
		bottom: 51
	};
	var KEEP_VISIBLE = 40;
	function clamp_position(pos) {
		const clamp = (v, max) => Math.max(0, Math.min(v, Math.max(0, max)));
		return {
			left: clamp(pos.left, window.innerWidth - KEEP_VISIBLE),
			bottom: clamp(pos.bottom, window.innerHeight - KEEP_VISIBLE)
		};
	}
	function load_position() {
		return clamp_position(storage_default.get("od_send_helper_position") ?? DEFAULT_POSITION);
	}
	var mark = (step) => {
		if (step.done) return "✓";
		return step.current ? "▸" : "·";
	};
	function SendHelper({ label, problem, steps, onPress, onCancel }) {
		const [position, setPosition] = useState(load_position);
		const [expanded, setExpanded] = useState(false);
		const endDrag = useRef(null);
		useEffect(() => {
			const onResize = () => setPosition((p) => clamp_position(p));
			window.addEventListener("resize", onResize);
			return () => {
				window.removeEventListener("resize", onResize);
				endDrag.current?.();
			};
		}, []);
		const onPointerDown = (e) => {
			if (e.button !== 0) return;
			e.preventDefault();
			endDrag.current?.();
			const grip = e.currentTarget;
			const pointerId = e.pointerId;
			grip.setPointerCapture?.(pointerId);
			const start = position;
			const startX = e.clientX;
			const startY = e.clientY;
			const at = (ev) => clamp_position({
				left: start.left + (ev.clientX - startX),
				bottom: start.bottom - (ev.clientY - startY)
			});
			const move = (ev) => {
				if (ev.pointerId === pointerId) setPosition(at(ev));
			};
			const up = (ev) => {
				if (ev.pointerId !== pointerId) return;
				end();
				const dropped = at(ev);
				setPosition(dropped);
				storage_default.set(SEND_HELPER_POSITION_KEY, dropped);
			};
			const end = () => {
				window.removeEventListener("pointermove", move);
				window.removeEventListener("pointerup", up);
				window.removeEventListener("pointercancel", end);
				if (grip.hasPointerCapture?.(pointerId)) grip.releasePointerCapture(pointerId);
				endDrag.current = null;
			};
			window.addEventListener("pointermove", move);
			window.addEventListener("pointerup", up);
			window.addEventListener("pointercancel", end);
			endDrag.current = end;
		};
		return jsxs("section", {
			className: cls$1.helper,
			"aria-label": "OD Insurance Send Helper",
			"data-problem": problem ? "true" : "false",
			style: {
				left: `${position.left}px`,
				bottom: `${position.bottom}px`
			},
			children: [expanded && jsx("ol", {
				className: cls$1.steps,
				children: steps.map((step) => jsxs("li", {
					className: step.current ? cls$1.current : void 0,
					children: [
						mark(step),
						" ",
						step.label
					]
				}, step.label))
			}), jsxs("div", {
				className: cls$1.bar,
				children: [
					jsx("button", {
						type: "button",
						className: cls$1.grip,
						"aria-label": "Move the Send Helper",
						onPointerDown,
						children: "⠿"
					}),
					jsx("button", {
						type: "button",
						className: cls$1.press,
						onClick: onPress,
						children: label
					}),
					jsx("button", {
						type: "button",
						className: cls$1.icon,
						"aria-label": "Show all steps",
						"aria-expanded": expanded,
						onClick: () => setExpanded((open) => !open),
						children: expanded ? "▾" : "▴"
					}),
					jsx("button", {
						type: "button",
						className: cls$1.icon,
						"aria-label": "Cancel the send",
						onClick: onCancel,
						children: "×"
					})
				]
			})]
		});
	}
	var row_selector = (item_ids) => item_ids.map((id) => `ul.items-cont > li[data-item="${id}"]`).join(", ");
	var OD_ROW_MARK = "data-ff-od";
	var SLOT_ATTR = "data-ff-od-slot";
	function add_row_slots(root, item_ids) {
		const added = [];
		if (item_ids.length === 0) return added;
		const rows = root.querySelectorAll(row_selector(item_ids));
		for (const row of rows) {
			if (row.hasAttribute("data-ff-od")) continue;
			const name = row.querySelector(".title > .name-wrap");
			if (!name) continue;
			const slot = document.createElement("span");
			slot.setAttribute(SLOT_ATTR, "");
			name.insertBefore(slot, name.querySelector(":scope > .tt-item-price"));
			row.setAttribute(OD_ROW_MARK, "");
			added.push(slot);
		}
		return added;
	}
	function remove_row_slots(root) {
		for (const slot of root.querySelectorAll(`[${SLOT_ATTR}]`)) slot.remove();
		for (const row of root.querySelectorAll(`[${OD_ROW_MARK}]`)) row.removeAttribute(OD_ROW_MARK);
	}
	function plan_total(selected) {
		return selected.plan.payment.xanax_quantity * selected.multiplier;
	}
	function recipient_text(selected) {
		const pay = selected.plan.payment;
		return `${pay.recipient_name ?? "player"} [${pay.recipient_player_id}]`;
	}
	var STEPS = [
		{
			id: "open_drugs",
			label: "Open Drugs",
			number: 0
		},
		{
			id: "open_row",
			label: "Open Xanax row",
			number: 0
		},
		{
			id: "open_send",
			label: "Open send",
			number: 1
		},
		{
			id: "fill_recipient",
			label: "Fill recipient",
			number: 2
		},
		{
			id: "fill_amount",
			label: "Fill amount",
			number: 3
		},
		{
			id: "add_message",
			label: "Add message",
			number: 4
		},
		{
			id: "fill_message",
			label: "Fill message",
			number: 5
		},
		{
			id: "send",
			label: "Send",
			number: 6
		},
		{
			id: "confirm",
			label: "Yes",
			number: 7
		},
		{
			id: "close_result",
			label: "Sent! Close",
			number: 7
		}
	];
	var step_info = (id) => STEPS.find((s) => s.id === id);
	var step_number = (id, narrow) => {
		if (id === "open_row") return 1;
		const { number } = step_info(id);
		return narrow && number >= 1 ? number + 1 : number;
	};
	var step_count = (narrow) => narrow ? 8 : 7;
	var NONE = { kind: "none" };
	function step_list(shown) {
		const number = (id) => step_number(id, shown.narrow);
		const current = step_info(shown.step);
		const core = STEPS.filter((s) => (s.number >= 1 || s.id === "open_row" && shown.narrow) && s.id !== "close_result");
		return [
			...shown.step === "open_drugs" ? [current] : [],
			...core,
			...shown.step === "close_result" ? [current] : []
		].map((s) => ({
			label: s.label,
			done: s.id !== shown.step && (shown.step === "close_result" || number(s.id) < number(shown.step)),
			current: s.id === shown.step
		}));
	}
	function is_visible(el) {
		if (!el?.isConnected) return false;
		const view = el.ownerDocument.defaultView;
		for (let e = el; e; e = e.parentElement) if (view?.getComputedStyle(e).display === "none") return false;
		return true;
	}
	var visible_in = (root, sel) => [...root.querySelectorAll(sel)].find(is_visible) ?? null;
	var flat_text = (el) => (el.textContent ?? "").replace(/\s+/g, " ").trim();
	var count_of = (text) => {
		const n = Number.parseInt((text ?? "").replace(/[^\d]/g, ""), 10);
		return Number.isNaN(n) ? null : n;
	};
	var step_label = (step, narrow) => `${step_info(step).label} ${step_number(step, narrow)}/${step_count(narrow)}`;
	var at_step = (step, action, extra = {}) => ({
		key: step,
		step,
		action,
		...extra
	});
	var blocked = (step, key, problem) => ({
		key: `blocked:${key}`,
		step,
		label: problem,
		problem,
		action: NONE
	});
	var not_enough = (have, need) => blocked("open_send", "not_enough", `Not enough Xanax: ${have} of ${need}`);
	var BRACKET_ID = /\[(\d+)\]\s*$/;
	var bracket_id = (value) => value.match(BRACKET_ID)?.[1] ?? null;
	function read_send_form(form, selected) {
		const pay = selected.plan.payment;
		const total = plan_total(selected);
		const user = form.querySelector("input.user-id");
		const amount = visible_in(form, "input.amount");
		const hidden_amount = form.querySelector("input[type=\"hidden\"][name=\"amount\"]");
		const message = form.querySelector("input.message[name=\"tag\"]");
		const add_message = form.querySelector("a.action-message");
		const send = form.querySelector("input.torn-btn[value=\"SEND\"]");
		if (!user || !amount || !hidden_amount || !message || !add_message || !send) return blocked("open_send", "form", "Torn's send form looks different");
		const have = count_of(amount.getAttribute("data-max"));
		if (have !== null && have < total) return not_enough(have, total);
		if (bracket_id(user.value) !== String(pay.recipient_player_id)) return at_step("fill_recipient", {
			kind: "fill",
			target: user,
			value: recipient_text(selected),
			events: []
		});
		if (count_of(amount.value) !== total || count_of(hidden_amount.value) !== total) return at_step("fill_amount", {
			kind: "fill",
			target: amount,
			value: String(total),
			events: [
				"input",
				"keyup",
				"change"
			]
		});
		if (!is_visible(message)) return at_step("add_message", {
			kind: "click",
			target: add_message
		});
		if (message.value !== pay.message) return at_step("fill_message", {
			kind: "fill",
			target: message,
			value: pay.message,
			events: ["input", "change"]
		});
		return at_step("send", {
			kind: "click",
			target: send
		});
	}
	var CONFIRM_RECIPIENT = / to (.+?)(?: with the message:.*)?\?\s*$/;
	function confirm_differences(form, selected) {
		const pay = selected.plan.payment;
		const value = (name) => form.querySelector(`input[type="hidden"][name="${name}"]`)?.value ?? "";
		const diffs = [];
		const user = value("userID");
		if (user !== String(pay.recipient_player_id)) {
			const name = (form.querySelector("p")?.textContent ?? "").match(CONFIRM_RECIPIENT)?.[1];
			diffs.push(`to ${name ?? "player"} [${user}], not ${recipient_text(selected)}`);
		}
		const amount = value("amount");
		if (amount !== String(plan_total(selected))) diffs.push(`${amount} Xanax, not ${plan_total(selected)}`);
		const tag = value("tag");
		if (tag !== pay.message) diffs.push(`message "${tag}", not "${pay.message}"`);
		return diffs;
	}
	var SENT_AMOUNT = /^You sent (?:(\d[\d,]*)x|(some)) Xanax /;
	var XID_PARAM = /XID=(\d+)/;
	var SENT_MESSAGE = / with the message: (.*)$/;
	function result_matches(result, selected) {
		const pay = selected.plan.payment;
		const text = flat_text(result);
		const sent = text.match(SENT_AMOUNT);
		const amount = sent?.[2] ? 1 : count_of(sent?.[1]);
		const id = result.querySelector("a[href*=\"XID=\"]")?.getAttribute("href")?.match(XID_PARAM)?.[1];
		const message = text.match(SENT_MESSAGE)?.[1] ?? "";
		return amount === plan_total(selected) && id === String(pay.recipient_player_id) && message === pay.message;
	}
	function read_send_panel(wrap, selected, stale_form) {
		const confirm = visible_in(wrap, "form[data-confirm=\"1\"]");
		if (confirm) {
			const diffs = confirm_differences(confirm, selected);
			const close = confirm.querySelector("a.close-act");
			const yes = confirm.querySelector("a.next-act");
			if (diffs.length === 0 && yes) return at_step("confirm", {
				kind: "click",
				target: yes
			});
			const problem = `Torn's confirm does not match: ${diffs.join("; ") || "no Yes link"}. Press to close it.`;
			return {
				key: "close_confirm",
				step: "send",
				label: problem,
				problem,
				action: close ? {
					kind: "click",
					target: close
				} : NONE
			};
		}
		const form = visible_in(wrap, "form");
		if (form) {
			if (stale_form && form === stale_form) {
				const close = wrap.querySelector("button.close-icon");
				const problem = "This form is from before your new pick. Press to close it.";
				return {
					key: "close_form",
					step: "open_send",
					label: problem,
					problem,
					action: close ? {
						kind: "click",
						target: close
					} : NONE
				};
			}
			return read_send_form(form, selected);
		}
		const result = [...wrap.querySelectorAll("p")].find((p) => is_visible(p) && flat_text(p).startsWith("You sent"));
		if (result) {
			const close = visible_in(wrap, "a.close-act");
			if (result_matches(result, selected)) return at_step("close_result", close ? {
				kind: "click",
				target: close
			} : NONE, { finishes: true });
			const problem = "This send result is not for your plan. Press to close it.";
			return {
				key: "close_other_result",
				step: "open_send",
				label: problem,
				problem,
				action: close ? {
					kind: "click",
					target: close
				} : NONE
			};
		}
		const text = flat_text(wrap);
		return blocked("send", `error:${text}`, text || "Torn shows an error");
	}
	var XANAX_ROW = `ul.items-cont > li[data-item="206"][data-rowkey]`;
	function situation(doc, selected, stale_form) {
		const row = visible_in(doc, XANAX_ROW);
		const narrow = row ? row.querySelector(":scope > .cont-wrap.ui-accordion-content") !== null : doc.querySelector("ul.items-cont.ui-accordion") !== null;
		const read = read_page(doc, row, selected, stale_form);
		return {
			...read,
			narrow,
			label: read.label ?? step_label(read.step, narrow)
		};
	}
	function read_page(doc, row, selected, stale_form) {
		for (const wrap of doc.querySelectorAll("ul.items-cont > li .send-act")) {
			const row = wrap.closest("li[data-item]");
			if (row?.getAttribute("data-item") === String(206)) continue;
			if (!is_visible(wrap)) continue;
			return blocked("open_send", "other_form", `Close the ${row?.querySelector(".name")?.textContent?.trim() ?? "another item"} send form first`);
		}
		if (!row) {
			const tab = doc.querySelector("li[data-type=\"Drug\"]");
			const link = tab?.querySelector("a.drugs-category-icon");
			if (tab?.matches(".ui-state-disabled, .no-items")) return blocked("open_drugs", "no_xanax", "You hold no Xanax");
			if (link && !is_visible(doc.querySelector("#drugs-items"))) return at_step("open_drugs", {
				kind: "click",
				target: link
			});
			return blocked("open_drugs", "no_row", "No Xanax row on the page");
		}
		const wrap = visible_in(row, ".send-act");
		if (wrap) return read_send_panel(wrap, selected, stale_form);
		const have = count_of(row.querySelector(".item-amount")?.textContent);
		const total = plan_total(selected);
		if (have !== null && have < total) return not_enough(have, total);
		const content = row.querySelector(":scope > .cont-wrap.ui-accordion-content");
		if (content && !is_visible(content)) {
			const header = row.querySelector(":scope > .title-wrap.ui-accordion-header");
			if (!header) return blocked("open_row", "no_header", "Tap the Xanax row");
			return at_step("open_row", {
				kind: "click",
				target: header
			});
		}
		const send = row.querySelector("li[data-action=\"send\"] button.option-send");
		if (!send) return blocked("open_send", "no_send", "No send button on Xanax");
		return at_step("open_send", {
			kind: "click",
			target: send
		});
	}
	var shown_of = ({ action: _, ...shown }) => shown;
	function first_shown(doc, selected, stale_form = null) {
		return {
			shown: shown_of(situation(doc, selected, stale_form)),
			stale_form
		};
	}
	function open_send_form(doc) {
		const row = visible_in(doc, XANAX_ROW);
		const wrap = row && visible_in(row, ".send-act");
		return wrap ? visible_in(wrap, "form:not([data-confirm])") : null;
	}
	function after(done) {
		const { narrow } = done;
		const index = STEPS.findIndex((s) => s.id === done.step);
		let next = done.key === "close_confirm" || done.key === "close_form" || done.key === "close_other_result" ? "open_send" : STEPS[Math.min(index + 1, STEPS.length - 1)]?.id ?? "open_send";
		if (next === "open_row" && !narrow) next = "open_send";
		return {
			key: next,
			step: next,
			narrow,
			label: step_label(next, narrow)
		};
	}
	function press(doc, selected, state) {
		const stale = state.stale_form && is_visible(state.stale_form) ? state.stale_form : null;
		const now = situation(doc, selected, stale);
		if (now.key !== state.shown.key || now.action.kind === "none") return {
			action: NONE,
			state: {
				shown: shown_of(now),
				stale_form: stale
			},
			finished: false
		};
		return {
			action: now.action,
			state: {
				shown: after(now),
				stale_form: now.key === "close_form" ? null : stale
			},
			finished: now.finishes === true
		};
	}
	function apply(action) {
		if (action.kind === "click") action.target.click();
		else if (action.kind === "fill") {
			action.target.value = action.value;
			for (const type of action.events) action.target.dispatchEvent(new Event(type, { bubbles: true }));
		}
	}
	var od_insurance_exports = __exportAll({
		CATEGORY_WRAP_TIMEOUT_MS: () => CATEGORY_WRAP_TIMEOUT_MS,
		default: () => od_insurance_default,
		stop_od_insurance: () => stop_od_insurance
	});
	init_ffconfig();
	init_logger();
	init_react();
	var log$3 = logger_default.child("feature:od-insurance");
	var CATEGORY_WRAP = "#category-wrap";
	var CATEGORY_WRAP_TIMEOUT_MS = 3e4;
	var mounted = null;
	var slots = [];
	var page_observer = null;
	var wrap_wait = null;
	var covered = [];
	var auto_od_payouts = null;
	var helper = null;
	function pick(plan, multiplier) {
		const selected = {
			plan,
			multiplier
		};
		helper = {
			selected,
			state: first_shown(document, selected, open_send_form(document))
		};
		render();
	}
	function press_helper() {
		if (!helper) return;
		const result = press(document, helper.selected, helper.state);
		apply(result.action);
		helper = result.finished ? null : {
			...helper,
			state: result.state
		};
		render();
	}
	function cancel_helper() {
		helper = null;
		render();
	}
	function hide_feature() {
		ffconfig.od_insurance_enabled = false;
		toast("OD Insurance hidden. Turn it back on in FFScouter Settings.");
		window.dispatchEvent(new CustomEvent("ff-config-updated"));
	}
	var same_ids = (a, b) => {
		const in_b = new Set(b);
		return a.length === b.length && a.every((id) => in_b.has(id));
	};
	async function load_auto_od_payouts() {
		const next = await check_key_status.auto_od_insurance_payouts();
		if (mounted && next !== auto_od_payouts) {
			auto_od_payouts = next;
			render();
		}
	}
	async function load_plans() {
		load_auto_od_payouts();
		const state = await od_insurance_plans.get();
		if (mounted && state.status !== "failed") set_covered(covered_item_ids(state.response));
		return state;
	}
	function set_covered(ids) {
		if (same_ids(ids, covered)) return;
		covered = ids;
		remove_row_slots(document);
		slots.length = 0;
		const wrap = document.querySelector(CATEGORY_WRAP);
		if (page_observer && wrap) slots.push(...add_row_slots(wrap, covered));
		render();
	}
	function render() {
		if (!mounted) {
			const container = document.createElement("div");
			container.id = "ffscouter-od-insurance";
			document.body.appendChild(container);
			mounted = {
				root: createRoot(container),
				container
			};
		}
		mounted.root.render(createElement(OdInsurance, {
			slots: [...slots],
			load: load_plans,
			autoOdPayouts: auto_od_payouts,
			onHide: hide_feature,
			onPick: pick,
			helper: helper ? createElement(SendHelper, {
				label: helper.state.shown.label,
				problem: helper.state.shown.problem !== void 0,
				steps: step_list(helper.state.shown),
				onPress: press_helper,
				onCancel: cancel_helper
			}) : null
		}));
	}
	function scan_rows(wrap) {
		const added = add_row_slots(wrap, covered);
		const kept = slots.filter((slot) => slot.isConnected);
		if (added.length === 0 && kept.length === slots.length) return;
		slots.splice(0, slots.length, ...kept, ...added);
		render();
	}
	function watch(wrap) {
		page_observer ??= new MutationObserver(() => {
			const current = document.querySelector(CATEGORY_WRAP);
			if (current) scan_rows(current);
		});
		page_observer.disconnect();
		page_observer.observe(wrap, {
			childList: true,
			subtree: true
		});
		scan_rows(wrap);
	}
	function start() {
		if (!mounted) render();
		if (page_observer || wrap_wait) return;
		const wait = new AbortController();
		wrap_wait = wait;
		wait_for_element(CATEGORY_WRAP, CATEGORY_WRAP_TIMEOUT_MS, void 0, { signal: wait.signal }).then((wrap) => {
			if (wait.signal.aborted) return;
			wrap_wait = null;
			if (!wrap) {
				log$3.warn("Torn's #category-wrap did not render; no OD Insurance rows");
				return;
			}
			watch(wrap);
		});
	}
	function stop_od_insurance() {
		wrap_wait?.abort();
		wrap_wait = null;
		page_observer?.disconnect();
		page_observer = null;
		mounted?.root.unmount();
		mounted?.container.remove();
		mounted = null;
		remove_row_slots(document);
		slots.length = 0;
		covered = [];
		auto_od_payouts = null;
		helper = null;
	}
	function sync() {
		if (ffconfig.od_insurance_enabled) start();
		else stop_od_insurance();
	}
	var od_insurance_default = {
		name: "OD Insurance",
		description: "OD Insurance buttons on the item rows the plans cover (item.php only) opening a plans modal",
		executionTime: StartTime.DocumentBody,
		async shouldRun() {
			return torn_page("item");
		},
		async run() {
			window.addEventListener("ff-config-updated", sync);
			sync();
		}
	};
	var profile_exports = __exportAll({ default: () => profile_default });
	init_ffconfig();
	init_react();
	async function inject_info_line(info_line) {
		const h4 = await wait_for_element("h4", 1e4);
		if (!h4) return;
		const links_top_wrap = h4.parentNode?.querySelector(".links-top-wrap");
		if (links_top_wrap?.parentNode) links_top_wrap.parentNode.insertBefore(info_line, links_top_wrap.nextSibling);
		else h4.after(info_line);
	}
	var profile_default = {
		name: "Profile FF display",
		description: "Shows FF on top left of any profile page",
		executionTime: StartTime.DocumentBody,
		async shouldRun() {
			return torn_page("profiles");
		},
		async run() {
			const info_line = create_info_line();
			if (!ffconfig.key) {
				info_line.innerHTML = "[FFScouter V2]: Limited API key needed - enter in FFScouter Settings below";
				inject_info_line(info_line);
				return;
			}
			const player_id = extract_id_from_url(window.location.href);
			if (!player_id) return;
			mountComponent(createElement(FFHeaderLine, {
				playerId: player_id,
				showExplainer: true
			}), info_line);
			inject_info_line(info_line);
		},
		httpIntercept: {
			before(_url, _init) {},
			after(_bodyText, _response, _ctx) {}
		}
	};
	var profile_flights_exports = __exportAll({ default: () => profile_flights_default });
	init_react();
	function is_flying(status) {
		return status.classList.contains("travelling");
	}
	var profile_flights_default = {
		name: "Profile flight tracking",
		description: "Display flight estimates on player profiles if they're flying",
		executionTime: StartTime.DocumentBody,
		async shouldRun() {
			return torn_page("profiles");
		},
		async run() {
			const player_id = extract_id_from_url(window.location.href);
			if (!player_id) return;
			const status = await wait_for_element(".profile-status", 1e4);
			if (!status) return;
			const container = document.createElement("div");
			container.classList.add("ff-flight-element");
			createRoot(container).render(createElement(FFFlightProfileStatus, { playerId: player_id }));
			const check_and_update = () => {
				if (is_flying(status)) {
					const description = status.querySelector(".description");
					if (description === null) return;
					if (!description.contains(container)) description.appendChild(container);
				} else {
					container.remove();
					ffscouter.clear_flight_cache(player_id);
				}
			};
			new MutationObserver(check_and_update).observe(status, {
				attributes: true,
				attributeFilter: ["class"]
			});
			check_and_update();
		},
		httpIntercept: {
			before(_url, _init) {},
			after(_bodyText, _response, _ctx) {}
		}
	};
	var profile_history_exports = __exportAll({ default: () => profile_history_default });
	init_ffconfig();
	function torn_icon_class(buttonsList) {
		for (const svg of buttonsList.querySelectorAll(".profile-button svg")) {
			const cls = [...svg.classList].find((c) => c.startsWith("icon___"));
			if (cls) return cls;
		}
		return null;
	}
	var profile_history_default = {
		name: "Profile FF history",
		description: "Add a button to all user's profiles to link to ffscouter.com",
		executionTime: StartTime.DocumentBody,
		async shouldRun() {
			return torn_page("profiles");
		},
		async run() {
			const player_id = extract_id_from_url(window.location.href);
			if (!player_id) return;
			if (!ffconfig.ff_history_enabled) return;
			if (document.querySelector(".ff-scouter-history-btn")) return;
			const buttonsList = await wait_for_element(".profile-buttons.profile-action .buttons-list", 1e4);
			if (!buttonsList) return;
			const btn = document.createElement("a");
			btn.href = `https://ffscouter.com/player-view?player_id=${player_id}`;
			btn.target = "_blank";
			btn.rel = "noopener noreferrer";
			btn.className = "profile-button ff-scouter-history-btn";
			btn.title = "View Stats History on FFScouter";
			const container = document.createElement("div");
			container.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="46" height="46" viewBox="640 178 46 46" stroke="currentColor">
  <g fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <!-- Clock face outline representing history/time -->
    <circle cx="663" cy="201" r="17" />
    <!-- Clock hands pointing to 10:10 -->
    <path d="M663,201 L663,191 M663,201 L671,197" />
  </g>
  <g fill="none" stroke-width="1">
    <text x="657" y="212">FF</text>
  </g>
</svg>`;
			const svg = container.firstElementChild;
			if (svg) {
				const iconClass = torn_icon_class(buttonsList);
				if (iconClass) svg.setAttribute("class", iconClass);
				btn.appendChild(svg);
			}
			const label = document.createElement("span");
			label.className = "ff-history-label";
			label.textContent = "FF\nHistory";
			buttonsList.appendChild(btn);
		},
		httpIntercept: {
			before(_url, _init) {},
			after(_bodyText, _response, _ctx) {}
		}
	};
	var rr_exports = __exportAll({ default: () => rr_default });
	var FEATURE_NAME = "rr";
	var rr_default = {
		name: "Russian Roulette FF display",
		description: "Shows FF on the Russian Roulette page",
		executionTime: StartTime.DocumentBody,
		async shouldRun() {
			return torn_page("page", { sid: "russianRoulette" });
		},
		async run() {
			const rows_wrapper = await wait_for_element("[class*=\"rowsWrap__\"]", 2e4);
			if (!rows_wrapper || !(rows_wrapper instanceof HTMLElement)) return;
			const row_matcher = (node) => {
				return node.querySelector(".honor-text-wrap, [class*=\"userInfoBlock__\"]") !== null;
			};
			const row_handler = (options) => {
				if (!options.added) return;
				const honor_bar = options.added.querySelector(".honor-text-wrap");
				if (honor_bar) {
					apply_ff_gauge(honor_bar, FEATURE_NAME, GaugeAttachMode.HONOR_BAR);
					return;
				}
				const user_info_wrapper = options.added.querySelector("[class*=\"userInfoBlock__\"]");
				if (user_info_wrapper) {
					apply_ff_gauge(user_info_wrapper, FEATURE_NAME, GaugeAttachMode.FALLBACK);
					return;
				}
			};
			new MonitorElements(row_matcher, row_handler, rows_wrapper, true, { added: true }, 0).start();
		}
	};
	var settings_panel_module_default = {
		"ff-settings-panel__accordion": "_ff-settings-panel__accordion_6bhvd_1",
		"ff-settings-panel__accordion--glow": "_ff-settings-panel__accordion--glow_6bhvd_10",
		"ff-settings-panel__body": "_ff-settings-panel__body_6bhvd_20",
		"ff-settings-panel__input-row": "_ff-settings-panel__input-row_6bhvd_24",
		"ff-settings-panel__range-row": "_ff-settings-panel__range-row_6bhvd_32",
		"ff-settings-panel__blur": "_ff-settings-panel__blur_6bhvd_38",
		"ff-settings-panel__error-msg": "_ff-settings-panel__error-msg_6bhvd_48",
		"ff-settings-panel__number": "_ff-settings-panel__number_6bhvd_67",
		"ff-settings-panel__api-explanation": "_ff-settings-panel__api-explanation_6bhvd_94",
		"ff-settings-panel__premium-badge": "_ff-settings-panel__premium-badge_6bhvd_107",
		"ff-settings-panel__premium-badge--enabled": "_ff-settings-panel__premium-badge--enabled_6bhvd_117",
		"ff-settings-panel__premium-badge--disabled": "_ff-settings-panel__premium-badge--disabled_6bhvd_121",
		"ff-settings-panel__premium-badge--unknown": "_ff-settings-panel__premium-badge--unknown_6bhvd_125",
		"ff-settings-panel__section": "_ff-settings-panel__section_6bhvd_138",
		"ff-settings-panel__span": "_ff-settings-panel__span_6bhvd_152",
		"ff-settings-panel__cell": "_ff-settings-panel__cell_6bhvd_160",
		"ff-settings-panel__cell--checkbox": "_ff-settings-panel__cell--checkbox_6bhvd_169",
		"ff-settings-panel__api-block": "_ff-settings-panel__api-block_6bhvd_193",
		"ff-settings-panel__api-status-row": "_ff-settings-panel__api-status-row_6bhvd_203",
		"ff-settings-panel__chain-suboptions": "_ff-settings-panel__chain-suboptions_6bhvd_213",
		"ff-settings-panel__chain-wide": "_ff-settings-panel__chain-wide_6bhvd_218",
		"ff-settings-panel__group": "_ff-settings-panel__group_6bhvd_242",
		"ff-settings-panel__marker-size": "_ff-settings-panel__marker-size_6bhvd_256",
		"ff-settings-panel__marker-border-width": "_ff-settings-panel__marker-border-width_6bhvd_257",
		"ff-settings-panel__marker-size-controls": "_ff-settings-panel__marker-size-controls_6bhvd_263",
		"ff-settings-panel__color-scheme": "_ff-settings-panel__color-scheme_6bhvd_276",
		"ff-settings-panel__color-scheme-controls": "_ff-settings-panel__color-scheme-controls_6bhvd_282",
		"ff-settings-panel__actions": "_ff-settings-panel__actions_6bhvd_295",
		"ff-settings-panel__saved-msg": "_ff-settings-panel__saved-msg_6bhvd_304"
	};
	init_ffconfig();
	init_react();
	var cls = {
		accordion: settings_panel_module_default["ff-settings-panel__accordion"],
		accordionGlow: settings_panel_module_default["ff-settings-panel__accordion--glow"],
		body: settings_panel_module_default["ff-settings-panel__body"],
		group: settings_panel_module_default["ff-settings-panel__group"],
		section: settings_panel_module_default["ff-settings-panel__section"],
		span: settings_panel_module_default["ff-settings-panel__span"],
		cell: settings_panel_module_default["ff-settings-panel__cell"],
		cellCheckbox: settings_panel_module_default["ff-settings-panel__cell--checkbox"],
		apiExplanation: settings_panel_module_default["ff-settings-panel__api-explanation"],
		apiBlock: settings_panel_module_default["ff-settings-panel__api-block"],
		apiStatusRow: settings_panel_module_default["ff-settings-panel__api-status-row"],
		premiumBadge: settings_panel_module_default["ff-settings-panel__premium-badge"],
		premiumBadgeEnabled: settings_panel_module_default["ff-settings-panel__premium-badge--enabled"],
		premiumBadgeDisabled: settings_panel_module_default["ff-settings-panel__premium-badge--disabled"],
		premiumBadgeUnknown: settings_panel_module_default["ff-settings-panel__premium-badge--unknown"],
		blur: settings_panel_module_default["ff-settings-panel__blur"],
		number: settings_panel_module_default["ff-settings-panel__number"],
		markerSize: settings_panel_module_default["ff-settings-panel__marker-size"],
		markerBorderWidth: settings_panel_module_default["ff-settings-panel__marker-border-width"],
		markerSizeControls: settings_panel_module_default["ff-settings-panel__marker-size-controls"],
		colorScheme: settings_panel_module_default["ff-settings-panel__color-scheme"],
		colorSchemeControls: settings_panel_module_default["ff-settings-panel__color-scheme-controls"],
		inputRow: settings_panel_module_default["ff-settings-panel__input-row"],
		rangeRow: settings_panel_module_default["ff-settings-panel__range-row"],
		errorMsg: settings_panel_module_default["ff-settings-panel__error-msg"],
		chainSuboptions: settings_panel_module_default["ff-settings-panel__chain-suboptions"],
		chainWide: settings_panel_module_default["ff-settings-panel__chain-wide"],
		actions: settings_panel_module_default["ff-settings-panel__actions"],
		savedMsg: settings_panel_module_default["ff-settings-panel__saved-msg"]
	};
	var DEFAULT_VALUES = {
		apiKey: "",
		lowRange: CONFIG_DEFAULTS.low_ff_range,
		highRange: CONFIG_DEFAULTS.high_ff_range,
		maxRange: CONFIG_DEFAULTS.max_ff_range,
		chainButtonEnabled: CONFIG_DEFAULTS.chain_button_enabled,
		chainLinkType: CONFIG_DEFAULTS.chain_link_type,
		chainTabType: CONFIG_DEFAULTS.chain_tab_type,
		chainFFTarget: CONFIG_DEFAULTS.chain_ff_target,
		chainMinLevel: CONFIG_DEFAULTS.chain_min_level,
		chainMaxLevel: CONFIG_DEFAULTS.chain_max_level,
		chainInactive: CONFIG_DEFAULTS.chain_inactive,
		chainMinFF: CONFIG_DEFAULTS.chain_min_ff,
		chainMaxFF: CONFIG_DEFAULTS.chain_max_ff,
		chainFactionless: CONFIG_DEFAULTS.chain_factionless,
		ffHistoryEnabled: CONFIG_DEFAULTS.ff_history_enabled,
		factionsColDisplay: CONFIG_DEFAULTS.factions_col_display,
		warColDisplay: CONFIG_DEFAULTS.war_col_display,
		miniProfileDisplay: CONFIG_DEFAULTS.mini_profile_display,
		debugLogs: CONFIG_DEFAULTS.debug_logs,
		analyticsEnabled: CONFIG_DEFAULTS.analytics_enabled,
		networkInterceptionEnabled: CONFIG_DEFAULTS.network_interception_enabled,
		gaugeMarkerType: CONFIG_DEFAULTS.gauge_marker_type,
		gaugeMarkerScale: CONFIG_DEFAULTS.gauge_marker_scale,
		gaugeMarkerBorderWidth: CONFIG_DEFAULTS.gauge_marker_border_width,
		gaugeMarkerJustify: CONFIG_DEFAULTS.gauge_marker_justify,
		colorScheme: CONFIG_DEFAULTS.color_scheme,
		warQuickAttackAction: CONFIG_DEFAULTS.war_quick_attack_action,
		statusAttackLinksEnabled: CONFIG_DEFAULTS.status_attack_links_enabled,
		debugDisablePdaHttp: CONFIG_DEFAULTS.debug_disable_pda_http,
		debugForceReactFallback: CONFIG_DEFAULTS.debug_force_react_fallback,
		settingsPanelOwnProfileOnly: CONFIG_DEFAULTS.settings_panel_own_profile_only,
		factionFilterEnabled: CONFIG_DEFAULTS.faction_filter_enabled,
		warFilterEnabled: CONFIG_DEFAULTS.war_filter_enabled,
		statDistributionBadgeEnabled: CONFIG_DEFAULTS.stat_distribution_badge_enabled,
		bountyBoardEnabled: CONFIG_DEFAULTS.bounty_board_enabled,
		odInsuranceEnabled: CONFIG_DEFAULTS.od_insurance_enabled,
		bountyAttackAction: CONFIG_DEFAULTS.bounty_attack_action,
		isPremium: null,
		isKeyRegistered: null
	};
	function ApiKeySection({ apiKey, drafts, isPremium, onChange, onApiKeyBlur, onVerify }) {
		let premiumBadgeClass;
		let premiumLabel;
		if (isPremium === null) {
			premiumBadgeClass = cls.premiumBadgeUnknown;
			premiumLabel = "Unknown";
		} else if (isPremium) {
			premiumBadgeClass = cls.premiumBadgeEnabled;
			premiumLabel = "Enabled";
		} else {
			premiumBadgeClass = cls.premiumBadgeDisabled;
			premiumLabel = "Disabled";
		}
		return jsxs("div", {
			className: cls.group,
			children: [jsx("h4", { children: "API Key & Premium" }), jsxs("div", {
				className: cls.section,
				children: [jsxs("div", {
					className: `${cls.apiExplanation} ${cls.span}`,
					children: [
						jsx("strong", { children: "Important:" }),
						" You must use the SAME exact API key that you use on",
						" ",
						jsx("a", {
							href: "https://ffscouter.com/",
							target: "_blank",
							rel: "noreferrer",
							children: "ffscouter.com"
						}),
						". ",
						jsx("br", {}),
						jsx("br", {}),
						"If you're not sure which API key you used, go to",
						" ",
						jsx("a", {
							href: "https://www.torn.com/preferences.php#tab=api",
							target: "_blank",
							rel: "noreferrer",
							children: "your API preferences"
						}),
						" ",
						"and look for \"FFScouter3\" in your API key history comments."
					]
				}), jsxs("div", {
					className: `${cls.span} ${cls.apiBlock}`,
					children: [jsxs("div", {
						className: cls.cell,
						children: [jsx("label", {
							htmlFor: "ff-scouter-api-key",
							children: "API Key:"
						}), jsx("input", {
							id: "ff-scouter-api-key",
							type: "text",
							className: apiKey ? cls.blur : "",
							placeholder: "Paste your key here...",
							value: drafts.apiKey,
							onChange,
							onBlur: onApiKeyBlur
						})]
					}), jsxs("div", {
						className: cls.apiStatusRow,
						children: [
							jsx("label", {
								htmlFor: "ff-premium-badge",
								children: "FFScouter Premium:"
							}),
							jsx("span", {
								id: "ff-premium-badge",
								className: `${cls.premiumBadge} ${premiumBadgeClass}`,
								children: premiumLabel
							}),
							jsx("button", {
								type: "button",
								className: "torn-btn btn-save",
								onClick: onVerify,
								children: "Verify"
							})
						]
					})]
				})]
			})]
		});
	}
	function MarkerPreview({ scale, borderWidth, color, sourceMarker }) {
		return jsxs("div", {
			className: "ffscouter-marker-preview",
			style: { "--ffscouter-marker-scale": scale / 100 },
			children: [jsxs("span", {
				className: "ffscouter-preview-marker-slot",
				children: [jsxs("svg", {
					className: "ffscouter-preview-arrow",
					viewBox: FF_ARROW_VIEWBOX,
					children: [jsx("title", { children: "Preview Gauge Marker" }), jsx("path", {
						fillRule: "evenodd",
						fill: color,
						stroke: "#000000",
						strokeWidth: borderWidth,
						d: FF_ARROW_PATH_D
					})]
				}), sourceMarker && jsx(SourceMarkerIcon, {
					marker: sourceMarker,
					className: "ffscouter-source-marker"
				})]
			}), jsxs("span", {
				className: "ffscouter-preview-marker-slot",
				children: [jsx("div", {
					className: "ffscouter-preview-bubble",
					style: {
						backgroundColor: color,
						color: get_contrast_color(color),
						borderWidth: `${borderWidth * (scale / 100)}px`
					},
					children: "2.34"
				}), sourceMarker && jsx(SourceMarkerIcon, {
					marker: sourceMarker,
					className: "ffscouter-source-marker"
				})]
			})]
		});
	}
	function FfRangesCell({ lowRange, highRange, maxRange, rangeError, onChange }) {
		return jsxs("div", {
			className: `${cls.inputRow} ${cls.span}`,
			children: [
				jsx("label", {
					htmlFor: "ff-range-low",
					children: "FF Ranges (Low, High, Max):"
				}),
				jsxs("div", {
					className: cls.rangeRow,
					children: [
						jsx("input", {
							id: "ff-range-low",
							type: "number",
							step: "0.1",
							className: cls.number,
							value: lowRange,
							onChange
						}),
						jsx("span", { children: "<" }),
						jsx("input", {
							id: "ff-range-high",
							type: "number",
							step: "0.1",
							className: cls.number,
							"aria-label": "High fair fight range",
							value: highRange,
							onChange
						}),
						jsx("span", { children: "<" }),
						jsx("input", {
							id: "ff-range-max",
							type: "number",
							step: "0.1",
							className: cls.number,
							"aria-label": "Maximum fair fight range",
							value: maxRange,
							onChange
						})
					]
				}),
				rangeError && jsx("div", {
					className: cls.errorMsg,
					children: rangeError
				})
			]
		});
	}
	function GaugeMarkerSection({ drafts, onChange, rangeError }) {
		const previewColor = get_palette_for_scheme(drafts.colorScheme)[5] ?? "#888888";
		const previewSourceMarker = get_source_marker("spies");
		return jsxs("div", {
			className: cls.group,
			children: [jsx("h4", { children: "Gauge Marker Settings" }), jsxs("div", {
				className: cls.section,
				children: [
					jsxs("div", {
						className: cls.cell,
						children: [jsx("label", {
							htmlFor: "gauge-marker-type",
							children: "Gauge Marker Style:"
						}), jsxs("select", {
							id: "gauge-marker-type",
							value: drafts.gaugeMarkerType,
							onChange,
							children: [
								jsx("option", {
									value: "arrow",
									children: "Arrow (Default)"
								}),
								jsx("option", {
									value: "bubble_ff",
									children: "Bubble (FF Score)"
								}),
								jsx("option", {
									value: "bubble_estimate",
									children: "Bubble (BS Estimate)"
								})
							]
						})]
					}),
					(drafts.gaugeMarkerType === "bubble_ff" || drafts.gaugeMarkerType === "bubble_estimate") && jsxs("div", {
						className: cls.cell,
						children: [jsx("label", {
							htmlFor: "gauge-marker-justify",
							children: "Bubble Position:"
						}), jsxs("select", {
							id: "gauge-marker-justify",
							value: drafts.gaugeMarkerJustify,
							onChange,
							children: [
								jsx("option", {
									value: "gauge",
									children: "Gauge (Default)"
								}),
								jsx("option", {
									value: "left",
									children: "Always Left"
								}),
								jsx("option", {
									value: "right",
									children: "Always Right"
								})
							]
						})]
					}),
					jsxs("div", {
						className: `${cls.span} ${cls.markerSize}`,
						children: [jsx("label", {
							htmlFor: "gauge-marker-scale",
							children: "Marker Size:"
						}), jsxs("div", {
							className: cls.markerSizeControls,
							children: [
								jsx("input", {
									id: "gauge-marker-scale",
									type: "range",
									min: "50",
									max: "200",
									step: "5",
									value: drafts.gaugeMarkerScale,
									onChange
								}),
								jsx("input", {
									id: "gauge-marker-scale-number",
									type: "number",
									min: "50",
									max: "200",
									step: "5",
									className: cls.number,
									"aria-label": "Marker size percent",
									value: drafts.gaugeMarkerScale,
									onChange
								}),
								jsx("span", { children: "%" })
							]
						})]
					}),
					jsxs("div", {
						className: `${cls.span} ${cls.markerBorderWidth}`,
						children: [jsx("label", {
							htmlFor: "gauge-marker-border-width",
							children: "Border Thickness:"
						}), jsxs("div", {
							className: cls.markerSizeControls,
							children: [
								jsx("input", {
									id: "gauge-marker-border-width",
									type: "range",
									min: "0",
									max: "3",
									step: "0.5",
									value: drafts.gaugeMarkerBorderWidth,
									onChange
								}),
								jsx("input", {
									id: "gauge-marker-border-width-number",
									type: "number",
									min: "0",
									max: "3",
									step: "0.5",
									className: cls.number,
									"aria-label": "Border width pixels",
									value: drafts.gaugeMarkerBorderWidth,
									onChange
								}),
								jsx("span", { children: "px" }),
								jsx(MarkerPreview, {
									scale: drafts.gaugeMarkerScale,
									borderWidth: drafts.gaugeMarkerBorderWidth,
									color: previewColor,
									sourceMarker: previewSourceMarker
								})
							]
						})]
					}),
					jsxs("div", {
						className: `${cls.span} ${cls.colorScheme}`,
						children: [jsx("label", {
							htmlFor: "color-scheme",
							children: "Color Scheme:"
						}), jsxs("div", {
							className: cls.colorSchemeControls,
							children: [jsxs("select", {
								id: "color-scheme",
								value: drafts.colorScheme,
								onChange,
								children: [
									jsx("option", {
										value: "classic",
										children: "Classic (Default)"
									}),
									jsx("option", {
										value: "cool_diverging",
										children: "Cool Diverging"
									}),
									jsx("option", {
										value: "neon",
										children: "Neon"
									}),
									jsx("option", {
										value: "colorblind_safe",
										children: "Colorblind-Safe"
									}),
									jsx("option", {
										value: "grayscale",
										children: "Grayscale"
									}),
									jsx("option", {
										value: "green_yellow_red",
										children: "Green-Yellow-Red"
									}),
									jsx("option", {
										value: "blue_yellow_red",
										children: "Blue-Yellow-Red"
									}),
									jsx("option", {
										value: "plasma",
										children: "Plasma"
									})
								]
							}), jsx("div", {
								className: "ffscouter-swatch-row",
								children: get_palette_for_scheme(drafts.colorScheme).map((color) => jsxs("svg", {
									className: "ffscouter-swatch",
									viewBox: FF_ARROW_VIEWBOX,
									children: [jsxs("title", { children: [color, " swatch"] }), jsx("path", {
										fillRule: "evenodd",
										fill: color,
										stroke: "#000000",
										strokeWidth: "1.5",
										d: FF_ARROW_PATH_D
									})]
								}, color))
							})]
						})]
					}),
					jsx(FfRangesCell, {
						lowRange: drafts.lowRange,
						highRange: drafts.highRange,
						maxRange: drafts.maxRange,
						rangeError,
						onChange
					})
				]
			})]
		});
	}
	function ChainButtonSection({ drafts, onChange }) {
		return jsxs("div", {
			className: `${cls.span} ff-chain-block`,
			children: [jsxs("div", {
				className: `${cls.cell} ${cls.cellCheckbox}`,
				children: [jsx("input", {
					id: "chain-button-toggle",
					type: "checkbox",
					checked: drafts.chainButtonEnabled,
					onChange
				}), jsx("label", {
					htmlFor: "chain-button-toggle",
					children: "Enable Chain Button (Green FF Button)"
				})]
			}), drafts.chainButtonEnabled && jsxs("div", {
				className: `${cls.section} ${cls.chainSuboptions}`,
				children: [
					jsxs("div", {
						className: `${cls.cell} ${cls.chainWide}`,
						children: [jsx("label", {
							htmlFor: "chain-link-type",
							children: "Chain button opens:"
						}), jsxs("select", {
							id: "chain-link-type",
							value: drafts.chainLinkType,
							onChange,
							children: [jsx("option", {
								value: "attack",
								children: "Attack page"
							}), jsx("option", {
								value: "profile",
								children: "Profile page"
							})]
						})]
					}),
					jsxs("div", {
						className: `${cls.cell} ${cls.chainWide}`,
						children: [jsx("label", {
							htmlFor: "chain-tab-type",
							children: "Open in:"
						}), jsxs("select", {
							id: "chain-tab-type",
							value: drafts.chainTabType,
							onChange,
							children: [jsx("option", {
								value: "newtab",
								children: "New tab"
							}), jsx("option", {
								value: "sametab",
								children: "Same tab"
							})]
						})]
					}),
					jsxs("div", {
						className: cls.cell,
						children: [jsx("label", {
							htmlFor: "chain-min-level",
							children: "Min Level:"
						}), jsx("input", {
							id: "chain-min-level",
							type: "number",
							className: cls.number,
							placeholder: "No min",
							value: drafts.chainMinLevel === null ? "" : drafts.chainMinLevel,
							onChange
						})]
					}),
					jsxs("div", {
						className: cls.cell,
						children: [jsx("label", {
							htmlFor: "chain-max-level",
							children: "Max Level:"
						}), jsx("input", {
							id: "chain-max-level",
							type: "number",
							className: cls.number,
							placeholder: "No max",
							value: drafts.chainMaxLevel === null ? "" : drafts.chainMaxLevel,
							onChange
						})]
					}),
					jsxs("div", {
						className: cls.cell,
						children: [jsx("label", {
							htmlFor: "chain-min-ff",
							children: "Min FF:"
						}), jsx("input", {
							id: "chain-min-ff",
							type: "number",
							step: "0.1",
							className: cls.number,
							placeholder: "No min",
							value: drafts.chainMinFF === null ? "" : drafts.chainMinFF,
							onChange
						})]
					}),
					jsxs("div", {
						className: cls.cell,
						children: [jsx("label", {
							htmlFor: "chain-max-ff",
							children: "Max FF:"
						}), jsx("input", {
							id: "chain-max-ff",
							type: "number",
							step: "0.1",
							className: cls.number,
							placeholder: "No max",
							value: drafts.chainMaxFF,
							onChange
						})]
					}),
					jsxs("div", {
						className: `${cls.cell} ${cls.cellCheckbox} ${cls.chainWide}`,
						children: [jsx("input", {
							id: "chain-inactive",
							type: "checkbox",
							checked: drafts.chainInactive,
							onChange
						}), jsx("label", {
							htmlFor: "chain-inactive",
							children: "Inactive Only (14+ days offline)"
						})]
					}),
					jsxs("div", {
						className: `${cls.cell} ${cls.cellCheckbox} ${cls.chainWide}`,
						children: [jsx("input", {
							id: "chain-factionless",
							type: "checkbox",
							checked: drafts.chainFactionless,
							onChange
						}), jsx("label", {
							htmlFor: "chain-factionless",
							children: "Factionless Only"
						})]
					})
				]
			})]
		});
	}
	function DisplayOptionsSection({ drafts, onChange }) {
		return jsxs(Fragment$1, { children: [
			jsxs("div", {
				className: cls.cell,
				children: [jsx("label", {
					htmlFor: "factions-col-display",
					children: "Faction Page Shows:"
				}), jsxs("select", {
					id: "factions-col-display",
					value: drafts.factionsColDisplay,
					onChange,
					children: [
						jsx("option", {
							value: "fair_fight",
							children: "FF Score"
						}),
						jsx("option", {
							value: "battle_stats",
							children: "BS Estimate"
						}),
						jsx("option", {
							value: "none",
							children: "None (Hide Column)"
						})
					]
				})]
			}),
			jsxs("div", {
				className: `${cls.cell} ${cls.cellCheckbox}`,
				children: [jsx("input", {
					id: "faction-filter-toggle",
					type: "checkbox",
					checked: drafts.factionFilterEnabled,
					onChange
				}), jsx("label", {
					htmlFor: "faction-filter-toggle",
					children: "Show faction filter box"
				})]
			}),
			jsxs("div", {
				className: cls.cell,
				children: [jsx("label", {
					htmlFor: "war-col-display",
					children: "War Page Shows:"
				}), jsxs("select", {
					id: "war-col-display",
					value: drafts.warColDisplay,
					onChange,
					children: [
						jsx("option", {
							value: "fair_fight",
							children: "FF Score"
						}),
						jsx("option", {
							value: "battle_stats",
							children: "BS Estimate"
						}),
						jsx("option", {
							value: "none",
							children: "None (Hide Column)"
						})
					]
				})]
			}),
			jsxs("div", {
				className: `${cls.cell} ${cls.cellCheckbox}`,
				children: [jsx("input", {
					id: "war-filter-toggle",
					type: "checkbox",
					checked: drafts.warFilterEnabled,
					onChange
				}), jsx("label", {
					htmlFor: "war-filter-toggle",
					children: "Show war filter box"
				})]
			}),
			jsxs("div", {
				className: cls.cell,
				children: [jsx("label", {
					htmlFor: "mini-profile-display",
					children: "Mini Profile Shows:"
				}), jsxs("select", {
					id: "mini-profile-display",
					value: drafts.miniProfileDisplay,
					onChange,
					children: [jsx("option", {
						value: "fair_fight",
						children: "FF Score"
					}), jsx("option", {
						value: "battle_stats",
						children: "BS Estimate"
					})]
				})]
			}),
			jsxs("div", {
				className: `${cls.cell} ${cls.cellCheckbox}`,
				children: [jsx("input", {
					id: "status-attack-links-toggle",
					type: "checkbox",
					checked: drafts.statusAttackLinksEnabled,
					onChange
				}), jsx("label", {
					htmlFor: "status-attack-links-toggle",
					children: "Enable online status indicator quick attack links"
				})]
			}),
			jsxs("div", {
				className: cls.cell,
				children: [jsx("label", {
					htmlFor: "war-quick-attack-action",
					children: "Quick Attack Action:"
				}), jsxs("select", {
					id: "war-quick-attack-action",
					value: drafts.warQuickAttackAction,
					onChange,
					children: [jsx("option", {
						value: "new_tab",
						children: "New Tab"
					}), jsx("option", {
						value: "current",
						children: "Same Tab"
					})]
				})]
			})
		] });
	}
	function AdditionalFeaturesSection({ drafts, onChange }) {
		return jsxs(Fragment$1, { children: [
			jsxs("div", {
				className: `${cls.cell} ${cls.cellCheckbox}`,
				children: [jsx("input", {
					id: "ff-history-toggle",
					type: "checkbox",
					checked: drafts.ffHistoryEnabled,
					onChange
				}), jsx("label", {
					htmlFor: "ff-history-toggle",
					children: "Enable FF History button on profile pages"
				})]
			}),
			jsxs("div", {
				className: `${cls.cell} ${cls.cellCheckbox}`,
				children: [jsx("input", {
					id: "stat-distribution-badge-toggle",
					type: "checkbox",
					checked: drafts.statDistributionBadgeEnabled,
					onChange
				}), jsx("label", {
					htmlFor: "stat-distribution-badge-toggle",
					children: "Show dominant stat badge on faction/war FF cells"
				})]
			}),
			jsxs("div", {
				className: `${cls.cell} ${cls.cellCheckbox}`,
				children: [jsx("input", {
					id: "bounty-board-toggle",
					type: "checkbox",
					checked: drafts.bountyBoardEnabled,
					onChange
				}), jsx("label", {
					htmlFor: "bounty-board-toggle",
					children: "Enable FFScouter Bounties"
				})]
			}),
			jsxs("div", {
				className: `${cls.cell} ${cls.cellCheckbox}`,
				children: [jsx("input", {
					id: "od-insurance-toggle",
					type: "checkbox",
					checked: drafts.odInsuranceEnabled,
					onChange
				}), jsx("label", {
					htmlFor: "od-insurance-toggle",
					children: "Show OD Insurance on the Items page"
				})]
			}),
			jsxs("div", {
				className: cls.cell,
				children: [jsx("label", {
					htmlFor: "bounty-attack-action",
					children: "Bounty Attack Opens:"
				}), jsxs("select", {
					id: "bounty-attack-action",
					value: drafts.bountyAttackAction,
					onChange,
					children: [jsx("option", {
						value: "new_tab",
						children: "New Tab"
					}), jsx("option", {
						value: "current",
						children: "Same Tab"
					})]
				})]
			}),
			jsxs("div", {
				className: `${cls.cell} ${cls.cellCheckbox}`,
				children: [jsx("input", {
					id: "settings-panel-own-profile-only-toggle",
					type: "checkbox",
					checked: drafts.settingsPanelOwnProfileOnly,
					onChange
				}), jsx("label", {
					htmlFor: "settings-panel-own-profile-only-toggle",
					children: "Only show FFScouter Settings on my own profile"
				})]
			}),
			jsx("div", {
				className: `${cls.span} ff-deprecation-note`,
				children: jsxs("span", { children: [
					"War Monitor is no longer supported. Use",
					" ",
					jsx("a", {
						target: "_blank",
						href: "https://greasyfork.org/en/scripts/529238-torn-war-stuff-enhanced",
						rel: "noreferrer",
						children: "Torn War Stuff Enhanced"
					}),
					" ",
					"instead."
				] })
			})
		] });
	}
	function FeatureTogglesSection({ drafts, onChange }) {
		return jsxs("div", {
			className: cls.group,
			children: [jsx("h4", { children: "Feature Toggles" }), jsxs("div", {
				className: cls.section,
				children: [
					jsx(ChainButtonSection, {
						drafts,
						onChange
					}),
					jsx(DisplayOptionsSection, {
						drafts,
						onChange
					}),
					jsx(AdditionalFeaturesSection, {
						drafts,
						onChange
					})
				]
			})]
		});
	}
	function DebugSection({ drafts, onChange }) {
		return jsxs("div", {
			className: cls.group,
			children: [jsx("h4", { children: "Debug Settings" }), jsxs("div", {
				className: cls.section,
				children: [
					jsxs("div", {
						className: `${cls.cell} ${cls.cellCheckbox}`,
						children: [jsx("input", {
							id: "debug-logs",
							type: "checkbox",
							checked: drafts.debugLogs,
							onChange
						}), jsx("label", {
							htmlFor: "debug-logs",
							children: "Enable debug logging"
						})]
					}),
					jsxs("div", {
						className: `${cls.cell} ${cls.cellCheckbox}`,
						children: [jsx("input", {
							id: "analytics-toggle",
							type: "checkbox",
							checked: drafts.analyticsEnabled,
							onChange
						}), jsx("label", {
							htmlFor: "analytics-toggle",
							children: "Enable local analytics logging (last 30 days)"
						})]
					}),
					jsxs("div", {
						className: `${cls.cell} ${cls.cellCheckbox}`,
						children: [jsx("input", {
							id: "network-interception-toggle",
							type: "checkbox",
							checked: drafts.networkInterceptionEnabled,
							onChange
						}), jsx("label", {
							htmlFor: "network-interception-toggle",
							children: "Enable network request interception (Fetch/XHR/WS)"
						})]
					}),
					jsxs("div", {
						className: `${cls.cell} ${cls.cellCheckbox}`,
						children: [jsx("input", {
							id: "debug-disable-pda-http",
							type: "checkbox",
							checked: drafts.debugDisablePdaHttp,
							onChange
						}), jsx("label", {
							htmlFor: "debug-disable-pda-http",
							children: "Disable PDA native HTTP (use GM_xmlhttpRequest instead)"
						})]
					}),
					jsxs("div", {
						className: `${cls.cell} ${cls.cellCheckbox}`,
						children: [jsx("input", {
							id: "debug-force-react-fallback",
							type: "checkbox",
							checked: drafts.debugForceReactFallback,
							onChange
						}), jsx("label", {
							htmlFor: "debug-force-react-fallback",
							children: "Force React fallback (fetch/evaluate Torn's own react-dom bundle instead of using unsafeWindow.React/ReactDOM)"
						})]
					})
				]
			})]
		});
	}
	function SettingsActions({ showSavedMessage, onSave, onReset, onClearCache }) {
		return jsxs("div", {
			className: cls.actions,
			children: [
				jsx("button", {
					type: "button",
					className: "torn-btn btn-save",
					onClick: onSave,
					children: "Save Settings"
				}),
				jsx("button", {
					type: "button",
					className: "torn-btn btn-secondary",
					onClick: onReset,
					children: "Reset to Defaults"
				}),
				jsx("button", {
					type: "button",
					className: "torn-btn btn-secondary",
					onClick: onClearCache,
					children: "Clear FF Cache"
				}),
				showSavedMessage && jsx("span", {
					className: cls.savedMsg,
					children: "✓ Saved!"
				})
			]
		});
	}
	function SettingsPanelComponent({ props, drafts, isPremium, isKeyRegistered, rangeError, showSavedMessage, onChange, onApiKeyBlur, onVerify, onSave, onReset, onClearCache, onRendered }) {
		useEffect(() => {
			onRendered();
		});
		const accordionGlow = !props.apiKey || isKeyRegistered === false ? ` ${cls.accordionGlow}` : "";
		return jsxs("details", {
			className: `${cls.accordion}${accordionGlow} cont-gray border-round`,
			children: [jsx("summary", { children: "FFScouter Settings" }), jsxs("div", {
				className: cls.body,
				children: [
					jsx(ApiKeySection, {
						apiKey: props.apiKey,
						drafts,
						isPremium,
						onChange,
						onApiKeyBlur,
						onVerify
					}),
					jsx(GaugeMarkerSection, {
						drafts,
						onChange,
						rangeError
					}),
					jsx(FeatureTogglesSection, {
						drafts,
						onChange
					}),
					jsx(DebugSection, {
						drafts,
						onChange
					}),
					jsx(SettingsActions, {
						showSavedMessage,
						onSave,
						onReset,
						onClearCache
					})
				]
			})]
		});
	}
	var FFSettingsPanel = class extends HTMLElement {
		constructor() {
			super();
			this._props = { ...DEFAULT_VALUES };
			this._drafts = { ...DEFAULT_VALUES };
			this._rangeError = "";
			this._showSavedMessage = false;
			this._root = null;
			this._updatePromise = Promise.resolve();
			this._resolveUpdate = null;
			this.handleChange = (e) => {
				const target = e.target;
				if (!target) return;
				this._showSavedMessage = false;
				const id = target.id;
				if (id === "ff-scouter-api-key") this._drafts.apiKey = target.value;
				else if (id === "gauge-marker-scale" || id === "gauge-marker-scale-number") {
					const raw = Number(target.value);
					if (!Number.isNaN(raw)) this._drafts.gaugeMarkerScale = Math.min(200, Math.max(50, raw));
				} else if (id === "gauge-marker-border-width" || id === "gauge-marker-border-width-number") {
					const raw = Number(target.value);
					if (!Number.isNaN(raw)) this._drafts.gaugeMarkerBorderWidth = Math.min(3, Math.max(0, raw));
				} else if (id === "ff-range-low") this._drafts.lowRange = Number(target.value);
				else if (id === "ff-range-high") this._drafts.highRange = Number(target.value);
				else if (id === "ff-range-max") this._drafts.maxRange = Number(target.value);
				else if (id === "chain-min-level") this._drafts.chainMinLevel = target.value === "" ? null : Number(target.value);
				else if (id === "chain-max-level") this._drafts.chainMaxLevel = target.value === "" ? null : Number(target.value);
				else if (id === "chain-min-ff") this._drafts.chainMinFF = target.value === "" ? null : Number(target.value);
				else if (id === "chain-max-ff") {
					const num = Number(target.value);
					this._drafts.chainMaxFF = num;
					this._drafts.chainFFTarget = num;
				} else if (id === "gauge-marker-type") this._drafts.gaugeMarkerType = target.value;
				else if (id === "gauge-marker-justify") this._drafts.gaugeMarkerJustify = target.value;
				else if (id === "color-scheme") this._drafts.colorScheme = target.value;
				else if (id === "chain-link-type") this._drafts.chainLinkType = target.value;
				else if (id === "chain-tab-type") this._drafts.chainTabType = target.value;
				else if (id === "war-quick-attack-action") this._drafts.warQuickAttackAction = target.value;
				else if (id === "bounty-attack-action") this._drafts.bountyAttackAction = target.value;
				else if (id === "factions-col-display") this._drafts.factionsColDisplay = target.value;
				else if (id === "war-col-display") this._drafts.warColDisplay = target.value;
				else if (id === "mini-profile-display") this._drafts.miniProfileDisplay = target.value;
				else if (id === "chain-button-toggle") this._drafts.chainButtonEnabled = target.checked;
				else if (id === "chain-inactive") this._drafts.chainInactive = target.checked;
				else if (id === "chain-factionless") this._drafts.chainFactionless = target.checked;
				else if (id === "status-attack-links-toggle") this._drafts.statusAttackLinksEnabled = target.checked;
				else if (id === "ff-history-toggle") this._drafts.ffHistoryEnabled = target.checked;
				else if (id === "debug-logs") this._drafts.debugLogs = target.checked;
				else if (id === "analytics-toggle") this._drafts.analyticsEnabled = target.checked;
				else if (id === "network-interception-toggle") this._drafts.networkInterceptionEnabled = target.checked;
				else if (id === "debug-disable-pda-http") this._drafts.debugDisablePdaHttp = target.checked;
				else if (id === "debug-force-react-fallback") this._drafts.debugForceReactFallback = target.checked;
				else if (id === "settings-panel-own-profile-only-toggle") this._drafts.settingsPanelOwnProfileOnly = target.checked;
				else if (id === "faction-filter-toggle") this._drafts.factionFilterEnabled = target.checked;
				else if (id === "war-filter-toggle") this._drafts.warFilterEnabled = target.checked;
				else if (id === "stat-distribution-badge-toggle") this._drafts.statDistributionBadgeEnabled = target.checked;
				else if (id === "bounty-board-toggle") this._drafts.bountyBoardEnabled = target.checked;
				else if (id === "od-insurance-toggle") this._drafts.odInsuranceEnabled = target.checked;
				this.render();
			};
			this.handleApiKeyBlur = (e) => {
				this._showSavedMessage = false;
				const val = e.target.value.trim();
				this._drafts.apiKey = val;
				this.dispatchEvent(new CustomEvent("ff-save-key", {
					detail: { apiKey: val },
					bubbles: true,
					composed: true
				}));
				this.render();
			};
			this.resetDrafts();
		}
		connectedCallback() {
			this._root = createRoot(this);
			this.render();
		}
		disconnectedCallback() {
			this._root?.unmount();
			this._root = null;
		}
		get updateComplete() {
			return this._updatePromise;
		}
		resetDrafts() {
			this._drafts = {
				apiKey: this._props.apiKey,
				lowRange: this._props.lowRange,
				highRange: this._props.highRange,
				maxRange: this._props.maxRange,
				chainButtonEnabled: this._props.chainButtonEnabled,
				chainLinkType: this._props.chainLinkType,
				chainTabType: this._props.chainTabType,
				chainFFTarget: this._props.chainFFTarget,
				chainMinLevel: this._props.chainMinLevel,
				chainMaxLevel: this._props.chainMaxLevel,
				chainInactive: this._props.chainInactive,
				chainMinFF: this._props.chainMinFF,
				chainMaxFF: this._props.chainMaxFF,
				chainFactionless: this._props.chainFactionless,
				ffHistoryEnabled: this._props.ffHistoryEnabled,
				factionsColDisplay: this._props.factionsColDisplay,
				warColDisplay: this._props.warColDisplay,
				miniProfileDisplay: this._props.miniProfileDisplay,
				debugLogs: this._props.debugLogs,
				analyticsEnabled: this._props.analyticsEnabled,
				networkInterceptionEnabled: this._props.networkInterceptionEnabled,
				gaugeMarkerType: this._props.gaugeMarkerType,
				gaugeMarkerScale: this._props.gaugeMarkerScale,
				gaugeMarkerBorderWidth: this._props.gaugeMarkerBorderWidth,
				gaugeMarkerJustify: this._props.gaugeMarkerJustify,
				colorScheme: this._props.colorScheme,
				warQuickAttackAction: this._props.warQuickAttackAction,
				statusAttackLinksEnabled: this._props.statusAttackLinksEnabled,
				debugDisablePdaHttp: this._props.debugDisablePdaHttp,
				debugForceReactFallback: this._props.debugForceReactFallback,
				settingsPanelOwnProfileOnly: this._props.settingsPanelOwnProfileOnly,
				factionFilterEnabled: this._props.factionFilterEnabled,
				warFilterEnabled: this._props.warFilterEnabled,
				statDistributionBadgeEnabled: this._props.statDistributionBadgeEnabled,
				bountyBoardEnabled: this._props.bountyBoardEnabled,
				bountyAttackAction: this._props.bountyAttackAction,
				odInsuranceEnabled: this._props.odInsuranceEnabled
			};
		}
		render() {
			if (!this._root) return;
			if (!this._resolveUpdate) this._updatePromise = new Promise((resolve) => {
				this._resolveUpdate = resolve;
			});
			this._root.render(createElement(SettingsPanelComponent, {
				props: this._props,
				drafts: this._drafts,
				isPremium: this._props.isPremium,
				isKeyRegistered: this._props.isKeyRegistered,
				rangeError: this._rangeError,
				showSavedMessage: this._showSavedMessage,
				onChange: this.handleChange,
				onApiKeyBlur: this.handleApiKeyBlur,
				onVerify: () => {
					this.dispatchEvent(new CustomEvent("ff-verify", {
						detail: { apiKey: this._drafts.apiKey },
						bubbles: true,
						composed: true
					}));
				},
				onSave: () => {
					this.handleSave();
				},
				onReset: () => {
					if (confirm("Are you sure you want to reset all settings to defaults?")) this.dispatchEvent(new CustomEvent("ff-reset", {
						bubbles: true,
						composed: true
					}));
				},
				onClearCache: () => {
					if (confirm("Are you sure you want to clear all FFScouter cache?")) this.dispatchEvent(new CustomEvent("ff-clear-cache", {
						bubbles: true,
						composed: true
					}));
				},
				onRendered: () => {
					if (this._resolveUpdate) {
						this._resolveUpdate();
						this._resolveUpdate = null;
					}
				}
			}));
		}
		handleSave() {
			const low = this._drafts.lowRange;
			const high = this._drafts.highRange;
			const max = this._drafts.maxRange;
			if (Number.isNaN(low) || Number.isNaN(high) || Number.isNaN(max)) {
				this._rangeError = "FF ranges must be valid numbers";
				this.render();
				return;
			}
			if (low <= 0 || high <= 0 || max <= 0) {
				this._rangeError = "FF ranges must be positive numbers";
				this.render();
				return;
			}
			if (low >= high || high >= max) {
				this._rangeError = "FF ranges must be in ascending order: low < high < max";
				this.render();
				return;
			}
			this._rangeError = "";
			this._showSavedMessage = true;
			this.render();
			setTimeout(() => {
				this._showSavedMessage = false;
				this.render();
			}, 3e3);
			this.dispatchEvent(new CustomEvent("ff-save", {
				detail: {
					apiKey: this._drafts.apiKey,
					lowRange: low,
					highRange: high,
					maxRange: max,
					chainButtonEnabled: this._drafts.chainButtonEnabled,
					chainLinkType: this._drafts.chainLinkType,
					chainTabType: this._drafts.chainTabType,
					chainFFTarget: this._drafts.chainFFTarget,
					chainMinLevel: this._drafts.chainMinLevel,
					chainMaxLevel: this._drafts.chainMaxLevel,
					chainInactive: this._drafts.chainInactive,
					chainMinFF: this._drafts.chainMinFF,
					chainMaxFF: this._drafts.chainMaxFF,
					chainFactionless: this._drafts.chainFactionless,
					ffHistoryEnabled: this._drafts.ffHistoryEnabled,
					factionsColDisplay: this._drafts.factionsColDisplay,
					warColDisplay: this._drafts.warColDisplay,
					miniProfileDisplay: this._drafts.miniProfileDisplay,
					debugLogs: this._drafts.debugLogs,
					analyticsEnabled: this._drafts.analyticsEnabled,
					networkInterceptionEnabled: this._drafts.networkInterceptionEnabled,
					gaugeMarkerType: this._drafts.gaugeMarkerType,
					gaugeMarkerScale: this._drafts.gaugeMarkerScale,
					gaugeMarkerBorderWidth: this._drafts.gaugeMarkerBorderWidth,
					gaugeMarkerJustify: this._drafts.gaugeMarkerJustify,
					colorScheme: this._drafts.colorScheme,
					warQuickAttackAction: this._drafts.warQuickAttackAction,
					statusAttackLinksEnabled: this._drafts.statusAttackLinksEnabled,
					debugDisablePdaHttp: this._drafts.debugDisablePdaHttp,
					debugForceReactFallback: this._drafts.debugForceReactFallback,
					settingsPanelOwnProfileOnly: this._drafts.settingsPanelOwnProfileOnly,
					factionFilterEnabled: this._drafts.factionFilterEnabled,
					warFilterEnabled: this._drafts.warFilterEnabled,
					statDistributionBadgeEnabled: this._drafts.statDistributionBadgeEnabled,
					bountyBoardEnabled: this._drafts.bountyBoardEnabled,
					bountyAttackAction: this._drafts.bountyAttackAction,
					odInsuranceEnabled: this._drafts.odInsuranceEnabled
				},
				bubbles: true,
				composed: true
			}));
		}
		get apiKey() {
			return this._props.apiKey;
		}
		set apiKey(val) {
			this._props.apiKey = val;
			this._drafts.apiKey = val;
			this.render();
		}
		get lowRange() {
			return this._props.lowRange;
		}
		set lowRange(val) {
			this._props.lowRange = val;
			this._drafts.lowRange = val;
			this.render();
		}
		get highRange() {
			return this._props.highRange;
		}
		set highRange(val) {
			this._props.highRange = val;
			this._drafts.highRange = val;
			this.render();
		}
		get maxRange() {
			return this._props.maxRange;
		}
		set maxRange(val) {
			this._props.maxRange = val;
			this._drafts.maxRange = val;
			this.render();
		}
		get chainButtonEnabled() {
			return this._props.chainButtonEnabled;
		}
		set chainButtonEnabled(val) {
			this._props.chainButtonEnabled = val;
			this._drafts.chainButtonEnabled = val;
			this.render();
		}
		get chainLinkType() {
			return this._props.chainLinkType;
		}
		set chainLinkType(val) {
			this._props.chainLinkType = val;
			this._drafts.chainLinkType = val;
			this.render();
		}
		get chainTabType() {
			return this._props.chainTabType;
		}
		set chainTabType(val) {
			this._props.chainTabType = val;
			this._drafts.chainTabType = val;
			this.render();
		}
		get chainFFTarget() {
			return this._props.chainFFTarget;
		}
		set chainFFTarget(val) {
			this._props.chainFFTarget = val;
			this._drafts.chainFFTarget = val;
			this.render();
		}
		get chainMinLevel() {
			return this._props.chainMinLevel;
		}
		set chainMinLevel(val) {
			this._props.chainMinLevel = val;
			this._drafts.chainMinLevel = val;
			this.render();
		}
		get chainMaxLevel() {
			return this._props.chainMaxLevel;
		}
		set chainMaxLevel(val) {
			this._props.chainMaxLevel = val;
			this._drafts.chainMaxLevel = val;
			this.render();
		}
		get chainInactive() {
			return this._props.chainInactive;
		}
		set chainInactive(val) {
			this._props.chainInactive = val;
			this._drafts.chainInactive = val;
			this.render();
		}
		get chainMinFF() {
			return this._props.chainMinFF;
		}
		set chainMinFF(val) {
			this._props.chainMinFF = val;
			this._drafts.chainMinFF = val;
			this.render();
		}
		get chainMaxFF() {
			return this._props.chainMaxFF;
		}
		set chainMaxFF(val) {
			this._props.chainMaxFF = val;
			this._drafts.chainMaxFF = val;
			this.render();
		}
		get chainFactionless() {
			return this._props.chainFactionless;
		}
		set chainFactionless(val) {
			this._props.chainFactionless = val;
			this._drafts.chainFactionless = val;
			this.render();
		}
		get ffHistoryEnabled() {
			return this._props.ffHistoryEnabled;
		}
		set ffHistoryEnabled(val) {
			this._props.ffHistoryEnabled = val;
			this._drafts.ffHistoryEnabled = val;
			this.render();
		}
		get factionsColDisplay() {
			return this._props.factionsColDisplay;
		}
		set factionsColDisplay(val) {
			this._props.factionsColDisplay = val;
			this._drafts.factionsColDisplay = val;
			this.render();
		}
		get warColDisplay() {
			return this._props.warColDisplay;
		}
		set warColDisplay(val) {
			this._props.warColDisplay = val;
			this._drafts.warColDisplay = val;
			this.render();
		}
		get miniProfileDisplay() {
			return this._props.miniProfileDisplay;
		}
		set miniProfileDisplay(val) {
			this._props.miniProfileDisplay = val;
			this._drafts.miniProfileDisplay = val;
			this.render();
		}
		get debugLogs() {
			return this._props.debugLogs;
		}
		set debugLogs(val) {
			this._props.debugLogs = val;
			this._drafts.debugLogs = val;
			this.render();
		}
		get analyticsEnabled() {
			return this._props.analyticsEnabled;
		}
		set analyticsEnabled(val) {
			this._props.analyticsEnabled = val;
			this._drafts.analyticsEnabled = val;
			this.render();
		}
		get networkInterceptionEnabled() {
			return this._props.networkInterceptionEnabled;
		}
		set networkInterceptionEnabled(val) {
			this._props.networkInterceptionEnabled = val;
			this._drafts.networkInterceptionEnabled = val;
			this.render();
		}
		get gaugeMarkerType() {
			return this._props.gaugeMarkerType;
		}
		set gaugeMarkerType(val) {
			this._props.gaugeMarkerType = val;
			this._drafts.gaugeMarkerType = val;
			this.render();
		}
		get gaugeMarkerScale() {
			return this._props.gaugeMarkerScale;
		}
		set gaugeMarkerScale(val) {
			this._props.gaugeMarkerScale = val;
			this._drafts.gaugeMarkerScale = val;
			this.render();
		}
		get gaugeMarkerBorderWidth() {
			return this._props.gaugeMarkerBorderWidth;
		}
		set gaugeMarkerBorderWidth(val) {
			this._props.gaugeMarkerBorderWidth = val;
			this._drafts.gaugeMarkerBorderWidth = val;
			this.render();
		}
		get gaugeMarkerJustify() {
			return this._props.gaugeMarkerJustify;
		}
		set gaugeMarkerJustify(val) {
			this._props.gaugeMarkerJustify = val;
			this._drafts.gaugeMarkerJustify = val;
			this.render();
		}
		get colorScheme() {
			return this._props.colorScheme;
		}
		set colorScheme(val) {
			this._props.colorScheme = val;
			this._drafts.colorScheme = val;
			this.render();
		}
		get warQuickAttackAction() {
			return this._props.warQuickAttackAction;
		}
		set warQuickAttackAction(val) {
			this._props.warQuickAttackAction = val;
			this._drafts.warQuickAttackAction = val;
			this.render();
		}
		get statusAttackLinksEnabled() {
			return this._props.statusAttackLinksEnabled;
		}
		set statusAttackLinksEnabled(val) {
			this._props.statusAttackLinksEnabled = val;
			this._drafts.statusAttackLinksEnabled = val;
			this.render();
		}
		get settingsPanelOwnProfileOnly() {
			return this._props.settingsPanelOwnProfileOnly;
		}
		set settingsPanelOwnProfileOnly(val) {
			this._props.settingsPanelOwnProfileOnly = val;
			this._drafts.settingsPanelOwnProfileOnly = val;
			this.render();
		}
		get factionFilterEnabled() {
			return this._props.factionFilterEnabled;
		}
		set factionFilterEnabled(val) {
			this._props.factionFilterEnabled = val;
			this._drafts.factionFilterEnabled = val;
			this.render();
		}
		get warFilterEnabled() {
			return this._props.warFilterEnabled;
		}
		set warFilterEnabled(val) {
			this._props.warFilterEnabled = val;
			this._drafts.warFilterEnabled = val;
			this.render();
		}
		get statDistributionBadgeEnabled() {
			return this._props.statDistributionBadgeEnabled;
		}
		set statDistributionBadgeEnabled(val) {
			this._props.statDistributionBadgeEnabled = val;
			this._drafts.statDistributionBadgeEnabled = val;
			this.render();
		}
		get bountyBoardEnabled() {
			return this._props.bountyBoardEnabled;
		}
		set bountyBoardEnabled(val) {
			this._props.bountyBoardEnabled = val;
			this._drafts.bountyBoardEnabled = val;
			this.render();
		}
		get odInsuranceEnabled() {
			return this._props.odInsuranceEnabled;
		}
		set odInsuranceEnabled(val) {
			this._props.odInsuranceEnabled = val;
			this._drafts.odInsuranceEnabled = val;
			this.render();
		}
		get bountyAttackAction() {
			return this._props.bountyAttackAction;
		}
		set bountyAttackAction(val) {
			this._props.bountyAttackAction = val;
			this._drafts.bountyAttackAction = val;
			this.render();
		}
		get debugDisablePdaHttp() {
			return this._props.debugDisablePdaHttp;
		}
		set debugDisablePdaHttp(val) {
			this._props.debugDisablePdaHttp = val;
			this._drafts.debugDisablePdaHttp = val;
			this.render();
		}
		get debugForceReactFallback() {
			return this._props.debugForceReactFallback;
		}
		set debugForceReactFallback(val) {
			this._props.debugForceReactFallback = val;
			this._drafts.debugForceReactFallback = val;
			this.render();
		}
		get isPremium() {
			return this._props.isPremium;
		}
		set isPremium(val) {
			this._props.isPremium = val;
			this.render();
		}
		get isKeyRegistered() {
			return this._props.isKeyRegistered;
		}
		set isKeyRegistered(val) {
			this._props.isKeyRegistered = val;
			this.render();
		}
		get draftApiKey() {
			return this._drafts.apiKey;
		}
		set draftApiKey(val) {
			this._drafts.apiKey = val;
			this.render();
		}
		get draftLowRange() {
			return this._drafts.lowRange;
		}
		set draftLowRange(val) {
			this._drafts.lowRange = val;
			this.render();
		}
		get draftHighRange() {
			return this._drafts.highRange;
		}
		set draftHighRange(val) {
			this._drafts.highRange = val;
			this.render();
		}
		get draftMaxRange() {
			return this._drafts.maxRange;
		}
		set draftMaxRange(val) {
			this._drafts.maxRange = val;
			this.render();
		}
		get draftChainButtonEnabled() {
			return this._drafts.chainButtonEnabled;
		}
		set draftChainButtonEnabled(val) {
			this._drafts.chainButtonEnabled = val;
			this.render();
		}
		get draftChainLinkType() {
			return this._drafts.chainLinkType;
		}
		set draftChainLinkType(val) {
			this._drafts.chainLinkType = val;
			this.render();
		}
		get draftChainTabType() {
			return this._drafts.chainTabType;
		}
		set draftChainTabType(val) {
			this._drafts.chainTabType = val;
			this.render();
		}
		get draftChainFFTarget() {
			return this._drafts.chainFFTarget;
		}
		set draftChainFFTarget(val) {
			this._drafts.chainFFTarget = val;
			this.render();
		}
		get draftChainMinLevel() {
			return this._drafts.chainMinLevel;
		}
		set draftChainMinLevel(val) {
			this._drafts.chainMinLevel = val;
			this.render();
		}
		get draftChainMaxLevel() {
			return this._drafts.chainMaxLevel;
		}
		set draftChainMaxLevel(val) {
			this._drafts.chainMaxLevel = val;
			this.render();
		}
		get draftChainInactive() {
			return this._drafts.chainInactive;
		}
		set draftChainInactive(val) {
			this._drafts.chainInactive = val;
			this.render();
		}
		get draftChainMinFF() {
			return this._drafts.chainMinFF;
		}
		set draftChainMinFF(val) {
			this._drafts.chainMinFF = val;
			this.render();
		}
		get draftChainMaxFF() {
			return this._drafts.chainMaxFF;
		}
		set draftChainMaxFF(val) {
			this._drafts.chainMaxFF = val;
			this.render();
		}
		get draftChainFactionless() {
			return this._drafts.chainFactionless;
		}
		set draftChainFactionless(val) {
			this._drafts.chainFactionless = val;
			this.render();
		}
		get draftFFHistoryEnabled() {
			return this._drafts.ffHistoryEnabled;
		}
		set draftFFHistoryEnabled(val) {
			this._drafts.ffHistoryEnabled = val;
			this.render();
		}
		get draftFactionsColDisplay() {
			return this._drafts.factionsColDisplay;
		}
		set draftFactionsColDisplay(val) {
			this._drafts.factionsColDisplay = val;
			this.render();
		}
		get draftWarColDisplay() {
			return this._drafts.warColDisplay;
		}
		set draftWarColDisplay(val) {
			this._drafts.warColDisplay = val;
			this.render();
		}
		get draftMiniProfileDisplay() {
			return this._drafts.miniProfileDisplay;
		}
		set draftMiniProfileDisplay(val) {
			this._drafts.miniProfileDisplay = val;
			this.render();
		}
		get draftDebugLogs() {
			return this._drafts.debugLogs;
		}
		set draftDebugLogs(val) {
			this._drafts.debugLogs = val;
			this.render();
		}
		get draftAnalyticsEnabled() {
			return this._drafts.analyticsEnabled;
		}
		set draftAnalyticsEnabled(val) {
			this._drafts.analyticsEnabled = val;
			this.render();
		}
		get draftNetworkInterceptionEnabled() {
			return this._drafts.networkInterceptionEnabled;
		}
		set draftNetworkInterceptionEnabled(val) {
			this._drafts.networkInterceptionEnabled = val;
			this.render();
		}
		get draftGaugeMarkerType() {
			return this._drafts.gaugeMarkerType;
		}
		set draftGaugeMarkerType(val) {
			this._drafts.gaugeMarkerType = val;
			this.render();
		}
		get draftGaugeMarkerScale() {
			return this._drafts.gaugeMarkerScale;
		}
		set draftGaugeMarkerScale(val) {
			this._drafts.gaugeMarkerScale = val;
			this.render();
		}
		get draftGaugeMarkerBorderWidth() {
			return this._drafts.gaugeMarkerBorderWidth;
		}
		set draftGaugeMarkerBorderWidth(val) {
			this._drafts.gaugeMarkerBorderWidth = val;
			this.render();
		}
		get draftGaugeMarkerJustify() {
			return this._drafts.gaugeMarkerJustify;
		}
		set draftGaugeMarkerJustify(val) {
			this._drafts.gaugeMarkerJustify = val;
			this.render();
		}
		get draftColorScheme() {
			return this._drafts.colorScheme;
		}
		set draftColorScheme(val) {
			this._drafts.colorScheme = val;
			this.render();
		}
		get draftWarQuickAttackAction() {
			return this._drafts.warQuickAttackAction;
		}
		set draftWarQuickAttackAction(val) {
			this._drafts.warQuickAttackAction = val;
			this.render();
		}
		get draftStatusAttackLinksEnabled() {
			return this._drafts.statusAttackLinksEnabled;
		}
		set draftStatusAttackLinksEnabled(val) {
			this._drafts.statusAttackLinksEnabled = val;
			this.render();
		}
		get draftDebugDisablePdaHttp() {
			return this._drafts.debugDisablePdaHttp;
		}
		set draftDebugDisablePdaHttp(val) {
			this._drafts.debugDisablePdaHttp = val;
			this.render();
		}
		get draftDebugForceReactFallback() {
			return this._drafts.debugForceReactFallback;
		}
		set draftDebugForceReactFallback(val) {
			this._drafts.debugForceReactFallback = val;
			this.render();
		}
		get draftSettingsPanelOwnProfileOnly() {
			return this._drafts.settingsPanelOwnProfileOnly;
		}
		set draftSettingsPanelOwnProfileOnly(val) {
			this._drafts.settingsPanelOwnProfileOnly = val;
			this.render();
		}
		get draftFactionFilterEnabled() {
			return this._drafts.factionFilterEnabled;
		}
		set draftFactionFilterEnabled(val) {
			this._drafts.factionFilterEnabled = val;
			this.render();
		}
		get draftWarFilterEnabled() {
			return this._drafts.warFilterEnabled;
		}
		set draftWarFilterEnabled(val) {
			this._drafts.warFilterEnabled = val;
			this.render();
		}
		get draftStatDistributionBadgeEnabled() {
			return this._drafts.statDistributionBadgeEnabled;
		}
		set draftStatDistributionBadgeEnabled(val) {
			this._drafts.statDistributionBadgeEnabled = val;
			this.render();
		}
		get draftBountyBoardEnabled() {
			return this._drafts.bountyBoardEnabled;
		}
		set draftBountyBoardEnabled(val) {
			this._drafts.bountyBoardEnabled = val;
			this.render();
		}
		get draftOdInsuranceEnabled() {
			return this._drafts.odInsuranceEnabled;
		}
		set draftOdInsuranceEnabled(val) {
			this._drafts.odInsuranceEnabled = val;
			this.render();
		}
		get draftBountyAttackAction() {
			return this._drafts.bountyAttackAction;
		}
		set draftBountyAttackAction(val) {
			this._drafts.bountyAttackAction = val;
			this.render();
		}
	};
	if (!customElements.get("ff-settings-panel")) customElements.define("ff-settings-panel", FFSettingsPanel);
	var settings_exports = __exportAll({ default: () => settings_default });
	init_ffconfig();
	init_logger();
	init_migrate();
	var settings_default = {
		name: "FFScouter settings panel",
		description: "Give users a FFScouter settings box injected on the profile page",
		executionTime: StartTime.DocumentBody,
		async shouldRun() {
			return torn_page("profiles");
		},
		async run() {
			if (ffconfig.settings_panel_own_profile_only) {
				const viewedId = extract_id_from_url(window.location.href);
				if (viewedId === null) return;
				const localIdStr = await getLocalUserId();
				const localId = localIdStr !== null ? Number.parseInt(localIdStr, 10) : null;
				if (localId !== null && !Number.isNaN(localId) && viewedId !== localId) return;
			}
			const panel = await create_ff_element("ff-settings-panel");
			if (!panel) {
				toast("FFScouter settings failed to load. This may be caused by a conflicting browser extension (e.g. AdBlocker Ultimate).", TOAST_LEVEL.ERROR);
				return;
			}
			panel.apiKey = ffconfig.key || "";
			panel.lowRange = ffconfig.low_ff_range;
			panel.highRange = ffconfig.high_ff_range;
			panel.maxRange = ffconfig.max_ff_range;
			panel.chainButtonEnabled = ffconfig.chain_button_enabled;
			panel.chainLinkType = ffconfig.chain_link_type;
			panel.chainTabType = ffconfig.chain_tab_type;
			panel.chainFFTarget = ffconfig.chain_ff_target;
			panel.chainMinLevel = ffconfig.chain_min_level;
			panel.chainMaxLevel = ffconfig.chain_max_level;
			panel.chainInactive = ffconfig.chain_inactive;
			panel.chainMinFF = ffconfig.chain_min_ff;
			panel.chainMaxFF = ffconfig.chain_max_ff;
			panel.chainFactionless = ffconfig.chain_factionless;
			panel.ffHistoryEnabled = ffconfig.ff_history_enabled;
			panel.factionsColDisplay = ffconfig.factions_col_display;
			panel.warColDisplay = ffconfig.war_col_display;
			panel.miniProfileDisplay = ffconfig.mini_profile_display;
			panel.debugLogs = ffconfig.debug_logs;
			panel.analyticsEnabled = ffconfig.analytics_enabled;
			panel.networkInterceptionEnabled = ffconfig.network_interception_enabled;
			panel.gaugeMarkerType = ffconfig.gauge_marker_type;
			panel.gaugeMarkerScale = ffconfig.gauge_marker_scale;
			panel.gaugeMarkerBorderWidth = ffconfig.gauge_marker_border_width;
			panel.gaugeMarkerJustify = ffconfig.gauge_marker_justify;
			panel.colorScheme = ffconfig.color_scheme;
			panel.warQuickAttackAction = ffconfig.war_quick_attack_action;
			panel.statusAttackLinksEnabled = ffconfig.status_attack_links_enabled;
			panel.debugDisablePdaHttp = ffconfig.debug_disable_pda_http;
			panel.debugForceReactFallback = ffconfig.debug_force_react_fallback;
			panel.settingsPanelOwnProfileOnly = ffconfig.settings_panel_own_profile_only;
			panel.factionFilterEnabled = ffconfig.faction_filter_enabled;
			panel.warFilterEnabled = ffconfig.war_filter_enabled;
			panel.statDistributionBadgeEnabled = ffconfig.stat_distribution_badge_enabled;
			panel.bountyBoardEnabled = ffconfig.bounty_board_enabled;
			panel.bountyAttackAction = ffconfig.bounty_attack_action;
			panel.odInsuranceEnabled = ffconfig.od_insurance_enabled;
			panel.addEventListener("ff-save", async (e) => {
				const detail = e.detail;
				try {
					await ffconfig.update({
						key: detail.apiKey,
						low_ff_range: detail.lowRange,
						high_ff_range: detail.highRange,
						max_ff_range: detail.maxRange,
						chain_button_enabled: detail.chainButtonEnabled,
						chain_link_type: detail.chainLinkType,
						chain_tab_type: detail.chainTabType,
						chain_ff_target: detail.chainFFTarget,
						chain_min_level: detail.chainMinLevel,
						chain_max_level: detail.chainMaxLevel,
						chain_inactive: detail.chainInactive,
						chain_min_ff: detail.chainMinFF,
						chain_max_ff: detail.chainMaxFF,
						chain_factionless: detail.chainFactionless,
						ff_history_enabled: detail.ffHistoryEnabled,
						factions_col_display: detail.factionsColDisplay,
						war_col_display: detail.warColDisplay,
						mini_profile_display: detail.miniProfileDisplay,
						debug_logs: detail.debugLogs,
						analytics_enabled: detail.analyticsEnabled,
						network_interception_enabled: detail.networkInterceptionEnabled,
						gauge_marker_type: detail.gaugeMarkerType,
						gauge_marker_scale: detail.gaugeMarkerScale,
						gauge_marker_border_width: detail.gaugeMarkerBorderWidth,
						gauge_marker_justify: detail.gaugeMarkerJustify,
						color_scheme: detail.colorScheme,
						war_quick_attack_action: detail.warQuickAttackAction,
						status_attack_links_enabled: detail.statusAttackLinksEnabled,
						debug_disable_pda_http: detail.debugDisablePdaHttp,
						debug_force_react_fallback: detail.debugForceReactFallback,
						settings_panel_own_profile_only: detail.settingsPanelOwnProfileOnly,
						faction_filter_enabled: detail.factionFilterEnabled,
						war_filter_enabled: detail.warFilterEnabled,
						stat_distribution_badge_enabled: detail.statDistributionBadgeEnabled,
						bounty_board_enabled: detail.bountyBoardEnabled,
						bounty_attack_action: detail.bountyAttackAction,
						od_insurance_enabled: detail.odInsuranceEnabled
					});
				} catch (err) {
					logger_default.error("Failed to save settings", err);
					toast("Settings were not saved. Try again.", TOAST_LEVEL.ERROR);
					return;
				}
				document.body.style.setProperty("--ffscouter-marker-scale", `${detail.gaugeMarkerScale / 100}`);
				panel.isPremium = await check_key_status.is_premium(true);
				panel.isKeyRegistered = await check_key_status.is_registered(false);
				toast("Settings saved successfully!");
			});
			panel.addEventListener("ff-reset", async () => {
				try {
					await ffconfig.reset();
				} catch (err) {
					logger_default.error("Failed to reset settings", err);
					toast("Settings were not reset. Try again.", TOAST_LEVEL.ERROR);
					return;
				}
				panel.apiKey = ffconfig.key || "";
				panel.lowRange = ffconfig.low_ff_range;
				panel.highRange = ffconfig.high_ff_range;
				panel.maxRange = ffconfig.max_ff_range;
				panel.chainButtonEnabled = ffconfig.chain_button_enabled;
				panel.chainLinkType = ffconfig.chain_link_type;
				panel.chainTabType = ffconfig.chain_tab_type;
				panel.chainFFTarget = ffconfig.chain_ff_target;
				panel.chainMinLevel = ffconfig.chain_min_level;
				panel.chainMaxLevel = ffconfig.chain_max_level;
				panel.chainInactive = ffconfig.chain_inactive;
				panel.chainMinFF = ffconfig.chain_min_ff;
				panel.chainMaxFF = ffconfig.chain_max_ff;
				panel.chainFactionless = ffconfig.chain_factionless;
				panel.ffHistoryEnabled = ffconfig.ff_history_enabled;
				panel.factionsColDisplay = ffconfig.factions_col_display;
				panel.warColDisplay = ffconfig.war_col_display;
				panel.miniProfileDisplay = ffconfig.mini_profile_display;
				panel.debugLogs = ffconfig.debug_logs;
				panel.analyticsEnabled = ffconfig.analytics_enabled;
				panel.networkInterceptionEnabled = ffconfig.network_interception_enabled;
				panel.gaugeMarkerType = ffconfig.gauge_marker_type;
				panel.gaugeMarkerScale = ffconfig.gauge_marker_scale;
				panel.gaugeMarkerBorderWidth = ffconfig.gauge_marker_border_width;
				panel.gaugeMarkerJustify = ffconfig.gauge_marker_justify;
				document.body.style.setProperty("--ffscouter-marker-scale", `${ffconfig.gauge_marker_scale / 100}`);
				panel.colorScheme = ffconfig.color_scheme;
				panel.warQuickAttackAction = ffconfig.war_quick_attack_action;
				panel.statusAttackLinksEnabled = ffconfig.status_attack_links_enabled;
				panel.debugDisablePdaHttp = ffconfig.debug_disable_pda_http;
				panel.debugForceReactFallback = ffconfig.debug_force_react_fallback;
				panel.settingsPanelOwnProfileOnly = ffconfig.settings_panel_own_profile_only;
				panel.factionFilterEnabled = ffconfig.faction_filter_enabled;
				panel.warFilterEnabled = ffconfig.war_filter_enabled;
				panel.statDistributionBadgeEnabled = ffconfig.stat_distribution_badge_enabled;
				panel.bountyBoardEnabled = ffconfig.bounty_board_enabled;
				panel.bountyAttackAction = ffconfig.bounty_attack_action;
				panel.odInsuranceEnabled = ffconfig.od_insurance_enabled;
				toast("Settings reset to defaults!");
			});
			panel.addEventListener("ff-clear-cache", async () => {
				try {
					ffscouter.clear_cache();
					clear_v2_data();
					toast("FFScouter cache cleared successfully!");
				} catch (err) {
					logger_default.error("Failed to delete IndexedDB cache", err);
					toast("Failed to clear cache database", TOAST_LEVEL.ERROR);
				}
			});
			panel.addEventListener("ff-save-key", async (e) => {
				const detail = e.detail;
				ffconfig.key = detail.apiKey;
				panel.apiKey = detail.apiKey;
				panel.isPremium = await check_key_status.is_premium(true);
				panel.isKeyRegistered = await check_key_status.is_registered(false);
				toast("API key saved successfully!");
				window.dispatchEvent(new CustomEvent("ff-config-updated"));
			});
			panel.addEventListener("ff-verify", async (e) => {
				const detail = e.detail;
				if (!detail.apiKey) {
					toast("Please enter an API key.", TOAST_LEVEL.ERROR);
					return;
				}
				panel.isPremium = null;
				panel.isKeyRegistered = null;
				let result;
				try {
					result = await check_key(detail.apiKey);
				} catch (err) {
					panel.isPremium = null;
					panel.isKeyRegistered = null;
					toast(`${err}`, TOAST_LEVEL.ERROR);
					return;
				}
				if (result == null || result.blank) {
					panel.isPremium = null;
					panel.isKeyRegistered = null;
					toast("Problem querying ffscouter.com API. Please wait a few seconds and try again.", TOAST_LEVEL.WARNING);
					return;
				}
				let message = `FFScouter not configured. API key (${result.result.key}) not registered.`;
				let level = TOAST_LEVEL.ERROR;
				if (result.result.is_registered) {
					message = `FFScouter successfully configured. API key (${result.result.key}) was registered on ${format_timestamp(result.result.registered_at)} and last used ${format_timestamp(result.result.last_used)}.`;
					level = TOAST_LEVEL.INFO;
					ffconfig.key = detail.apiKey;
					panel.apiKey = detail.apiKey;
					panel.isPremium = result.result.is_premium;
					panel.isKeyRegistered = true;
					check_key_status.clear();
				} else {
					panel.isPremium = false;
					panel.isKeyRegistered = false;
				}
				toast(message, level);
			});
			const profileWrapper = await wait_for_element(".profile-wrapper", 15e3);
			if (!profileWrapper) {
				logger_default.error("Could not find profile wrapper for settings panel");
				return;
			}
			profileWrapper.parentNode?.insertBefore(panel, profileWrapper.nextSibling);
			if (window.location.hash === "#ff-scouter-api-key") {
				await panel.updateComplete;
				const details = panel.querySelector("details");
				if (details instanceof HTMLDetailsElement) details.open = true;
			}
			check_key_status.is_premium(true).then(async (result) => {
				panel.isPremium = result;
				panel.isKeyRegistered = await check_key_status.is_registered(false);
			});
		},
		httpIntercept: {
			before(_url, _init) {},
			after(_bodyText, _response, _ctx) {}
		}
	};
	var status_attack_exports = __exportAll({ default: () => status_attack_default });
	init_ffconfig();
	init_logger();
	var log$2 = logger_default.child("feature:status-attack");
	var USER2ID_PATTERN = /user2ID=(\d+)/;
	var PROFILE_ID_PATTERN = /profile-(\d+)$/;
	var MINI_PROFILE_ID_PATTERN = /mini-profile-(\d+)$/;
	var XID_PATTERN = /XID=(\d+)/;
	function updateBodyClass() {
		if (ffconfig.status_attack_links_enabled) document.body.setAttribute("data-ff-status-attack-enabled", "true");
		else document.body.removeAttribute("data-ff-status-attack-enabled");
	}
	function isForumStatusIcon(el) {
		const title = (el.getAttribute("title") || "").toLowerCase();
		const ariaLabel = (el.querySelector("a")?.getAttribute("aria-label") || "").toLowerCase();
		return title.includes("online") || title.includes("offline") || title.includes("away") || title.includes("idle") || ariaLabel.includes("online") || ariaLabel.includes("offline") || ariaLabel.includes("away") || ariaLabel.includes("idle");
	}
	function labelForumStatuses(root = document.body) {
		const elements = root.querySelectorAll("li[id^=\"icon\"][id*=\"___\"].iconShow:not(.ffscouter-forum-status)");
		for (const el of elements) if (el instanceof HTMLElement && isForumStatusIcon(el)) el.classList.add("ffscouter-forum-status");
	}
	var forumObserver = null;
	function setupForumObserver() {
		if (forumObserver) {
			forumObserver.disconnect();
			forumObserver = null;
		}
		if (!torn_page("forums")) return;
		labelForumStatuses();
		forumObserver = new MutationObserver((mutations) => {
			for (const mutation of mutations) for (const node of mutation.addedNodes) if (node instanceof Element) labelForumStatuses(node);
		});
		const content = document.querySelector(".content-wrapper") || document.body;
		forumObserver.observe(content, {
			childList: true,
			subtree: true
		});
		log$2.debug("Forum status observer connected");
	}
	function logExtractionCrossCheck(statusEl, resolvedId) {
		const row = statusEl.closest("li[data-player_id], li.enemy, li.your");
		const dataPlayerId = row?.getAttribute("data-player_id") ?? null;
		const attackLinkUserId = ((row?.querySelector("a[href*=\"user2ID=\"]")?.getAttribute("href"))?.match(USER2ID_PATTERN))?.[1] ?? null;
		log$2.info("Status click extraction cross-check:", {
			resolvedId,
			dataPlayerId,
			attackLinkUserId
		});
	}
	var localUserId = null;
	async function fetchLocalUserId() {
		try {
			const idStr = await getLocalUserId();
			if (idStr) {
				localUserId = Number.parseInt(idStr, 10);
				log$2.debug("Logged-in user ID cached:", localUserId);
			}
		} catch (err) {
			log$2.error("Failed to retrieve logged-in user ID", err);
		}
	}
	function findStatusTarget(target) {
		const statusEl = target.closest(`
    [class*="userStatusWrap__"],
    li[id^="icon"][id*="-profile-"].user-status-16-Online,
    li[id^="icon"][id*="-profile-"].user-status-16-Away,
    li[id^="icon"][id*="-profile-"].user-status-16-Offline,
    #profile-mini-root li[id^="icon"][id*="-mini-profile-"].user-status-16-Online,
    #profile-mini-root li[id^="icon"][id*="-mini-profile-"].user-status-16-Away,
    #profile-mini-root li[id^="icon"][id*="-mini-profile-"].user-status-16-Offline,
    li[id^="icon"][id*="___"].iconShow.ffscouter-forum-status,
    .status > [class$="-status"],
    .left-side ul.singleicon li[id^="icon"][id*="___"].iconShow,
    .user-info-list-wrap ul.singleicon li[id^="icon"][id*="___"].iconShow,
    [class*="dataGridRow__"] ul#iconTray li[id^="icon"][id*="___"].iconShow:has(> a[aria-label="Online"]),
    [class*="dataGridRow__"] ul#iconTray li[id^="icon"][id*="___"].iconShow:has(> a[aria-label="Idle"]),
    [class*="dataGridRow__"] ul#iconTray li[id^="icon"][id*="___"].iconShow:has(> a[aria-label="Offline"]),
    [class*="dataGridRow__"] [class*="status__"] > span
  `);
		if (!statusEl) return null;
		let playerId = null;
		const idAttr = statusEl.id || "";
		if (idAttr?.includes("-profile-")) {
			const match = idAttr.match(PROFILE_ID_PATTERN);
			if (match?.[1]) playerId = Number.parseInt(match[1], 10);
		}
		if (!playerId && idAttr && idAttr.includes("-mini-profile-")) {
			const match = idAttr.match(MINI_PROFILE_ID_PATTERN);
			if (match?.[1]) playerId = Number.parseInt(match[1], 10);
		}
		if (!playerId && torn_page("factions")) {
			const row = statusEl.closest(".table-row, .enemy, .your, .member");
			if (row) playerId = get_player_id_in_element(row);
		}
		if (!playerId && torn_page("forums")) {
			const container = statusEl.closest(`
      [class*="poster"], .poster,
      [class*="lastPost"], .lastPost,
      [class*="last-poster"], .last-poster,
      [class*="last-post"], .last-post,
      [class*="starter"], .starter
    `);
			if (container) playerId = get_player_id_in_element(container);
		}
		if (!playerId && torn_page("profiles")) {
			const match = window.location.href.match(XID_PATTERN);
			if (match?.[1]) playerId = Number.parseInt(match[1], 10);
		}
		if (!playerId) {
			const miniRoot = document.getElementById("profile-mini-root");
			if (miniRoot?.contains(statusEl)) playerId = get_player_id_in_element(miniRoot);
		}
		if (!playerId) {
			const container = statusEl.closest(".left-right-wrapper");
			if (container) playerId = get_player_id_in_element(container);
		}
		if (!playerId) {
			const container = statusEl.closest(".user-info-list-wrap .expander");
			if (container) playerId = get_player_id_in_element(container);
		}
		if (!playerId) {
			const nameCell = statusEl.closest("[class*=\"dataGridRow__\"]")?.querySelector("[class*=\"name__\"]");
			if (nameCell) playerId = get_player_id_in_element(nameCell);
		}
		if (!playerId) {
			const container = statusEl.closest("[class*=\"userInfoBox__\"]");
			if (container) playerId = get_player_id_in_element(container);
		}
		if (!playerId) {
			const nameCell = statusEl.closest(".user-info-list-wrap > li")?.querySelector(".user-wrap.user-name");
			if (nameCell) playerId = get_player_id_in_element(nameCell);
		}
		return {
			statusEl,
			playerId
		};
	}
	function handleStatusClick(e) {
		if (!ffconfig.status_attack_links_enabled) return;
		const found = findStatusTarget(e.target);
		if (!found) return;
		const { statusEl, playerId } = found;
		if (!playerId) {
			log$2.debug("Failed to extract playerId from status icon click");
			return;
		}
		logExtractionCrossCheck(statusEl, playerId);
		if (localUserId && playerId === localUserId) {
			log$2.debug("Bypassing click-to-attack: clicked own status icon.");
			return;
		}
		e.preventDefault();
		e.stopPropagation();
		log$2.debug("Initiating attack on user:", playerId);
		open_attack_link(playerId, { openInNewTab: e.ctrlKey || e.metaKey || e.button === 1 ? true : void 0 });
	}
	function handleStatusMouseDown(e) {
		if (!ffconfig.status_attack_links_enabled) return;
		const found = findStatusTarget(e.target);
		if (!found?.playerId) return;
		if (localUserId && found.playerId === localUserId) return;
		e.preventDefault();
	}
	var status_attack_default = {
		name: "Online Status Attack Links",
		description: "Converts online/idle/offline status indicators into clickable quick-attack links.",
		executionTime: StartTime.DocumentBody,
		async shouldRun() {
			return true;
		},
		async run() {
			updateBodyClass();
			fetchLocalUserId();
			const initPage = () => {
				setupForumObserver();
			};
			document.body.addEventListener("click", handleStatusClick, true);
			document.body.addEventListener("mousedown", handleStatusMouseDown, true);
			window.addEventListener("ff-config-updated", () => {
				updateBodyClass();
			});
			if (typeof window !== "undefined") {
				const originalPushState = window.history.pushState;
				const originalReplaceState = window.history.replaceState;
				window.history.pushState = function pushState(...args) {
					originalPushState.apply(this, args);
					setTimeout(initPage, 100);
				};
				window.history.replaceState = function replaceState(...args) {
					originalReplaceState.apply(this, args);
					setTimeout(initPage, 100);
				};
				window.addEventListener("popstate", () => {
					setTimeout(initPage, 100);
				});
			}
			initPage();
			log$2.debug("Online Status Attack Links feature installed successfully.");
		}
	};
	var test_feature_exports = __exportAll({ default: () => test_feature_default });
	init_logger();
	var log$1 = logger_default.child("feature:test-feature");
	var test_feature_default = {
		name: "Test Feature!",
		description: "It's literally a test feature :P",
		executionTime: StartTime.DocumentStart,
		async shouldRun() {
			return true;
		},
		async run() {
			log$1.info("hello world but from feature");
		},
		httpIntercept: {
			before(_url, _init) {},
			after(_bodyText, _response, _ctx) {}
		}
	};
	var Features = Object.values(Object.assign({
		"./attack/index.ts": attack_exports,
		"./bounties/index.ts": bounties_exports,
		"./deprecation-notice/index.ts": _deprecated_stub_exports,
		"./faction/index.ts": faction_exports,
		"./fallback/index.ts": fallback_exports,
		"./ff-button/index.ts": ff_button_exports,
		"./item_market/index.ts": item_market_exports,
		"./mini-profile/index.ts": mini_profile_exports,
		"./mini-profile-flights/index.ts": mini_profile_flights_exports,
		"./od-insurance/index.ts": od_insurance_exports,
		"./profile/index.ts": profile_exports,
		"./profile-flights/index.ts": profile_flights_exports,
		"./profile-history/index.ts": profile_history_exports,
		"./rr/index.ts": rr_exports,
		"./settings/index.ts": settings_exports,
		"./status-attack/index.ts": status_attack_exports,
		"./test-feature/index.ts": test_feature_exports
	})).map((mod) => mod.default).filter((feat) => !!feat && "name" in feat && feat.name !== "Test Feature!");
	var httpInterceptors = [];
	function registerHttpInterceptor(interceptor) {
		httpInterceptors.push(interceptor);
		httpInterceptors.sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
	}
	_css(".ffscouter-gauge{padding:0;display:block;position:relative}.ffscouter-arrow,.ffscouter-preview-arrow{width:var(--ffscouter-arrow-width);object-fit:cover;pointer-events:none}.ffscouter-arrow{padding:0;display:block}.ffscouter-preview-arrow{vertical-align:middle;display:inline-block}.ffscouter-marker-wrapper{pointer-events:none;transform:translate(var(--ffscouter-marker-tx,-50%), var(--ffscouter-marker-ty,-30%));z-index:10;line-height:0;display:inline-block;position:absolute}.ffscouter-gauge[data-ffscouter-band-side=left]>.ffscouter-marker-wrapper{left:calc(var(--ffscouter-marker-actual-width,var(--ffscouter-arrow-width)) / 2 + var(--band-percent) * ( 100% - var(--ffscouter-marker-actual-width,var(--ffscouter-arrow-width)) ) / 100);--ffscouter-marker-tx:-50%}.ffscouter-gauge[data-ffscouter-band-side=right]>.ffscouter-marker-wrapper{right:calc(var(--ffscouter-marker-actual-width,var(--ffscouter-arrow-width)) / 2 + (100 - var(--band-percent)) * ( 100% - var(--ffscouter-marker-actual-width,var(--ffscouter-arrow-width)) ) / 100 + .35 * var(--ffscouter-source-marker-size));--ffscouter-marker-tx:50%}.ffscouter-gauge[data-ffscouter-attach-mode=honor-bar]>.ffscouter-marker-wrapper{--ffscouter-marker-ty:-30%;top:0}.ffscouter-gauge[data-ffscouter-attach-mode=fallback]>.ffscouter-marker-wrapper{--ffscouter-marker-ty:0%;margin:auto 0;top:0;bottom:0}.ffscouter-bubble,.ffscouter-preview-bubble{min-width:2.5882em;height:1.6471em;line-height:1.4118;font-size:var(--ffscouter-bubble-font-size);text-align:center;box-sizing:border-box;white-space:nowrap;text-shadow:0 1px 1px #00000080;border:1px solid #0006;border-radius:999px;justify-content:center;align-items:center;padding:0 .4706em;font-family:Geneva,Arial,sans-serif;font-weight:700;display:inline-flex;box-shadow:0 1px 2px #0000004d}.ffscouter-bubble{pointer-events:none}.ffscouter-preview-bubble{vertical-align:middle}.ffscouter-source-marker{top:calc(-.35 * var(--ffscouter-source-marker-size));right:calc(-.35 * var(--ffscouter-source-marker-size));width:var(--ffscouter-source-marker-size);height:var(--ffscouter-source-marker-size);pointer-events:auto;position:absolute;overflow:visible}.ffscouter-preview-marker-slot{display:inline-block;position:relative}.ffscouter-inline-source-marker{float:none!important;vertical-align:middle!important;width:16px!important;height:16px!important;margin:0 0 0 4px!important;display:inline-block!important;position:static!important}.ffscouter-marker-preview{--ffscouter-arrow-width:calc(20px * var(--ffscouter-marker-scale));--ffscouter-bubble-font-size:calc(8.5px * var(--ffscouter-marker-scale));--ffscouter-source-marker-size:calc(12px * var(--ffscouter-marker-scale));align-items:center;gap:10px;display:inline-flex}.ffscouter-mini-desc{padding:0 5px}.ffscouter-swatch-row{gap:3px;display:inline-flex}.ffscouter-swatch{width:20px;height:13px;display:inline-block}body{--ffscouter-bg-color:#f0f0f0;--ffscouter-alt-bg-color:#fff;--ffscouter-border-color:#ccc;--ffscouter-input-color:#ccc;--ffscouter-text-color:#000;--ffscouter-hover-color:#ddd;--ffscouter-glow-color:#4caf50;--ffscouter-success-color:#4caf50;--ffscouter-status-okay-color:#2e7d32;--ffscouter-status-out-color:#c62828;--ffscouter-status-away-color:#1565c0;--ffscouter-marker-scale:1;--ffscouter-arrow-width:calc(20px * var(--ffscouter-marker-scale));--ffscouter-bubble-font-size:calc(8.5px * var(--ffscouter-marker-scale));--ffscouter-source-marker-size:calc(12px * var(--ffscouter-marker-scale));--ffscouter-stat-badge-outline-color:#fff}body.dark-mode{--ffscouter-bg-color:#333;--ffscouter-alt-bg-color:#383838;--ffscouter-border-color:#444;--ffscouter-input-color:#504f4f;--ffscouter-text-color:#ccc;--ffscouter-hover-color:#555;--ffscouter-glow-color:#4caf50;--ffscouter-success-color:#4caf50;--ffscouter-status-okay-color:#81c784;--ffscouter-status-out-color:#ef7070;--ffscouter-status-away-color:#64b5f6;--ffscouter-stat-badge-outline-color:#000}ff-settings-panel{display:block}.profile-status{position:relative}.ff-flight-element{z-index:2;position:absolute;bottom:2px;right:10px}.ff-scouter-profile-flight-info{text-align:right;color:#fff;text-shadow:0 1px 2px #000000d9;font-size:11px;line-height:1.25;display:inline-block}.profile-status .ff-scouter-profile-flight-info a{color:#fff;text-decoration:underline}.ffscouter-cell{cursor:pointer!important;position:relative!important;overflow:visible!important}.faction-war .ffscouter-cell{float:left!important;box-sizing:border-box!important;text-align:center!important;z-index:10!important;border-radius:3px!important;width:32px!important;height:20px!important;margin:7px 4px!important;padding:0!important;font-size:11px!important;font-weight:700!important;line-height:20px!important}.ffscouter-stat-badge{width:12px!important;height:12px!important;color:var(--ffscouter-text-color)!important;pointer-events:none!important;z-index:11!important;position:absolute!important;top:6px!important;overflow:visible!important}.faction-war .ffscouter-stat-badge{top:0!important}.ffscouter-stat-badge path{stroke:var(--ffscouter-stat-badge-outline-color)!important;stroke-width:1px!important;stroke-linejoin:round!important;paint-order:stroke fill!important}.ffscouter-stat-badge--left{left:0!important;transform:translate(-50%,-50%)!important}.ffscouter-stat-badge--right{right:0!important;transform:translate(50%,-50%)!important}.faction-war .ffscouter-header,.table-header .ffscouter-header{float:left!important;text-align:center!important;cursor:pointer!important;background-color:#0000!important;width:38px!important;padding:0!important;font-size:12px!important;font-weight:700!important}:is(.faction-war:has(.ffscouter-header[data-ffscouter-sort]) [class*=sortIcon___]:not(.ffscouter-sort-icon),.members-list:has(.ffscouter-header[data-ffscouter-sort]) [class*=sortIcon___]:not(.ffscouter-sort-icon)){visibility:hidden!important}[data-ffscouter-hidden],.faction-war[data-ffscouter-hide-level=true] .level:not(.ffscouter-cell):not(.ffscouter-header),.faction-war[data-ffscouter-hide-status=true] .status,.faction-war[data-ffscouter-hide-score=true] .points{display:none!important}.faction-war[data-ffscouter-col-display=fair_fight]:not([data-ffscouter-hide-level=true]) .level:not(.ffscouter-cell):not(.ffscouter-header),.faction-war[data-ffscouter-col-display=battle_stats]:not([data-ffscouter-hide-level=true]) .level:not(.ffscouter-cell):not(.ffscouter-header){width:29px!important}.faction-war[data-ffscouter-col-display=fair_fight]:not([data-ffscouter-hide-level=true]) .status,.faction-war[data-ffscouter-col-display=battle_stats]:not([data-ffscouter-hide-level=true]) .status{width:50px!important}.faction-war[data-ffscouter-col-display=fair_fight]:not([data-ffscouter-hide-level=true]) .points,.faction-war[data-ffscouter-col-display=battle_stats]:not([data-ffscouter-hide-level=true]) .points{width:38px!important}.members-list[data-ffscouter-col-display=fair_fight] .table-cell.position,.members-list[data-ffscouter-col-display=battle_stats] .table-cell.position{width:15%!important}@media (width>=784px){.members-list[data-ffscouter-col-display=fair_fight] .table-cell.position,.members-list[data-ffscouter-col-display=battle_stats] .table-cell.position{width:10%!important}}:is(.members-list li.enemy:has(>.tt-stats-estimate),.members-list li.your:has(>.tt-stats-estimate),.members-list li.enemy:has(>div.clear~*),.members-list li.your:has(>div.clear~*)){padding-bottom:22px!important;position:relative!important}.members-list li.enemy>.tt-stats-estimate,.members-list li.your>.tt-stats-estimate,.members-list li.enemy>div.clear~*,.members-list li.your>div.clear~*{white-space:nowrap;text-overflow:ellipsis;overflow:hidden;width:calc(100% - 20px)!important;height:18px!important;font-size:11px!important;line-height:18px!important;display:block!important;position:absolute!important;bottom:2px!important;left:10px!important}body[data-ff-status-attack-enabled=true] [class*=userStatusWrap__],body[data-ff-status-attack-enabled=true] li[id^=icon][id*=-profile-].user-status-16-Online,body[data-ff-status-attack-enabled=true] li[id^=icon][id*=-profile-].user-status-16-Away,body[data-ff-status-attack-enabled=true] li[id^=icon][id*=-profile-].user-status-16-Offline,body[data-ff-status-attack-enabled=true] #profile-mini-root li[id^=icon][id*=-mini-profile-].user-status-16-Online,body[data-ff-status-attack-enabled=true] #profile-mini-root li[id^=icon][id*=-mini-profile-].user-status-16-Away,body[data-ff-status-attack-enabled=true] #profile-mini-root li[id^=icon][id*=-mini-profile-].user-status-16-Offline,body[data-ff-status-attack-enabled=true] li[id^=icon][id*=___].iconShow.ffscouter-forum-status,body[data-ff-status-attack-enabled=true] .status>[class$=-status],body[data-ff-status-attack-enabled=true] .left-side ul.singleicon li[id^=icon][id*=___].iconShow,body[data-ff-status-attack-enabled=true] .user-info-list-wrap ul.singleicon li[id^=icon][id*=___].iconShow,body[data-ff-status-attack-enabled=true] [class*=dataGridRow__] [class*=status__]>span{cursor:crosshair!important}body[data-ff-status-attack-enabled=true] [class*=dataGridRow__] ul#iconTray li[id^=icon][id*=___].iconShow:has(>a[aria-label=Online]){cursor:crosshair!important}body[data-ff-status-attack-enabled=true] [class*=dataGridRow__] ul#iconTray li[id^=icon][id*=___].iconShow:has(>a[aria-label=Idle]){cursor:crosshair!important}body[data-ff-status-attack-enabled=true] [class*=dataGridRow__] ul#iconTray li[id^=icon][id*=___].iconShow:has(>a[aria-label=Offline]){cursor:crosshair!important}body[data-ff-status-attack-enabled=true] [class*=userStatusWrap__]{position:relative}body[data-ff-status-attack-enabled=true] [class*=userStatusWrap__]:after{content:\"\";position:absolute;inset:-3px}.d .job-lists-wrap .item>li.company,.d .job-lists-wrap .item>li.director,.d .job-lists-wrap .item>li.salary,.d .job-lists-wrap .item>li.ranks{margin-bottom:0!important;padding-bottom:0!important}.d .users-list.links .user-wrap.ffscouter-gauge{margin-top:0!important;margin-bottom:0!important;padding-top:0!important;padding-bottom:0!important}a.user.faction img{will-change:transform}");
	init_ffconfig();
	init_logger();
	var log = logger_default.child("boot");
	var INJECTION_KEY = "__FF_SCOUTER_V2_INJECTED__";
	async function safeShouldRun(feat) {
		try {
			return await feat.shouldRun();
		} catch (err) {
			log.error(`shouldRun() threw for feature "${feat.name}"`, err);
			return false;
		}
	}
	function safeRun(feat) {
		feat.run().catch((err) => {
			log.error(`run() threw for feature "${feat.name}"`, err);
		});
	}
	async function main() {
		if (document.documentElement.hasAttribute(INJECTION_KEY)) {
			log.info("Script already injected");
			return;
		}
		document.documentElement.setAttribute(INJECTION_KEY, "1");
		await ffconfig.load();
		log.info("Initializing", "3.6-beta3");
		if (ffscouter.analytics_enabled) {
			if (typeof unsafeWindow !== "undefined") unsafeWindow.ffscouter = ffscouter;
			window.ffscouter = ffscouter;
		}
		for (const feat of Features) if (feat.executionTime === StartTime.DocumentStart && await safeShouldRun(feat)) {
			if (feat.httpIntercept) {
				feat.httpIntercept.name = feat.name;
				registerHttpInterceptor(feat.httpIntercept);
			}
			safeRun(feat);
		}
		await wait_for_body(1e4);
		for (const feat of Features) if (feat.executionTime === StartTime.DocumentBody && await safeShouldRun(feat)) {
			if (feat.httpIntercept) {
				feat.httpIntercept.name = feat.name;
				registerHttpInterceptor(feat.httpIntercept);
			}
			safeRun(feat);
		}
	}
	main();
})();
