// What a template is sure to understand. An app is made at once only when the WHOLE wish is understood: not only the
// form of the sentence (recipes.mjs) but also every word in the places where a person can say anything. Those words
// have to be in the lists here. A word that is not costs a slower app, made by a model; a word too many here can cost
// a wrong app. So the lists hold plain, everyday things, and nothing that needs thought.
// Chinese is written in simplified characters: recipes.mjs turns what was said into those before asking.

const whole = (source) => new RegExp(`^(?:${source})$`, 'iu');
const set = (words) => words.trim().split(/\s*\|\s*/).join('|');

// ---- things that are counted one tap at a time ----
const MOVE = set(`push[- ]?ups?|pull[- ]?ups?|sit[- ]?ups?|chin[- ]?ups?|press[- ]?ups?|step[- ]?ups?|muscle[- ]?ups?|squats?|lunges?|burpees?|crunch(?:es)?
  |dips?|planks?|jumping jacks?|star jumps?|jumps?|swings?|dead ?lifts?|(?:bench |shoulder |overhead |leg |chest )?press(?:es)?|curls?|rows?|raises?|thrusts?
  |mountain climbers?|high knees|kegels?|stretch(?:es)?|reps?|sets?|laps?|lengths?|(?:rope )?skips?|free throws?|serves?|punch(?:es)?|kicks?|strokes?|volleys|putts?`);
const MOVE_KIND = set(`jumping|incline|decline|diamond|wide|narrow|knee|wall|box|jump|split|front|back|side|pistol|goblet|kettlebell|dumbbell|barbell|bicep|tricep
  |hammer|calf|leg|hip|bench|shoulder|chest|arm|one[- ]arm|one[- ]leg|russian|swimming|pool|boxing|tennis|basketball|golf`);
const DRINK = 'water|coffee|tea|juice|milk|wine|beer|soda|lemonade|squash';
const CUP = `(?:glass(?:es)?|cups?|bottles?|cans?|mugs?|shots?|pints?) of (?:${DRINK}|espresso)`;
const EVENT_THING = set(`sneezes?|coughs?|yawns?|burps?|hiccups?|swear words?|curses|swears|ums?|ahs?|interruptions?|compliments?|hugs?|kisses|baby kicks?
  |(?:red |blue |yellow |white |black )?cars?|birds?|dogs?|cats?|squirrels?|people|visitors|customers|guests|pages?|chapters?|flights of stairs`);
const TAKEN = set(`sun salutations?|prayers?|dog walks?|job applications?|deep breaths?|stair climbs?|flights?|phone checks?|calls?|coffees?|espressos?|teas?|beers?|sodas?|drinks?|cocktails?|smoothies?|glasses|cups|bottles|snacks?|cookies|biscuits|apples?|bananas?|eggs?|sweets|candies|chocolates?|donuts?|doughnuts?
  |cigarettes?|smokes|pills?|vitamins?`);
const COUNTABLE = whole(`(?:(?:${MOVE_KIND}) ){0,2}(?:${MOVE})|${CUP}|${EVENT_THING}|${TAKEN}|water`);
/** May this thing be counted with a tap for each? thing: in lower case. */
export const countable = (thing) => COUNTABLE.test(thing);

const ZH_MOVE = set(`俯卧撑|伏地挺身|掌上压|深蹲|蹲起|仰卧起坐|引体向上|卷腹|开合跳|波比跳|跳绳|高抬腿|弓步|弓步蹲|臂屈伸|平板支撑|圈|趟|组|投篮|罚球|发球|击球|挥拍|踢腿|出拳`);
const ZH_DRINK = '水|白开水|咖啡|茶|绿茶|奶茶|牛奶|果汁|啤酒|酒|饮料|可乐';
const ZH_OTHER = set(`药|维生素|维他命|零食|饼干|苹果|香蕉|鸡蛋|糖|香烟|烟|喷嚏|咳嗽|哈欠|打嗝|脏话|粗话|车|汽车|红车|鸟|小鸟|狗|猫|人|客人|顾客|胎动|拥抱`);
const ZH_UNIT = '个|下|次|遍|杯|瓶|页|圈|支|根|碗|片|本|组|口|章|粒|颗|只|条';
const ZH_VERB = '喝|吃|做|抽|游|跳|跑|投|练|打|拍|见|看|读|骑';
const ZH_COUNTABLE = whole(`(?:(?:${ZH_VERB})(?:了|的)?)?(?:(?:${ZH_UNIT}))?(?:${ZH_MOVE}|${ZH_DRINK}|${ZH_OTHER})(?:数|次数|个数)?`);
export const zhCountable = (thing) => ZH_COUNTABLE.test(thing) || /^(?:看|读)?页?书$|^(?:看|读)书页$/u.test(thing);

// ---- the lines of a daily checklist ----
const SUBJECT = 'spanish|french|german|italian|japanese|chinese|mandarin|korean|portuguese|english|arabic|latin|maths?';
const INSTRUMENT = 'piano|violin|guitar|cello|flute|drums|ukulele|singing|saxophone|trumpet|clarinet|viola|harp';
const ACTIVITY = set(`meditat(?:e|ion|ing)|reading|read|floss(?:ing)?|yoga|pilates|stretch(?:es|ing)?|journal(?:ing)?|exercis(?:e|ing)|work ?out|gym|cardio|walk(?:ing)?|run(?:ning)?
  |jog(?:ging)?|swim(?:ming)?|cycling|vitamins?|medication|meds|medicine|pills|supplements|sunscreen|skin ?care|gratitude|pray(?:er|ing)?|shower|breakfast|homework|laundry|dishes|hoovering|vacuuming
  |${SUBJECT}|${INSTRUMENT}|duolingo`);
const WHOM = 'mum|mom|dad|grandma|grandpa|granny|nan|nana|gran|my (?:mum|mom|dad|sister|brother|parents|grandma|grandpa)|parents|home';
const DO = [
  `(?:take|swallow) (?:my )?(?:vitamins?|medication|meds|medicine|pills?|supplements|tablets|iron|omega 3)`,
  `feed (?:the |my )?(?:cats?|dogs?|fish|rabbits?|hamster|birds?|chickens)`, `water (?:the |my )?(?:plants|flowers|garden)`, `walk (?:the |my )?dogs?`,
  `(?:call|ring|phone|text|message) (?:${WHOM})`, `brush (?:my |your )?(?:teeth|hair)`, `floss (?:my |your )?teeth`, `make (?:the |my )?(?:bed|lunch|dinner|breakfast)`,
  `drink (?:more |enough |a glass of |eight glasses of )?water`, `(?:practi[cs]e|learn|study) (?:the |my )?(?:${SUBJECT}|${INSTRUMENT}|scales|words|vocabulary|vocab)`, `play (?:the )?(?:${INSTRUMENT})`,
  `read (?:a book|a chapter|(?:for )?\\d{1,3} (?:pages|minutes)|the news|my book|to the kids)`, `do (?:the |my |some |a )?(?:yoga|pilates|dishes|laundry|washing(?: up)?|homework|stretches|stretching|exercises?|workout|cardio|(?:${MOVE}))`,
  `(?:empty|load|unload) (?:the )?dishwasher`, `(?:empty|take out) (?:the )?(?:bins?|trash|rubbish|garbage)`, `(?:clean|tidy|wipe) (?:up )?(?:the |my )?(?:kitchen|desk|room|bathroom|flat|house|litter box|litter tray)`,
  `wash (?:the dishes|up|my face)`, `write (?:in (?:my )?(?:journal|diary)|(?:my |a )?(?:journal|diary)|my pages)`, `go (?:to the gym|for a (?:walk|run|swim)|to bed (?:early|on time)|outside)`,
  `eat (?:some |more |a |my )?(?:fruit|vegetables|veg|greens|breakfast|lunch|an apple)`, `(?:get|have) (?:some )?fresh air`,
];
const HABIT = whole(`(?:morning |evening |daily )?(?:${ACTIVITY})(?: practice)?|${DO.join('|')}|(?:\\d{1,3} )?(?:${MOVE})`);
export const habit = (line) => HABIT.test(line);
const ZH_HABIT = whole(set(`喝水|喝牛奶|伸展|整理床铺|背单字|多喝水|喝八杯水|冥想|打坐|背单词|拉筋|拉伸|看书|阅读|读书|吃维他命|吃维生素|维生素|吃药|运动|锻炼|健身|跑步|散步|走路|游泳|瑜伽|做瑜伽|遛狗|喂猫|喂狗|喂鱼|浇花|浇水|刷牙|牙线|用牙线|铺床|叠被子|洗碗|洗衣服|打扫|扫地|拖地|收拾房间|倒垃圾
  |写日记|记日记|练琴|弹琴|练钢琴|弹钢琴|练吉他|练字|学英语|学日语|学韩语|学法语|学西班牙语|听英语|俯卧撑|做俯卧撑|深蹲|仰卧起坐|早睡|早起|泡脚|护肤|吃早餐|吃早饭|吃水果|吃蔬菜|给(?:妈妈|爸爸|父母|爷爷|奶奶|外婆|外公|家里)打电话`));
export const zhHabit = (line) => ZH_HABIT.test(line);

// ---- what a picker picks from ----
const FOOD = set(`pizza|sushi|tacos|pasta|burgers?|salad|soup|ramen|curry|noodles|rice|sandwich(?:es)?|steak|fish|chicken|thai|chinese|indian|italian|mexican|japanese|korean|french|greek
  |dumplings|kebabs?|fish and chips|stir fry|risotto|lasagne|pho|bbq|barbecue|hot ?pot|takeaway|takeout|leftovers|pancakes|omelette|coffee|tea|juice|water|beer|wine`);
const PLACE = set(`(?:the )?(?:park|zoo|museum|beach|cinema|movies|pool|gym|library|mall|shops?|lake|woods|mountains|theat(?:re|er)|aquarium|playground|market|pub|cafe|restaurant)|home|outside|inside`);
const PASTIME = set(`chess|checkers|draughts|cards|darts|monopoly|scrabble|uno|poker|rummy|bridge|hearts|snap|billiards|pool|bowling|tennis|football|basketball|badminton|golf|ping pong|table tennis|frisbee|hide and seek
  |board games?|video games?|a movie|movie|a film|film|a book|reading|a walk|walk|a run|run|a swim|swim|cycling|a bike ride|running|swimming|jogging|walking|baking|drawing|painting|gardening|comedy|drama|horror|action|thriller|romance|documentary`);
const CHORE = set(`dishes|laundry|cooking|cleaning|hoovering|vacuuming|bins|trash|shopping|ironing|mopping`);
const PERSON = set(`mum|mom|dad|grandma|grandpa|me|you`);
const PLAIN = set(`heads|tails|yes|no|maybe|left|right|stay in|go out|rock|paper|scissors|truth|dare`);
const CHOICE = whole(`(?:${FOOD})|(?:${PLACE})|(?:${PASTIME})|(?:${CHORE})|(?:${PERSON})|(?:${PLAIN})`);
// A word with a capital is a name ("Tom", "Anna Lee"), unless it is one of these, which only look like one
const NO_NAME = /\b(?:shirts?|trousers|shoes|socks|hats?|letters?|digits?|symbols?|numbers?|roles?|others?|etc|anything|something|someone|everyone|nobody|all|none|both|best|worst|most|least|breakfast|lunch|dinner|colou?rs?|words?|random|more|rest)\b/i;
export const choice = (one) => CHOICE.test(one) || (/^\p{Lu}(?=[\p{L}'-]*\p{Ll})[\p{L}'-]{1,14}(?: \p{Lu}[\p{L}'-]{1,14})?$/u.test(one) && !NO_NAME.test(one));
const ZH_CHOICE = whole(set(`火锅|烧烤|寿司|披萨|比萨|汉堡|面条|面|米饭|炒饭|饺子|拉面|麻辣烫|沙拉|汤|粥|包子|快餐|外卖|中餐|西餐|日料|韩餐|泰餐|川菜|粤菜|湘菜|牛排|鸡肉|鱼|咖啡|茶|喝茶|喝咖啡|奶茶|果汁|啤酒|水
  |公园|动物园|博物馆|海边|电影院|游泳池|健身房|图书馆|商场|咖啡馆|家里|在家|出门|看电影|看书|散步|跑步|游泳|逛街|打球|篮球|足球|羽毛球|乒乓球|网球|下棋|象棋|围棋|打牌|扑克|麻将|游戏|唱歌|爬山|骑车|画画
  |洗碗|做饭|打扫|拖地|洗衣服|倒垃圾|正面|反面|是|否|石头|剪刀|布|爸爸|妈妈|爷爷|奶奶|哥哥|姐姐|弟弟|妹妹|我|你`));
const ZH_PERSON = /^(?:[小阿老][\p{Script=Han}]|[王李张刘陈杨黄赵周吴徐孙马朱胡郭何高林罗郑梁谢宋唐许韩冯邓曹彭曾萧田董袁潘于蒋蔡余杜叶程苏魏吕丁任沈姚卢姜崔钟谭陆汪范金石廖贾夏韦付方白邹孟熊秦邱江尹薛阎段雷侯龙史陶黎贺顾毛郝龚邵万钱严覃武戴莫孔向汤]{1}[\p{Script=Han}]{1,2})$/u;
const ZH_NO_NAME = /[最选举分组两三几等其他都全餐]|周末|任务|高|便宜|[好坏]的/u;
export const zhChoice = (one) => ZH_CHOICE.test(one) || (ZH_PERSON.test(one) && !ZH_NO_NAME.test(one));

/** What is picked, in "picks ___: a, b": only the plain things. */
const WHAT = whole(set(`who (?:pays|cooks|drives|starts|begins|goes first|plays first|washes up|does the (?:dishes|washing up|cooking|laundry)|takes out the (?:bins|trash)|walks the dog)|some(?:one|body)
  |an? (?:random )?(?:name|person|winner|one|option|movie|film|game|restaurant|place|meal|drink|activity|dish|dinner|lunch|breakfast)
  |what (?:to|we|i) (?:eat|cook|watch|play|do|drink|have)(?: for (?:dinner|lunch|breakfast|tea))?|what's for (?:dinner|lunch|breakfast|tea)
  |where (?:to|we) (?:go|eat)|(?:dinner|lunch|breakfast)|(?:a )?(?:dinner|lunch|movie|game|film) (?:picker|option)`));
export const subject = (what) => WHAT.test(what);
const ZH_SUBJECT = whole(`(?:今晚|中午)?(?:吃什么|喝什么|看什么|玩什么|做什么|去哪|去哪里|去哪儿|晚饭|午饭|早饭|晚餐|午餐|早餐|电影|游戏|餐厅)|谁(?:请客|买单|付钱|洗碗|做饭|开车|先来|先开始|先走|倒垃圾|拖地|打扫|遛狗|洗衣服)`);
export const zhSubject = (what) => ZH_SUBJECT.test(what.replace(/^一[个种]/u, '').replace(/^决定/u, ''));

// ---- the day that is counted down to ----
const OCCASION = set(`wedding(?: day)?|birthday|anniversary|wedding anniversary|exams?|finals|tests?|marathon|half marathon|race|move|moving day|house move|trip|holidays?|vacation
  |concert|party|graduation|interview|job interview|due date|deadline|retirement|reunion|launch|match|big day|surgery|festival|conference|wedding party|baby shower
  |first day (?:of|at) (?:school|work|university)`);
const OF_WHAT = set(`summer|winter|spring|autumn|ski|school|french|spanish|german|english|maths?|driving|science|history|final|big|family|camping|road|work|birthday|christmas`);
const EVENT = whole(`(?:(?:the|my|our|his|her|their) )?(?:(?:\\p{Lu}[\\p{Ll}-]+|mum|mom|dad|grandma|grandpa|granny)'s? )?(?:(?:${OF_WHAT}) )?(?:${OCCASION})(?: (?:to|in|with) (?:the )?\\p{Lu}[\\p{Ll}'-]+(?: \\p{Lu}[\\p{Ll}'-]+)?)?`);
export const occasion = (name) => EVENT.test(name);
const ZH_EVENT = whole(`(?:(?:我们?的?|我的)|(?:妈妈|爸爸|爷爷|奶奶|外婆|外公|哥哥|姐姐|弟弟|妹妹|老婆|老公|女儿|儿子|宝宝|朋友|小[\\p{Script=Han}]|阿[\\p{Script=Han}])的?)?(?:生日|生日会|婚礼|结婚纪念日|纪念日|周年|周年纪念|高考|中考|考试|期末考试|期中考试|考研|面试|毕业旅行|旅行|旅游|出游|出发|搬家|马拉松|比赛|演唱会|音乐会|毕业|毕业典礼|预产期|退休|开学|放假|假期|暑假|寒假|聚会|发布会|截止日期|国庆节?|儿童节)`);
export const zhOccasion = (name) => ZH_EVENT.test(name);

// ---- own words ----
// Where the sentence itself shows that a slot is a line of a list or one of several choices, the person's own words may
// stand there, except the ones that say something about the app, about people, or about how to choose.
const NOT_A_LINE = /\b(?:rewards?|badges?|levels?|points?|voice|input|check ?box(?:es)?|sub ?tasks?|items?|lines?|categor\w+|custom|friends?|kids?|wife|husband|couples?|beginners?|nurses?|students?|family|team|everyone|shared?|charts?|graphs?|empty|things?|stuff|steps?|habits?|tasks?|exercises|etc|others?|anything|something|everything|whatever|so on|either|or|pick|choose|one of|in turn|rotat\w+|alternat\w+|random\w*|progress|score|timer|on the|first|second|third|fortnight\w*|alternate|once|reminder|sound|colou?r|my|me|i|we|us|you)\b/i;
const NOT_A_ZH_LINE = /朋友|选|我|老婆|老公|全家|学生|孩子|轮流|比赛|奖励|积分|徽章|语音|自定义|分类|子任务|空|几|等|其他|什么|一起|分享|共享|提醒|隔|周|月|号|次|图|声|颜色|应用|功能|项目|事情|习惯|任务|大家|同事/u;
export const ownLine = (line) => !NOT_A_LINE.test(line.replace(/\b(?:my|me) /gi, '')) && !/^\p{Lu}[\p{Ll}'-]+$/u.test(line);
export const zhOwnLine = (line) => !NOT_A_ZH_LINE.test(line);
const NOT_A_CHOICE = /\b(?:etc|others?|anything|something|everything|whatever|else|so on|best|worst|most|least|more|less|\w{3,}est|better|cheaper|healthier|letters?|digits?|symbols?|numbers?|words?|roles?|shirts?|trousers|shoes|socks|pairs?|couples?|teams?|groups?|order|all|none|each|every|both|two|three|breakfast|lunch|dinner|random\w*)\b/i;
const NOT_A_ZH_CHOICE = /最|等|其他|别的|两|三|几|分组|举|餐|全部|都|什么|谁|随|应用/u;
export const ownChoice = (one) => !NOT_A_CHOICE.test(one.replace(/\b(?:forest|west|nest|quest|harvest|priest|guest|chest|test|rest)\b/gi, ''));
export const zhOwnChoice = (one) => !NOT_A_ZH_CHOICE.test(one);
