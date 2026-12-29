// The chat's styles, for one <style> element: the page's rules (server.mjs, PANEL_RULES) allow that and no
// stylesheet file. Colours and fonts are the page's own names where it has them, else those of the new design.
const LIGHT = '--c-paper: var(--paper, #ffffff); --c-ink: var(--ink, #16181a); --c-soft: var(--soft, #5a6065); --c-edge: var(--edge, #80878c); --c-fill: var(--fill, #eceeef); --c-over: var(--fill-over, #dfe2e4); --c-next: var(--next, #1d3fd0); --c-next-over: var(--next-over, #1631ab);';
const DARK = '--c-paper: var(--paper, #191b1d); --c-ink: var(--ink, #eceeef); --c-soft: var(--soft, #a3aaaf); --c-edge: var(--edge, #737b81); --c-fill: var(--fill, #2a2e31); --c-over: var(--fill-over, #363b3f); --c-next: var(--next, #4164f5); --c-next-over: var(--next-over, #3556e0);';

export const STYLE = `
.chat, .chat-here { ${LIGHT} }
@media (prefers-color-scheme: dark) { .chat, .chat-here { ${DARK} } }
.chat { position: sticky; bottom: 0; z-index: 2; box-sizing: border-box; min-width: 0; width: 100%; padding: 16px 0 32px; background: var(--c-paper); color: var(--c-ink); font: 400 1rem/1.5rem var(--font, var(--ui, -apple-system, BlinkMacSystemFont, "Segoe UI Variable Text", "Segoe UI", system-ui, "PingFang SC", "Microsoft YaHei", sans-serif)); text-align: left; }
.chat *, .chat *::before, .chat *::after { box-sizing: border-box; }
.chat [hidden] { display: none !important; }
.chat p, .chat h1, .chat ul { margin: 0; padding: 0; }
.chat ul { list-style: none; }
.chat button { appearance: none; border: 0; margin: 0; padding: 0; min-height: 0; background: none; color: inherit; font: inherit; letter-spacing: normal; text-align: left; cursor: pointer; }
.chat button:focus-visible { outline: 2px solid var(--c-ink); outline-offset: 2px; border-radius: 8px; }
.chat .chat-btn { display: inline-flex; flex: none; align-items: center; justify-content: center; min-height: 44px; padding: 8px 18px; border-radius: 8px; background: var(--c-fill); font-weight: 600; white-space: nowrap; }
.chat .chat-btn:hover { background: var(--c-over); }
.chat .chat-btn.chat-next { background: var(--c-next); color: #ffffff; }
.chat .chat-btn.chat-next:hover { background: var(--c-next-over); }
.chat .chat-link { text-decoration: underline; text-decoration-color: var(--c-edge); text-underline-offset: 5px; flex: none; }
.chat .chat-quiet { position: relative; color: var(--c-soft); flex: none; }
.chat .chat-quiet::after { content: ""; position: absolute; inset: -12px 0 -12px -8px; }
.chat .chat-quiet:hover { color: var(--c-ink); }
/* what was said, small; what came of it, large; its button at the right edge */
.chat-came { display: flex; flex-wrap: wrap; gap: 4px 32px; align-items: flex-end; padding-bottom: 16px; }
.chat-top { flex: 0 0 100%; min-width: 0; display: flex; justify-content: space-between; gap: 24px; color: var(--c-soft); font-size: .875rem; line-height: 1.25rem; }
.chat-said { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.chat-top-buttons { display: flex; gap: 20px; flex: none; }
.chat-big { flex: 1 1 18em; align-self: center; min-width: min(18em, 100%); max-width: 38em; font-size: 1.25rem; line-height: 1.75rem; overflow-wrap: anywhere; text-wrap: pretty; }
/* the display on the page shows it too, and stays in view: a long list is scrolled here */
.chat-short { max-height: 8.75rem; overflow-y: auto; }
.chat-came .chat-words { min-width: 0; }
.chat-words > span { display: block; }
.chat-words > span + span { margin-top: 8px; }
.chat-next-one { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 24px; margin-top: 8px; }
/* there the button stays in sight beside the words, however long they are */
.chat-short .chat-next-one { flex-wrap: nowrap; }
.chat .chat-short .chat-next-one > .chat-words { min-width: 0; }
.chat .chat-short .chat-next-one > .chat-btn { position: sticky; bottom: 0; align-self: flex-end; }
.chat-actions:has(> .chat-inapp) { justify-content: flex-start; align-items: center; gap: 4px 16px; }
.chat-inapp { align-self: center; color: var(--c-soft); font-size: .85em; }
.chat .chat-also { display: inline-flex; align-items: center; min-height: 44px; min-width: 44px; font-size: .85em; }
/* the words keep a readable width: buttons that do not fit beside them go below, and an answer taller than the window is scrolled, with Close at its top */
.chat-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 12px; margin-left: auto; max-width: 100%; }
.chat .chat-actions .chat-btn, .chat .chat-next-one .chat-btn { white-space: normal; max-width: 100%; text-align: center; }
.chat-next-one > .chat-words, .chat-talk li > :last-child > .chat-words { flex: 1 1 16em; min-width: min(16em, 100%); }
.chat:not(.chat-whole) { max-height: 100vh; overflow-y: auto; }
.chat-busy { display: flex; align-items: center; gap: 12px; color: var(--c-soft); }
.chat-spin { flex: none; width: 16px; height: 16px; border: 2px solid var(--c-fill); border-top-color: var(--c-ink); border-radius: 50%; animation: chat-turn 1s linear infinite; }
@keyframes chat-turn { to { transform: rotate(360deg); } }
.chat-rest { display: flex; justify-content: flex-end; padding-bottom: 12px; font-size: .875rem; line-height: 1.25rem; }
/* three likely sentences, on Home at rest */
.chat .chat-starts { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0 24px; align-items: end; padding-bottom: 12px; }
.chat .chat-starts button { display: block; width: 100%; padding: 10px 0; font-size: 1.25rem; line-height: 1.75rem; }
.chat .chat-starts button:hover { text-decoration: underline; text-decoration-color: var(--c-edge); text-underline-offset: 6px; }
/* what rings or came while another screen is open: one line right above the field. Never cut: OK takes a reminder away */
.chat-news { display: flex; align-items: center; justify-content: space-between; gap: 8px 24px; padding-bottom: 12px; }
.chat-news > span { min-width: 0; overflow-wrap: anywhere; }
/* one field: a frame with its button inside */
.chat-field { display: flex; align-items: center; gap: 8px; min-height: 56px; padding: 0 6px 0 16px; border: 1px solid var(--c-edge); border-radius: 12px; background: var(--c-paper); }
.chat-field:focus-within { border-color: var(--c-ink); box-shadow: inset 0 0 0 1px var(--c-ink); }
.chat .chat-field input { flex: 1; min-width: 0; width: 100%; height: max(44px, 2.75rem); margin: 0; padding: 0; border: 0; border-radius: 0; outline: 0; background: none; box-shadow: none; color: inherit; font-family: inherit; font-size: 1.25rem; font-weight: 400; line-height: 1.75rem; }
.chat .chat-field input::placeholder { color: var(--c-soft); opacity: 1; }
.chat .chat-field .chat-btn[aria-disabled="true"] { color: var(--c-soft); background: var(--c-fill); cursor: default; }
/* while words stand in the field, its button is the one blue one */
.chat-typing .btn.next { background: var(--c-fill, var(--fill, #eceeef)) !important; color: var(--c-ink, var(--ink, #16181a)) !important; }
/* in the computer's page: the chat at the foot of the screen; Home and Try it show no second empty field beside it, Apps keeps its own */
body.has-chat main { display: flex; flex-direction: column; min-height: 100vh; padding-bottom: 0; }
body.has-chat .chat { margin-top: auto; flex: none; }
body.has-chat .save { bottom: var(--chat-h, 0px); }
/* a field somebody is typing in never goes, also when it is emptied */
body.has-chat #home-build > :is(label, .field:has(input:placeholder-shown:not(:focus))):not(:has(~ .field input:focus)) { display: none; }
body.has-chat #glasses:has(#tool-row[hidden]) > .field:has(input:placeholder-shown:not(:focus)) { display: none; }
@media (max-width: 800px) { body.has-chat main { min-height: calc(100vh - 60px); } }
/* the pointer of the menu, upright, beside the place meant */
.chat-here { position: relative; }
.chat-here::after { content: ""; position: absolute; left: -20px; top: 0; bottom: 0; width: 2px; background: var(--c-ink); transform-origin: top; animation: chat-grow 220ms cubic-bezier(.2, 0, 0, 1); }
@keyframes chat-grow { from { transform: scaleY(0); } }
/* the whole conversation takes the place of the screen */
.chat-away { display: none !important; }
.chat.chat-whole { position: static; display: flex; flex-direction: column; min-height: 100vh; padding: 56px 0 0; }
.chat-whole .chat-top-part { margin-bottom: auto; }
.chat .chat-heading { font: 400 3rem/3.5rem var(--display, inherit); letter-spacing: -.03em; outline: none; }
.chat:lang(zh) .chat-heading, .chat :lang(zh) { letter-spacing: normal; }
.chat .chat-talk { margin-top: 32px; padding-bottom: 24px; }
.chat-talk li { display: grid; grid-template-columns: calc((100% - 48px) / 3) minmax(0, 1fr); column-gap: 24px; padding: 12px 0; align-items: baseline; }
.chat-talk li > :first-child { color: var(--c-soft); overflow-wrap: anywhere; }
.chat-talk li > :last-child { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 8px 24px; min-width: 0; overflow-wrap: anywhere; }
.chat-talk .chat-words { max-width: 38em; min-width: 0; }
.chat-whole .chat-bottom { position: sticky; bottom: 0; background: var(--c-paper); padding: 16px 0 32px; }
.chat-ends { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 12px 24px; margin-bottom: 12px; color: var(--c-soft); font-size: .875rem; line-height: 1.25rem; }
.chat-ends .chat-link { margin-left: 8px; }
.chat .chat-read { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
@media (max-width: 800px) {
  .chat { padding: 12px 0 16px; }
  .chat-here::after { left: -12px; }
  .chat-came { gap: 4px 16px; padding-bottom: 12px; }
  .chat-big { font-size: 1rem; line-height: 1.5rem; }
  .chat .chat-starts { grid-template-columns: minmax(0, 1fr); }
  .chat .chat-starts li:nth-child(n+2) { display: none; }
  .chat .chat-starts button { font-size: 1rem; line-height: 1.5rem; }
  .chat .chat-field input { font-size: 1rem; line-height: 1.5rem; }
  .chat.chat-whole { min-height: calc(100vh - 60px); padding: 24px 0 0; }
  .chat .chat-heading { font-size: min(2.25rem, 15vw); overflow-wrap: break-word; line-height: 2.75rem; }
  .chat-whole .chat-bottom { padding: 12px 0 16px; }
  .chat-talk li { grid-template-columns: minmax(0, 1fr); }
}
/* a narrow window with large text: a button takes a second line, and stands under the words */
@media (max-width: 480px) { .chat .chat-btn { white-space: normal; text-align: center; } .chat-said { white-space: normal; overflow-wrap: anywhere; } }
/* what Tab reaches stays above the chat at the foot, and above Save where Settings has it */
html:has(body.has-chat) { scroll-padding-bottom: calc(var(--chat-h, 0px) + 8px); }
html:has(body.has-chat):has(#settings:not([hidden])) { scroll-padding-bottom: calc(var(--chat-h, 0px) + 80px); }
html:has(body.has-chat):has(.chat-whole) { scroll-padding-bottom: 9rem; }
/* a short window, or one zoomed in: the chat lies at the end of the page and covers nothing */
@media (max-height: 500px) {
  .chat { position: static; }
  .chat-whole .chat-bottom { position: static; }
  html:has(body.has-chat), html:has(body.has-chat):has(#settings:not([hidden])), html:has(body.has-chat):has(.chat-whole) { scroll-padding-bottom: 0; }
  body.has-chat .save { bottom: 0; }
}
@media (forced-colors: active) { .chat-here::after { background: CanvasText; } .chat .chat-btn { border: 1px solid ButtonText; } .chat-field:focus-within { outline: 2px solid CanvasText; outline-offset: 2px; } .chat .chat-field .chat-btn[aria-disabled="true"] { color: GrayText; border-color: GrayText; } }
@media (prefers-reduced-motion: reduce) { .chat-here::after { animation: none; } .chat-spin { animation: none; border-style: dotted; } }
`;
