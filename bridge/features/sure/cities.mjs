// Places and the clock that is kept there. Only places that mean one thing: Georgia, San Jose or
// Washington on its own are left to the model. A line is: zone | shown | in Chinese | names said, by
// commas | names said in Chinese. The place shown is accepted as well, whole ("tokyo japan") or its
// first half. The rules for summer time come with Node.js.
const LINES = `
Europe/London|London, UK|英国伦敦|london england,england,britain,great britain,the uk,uk,united kingdom,scotland,wales,edinburgh,glasgow,liverpool,leeds,cardiff,belfast,oxford|伦敦,英国,爱丁堡
Europe/Dublin|Dublin, Ireland|爱尔兰都柏林|ireland|都柏林,爱尔兰
Europe/Paris|Paris, France|法国巴黎|france,lyon,marseille,bordeaux,toulouse|巴黎,法国,里昂,马赛
Europe/Berlin|Berlin, Germany|德国柏林|germany,munich,frankfurt,hamburg,cologne,stuttgart,dusseldorf,düsseldorf|柏林,德国,慕尼黑,法兰克福,汉堡
Europe/Madrid|Madrid, Spain|西班牙马德里|barcelona,barcelona spain,seville|马德里,巴塞罗那
Europe/Lisbon|Lisbon, Portugal|葡萄牙里斯本|porto|里斯本
Europe/Rome|Rome, Italy|意大利罗马|italy,milan,florence italy,venice italy,turin|罗马,意大利,义大利,米兰,佛罗伦萨,威尼斯
Europe/Amsterdam|Amsterdam, Netherlands|荷兰阿姆斯特丹|the netherlands,netherlands,holland,rotterdam,the hague|阿姆斯特丹,荷兰
Europe/Brussels|Brussels, Belgium|比利时布鲁塞尔|belgium,antwerp|布鲁塞尔,比利时
Europe/Zurich|Zurich, Switzerland|瑞士苏黎世|switzerland,geneva,zürich,bern,basel|苏黎世,瑞士,日内瓦
Europe/Vienna|Vienna, Austria|奥地利维也纳|austria,salzburg|维也纳,奥地利
Europe/Prague|Prague, Czechia|捷克布拉格|czechia,czech republic,the czech republic,prague czech republic|布拉格,捷克
Europe/Budapest|Budapest, Hungary|匈牙利布达佩斯|hungary|布达佩斯,匈牙利
Europe/Warsaw|Warsaw, Poland|波兰华沙|poland,krakow|华沙,波兰
Europe/Copenhagen|Copenhagen, Denmark|丹麦哥本哈根|denmark|哥本哈根,丹麦
Europe/Stockholm|Stockholm, Sweden|瑞典斯德哥尔摩|sweden,gothenburg|斯德哥尔摩,瑞典
Europe/Oslo|Oslo, Norway|挪威奥斯陆|norway,bergen|奥斯陆,挪威
Europe/Helsinki|Helsinki, Finland|芬兰赫尔辛基|finland|赫尔辛基,芬兰
Atlantic/Reykjavik|Reykjavik, Iceland|冰岛雷克雅未克|iceland|雷克雅未克,冰岛
Europe/Athens|Athens, Greece|希腊雅典|greece|雅典,希腊
Europe/Istanbul|Istanbul, Turkey|土耳其伊斯坦布尔|turkey,ankara,türkiye|伊斯坦布尔,土耳其
Europe/Bucharest|Bucharest, Romania|罗马尼亚布加勒斯特|romania|布加勒斯特,罗马尼亚
Europe/Sofia|Sofia, Bulgaria|保加利亚索非亚|bulgaria|索非亚,保加利亚
Europe/Belgrade|Belgrade, Serbia|塞尔维亚贝尔格莱德|serbia|贝尔格莱德,塞尔维亚
Europe/Zagreb|Zagreb, Croatia|克罗地亚萨格勒布|croatia|萨格勒布,克罗地亚
Europe/Kyiv|Kyiv, Ukraine|乌克兰基辅|ukraine,kiev|基辅,乌克兰
Europe/Moscow|Moscow, Russia|俄罗斯莫斯科||莫斯科
Europe/Tallinn|Tallinn, Estonia|爱沙尼亚塔林|estonia|塔林,爱沙尼亚
Europe/Riga|Riga, Latvia|拉脱维亚里加|latvia|里加,拉脱维亚
Europe/Vilnius|Vilnius, Lithuania|立陶宛维尔纽斯|lithuania|维尔纽斯,立陶宛
Asia/Tokyo|Tokyo, Japan|日本东京|japan,osaka,kyoto,yokohama,sapporo|东京,日本,大阪,京都
Asia/Seoul|Seoul, South Korea|韩国首尔|south korea,korea,busan|首尔,韩国,釜山
Asia/Shanghai|Beijing, China|中国北京|china,shanghai,shanghai china,shenzhen,guangzhou,chengdu,wuhan,hangzhou|北京,中国,上海,深圳,广州,成都,武汉,杭州
Asia/Hong_Kong|Hong Kong|香港||香港
Asia/Macau|Macau|澳门|macao|澳门
Asia/Taipei|Taipei, Taiwan|台北|taiwan|台北,台湾,高雄
Asia/Singapore|Singapore|新加坡||新加坡
Asia/Kuala_Lumpur|Kuala Lumpur, Malaysia|马来西亚吉隆坡|malaysia,penang|吉隆坡,马来西亚
Asia/Bangkok|Bangkok, Thailand|泰国曼谷|thailand,phuket,chiang mai|曼谷,泰国,普吉岛,清迈
Asia/Ho_Chi_Minh|Hanoi, Vietnam|越南河内|vietnam,ho chi minh city,saigon,da nang|河内,越南,胡志明市
Asia/Jakarta|Jakarta, Indonesia|印度尼西亚雅加达||雅加达
Asia/Makassar|Bali, Indonesia|印度尼西亚巴厘岛||巴厘岛,峇里岛
Asia/Manila|Manila, Philippines|菲律宾马尼拉|philippines,the philippines,cebu|马尼拉,菲律宾
Asia/Kolkata|New Delhi, India|印度新德里|india,delhi,mumbai,bombay,bangalore,bengaluru,chennai,kolkata,hyderabad india|新德里,德里,印度,孟买,班加罗尔
Asia/Karachi|Karachi, Pakistan|巴基斯坦卡拉奇|pakistan,lahore,islamabad|卡拉奇,巴基斯坦
Asia/Dhaka|Dhaka, Bangladesh|孟加拉国达卡|bangladesh|达卡,孟加拉国
Asia/Colombo|Colombo, Sri Lanka|斯里兰卡科伦坡|sri lanka|科伦坡,斯里兰卡
Asia/Kathmandu|Kathmandu, Nepal|尼泊尔加德满都|nepal|加德满都,尼泊尔
Asia/Dubai|Dubai, UAE|阿联酋迪拜|the uae,uae,united arab emirates,the united arab emirates,abu dhabi,dubai united arab emirates|迪拜,杜拜,阿联酋,阿布扎比
Asia/Qatar|Doha, Qatar|卡塔尔多哈|qatar|多哈,卡塔尔
Asia/Riyadh|Riyadh, Saudi Arabia|沙特利雅得|saudi arabia,jeddah,mecca|利雅得,沙特,沙特阿拉伯
Asia/Kuwait|Kuwait|科威特|kuwait city|科威特
Asia/Tehran|Tehran, Iran|伊朗德黑兰|iran|德黑兰,伊朗
Asia/Baghdad|Baghdad, Iraq|伊拉克巴格达|iraq|巴格达,伊拉克
Asia/Jerusalem|Jerusalem, Israel|以色列耶路撒冷|israel,tel aviv,tel aviv israel|耶路撒冷,以色列,特拉维夫
Asia/Beirut|Beirut, Lebanon|黎巴嫩贝鲁特||贝鲁特,黎巴嫩
Asia/Amman|Amman, Jordan|约旦安曼||安曼,约旦
Asia/Tashkent|Tashkent, Uzbekistan|乌兹别克斯坦塔什干|uzbekistan|塔什干,乌兹别克斯坦
Asia/Yangon|Yangon, Myanmar|缅甸仰光|myanmar,burma|仰光,缅甸
Asia/Phnom_Penh|Phnom Penh, Cambodia|柬埔寨金边|cambodia|金边,柬埔寨
Africa/Cairo|Cairo, Egypt|埃及开罗|egypt|开罗,埃及
Africa/Johannesburg|Johannesburg, South Africa|南非约翰内斯堡|south africa,cape town,durban|约翰内斯堡,南非,开普敦
Africa/Nairobi|Nairobi, Kenya|肯尼亚内罗毕|kenya|内罗毕,肯尼亚
Africa/Lagos|Lagos, Nigeria|尼日利亚拉各斯|nigeria,abuja|拉各斯,尼日利亚
Africa/Accra|Accra, Ghana|加纳阿克拉|ghana|阿克拉,加纳
Africa/Addis_Ababa|Addis Ababa, Ethiopia|埃塞俄比亚亚的斯亚贝巴|ethiopia|亚的斯亚贝巴,埃塞俄比亚
Africa/Casablanca|Casablanca, Morocco|摩洛哥卡萨布兰卡|morocco,marrakesh,marrakech|卡萨布兰卡,摩洛哥
America/New_York|New York, USA|美国纽约|new york city,nyc,new york state,boston,philadelphia,miami,atlanta,washington dc,washington d.c,washington d.c.,detroit,orlando,baltimore,pittsburgh,massachusetts,new jersey,pennsylvania,north carolina,virginia|纽约,波士顿,迈阿密,费城,亚特兰大,华盛顿特区
America/Chicago|Chicago, USA|美国芝加哥|houston,dallas,austin,san antonio,new orleans,minneapolis,milwaukee,st louis,saint louis,nashville,illinois,wisconsin,minnesota,louisiana,oklahoma|芝加哥,休斯顿,达拉斯
America/Denver|Denver, USA|美国丹佛|colorado,salt lake city,utah,albuquerque|丹佛,盐湖城
America/Phoenix|Phoenix, USA|美国凤凰城|arizona,tucson|凤凰城
America/Los_Angeles|Los Angeles, USA|美国洛杉矶|la,l.a.,l.a,san jose california,california,san francisco,san diego,seattle,las vegas,vegas,sacramento,silicon valley|洛杉矶,旧金山,西雅图,加州,加利福尼亚,拉斯维加斯,硅谷
America/Anchorage|Anchorage, Alaska|阿拉斯加安克雷奇||安克雷奇
Pacific/Honolulu|Honolulu, Hawaii|夏威夷檀香山|hawaii|檀香山,火奴鲁鲁,夏威夷
America/Toronto|Toronto, Canada|加拿大多伦多|ottawa,montreal,quebec city,montréal|多伦多,渥太华,蒙特利尔
America/Vancouver|Vancouver, Canada|加拿大温哥华||温哥华
America/Edmonton|Calgary, Canada|加拿大卡尔加里|edmonton,alberta|卡尔加里,埃德蒙顿
America/Winnipeg|Winnipeg, Canada|加拿大温尼伯|manitoba|温尼伯
America/Halifax|Halifax, Canada|加拿大哈利法克斯|nova scotia|哈利法克斯
America/St_Johns|St. John's, Newfoundland|纽芬兰圣约翰斯|newfoundland|纽芬兰
America/Mexico_City|Mexico City, Mexico|墨西哥墨西哥城|guadalajara|墨西哥城
America/Cancun|Cancun, Mexico|墨西哥坎昆|cancún|坎昆
America/Havana|Havana, Cuba|古巴哈瓦那|cuba|哈瓦那,古巴
America/Bogota|Bogota, Colombia|哥伦比亚波哥大|colombia,bogotá,medellin,medellín|波哥大,哥伦比亚
America/Lima|Lima, Peru|秘鲁利马|peru|利马,秘鲁
America/Caracas|Caracas, Venezuela|委内瑞拉加拉加斯|venezuela|加拉加斯,委内瑞拉
America/Argentina/Buenos_Aires|Buenos Aires, Argentina|阿根廷布宜诺斯艾利斯|argentina|布宜诺斯艾利斯,阿根廷
America/Santiago|Santiago, Chile|智利圣地亚哥||智利圣地亚哥
America/Sao_Paulo|Sao Paulo, Brazil|巴西圣保罗|são paulo,sao paolo,rio,rio de janeiro,brasilia|圣保罗,里约热内卢,里约,巴西利亚
America/Montevideo|Montevideo, Uruguay|乌拉圭蒙得维的亚|uruguay|蒙得维的亚,乌拉圭
America/Panama|Panama|巴拿马|panama city panama|巴拿马
America/Costa_Rica|Costa Rica|哥斯达黎加|san jose costa rica|哥斯达黎加
America/Jamaica|Jamaica|牙买加||牙买加
America/Puerto_Rico|Puerto Rico|波多黎各|san juan puerto rico|波多黎各
Australia/Sydney|Sydney, Australia|澳大利亚悉尼|canberra|悉尼,雪梨,堪培拉
Australia/Melbourne|Melbourne, Australia|澳大利亚墨尔本||墨尔本
Australia/Brisbane|Brisbane, Australia|澳大利亚布里斯班|gold coast,the gold coast,queensland|布里斯班,黄金海岸
Australia/Adelaide|Adelaide, Australia|澳大利亚阿德莱德|south australia|阿德莱德
Australia/Perth|Perth, Australia|澳大利亚珀斯|western australia|珀斯
Australia/Darwin|Darwin, Australia|澳大利亚达尔文||达尔文
Australia/Hobart|Hobart, Australia|澳大利亚霍巴特|tasmania|霍巴特
Pacific/Auckland|Auckland, New Zealand|新西兰奥克兰|new zealand,wellington,christchurch,wellington new zealand|奥克兰,新西兰,纽西兰,惠灵顿
Pacific/Fiji|Fiji|斐济||斐济
UTC|UTC|协调世界时|gmt,greenwich mean time,coordinated universal time|格林尼治时间,格林威治时间,世界时,协调世界时
America/New_York|Eastern Time (New York)|美国东部时间|eastern time,eastern standard time,eastern daylight time,est,edt,et,eastern,the east coast|美东,美国东部
America/Chicago|Central Time (Chicago)|美国中部时间|us central time,american central time,central standard time,cdt|美中,美国中部
America/Denver|Mountain Time (Denver)|美国山地时间|mountain time,us mountain time|美国山地
America/Los_Angeles|Pacific Time (Los Angeles)|美国太平洋时间|pacific time,pacific standard time,pacific daylight time,pst,pdt,pt,pacific,the west coast|美西,美国西部,美国太平洋
`;
const LANDS_THEMSELVES = new Set('england|britain|great britain|united kingdom|scotland|wales|the netherlands|netherlands|holland|czech republic|the czech republic|korea|burma|türkiye|united arab emirates|the united arab emirates|newfoundland|the philippines'.split('|'));
// "Boston, Massachusetts" is said as often as "Boston"
const STATES = 'boston massachusetts|philadelphia pennsylvania|pittsburgh pennsylvania|miami florida|orlando florida|atlanta georgia|detroit michigan|baltimore maryland|new york new york|chicago illinois|houston texas|dallas texas|austin texas|san antonio texas|new orleans louisiana|minneapolis minnesota|milwaukee wisconsin|nashville tennessee|denver colorado|salt lake city utah|albuquerque new mexico|phoenix arizona|tucson arizona|los angeles california|san francisco california|san diego california|sacramento california|seattle washington|las vegas nevada'.split('|');
/** Names two places could mean: "santiago" is also in Spain, "perth" in Scotland; those that are kept are shown with their country. */
const EN = new Map(), ZH = new Map();
for (const line of LINES.trim().split('\n')) {
  const [zone, label, zh, said, cn] = line.split('|');
  const place = { zone, en: label, zh }, low = label.toLowerCase();
  for (const name of [low.replace(/,/g, ''), ...(low.includes('(') ? [] : [low.split(',')[0]]), ...said.split(',')].filter(Boolean)) if (!EN.has(name)) EN.set(name, capital(name, place));
  for (const name of [zh, ...cn.split(',')].filter(Boolean)) if (!ZH.has(name)) ZH.set(name, { ...place, zh: zh.endsWith(name) ? zh : name });
}
for (const both of STATES) { const city = [...EN.keys()].find((n) => both.startsWith(`${n} `) && EN.get(n).zone.startsWith('America/') && !['new', 'la'].includes(n)); if (city) EN.set(both, EN.get(city)); }
EN.set('portland oregon', { zone: 'America/Los_Angeles', en: 'Portland, Oregon', zh: '波特兰' });
/** Another place that keeps the clock of the one listed is shown by its own name: Boston, not New York. */
function capital(name, place) {
  const low = place.en.toLowerCase().replace(/,/g, '');
  if (low.startsWith(name) || place.zone === 'UTC' || place.en.includes('(')) return place;
  if (/^(?:the )?(?:uk|uae)$|^(?:l\.?a\.?|nyc|washington d.*|new york.*)$/.test(name)) return { ...place, en: { l: 'Los Angeles, USA', n: 'New York, USA', w: 'Washington, D.C.' }[name.replace(/^the /, '')[0]] ?? name.replace(/^the /, '').toUpperCase() };
  const land = place.en.split(', ')[1] ?? '', short = name.endsWith(` ${land.toLowerCase()}`) ? name.slice(0, -land.length - 1) : name;
  const shown = short.replace(/^the (?=n|p|c)/, '').replace(/(^| )(?!(?:de|of) )\p{L}/gu, (c) => c.toUpperCase());
  return { ...place, en: !land || LANDS_THEMSELVES.has(name) || shown === land ? shown : `${shown}, ${land}` };
}
/** Lands with several clocks: a line for each. */
const LANDS = [
  [/^(?:the )?(?:us|usa|u\.s\.?|united states|states|united states of america|america)$/, /^美国$/, ['New York', 'Chicago', 'Denver', 'Los Angeles'], ['纽约', '芝加哥', '丹佛', '洛杉矶']],
  [/^canada$/, /^加拿大$/, ['Halifax', 'Toronto', 'Winnipeg', 'Calgary', 'Vancouver'], ['哈利法克斯', '多伦多', '温尼伯', '卡尔加里', '温哥华']],
  [/^australia$/, /^(?:澳大利亚|澳洲)$/, ['Sydney', 'Brisbane', 'Adelaide', 'Darwin', 'Perth'], ['悉尼', '布里斯班', '阿德莱德', '达尔文', '珀斯']],
];
/** { zone, en, zh } for a place as it is said, or null. */
export const place = (s, zh = false) => (zh ? ZH.get(s) : EN.get(s.replace(/,/g, '').trim())) ?? null;
/** The places of a land with several clocks: [{ zone, en, zh }], or null. */
export function land(s, zh = false) {
  const hit = LANDS.find(([en, cn]) => (zh ? cn : en).test(s.replace(/,/g, '').trim()));
  return hit ? hit[zh ? 3 : 2].map((name, i) => (zh ? { ...ZH.get(name), zh: name } : { ...EN.get(name.toLowerCase()), en: hit[2][i] })) : null;
}
export const allPlaces = () => [...EN.entries(), ...ZH.entries()];
