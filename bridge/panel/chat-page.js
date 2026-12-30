// Puts the chat into the computer's page (panel.html): where the screen is, the marks on its parts that the chat opens
// (chat-places.js), and what only the page itself can do for an answer. The page's own code hands in the rest.
import { startChat } from './chat.js';
import { pageLanguage, keepLanguage } from '../glasses/language.js';

// data-place: [selector, how many elements up]. Parts that are drawn later get their mark when they are there.
export const MARKS = {
  'home.choose': ['#where-from'], 'home.model': ['#fix'], 'home.connect': ['#connect'], 'home.connect-help': ['#no-connect'], 'home.trouble': ['#lead'], 'home.sayings': ['#said-first'],
  'apps.list': ['#came-list'], 'apps.build': ['#wish'], 'apps.building': ['#app-now'], 'apps.open': ['#app-one'], 'apps.better': ['#app-place'],
  'things.send': ['#things-send'], 'things.notes': ['#things-kept', 1], 'things.cards': ['#things-cards', 1], 'things.talks': ['#things-talks', 1], 'things.papers': ['#things-papers', 1], 'hearing.words': ['#things-words', 1],
  'connect.list': ['#connect-list'], 'connect.add': ['#connect-services'],
  'answers.from': ['#form [aria-labelledby="from-title"]'], 'answers.cloud': ['#cloud-part'], 'answers.key': ['#api-key', 1], 'answers.model': ['#local-part'], 'answers.think': ['#line-thinking'],
  'hearing.language': ['#language', 1], 'hearing.chinese': ['#chinese-part'], 'hearing.better': ['#better-part'], 'hearing.pause': ['#after-pause', 1],
  'assistant.may': ['#line-may'], 'work.iq': ['#line-workiq'], 'away.address': ['#line-remote'], 'window.own': ['#line-window'], 'window.shortcut': ['#line-shortcut'], update: ['#update-box'],
  'glasses.virtual': ['#sim'], 'page.language': ['.rail footer'],
  'go.home': ['#menu [data-go="home"]'],
  'go.try': ['#menu [data-go="try"]'],
  'go.apps': ['#menu [data-go="apps"]'],
  'go.things': ['#menu [data-go="things"]'],
  'go.connectors': ['#menu [data-go="connectors"]'],
  'go.settings': ['#menu [data-go="settings"]'],
  'menu.open': ['#menu-open'],
  'privacy': ['#privacy'],
  'home.lm-get': ['#lm-get'],
  'home.key': ['#home-key', 1],
  'home.key-use': ['#home-key-use'],
  'home.use-cloud': ['#use-cloud'],
  'home.start-lm': ['#start-lm'],
  'home.get-model': ['#get-model'],
  'home.get-smaller': ['#get-smaller'],
  'home.open-settings': ['#fix-open'],
  'home.cannot': ['#cannot [data-go="try"]'],
  'home.cannot-settings': ['#cannot-settings'],
  'home.way': ['#way', 1],
  'home.build': ['#home-want', 1],
  'home.running': ['#running'],
  'home.show-code': ['#works-code'],
  'try.ask': ['#q', 1],
  'try.touch': ['#tool-row'],
  'try.more': ['#more-to-say'],
  'try.home': ['#try-home'],
  'apps.player-close': ['#player-close'],
  'apps.change': ['#app-change', 1],
  'apps.undo': ['#player-undo'],
  'apps.fix': ['#player-fix'],
  'apps.ideas': ['#app-ideas'],
  'apps.build-start': ['#build-start'],
  'apps.build-get': ['#build-get'],
  'apps.build-cloud': ['#build-use-cloud'],
  'apps.build-choose': ['#build-choose'],
  'apps.builder': ['#build-form'],
  'apps.builder-key': ['#build-key', 1],
  'apps.builder-model': ['#build-model', 1],
  'apps.builder-other': ['#build-other-row'],
  'apps.for-computer': ['#app-build'],
  'apps.show-all': ['#came-all'],
  'apps.bring-back': ['#own-back'],
  'apps.computer-games': ['#page-apps'],
  'apps.back': ['#app-back'],
  'things.notes-on': ['#kept-on', 1],
  'things.notes-add': ['#kept-new', 1],
  'things.notes-find': ['#kept-find', 1],
  'things.notes-safe': ['#kept-encrypted', 1],
  'connect.calendar': ['#calendar-address', 1],
  'connect.seen': ['#connect-seen'],
  'connect.other': ['#connect-other'],
  'connect.program': ['#connect-program'],
  'answers.key-check': ['#key-check'],
  'answers.key-remove': ['#key-remove'],
  'answers.cloud-model': ['#cloud-model', 1],
  'answers.lm-start': ['#lm-start'],
  'answers.lm-do': ['#lm-do'],
  'answers.lm-window': ['#lm-window', 1], 'answers.token': ['#lm-token', 1],
  'answers.build-goes': ['#settings-build-go'],
  'update.check': ['#update-check'],
  'update.get': ['#update-get'],
  'update.forget': ['#update-forget'],
  'work.ok': ['#workiq-ok', 1],
  'work.via': ['#workiq-via-label ~ [role="radiogroup"]'],
  'work.server': ['#workiq-server', 1],
  'settings.save': ['#save'],
  'settings.undo': ['#undo'],
};
export function markPlaces(doc = document) {
  for (const [place, [selector, up = 0]] of Object.entries(MARKS)) {
    let el = doc.querySelector(selector);
    for (let i = 0; el && i < up; i++) el = el.parentElement;
    el?.setAttribute('data-place', place);
  }
}

/** page: $(id), go(name), openTool(tool), inSight() (is the display in sight on this screen?), trying() (is this Home with something to try and no AI?), free() (is the display in sight while no AI is chosen?), needsAi() (a question asked for one), post(route, body), changed(), way(kind), cloudBuild() (do wishes for apps
 *  go to a cloud service?), quiet() (stops what rings on the display). Answers the chat, or throws: then the page stays as it is without one. */
/** What "Do this" under a line does. done(entry): the computer did it; the page puts its own glasses right. */
export const makeConfirm = ({ post, language, done = async () => {} }) => async (entry) => {
  const connect = entry.kind === 'connect', lang = language();
  const r = await post(`do/${connect ? 'connect-yes' : entry.kind === 'reminders' ? 'reminders-yes' : 'kept-yes'}`, { id: entry.id, ...(connect && lang.startsWith('zh') ? { lang } : {}) });
  if (r.again) return { again: r.again };
  if (r.ok !== false && ['reminders', 'kept'].includes(entry.kind)) await done(entry);                  // "Done." only when it is
  // the computer answered: its reason is shown, and unless it says itself that nobody knows, it was not done
  return r.ok !== false || { why: (lang === 'en' ? r.en : r.zh) ?? '', unsure: r.unsure === true };
};
export function mountChat({ $, go, openTool, inSight = () => false, trying = () => false, free = () => false, needsAi = () => {}, cleared = () => {}, held, post, changed, way, answered, confirmed, quiet = () => {} }) {
  const screen = () => ['home', 'try', 'apps', 'things', 'connectors', 'settings'].find((id) => !$(id).hidden) ?? 'home';
  const at = () => {
    markPlaces();
    const name = screen(), app = name === 'apps' && location.hash.startsWith('#app-') ? location.hash.slice(5) : '';
    return { screen: name, ...(app ? { app } : {}), ...(free() ? { trying: true } : {}) };
  };
  const host = $('chat');
  // While the chat is there, its line is the one place to type a wish: the page's own fields that did the same stay
  // away while they are empty (chat-style.js). A wish for an app keeps its field on Apps: "a water tracker" typed there is
  // built, and typed in the chat it is a question.
  addEventListener('chat-show', ({ detail }) => {
    if (detail?.language) { keepLanguage(detail.language); dispatchEvent(new Event('page-language')); }
    if (detail?.kind) way(detail.kind);
  });
  const chat = startChat({
    host, at, language: pageLanguage,
    go: (name, { app } = {}) => { go(app ? `app-${app}` : name); markPlaces(); },
    tool: (tool) => { if (!inSight()) go('try'); return openTool(tool); },
    trying, needsAi, cleared,
    held,
    answered,
    shows: (words) => Boolean(words) && $('say').textContent.includes(words),
    confirm: makeConfirm({ post, language: pageLanguage, done: confirmed }),
    changed,
  });
  // What rings, or a text that came, while its place is not in sight: one line above the field, what rings first. The tab's
  // title gets a dot meanwhile, and never the words: titles are kept in the browser's history.
  const title = document.title, came = { rings: '', seen: true, starts: false, texts: 0 };     // starts: its tap would start something, so it is only shown
  let said = '';
  // the page is scrolled past the chat's height: measured first, or the height of the open conversation still counts
  const fit = () => document.documentElement.style.setProperty('--chat-h', `${host.offsetHeight}px`);
  const showText = () => { go('home'); fit(); const card = $('desk').querySelector('h2'); card?.focus(); };
  const news = (more) => {
    Object.assign(came, more);
    const { rings, seen, starts, texts } = came, line = rings && !seen ? rings : texts ? `${texts}` : '';
    const dot = line || (rings && document.hidden) ? `● ${title}` : title;
    if (document.title !== dot) document.title = dot;
    if (line === said) return;
    said = line;
    chat.news(!line ? null : line === rings
      ? starts ? { words: (t) => [rings, t('showIt')], press: () => go('try'), leaves: true } : { words: (t) => [rings, t('ok')], press: quiet }
      : { words: (t) => [texts > 1 ? t('textsCame').replace('{n}', texts) : t('textCame'), t('showIt')], press: showText, leaves: true });
  };
  document.body.classList.add('has-chat');
  // the bar that saves Settings sticks above the chat, not behind it
  if (typeof ResizeObserver === 'function') new ResizeObserver(fit).observe(host);
  addEventListener('page-language', () => chat.look());
  return { ...chat, news, screen: () => { chat.look(); } };
}
