// What people put on lists every day. Two uses: speech often comes without commas, and "milk eggs bread and
// apples" may only be taken apart where each part is surely a thing of its own; and somebody with a Chinese list
// says "bread" for 面包. What is not here is no worse off: it stays as it was said.
import { simplified } from '../features/said.mjs';

// more of the Traditional characters, one for one as in said.mjs: for the things here and for what is said about a list
const PAIRS = '雞鸡鴨鸭麵面麥麦蘋苹豬猪魚鱼蝦虾漿浆醬酱鹽盐葉叶薑姜蔥葱蘿萝蔔卜藍蓝餅饼紙纸鑰钥電电燈灯襪袜護护傘伞藥药買买換换刪删劃划單单寫写記记應应該该說说錯错銷销東东準准備备裝装撿捡齊齐漲涨進进沒没夠够對对這这那那邊边購购檢检查查項项當当請请幫帮給给講讲麼么嗎吗將将掉掉爛烂絲丝綠绿紅红黃黄長长糧粮貓猫熱热涼凉飯饭腸肠籃篮袋袋車车過过辦办務务搞搞壞坏剛刚見见還还調调誰谁籌筹擬拟達达囉啰嘍喽';
const SIMPLE = new Map(PAIRS.match(/../gu).map((two) => [...two]));
/** In Simplified characters and lower case; a place in it is the same place in the text. */
export const plain = (text) => [...simplified(text)].map((ch) => { const c = SIMPLE.get(ch) ?? ch.toLowerCase(); return c.length === ch.length ? c : ch; }).join('');

const BOTH = `milk 牛奶|egg 鸡蛋|bread 面包|apple 苹果|butter 黄油|cheese 奶酪 芝士|yogurt/yoghurt 酸奶|soy milk 豆浆|oat milk 燕麦奶|cream 奶油|rice 大米 米饭|noodle 面条|flour 面粉|sugar 糖 白糖|salt 盐|pepper 胡椒|oil 油
|soy sauce 酱油 生抽 老抽|vinegar 醋|tofu 豆腐|chicken 鸡肉|beef 牛肉|pork 猪肉|fish 鱼|shrimp/prawn 虾|ham 火腿|bacon 培根|sausage 香肠|banana 香蕉|orange 橙子 橘子|pear 梨|grape 葡萄|lemon 柠檬|mango 芒果|strawberry 草莓
|watermelon 西瓜|peach 桃子|pineapple 菠萝 凤梨|potato 土豆 马铃薯|tomato 西红柿 番茄|onion 洋葱|garlic 大蒜 蒜|ginger 姜 生姜|carrot 胡萝卜|cucumber 黄瓜|cabbage 白菜|lettuce 生菜|spinach 菠菜|broccoli 西兰花|mushroom 蘑菇
|green onion/spring onion/scallion 葱 小葱|corn 玉米|coffee 咖啡|coffee bean 咖啡豆|tea 茶 茶叶|green tea 绿茶|teabag/tea bag 茶包|juice 果汁|water 水 矿泉水|coke/cola 可乐|beer 啤酒|wine 红酒|chocolate 巧克力|honey 蜂蜜|jam 果酱|nut 坚果
|peanut 花生|peanut butter 花生酱|biscuit/cookie 饼干|crisps/chips 薯片|ice cream 冰淇淋|cereal 麦片|toilet paper/loo roll/toilet roll 卫生纸 厕纸|paper towel/kitchen roll 厨房纸|tissue 纸巾|soap 肥皂|shampoo 洗发水|toothpaste 牙膏|toothbrush 牙刷
|nappy/diaper 尿布 纸尿裤|bin bag/trash bag 垃圾袋|washing powder/detergent 洗衣粉 洗衣液|dish soap/washing up liquid 洗洁精|sunscreen/sun cream 防晒霜|towel 毛巾|sock 袜子|passport 护照|charger 充电器|umbrella 雨伞 伞|ticket 票|wallet 钱包
|key 钥匙|battery 电池|light bulb 灯泡|stamp 邮票|scissors 剪刀|glue 胶水|tape 胶带|pasta 意面|cat food 猫粮|dog food 狗粮|toy 玩具|book 书|pen 笔|mask 口罩|medicine 药|swimsuit 泳衣|jacket 外套|hat 帽子|glove 手套|shoe 鞋 鞋子|steamed bun 馒头|dumpling 饺子
|wrap 卷饼|baguette|avocado|celery|zucchini|courgette|basil|parsley|olive oil 橄榄油|olive|hummus|salmon|tuna|steak|mince|turkey|bagel|muffin|roll|cracker|popcorn|soda|ketchup|mustard|mayo|salsa|bean|lentil|yeast|vanilla|cinnamon|almond|walnut|cherry|blueberry|raspberry|kiwi|melon|plum|lime|tent 帐篷|torch|flashlight 手电筒|sponge|candle 蜡烛|napkin|foil|plate|cup 杯子|snack 零食|headphone 耳机|laptop 电脑|pyjamas|pajamas|T-shirt|jeans|underwear 内衣|sandal|sunglasses 墨镜|豆芽|紫菜|海苔|排骨|白糖|香菜|辣椒|茄子|豆角|老干妈|花生米|榨菜|火锅底料|醋|料酒`;
const NUMBER = new Map();                  // the word -> which thing
const zhWords = [];
BOTH.replace(/\n/g, '').split('|').forEach((row, n) => {
  const at = row.search(/[\u3400-\u9fff]/u), en = (at < 0 ? row : row.slice(0, at)).trim(), zh = at < 0 ? [] : row.slice(at).split(' ');
  for (const w of en.split('/')) if (w) NUMBER.set(one(w), n);
  for (const w of zh) if (!NUMBER.has(w)) { NUMBER.set(w, n); zhWords.push(w); }
});

/** One word for one or more of it: "the eggs" and "egg", "berries" and "berry", "boxes" and "box". */
function one(name) {
  const s = String(name).toLowerCase().replace(/^(?:the|an?|some|any|my|more|our|those|these)\s+/, '').replace(/\s+/g, ' ').trim();
  return s.replace(/(?<=\w\w)ies$/, 'y').replace(/(?<=(?:o|x|ch|sh|ss))es$/, '').replace(/(?<=[^s\W]{2})s$/, '');
}
/** Which everyday thing this is (a number), or -1. "eggs", "鸡蛋" and "雞蛋" are the same. */
export const thing = (name) => NUMBER.get(plain(one(name))) ?? -1;

/** "milk eggs bread" -> the three; anything with a word that is not surely one of them stays whole. */
export function apart(part) {
  const whole = String(part).trim();
  if (!whole || thing(whole) >= 0) return whole ? [whole] : [];
  if (/^[\u3400-\u9fff]+$/u.test(whole)) {                                 // 牛奶鸡蛋面包
    const s = plain(whole), out = [];
    for (let at = 0; at < s.length;) {
      const next = zhWords.filter((w) => w.length > 1 && s.startsWith(w, at)).sort((a, b) => b.length - a.length)[0];
      if (!next) return [whole];
      out.push(whole.slice(at, at += next.length));
    }
    return out;
  }
  const words = whole.split(/\s+/), out = [];
  for (let at = 0; at < words.length;) {
    const many = [3, 2, 1].find((n) => at + n <= words.length && thing(words.slice(at, at + n).join(' ')) >= 0);
    if (!many) return [whole];
    out.push(words.slice(at, at += many).join(' '));
  }
  // "orange juice", "butter beans", "peanut butter cookies" are one thing each: two are two only when the first says that
  // there are more of it, or for what everybody buys
  return out.length !== 2 || /s$/i.test(out[0]) || !/[a-z]/i.test(whole) || /^(?:milk|bread|butter|cheese|rice|sugar) (?:eggs|milk|bread|apples|bananas|potatoes|sugar|rice|salt)$/i.test(whole) ? out : [whole];
}
