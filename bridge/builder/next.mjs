// One next idea for an app that needs no model (recipes.mjs): a sentence to say that changes it, again without a model.
// The table below only proposes. A sentence is shown only if changedRecipe() takes it as a real change of this app, so
// what the app already has, or has no room for, is never suggested.
//
// The English sentences are ones the speech model was heard to get right with synthetic voices (nobody real): "add
// vitamins" was heard 1 time in 32, "also add vitamins" 32. What it still makes of the short forms, nearMiss() mends.
import { changedRecipe } from './recipes.mjs';

const MOST = 2;                            // ideas for one app
const START = { en: 'Try saying: ', zh: '试试说：', 'zh-Hant': '試試說：' };
/** A sentence in en, zh and zh-Hant. has: the app has it already, in other words or in the other language. */
const say = (en, zh, hant, has) => ({ en, zh, 'zh-Hant': hant, has });
const add = (en, zh, hant, has) => say(`also add ${en}`, `加上${zh}`, `加上${hant}`, has);
const goal = (n) => say(`make the goal ${n}`, `目标${n}`, `目標${n}`);
const callIt = (en, zh, hant) => say(`call it ${en}`, `名字改成${zh}`, `名字改成${hant}`);

const FOOD = /pizza|sushi|pasta|tacos|burger|salad|soup|ramen|curry|noodle|rice|steak|fish|chicken|火[锅鍋]|[寿壽]司|披[萨薩]|比[萨薩]|[汉漢]堡|[面麵]条|[面麵]條|拉[面麵]|[饭飯]|[饺餃]/iu;
const PLACE = /park|zoo|museum|beach|cinema|library|公[园園]|[动動]物[园園]|博物[馆館]|海[边邊]|[电電]影院/iu;

const IDEAS = {
  count: ({ goal: now }) => (now ? [goal(now + 10), say('no target', '不要目标', '不要目標')] : [goal(10), goal(20)]),
  rounds: ({ rest }) => [
    say('one more round', '加1组', '加1組'),
    rest ? say('no rest', '不休息', '不休息') : say('set rest to 30 seconds', '休息改成30秒', '休息改成30秒'),
  ],
  daily: () => [
    add('stretching', '拉伸', '拉伸', /stretch|伸展|拉伸|拉筋/iu),
    add('reading', '阅读', '閱讀', /\bread|阅读|閱讀|看[书書]|[读讀][书書]/iu),
    add('vitamins', '维生素', '維生素', /vitamin|维[生他]|維[生他]/iu),
    callIt('My Day', '我的一天', '我的一天'),          // a full list, or one that has these
  ],
  countdown: () => [say('every year', '每年', '每年'), callIt('Big Day', '大日子', '大日子')],
  picker: ({ choices }) => {
    const all = choices.join(' ');
    const more = FOOD.test(all) ? [add('sushi', '寿司', '壽司', /sushi|[寿壽]司/iu), add('pizza', '披萨', '披薩', /pizza|[披比][萨薩]/iu)]
      : PLACE.test(all) ? [add('museum', '博物馆', '博物館', /museum|博物[馆館]/iu)] : [];
    // names and the person's own words: nothing can be guessed to add, but the app can get a name
    return [...more, callIt('Lucky Pick', '幸运抽签', '幸運抽籤')];
  },
};

/** The next idea for the app of this recipe, one line to show; '' when there is none that was not shown. */
export function nextIdea(recipe, lang = 'en', shown = []) {
  const tongue = Object.hasOwn(START, lang) ? lang : 'en', fields = recipe?.fields;
  if (!fields || !Object.hasOwn(IDEAS, recipe.kind) || (recipe.kind === 'picker' && !Array.isArray(fields.choices))) return '';
  const works = (idea) => {
    if (idea.has && [].concat(fields.items ?? fields.choices ?? []).some((had) => idea.has.test(had))) return false;
    const next = changedRecipe(recipe, idea[tongue], tongue, new Date(), { alreadySo: true });
    return Boolean(next) && !next.same;
  };
  return IDEAS[recipe.kind](fields).filter(works).slice(0, MOST).map((idea) => START[tongue] + idea[tongue]).find((line) => !shown.includes(line)) ?? '';
}

/** What was meant when a short sentence was misheard, or ''. The whole sentence only, and only what fits this kind of
 *  app: the caller asks only while that app is on the display. */
export function nearMiss(recipe, text) {
  const s = String(text ?? '').trim().replace(/[.!]+$/, '').toLowerCase(), kind = recipe?.kind;
  if (kind === 'count') return /^no (?:golds?|goals|targets)$/.test(s) ? 'no goal' : '';
  if (kind === 'rounds') return s === 'add around' ? 'add a round' : '';
  if ((kind !== 'daily' && kind !== 'picker') || !Array.isArray(recipe.fields?.[kind === 'daily' ? 'items' : 'choices'])) return '';
  const word = /^(?:ad|ed) ?([a-z]+)$/.exec(s)?.[1];
  const suggested = IDEAS[kind]({ choices: [], ...recipe.fields }).some((idea) => idea.en === `also add ${word}`);
  return word && suggested ? `add ${word}` : '';
}
