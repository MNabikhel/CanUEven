// What a sentence wants of the computer's Home ("Put that on my computer", "Write a reply to Priya:
// yes") and what is said about a draft on the display ("shorter"). By wording alone, no model.
//
// Speech-to-text writes the sentence, so a colon can be a comma, a full stop or missing. What is
// not surely meant for Home stays an ordinary question: a miss costs a second try, a wrong catch
// eats a question. So a reply needs somebody it goes to ("to Priya", not "to a rude email"). An order
// that sounds like sending ("send Priya a message", "tell Tom that ...") is taken too and marked
// send: CanUEven never sends, it writes a draft the wearer reads.
//
// Only the first characters of a sentence are looked at closely: a long text costs no time.
import { simplified } from './said.mjs';

const HEAD = 240;                          // characters in which the request itself has to stand
const LONGEST_CHANGE = 600;                // characters of a change to a draft
const MOST_WORDS = 4;                      // words that say who it is for

// ---- pieces ------------------------------------------------------------------------------
const set = (words) => new Set(words.trim().split(/\s+/));
const any = (words) => words.trim().split(/\s+/).join('|');
const PLEASE = /^(?:(?:hey|hi|um+|uh+|oh|ok|okay|alright|all right|well|so|now|and|then|also|just|please|kindly|quickly|can you|could you|would you|will you|i want you to|i'd like you to|i would like you to|i need you to|help me to|help me|let's)[\s,]+)*/i;
const TAIL = '(?:[\\s,.!]*(?:please|now|for me|for later|too|as well|then|thanks|thank you|ok|okay))*';
const ONLY_TAIL = new RegExp(`^${TAIL}[\\s,.!?]*$`, 'i');
const END = '.!?。！？ \n\t,，';
/** Without the end mark. By hand: a pattern for it is slow on a long row of spaces. */
function endless(s) { let n = s.length; while (n && END.includes(s[n - 1])) n--; return s.slice(0, n); }
const straight = (s) => s.replace(/[’‘]/g, "'");                           // one for one, so that places stay the same
const QUOTES = { '"': '"', '“': '”', '„': '“', '「': '」', '『': '』', "'": "'", '‘': '’' };
/** The words themselves: without the colon before them and the quotes around all of them. */
function words(s) {
  const t = String(s).replace(/^[\s,.:;：，。；、–—-]+/u, '').trim(), last = QUOTES[t[0]];
  return last && t.length > 2 && t.at(-1) === last && !t.slice(1, -1).includes(last) ? t.slice(1, -1).trim() : t;
}

// ---- who it is for: English ----------------------------------------------------------------
// What one writes a reply to that is not a person: such a sentence asks how to answer it.
const THINGS = set(`email emails e-mail mail message messages letter letters text texts note notes review reviews comment comments complaint complaints question questions post posts tweet tweets
  request requests offer offers invitation invitations invite proposal feedback criticism article essay argument claim statement prompt problem poem story song book chapter paper report speech
  quote ad advert advertisement application survey quiz test exam homework assignment task exercise code function bug error issue ticket thread discussion debate situation crisis change war
  computer laptop phone website blog page site presentation podcast video movie film play painting picture photo sentence paragraph passage scenario case insult joke compliment rumour rumor threat rejection refusal
  apology condolence greeting thanks news event events weather noise database server file folder console screen printer log terminal api list calendar inbox answer reply response everything anything
  something nothing it this that these those me us you i myself yourself itself self yes no what who which whom whoever whomever how why when where someone somebody anyone anybody nobody one none`);
// "an email to complain", "a note to remember the milk"
const DOING = set(`remember remind buy get pick call do go make take bring keep put see check find fix clean wash cook pay book order plan prepare start stop open close turn use learn study read write say tell ask
  complain apologize apologise request inquire enquire decline accept refuse confirm cancel thank congratulate invite inform explain describe express announce resign quit introduce persuade convince
  encourage inspire motivate impress welcome wish follow reschedule schedule negotiate propose suggest recommend reject break end celebrate cheer comfort support sell promote raise reply respond answer`);
const NOUNISH = /(?:.{3}ism|.{3}tion|.{3}sion|.{3}ment|.{3}ness|.{3}ity|.{4}ing|.{4}ance|.{4}ence)s?$/;     // "inflation", "criticism", not a name that was heard without its capital
const PEOPLE = set(`team group family class everyone landlord landlady boss manager supervisor director chef ceo doctor dentist nurse therapist teacher tutor professor principal school college university office
  neighbour neighbor neighbours neighbors tenant tenants plumber electrician builder builders carpenter painter gardener cleaner babysitter nanny driver mechanic lawyer solicitor accountant agent agency
  bank insurance council hotel restaurant airline company shop store garage gym club library clinic hospital vet pharmacy recruiter client clients customer customers supplier suppliers colleague
  colleagues coworker coworkers staff employee employees students student parents parent kids children guests guest members committee board organizer organiser organisers organizers host coach
  trainer captain players band choir guys girls boys friends friend couple bride groom owner seller buyer secretary receptionist assistant caretaker janitor concierge editor publisher reporter
  priest pastor rabbi imam mayor police embassy ministry department support helpdesk hr reception studio crew partners partner investors investor designer developer developers engineers engineer
  architect contractor contractors photographer caterer florist baker hairdresser barber postman courier volunteers participants others rest mother father sister brother son daughter wife husband girlfriend boyfriend fiance aunt cousin niece nephew ex`);
const FAMILY = set(`mum mom mama mummy mommy dad daddy papa grandma grandpa granny nana gran auntie uncle him her them everyone everybody hr santa`);
const TITLES = /^(?:dr|mr|mrs|ms|mx|prof|st|sr|jr|rev|\p{Lu})\.$/iu;
const CAPITAL = /^[\p{Lu}\p{Lo}][\p{L}\p{M}'.-]*$/u;
const LANGUAGE = 'spanish|french|german|italian|portuguese|japanese|korean|russian|arabic|hindi|dutch|polish|turkish|greek|latin|swedish|danish|norwegian|finnish|czech|hungarian|romanian|ukrainian|hebrew|thai|vietnamese|indonesian|malay|cantonese|urdu|bengali|persian|farsi|welsh|irish|klingon';
const ZH_EN = '(?:simplified |traditional )?(chinese|mandarin|english)';
const inOf = (word) => (/^eng/i.test(word) ? 'en' : 'zh');

/** Who it is for, as it was said, or '' when that is no person. how.sure: what it should say was told as well;
 *  how.colon: after a colon; how.strict: a word without its capital is not taken for a name. */
function person(said, how = {}) {
  const name = said.replace(/[,;:]+$/, '').trim(), list = straight(name).split(/\s+/), low = list.map((w) => w.toLowerCase().replace(/[.,]+$/, ''));
  if (!name || list.length > MOST_WORDS + (/^(?:my|our|the)$/i.test(list[0]) && how.colon ? 1 : 0)) return '';
  const whose = straight(name).match(/^(.+?)'s (?:last |latest |new |first |second )?(?:e-?mail|message|text|text message|note|letter|invitation|question|request|reply|offer)$/i);
  if (whose) return person(name.slice(0, whose[1].length), { ...how, strict: true });       // "to Priya's message" is to Priya
  const and = straight(name).match(/^(.+?)(?:,| and| &) (.+)$/i);
  if (and) return person(and[1], how) && person(and[2].replace(/^and /i, ''), how) ? name : '';
  const [first] = low, last = low.at(-1);
  if (low.some((w, i) => THINGS.has(w) && !(i && w === 'one'))) return '';
  if (/^(?:a|an|any|some|every|each|all|many|most|two|three|another|such|someone|in|on|at|with|for|from|by|as|of|if|and|or|to|not|about|using|like)$/.test(first)) return first === 'all' && low.length === 1 && how.sure ? name : '';
  if (low.length === 1 && FAMILY.has(first)) return name;
  if (/^every(?:one|body)$/.test(first)) return how.sure ? name : '';
  if (/^(?:my|our|his|her|their|the)$/.test(first)) {
    if (low.length < 2 || NOUNISH.test(last) || low.some((w) => /^(?:and|or|if|that|who|when|because|but|is|are|was|to|about|for|with|i|we|he|she|they|you)$/.test(w))) return '';
    const known = low.slice(1).some((w) => PEOPLE.has(w) || FAMILY.has(w)) || (first !== 'the' && list.slice(1).some((w) => CAPITAL.test(w)));
    return known || (first === 'the' ? how.colon : first !== 'the' && !DOING.has(low[1])) ? name : '';
  }
  if (low.length === 2 && /'s$/.test(low[0]) && CAPITAL.test(list[0]) && PEOPLE.has(last)) return name;             // "Sam's mother"
  if (CAPITAL.test(list[0]) || TITLES.test(list[0])) {
    if (list.every((w) => CAPITAL.test(w) || TITLES.test(w) || /^(?:de|da|di|van|von|der|den|la|le|bin|al|el|\d+)$/.test(w))) return name;
    const at = low.findIndex((w) => /^(?:from|at|in|of|next)$/.test(w));                  // "Tom from work: ...", "Mrs Chen from accounting: ..."
    return how.colon && at > 0 && list.slice(0, at).every((w) => CAPITAL.test(w)) && !new RegExp(`\\b(?:${LANGUAGE})$`, 'i').test(name) ? name : '';
  }
  if (how.strict || !/^[\p{L}'.-]+$/u.test(list[0]) || DOING.has(first) || NOUNISH.test(first)) return '';
  if (low.length === 1) return how.sure || !PEOPLE.has(first) ? name : '';                 // "priya", as it is typed
  return how.colon && low.length === 2 && !low.some((w) => DOING.has(w) || NOUNISH.test(w)) ? name : '';
}

// ---- what it should say: English -----------------------------------------------------------
const TONE = { friendly: any('friendly warm nice kind sweet cheerful casual informal relaxed'), formal: any('formal polite professional respectful business official'), short: any('short quick brief little small tiny concise one-line one-sentence') };
const HIM = '(?:him|her|them|everyone|everybody)';
const ASKING = any('ask thank invite remind congratulate apologize apologise confirm cancel decline accept explain wish suggest propose request inform');
const DOES = any('asking thanking inviting reminding congratulating apologizing apologising confirming cancelling canceling declining accepting explaining wishing suggesting proposing requesting asks thanks invites reminds congratulates apologizes apologises confirms cancels declines accepts explains wishes suggests');
const TELLS = new RegExp(`^(?:(?:and |that |which |to |just |please )*(?:says?|saying|states?|stating|reads|reading|(?:tells?|telling) ${HIM}|(?:lets?|letting) ${HIM} know|with the words|it should say|the message is)|that(?! (?:is|are|was|sounds?|makes?|will|would|can|could|should|isn't|doesn't|won't|has|starts?|ends?|rhymes?|fits?|gets?|shows?)\\b))(?=$|[\\s,:])[\\s,:]*(?:that\\s+(?=\\S))?`, 'i');
const ASKS = new RegExp(`^(?:and |that |which |to |please )*((?:${ASKING}|${DOES})\\b.*)$`, 'is');
const ABOUT = /^(?:about|regarding|concerning|for)\s+\S/i;
// How a message begins when nothing stands between the name and what it should say
const STARTS = /^(?:(?:yes|yeah|yep|no|nope|sorry|thanks|thank you|hi|hello|happy|congratulations|congrats|good (?:morning|luck|night|evening)|ok|okay|sure|I|I'm|I'll|I've|I'd)(?![\w'])|(?:i|i'm|i'll|i've|i'd|we|we're|we'll|we've|he|he's|she|she's|they|they're|it's|it|there|there's|please|can|could|will|would|are|do|did|let's|maybe|not|tomorrow|tonight|today|see you|what time|when)(?![\w']))/;
const AND_THEN = /^and (?:then )?(?:put|send|show|read|leave|save) (?:it|that|this|me)\b[^.:]{0,40}$/i;

/** What stands after the person, or after "a reply": { say, tone, in }, or null when it is none of that. mark: the mark between them. */
function content(rest, mark, { free = true } = {}) {
  const got = { say: '', tone: '', in: '' };
  let s = rest.trim(), at = mark;
  for (let n = 0; n < 5; n++) {
    const head = straight(s.slice(0, HEAD)), opened = head.match(/^[\s,.:;–—-]+/);
    if (opened) { at = /:/.test(opened[0]) ? ':' : at || ','; s = s.slice(opened[0].length); continue; }
    if (at === ':') return { ...got, say: /^please[.!]*$/i.test(s) ? '' : words(s) };     // after a colon every word is theirs, also "thanks"
    if (s.length < HEAD && ONLY_TAIL.test(head)) return got;
    let m = head.match(new RegExp(`^(?:please )?in ${ZH_EN}\\b`, 'i'));
    if (m) { got.in = inOf(m[1]); s = s.slice(m[0].length); at = ''; continue; }
    m = head.match(new RegExp(`^(?:and |but )?(?:(?:make|keep) it|in an?|in a very)(?: (?:very|really|nice and|a bit|more))? (?:(${TONE.friendly})|(${TONE.formal})|(${TONE.short}))(?: (?:tone|way|voice|style))?(?=$|[\\s,.:;])`, 'i'));
    if (m) { got.tone = m[1] ? 'friendly' : m[2] ? 'formal' : 'short'; s = s.slice(m[0].length); at = ''; continue; }
    if (new RegExp(`^(?:please )?in (?:${LANGUAGE})\\b`, 'i').test(head)) return null;       // the draft is written in English or Chinese
    if (AND_THEN.test(head) && s.length < HEAD) return got;                 // it is shown first, whatever comes after
    m = head.match(TELLS);
    if (m) return { ...got, say: words(s.slice(m[0].length)) };
    m = s.match(ASKS);
    if (m) return { ...got, say: m[1].trim() };
    if (ABOUT.test(head)) return free ? { ...got, say: s.length < HEAD ? s.replace(/,? and (?:then )?(?:put|send|show) (?:it|that)(?: (?:to|on) [\w ]{1,20})?[.!?]*$/i, '') : s, about: true } : null;
    if (at) return /^(?:who|whom|whose|which|where|then|and|make it|keep it|in|like|as|using|with|without|but)\b/i.test(head) ? null : { ...got, say: words(s) };
    return free && STARTS.test(head) ? { ...got, say: words(s) } : null;
  }
  return null;
}
/** "Priya: yes", "my landlord about the boiler", "Dr. Smith saying I am late": { to, say, tone, in }, or null. */
function toWhom(rest, { strict = false, open = true } = {}) {
  const head = rest.slice(0, HEAD), found = [...head.matchAll(/\S+/g)].slice(0, MOST_WORDS + 2);
  const colon = head.slice(0, 60).indexOf(':');
  if (colon > 0 && /^[^.;:]*,[^.;:]*$/.test(head.slice(0, colon)) && !/, *(?:please|in|and say|saying)\b/i.test(head.slice(0, colon))) {          // "Tom, Priya and Ann: hi"
    const to = person(head.slice(0, colon), { sure: true, strict: true });
    if (to) return { to, tone: '', in: '', say: words(rest.slice(colon + 1)) };
  }
  for (let n = 1; n <= found.length; n++) {
    const word = found[n - 1][0], end = found[n - 1].index + word.length, next = found[n]?.[0] ?? '', dash = /^[–—-]+$/.test(next);
    const mark = (TITLES.test(word) && next && !dash) ? '' : word.match(/[,.:;!?]$/)?.[0] ?? (dash ? ',' : /^:/.test(next) ? ':' : '');
    const name = head.slice(0, end).replace(TITLES.test(word) && next ? /$/ : /[,.:;!?]+$/, ''), after = rest.slice(end), over = !after.trim();
    const small = /^\p{Ll}/u.test(name) && !/^(?:my|our|his|their|the|her)\s/i.test(name) && !FAMILY.has(name.toLowerCase());
    if (!over && !mark) {                                                    // is this where the name ends?
      const s = straight(after.trim().slice(0, HEAD));
      if (!(TELLS.test(s) || ASKS.test(s) || ABOUT.test(s) || AND_THEN.test(s) || new RegExp(`^(?:please )?in (?:a |an )?(?:${ZH_EN}|${LANGUAGE}|${TONE.friendly}|${TONE.formal}|${TONE.short})\\b`, 'i').test(s) || STARTS.test(s) || ONLY_TAIL.test(s))) continue;
      if (small && (ABOUT.test(s) || ASKS.test(s) || STARTS.test(s) && !/^(?:yes|no|sorry|thanks|i'm|i)\b/i.test(s))) return null;       // "an email to complain about the noise"
    }
    const got = over ? { say: '', tone: '', in: '' } : content(after, mark);
    const to = got && person(name, { sure: Boolean(got.say), colon: mark === ':', strict });
    return to && (got.say || open) ? { ...got, to: to.trim() } : null;
  }
  return null;
}

// ---- "Write a reply to Priya: yes" ------------------------------------------------------------
const FORM = '(?:e-?mail|text|reply) (?:reply|response|answer|message|e-?mail)|reply|response|answer|message|msg|text|sms|e-?mail|note';
const formOf = (said) => (/mail/i.test(said) ? 'email' : /text|sms/i.test(said) ? 'text' : /reply|response|answer/i.test(said) ? 'reply' : /note/i.test(said) ? 'note' : 'message');
const KIND = 'thank[ -]you|thanks|birthday|apology|farewell|goodbye|get[ -]well(?:[ -]soon)?|congratulations';
const LIKE = `(?:(?:(?:really|very|nice and) )?(?:${TONE.friendly}|${TONE.formal}|${TONE.short}|simple|good|new|chinese|mandarin|english|whatsapp|wechat|${KIND})(?:,? and|,)? )`;
const WRITE = new RegExp(`^(?:write|draft|compose)(?: up)? (?:(?:me|us) )?(?:an?|my|the|another|one) (${LIKE}{0,5})(${FORM})(?![\\w'-])`, 'i');
const WRITE_HIM = new RegExp(`^(?:write|draft) (?!(?:me|us|down|up)\\b)((?:\\S+ ){1,3}?)(?:an?|another) (${LIKE}{0,5})(${FORM})(?![\\w'-])`, 'i');
function shape(like, form) {
  const has = (list) => new RegExp(`\\b(?:${list})\\b`, 'i').test(like), language = like.match(/\b(chinese|mandarin|english)\b/i)?.[1];
  // how it sounds goes before how long it is: what the model writes is short anyway
  return { form: formOf(form), tone: has(TONE.friendly) ? 'friendly' : has(TONE.formal) ? 'formal' : has(TONE.short) ? 'short' : '', in: language ? inOf(language) : '', kind: like.match(new RegExp(KIND, 'i'))?.[0] ?? '' };
}
function written(is, got) {
  if (!got) return null;
  let { say, tone, in: language } = got;
  if (!language) {                                                         // "..., in Chinese" at the end
    const m = say.slice(-40).match(new RegExp(`[,.;] *(?:and )?in ${ZH_EN}(?:,? please)?[.!?]*$`, 'i'));
    if (m) { language = inOf(m[1]); say = say.slice(0, say.length - m[0].length); }
  }
  if (is.kind && (!say || got.about)) say = `${is.kind.replace(/^thank-you$/i, 'thank you')} ${say}`.trim();    // "a thank-you note to Priya for the flowers"
  return { do: 'write', form: is.form, to: got.to ?? '', say, tone: tone || is.tone, in: language || is.in };
}
function enWrite(s) {
  const head = straight(s.slice(0, HEAD));
  let m = head.match(WRITE);
  if (m) {
    const is = shape(m[1], m[2]), said = m[2].toLowerCase();
    let rest = s.slice(m[0].length);
    const language = rest.match(new RegExp(`^ in ${ZH_EN}(?= (?:to|for|saying)\\b)`, 'i'));
    if (language) { is.in = inOf(language[1]); rest = rest.slice(language[0].length); }
    const to = rest.match(/^ (?:back )?(to|for) (?!(?:say|tell|let) )/i);
    if (to) return to[1].toLowerCase() === 'for' && is.form === 'text' ? null : written(is, toWhom(rest.slice(to[0].length), { strict: to[1].toLowerCase() === 'for' || (is.form === 'note' && !/[:]|\bsaying\b/i.test(rest.slice(0, 60))) || said === 'response' || said === 'answer' }));
    if (is.form === 'note' || said === 'answer') return null;                // "write a note that ..." is something to keep
    const telling = rest.match(/^ (?:telling|to tell) (?!(?:him|her|them)\b)/i);
    if (telling) return written(is, toWhom(rest.slice(telling[0].length), { strict: true, open: false }));
    const got = content(rest, '', { free: false }), told = TELLS.test(straight(rest.trim().slice(0, HEAD)));
    if (!got || (/^[\s]*[,.;]/.test(rest) && got.say)) return null;
    return told || (got.say ? said !== 'response' && said !== 'text' && /^\s*:/.test(rest) : is.form !== 'text') ? written(is, got) : null;
  }
  m = head.match(WRITE_HIM);
  if (m) {
    const to = person(s.slice(m[0].indexOf(m[1]), m[0].indexOf(m[1]) + m[1].length), { strict: true }), got = to && content(s.slice(m[0].length), '');
    return got && !/^\s*for\b/i.test(s.slice(m[0].length)) ? written(shape(m[2], m[3]), { ...got, to }) : null;
  }
  m = head.match(/^write (?:back )?(to) /i);
  if (m) return written({ form: /back/i.test(m[0]) ? 'reply' : 'message', tone: '', in: '' }, toWhom(s.slice(m[0].length), { strict: true, open: /back/i.test(m[0]) }));
  m = head.match(/^write (\S+|my \S+) back(?= |[,:]|$)/i);
  if (m) { const to = person(s.slice(6, 6 + m[1].length), { strict: true }), got = to && content(s.slice(m[0].length), ''); return got ? written({ form: 'reply', tone: '', in: '' }, { ...got, to }) : null; }
  m = head.match(new RegExp(`^(?:reply|respond|answer)(?: in ${ZH_EN})? to `, 'i'));
  if (m) return written({ form: 'reply', tone: '', in: m[1] ? inOf(m[1]) : '' }, toWhom(s.slice(m[0].length), { strict: /^(?:respond|answer)/i.test(m[0]) }));
  m = head.match(/^answer (?=(?:[^\s:,]+ ){0,3}[^\s:,]+[:,])/i);              // "Answer Priya: yes", never "answer briefly: why ..."
  const got = m && written({ form: 'reply', tone: '', in: '' }, toWhom(s.slice(m[0].length), { strict: true, open: false }));
  return got && !ASKS_THEM.test(`${got.say.slice(-HEAD).replace(/[.!?]+$/, '')}?`) ? got : null;        // "answer my friend's riddle: what is ..." asks something
}

// ---- "Send Priya a message", "Text Tom that ...", "Tell Priya ..." ------------------------------
// Only a message, a text, an email or a reply: money, a file or an invitation is something else.
const SENT = 'text message|reply|message|msg|text|sms|e-?mail';
const SENT_TO = new RegExp(`^send (?:an?|another) (${LIKE}{0,5})(${SENT}) (?:back )?to (?!(?:say|tell|let) )`, 'i');
const SENT_HIM = new RegExp(`^send (?!(?:me|us)\\b)((?:\\S+ ){1,4}?)(?:an?|another) (${LIKE}{0,5})(${SENT})(?![\\w'-])`, 'i');
const VERB = /^(text|e-?mail|message|tell) (?!(?:me|us|it|this|that)\b)/i;
// "on Slack" after the name is where it would go, not who it is for
const VIA = /\s(?:in|on|via|through|over|using) (?:(?:my|the|our) )?(?:(?:microsoft|google) )?(?:slack|teams|gmail|outlook|whatsapp|wechat|telegram|signal|discord|messenger|imessage|instagram|linkedin|facebook)(?=\s*(?:[,.:;!?]|$)|\s+(?:a|an|saying|that|about|to|telling|asking|and|i|i'm|i'll)\b)/i;
const HELPERS = /^(?:siri|alexa|google|claude|jarvis|cortana|copilot|chat ?gpt|gemini|bixby|can ?u ?even)\b/i;
// "Text Size", "Email Address": with a capital they look like a name
const NO_NAME = /^(?:address|file|box|editor|size|mode|format|signature|client|app|account|marketing|template|history|chain|board|center|centre|bubble|alignment|received|sent|etiquette|security)s?\b/i;
const A_TIME = /^(?:tomorrow|tonight|today|when|later)(?: (?:morning|afternoon|evening|night))?[.!?]*$/i;
/** After "text", "email", "message" or "tell" the name has to be surely a person. */
function somebody(to) {
  if (HELPERS.test(to) || NO_NAME.test(to)) return false;
  const [first, ...rest] = straight(to).toLowerCase().replace(/[.,]/g, '').split(/\s+/);
  return !/^(?:my|our|his|her|their|the)$/.test(first) || !rest.length || rest.some((w) => PEOPLE.has(w.replace(/'s$/, '')) || FAMILY.has(w));
}
function enSend(text) {
  const via = text.slice(0, HEAD).match(VIA), colon = text.indexOf(':');
  const s = via && (colon < 0 || via.index < colon) ? text.slice(0, via.index) + text.slice(via.index + via[0].length) : text;
  const head = straight(s.slice(0, HEAD));
  const marked = (is, got) => { const asked = got && !HELPERS.test(got.to) ? written(is, got) : null; return asked && { ...asked, send: true }; };
  let m = head.match(SENT_TO);
  if (m) return marked(shape(m[1], m[2]), toWhom(s.slice(m[0].length)));
  m = head.match(SENT_HIM);
  if (m) {
    const at = m[0].indexOf(m[1]), to = person(s.slice(at, at + m[1].length).trim()), got = to && content(s.slice(m[0].length), '');
    return got ? marked(shape(m[2], m[3]), { ...got, to }) : null;
  }
  m = head.match(VERB);
  if (!m) return null;
  const verb = m[1].toLowerCase(), tell = verb === 'tell', rest = s.slice(m[0].length);
  // "tell Priya about the boiler" may ask the AI; "tell him that joke again" does
  if (tell && /\bthat (?:joke|story|one|thing|again|song|poem|part|other|same)\b/i.test(head)) return null;
  const got = toWhom(rest, { strict: true, open: !tell });
  if (!got || !somebody(got.to) || A_TIME.test(got.say) || (tell && got.about) || (!got.say && NOUNISH.test(got.to))) return null;
  return marked({ form: tell ? 'message' : formOf(verb), tone: '', in: '', kind: '' }, got);
}

// ---- "Put that on my computer" ----------------------------------------------------------------
const COMPUTER = "(?:on|onto|on to|to|over to|in) (?:(?:my|the|this|our) )?(?:(?:home|work|own|other) )?(?:computer|pc|laptop|desktop|macbook|mac)(?: screen)?(?![\\w'])";
const MOVE = 'put|send|copy|move|place|save|leave|transfer|get|bring|stick|pop', LAST = '(?:last|previous|latest) ';
const THAT = `(?:it|this|that|these|those|(?:the|your|that|this) (?:${LAST})?(?:answer|reply|response|draft|one)|(?:this|that) (?:message|text|email|note|list)|what you (?:just )?(?:said|wrote|told me))`;
const PUT_THAT = new RegExp(`^(?:(?:${MOVE}) ${THAT}|i(?: want|'d like| would like) ${THAT})(?: over| down| back)? ${COMPUTER}`, 'i');
const PUT_WHAT = new RegExp(`^(?:${MOVE}) ${COMPUTER} ${THAT}${TAIL}$`, 'i');
const PUT_OWN = new RegExp(`^(put|write|leave|save|place|send|copy|note|type|stick|pop)( (?:this|that|the following|these words|(?:a|this) (?:note|message|text|line|reminder)))? ${COMPUTER}`, 'i');
// "put on my computer glasses", "put on my laptop some music": not words for the computer
const NOT_WORDS = /^(?:glasses|screen|case|bag|backpack|sleeve|speakers?|monitor|wallpaper|background|desk|keyboard|headset|headphones|charger|gloves|hat|games?|science|chair|some|music|songs?|a (?:song|movie|film|video|game|playlist|podcast)|the (?:music|news|radio|tv|movie|film|song|video)|how|what|which|where|who|is|are|does|do|can|could|will|would|should|and|or|if|when|while|using|with|without|for|from|in|so|because|instead|via|by|to)\b/i;
const PLAYS = /\b(?:music|songs?|playlist|movie|film|podcast|radio|wallpaper|software|apps?|programs?|drivers?|protector|stickers?|linux|windows)\b/i;
// With no mark after "my computer", only what begins like something to note down is taken:
// "write on my computer keeps freezing", "put on my laptop jazz" are about the computer
const NOTED = /^(?:(?:call|phone|ring|buy|get|pick up|email|e-mail|text|message|send|remember|remind|book|pay|order|check|finish|fix|clean|cancel|ask|tell|meet|bring|take|return|renew|water|feed|collect|reply)(?!\s+(?:of|on|off)\b)|i|i'm|i'll|i've|we|we're|we'll)(?![\w'-])/i;
const THAT_SAYS = /^that\s+(?:the|my|our|his|her|i|i'm|i'll|we|he|she|they|there)(?![\w-])/i;
function enPut(s) {
  const head = straight(s.slice(0, HEAD)), whole = s.length <= HEAD;
  let m = head.match(PUT_THAT);
  if (m && whole && (ONLY_TAIL.test(head.slice(m[0].length)) || /^,? *so (?:that )?i can (?:copy|use|read|find|see|paste) (?:it|that|this)(?: there| later)?[.!?]*$/i.test(head.slice(m[0].length)))) return { do: 'that' };
  if (whole && PUT_WHAT.test(endless(head))) return { do: 'that' };
  m = head.match(PUT_OWN);
  if (!m) return null;
  const verb = m[1].toLowerCase(), object = m[2]?.trim().toLowerCase() ?? '', after = s.slice(m[0].length), mark = after.match(/^\s*([:：,，.。;；–—]|- )/u)?.[1] ?? '';
  const says = after.slice(0, 40).match(/^ (?:that says|saying|which says)\b[\s,:]*/i);
  if (says && object && !/^(?:this|that)$/.test(object)) return { do: 'own', text: words(after.slice(says[0].length)) };
  const text = words(after);
  if (/[:：]/u.test(mark)) return { do: 'own', text };
  if (!text || ONLY_TAIL.test(text.slice(0, HEAD))) return verb === 'put' && !object ? { do: 'own', text: '' } : null;
  if (mark) return /[?？]\s*$/u.test(text.slice(-5)) || /^(?:and|then|so|because|but|or|if|when|it|it's|will|would|does|is|can)\b/i.test(text) ? null : { do: 'own', text };
  const said = text.replace(/^that\s+(?=\S)/i, '');
  if (object || !/^(?:put|write)$/.test(verb) || !/^\s/.test(after) || NOT_WORDS.test(text) || PLAYS.test(text.slice(0, 60)) || /[?？]\s*$/u.test(text.slice(-5))) return null;
  if (!NOTED.test(said) && !THAT_SAYS.test(text)) return null;
  return said.slice(0, HEAD).split(/\s+/).length >= 3 ? { do: 'own', text: said } : null;
}

// ---- Chinese -------------------------------------------------------------------------------
// Read in Simplified characters, one for one, so that the person's own words are cut out as they were said.
const MORE = new Map('寫写 覆复 復复 郵邮 訊讯 說说 電电 腦脑 剛刚 發发 傳传 請请 幫帮 煩烦 條条 張张 則则 簡简 單单 親亲 熱热 禮礼 貌貌 氣气 謝谢 歉歉 復复 該该 問问 訴诉 師师 媽妈 爸爸 東东 們们 對对 於于 關关 內内 這这 裡里 貝贝 斷断 刪删 換换 為为 補补 嗎吗 誰谁 話话 絡络 據据 應应 時时 鐘钟 錄录 筆笔 長长 縮缩 譯译 語语 遞递 過过 還还 沒没 會会 麼么 個个 給给 點点 後后 個个 總总 經经 樣样 歡欢 適适'.split(' ').map((p) => [p[0], p[1]]));
const plain = (s) => simplified([...s].map((ch) => MORE.get(ch) ?? ch).join(''));
const ZH_PLEASE = /^(?:嗯+|那么?|好的?(?=[，,])|请你?|麻烦你?|(?:你)?(?:能不能|可不可以|可以|能)|你?帮我个?忙?|帮忙|我想(?:要你|让你)|我要你|给我(?=写)|替我|现在|我(?:想|要)(?=回复|写|给.{1,10}写)|[，, ])+/u;
const ZH_TAIL = /^[\s，,。.！!]*(?:吧|吗|好吗|好不好|可以吗|行吗|谢谢你?|一下|啊|呀|[\s，,。.！!？?])*$/u;
const ZH_ASKS = /什么|怎么|怎样|如何|为何|哪|谁|多少|几[点个天]|是不是|能不能|会不会|有没有|要不要|[吗呢？?]/u;
const ZH_LANGUAGE = '(中文|汉语|普通话|国语|华语|英文|英语)', zhIn = (w) => (w ? (w[0] === '英' ? 'en' : 'zh') : '');
const ZH_TONES = { friendly: '友好|亲切|热情|温暖|轻松', formal: '正式|礼貌|客气|专业', short: '简短|短|简单|简洁|小' };
const ZH_LIKE = `((?:(?:很|比较|稍微)?(?:${Object.values(ZH_TONES).join('|')}|感谢|道歉|祝福|生日)的?|的)*)`;
const ZH_FORM = '(回复|答复|回信|电子邮件|邮件|电邮|email|短信|简讯|消息|信息|讯息|微信|便条|便签|字条|留言)';
const zhForm = (w) => (/邮|email/i.test(w) ? 'email' : /短信|简讯/.test(w) ? 'text' : /复|回信/.test(w) ? 'reply' : /便|字条/.test(w) ? 'note' : 'message');
const ZH_ONE = '(?:一?[个封条份张则段]|一下)?';
const ZH_TELLS = /^(?:就|并|来|让他知道|内容)?(?:说(?!明|法|服|话)(?:是|一下)?|告诉(?:他们?|她们?|对方|大家)|写(?:着|上)?(?=[：:，,])|内容是|是)[\s：:，,]*/u;
const ZH_KEEP = /^(?:关于|问(?=他|她|一下|对方|大家|问)|感谢|谢谢|祝|邀请|提醒(?=他|她)|通知(?=他|她)|请(?=他|她))/u;
const ZH_STARTS = /^(?:可以|好的|好啊|不行|不用|不能|没问题|没关系|对不起|抱歉|不好意思|恭喜|生日快乐|我(?!的|们的)|今天|明天|今晚|明晚|周[一二三四五六日末])/u;
const ZH_THINGS = /邮件|消息|信息|短信|投诉|评论|差评|好评|问题|帖子|留言|文章|请求|微博|朋友圈|题|作文|报告|论文|设置|系统|原状|正常|出厂|体力|视力|信$|书$|诗|代码|自己|技巧|方法|模板|格式|时间|速度|用|怎|谁|什么|哪|如何/u;
const ZH_PERSON = /^(?:(?:我|我们|咱)的?|他的?|她的?)?(?:小|老|阿)[\p{Script=Han}]{1,2}$|(?:老师|经理|医生|律师|先生|女士|小姐|太太|阿姨|叔叔|老板|房东|房客|邻居|同事|同学|朋友|客户|客人|团队|大家|家人|主任|教授|校长|师傅|教练|助理|秘书|客服|物业|公司|学校|银行|总|姐|哥|妹|弟|妈|爸|爷|奶|公|婆|姨|叔|舅|姑|嫂|老公|老婆|妻子|丈夫|女儿|儿子|孩子|家长|他|她|他们|她们)$|^[王李张刘陈杨黄赵吴周徐孙马朱胡郭何高林罗郑梁谢宋唐许韩冯邓曹彭曾萧田董袁潘于蒋蔡余杜叶程苏魏吕丁任沈姚卢姜崔钟谭陆汪范金石廖贾夏韦付方白邹孟熊秦邱江尹薛闫段雷侯龙史陶黎贺顾毛郝龚邵万钱严覃武戴莫孔向汤]\p{Script=Han}{1,2}$|^[A-Z][\p{L}.' -]*$/u;
const SPLIT = '[\\s：:，,。；;、—–-]';

/** Who a Chinese message is for: the place where the name ends in s, or 0. sure: what it should say was told as well. */
function zhPerson(name, sure) {
  const t = name.trim(), whose = t.match(/^(.+?)的(?:邮件|消息|信息|短信|微信|留言)$/u);
  if (whose) return zhPerson(whose[1], sure);
  if (!t || [...t].length > (/^[A-Za-z]/.test(t) ? 30 : 10) || /^(?:我|你|您|它|自己|这|那|一[个封条位]|某|每|所有|别人|率|性|力|键|给)$|^(?:这|那|一[个封条位]|某|每|所有|别人|你|您)/u.test(t) || ZH_THINGS.test(t)) return '';
  if (/的/u.test(t.replace(/^(?:我|我们|咱们|他|她|他们)的/u, ''))) return '';
  const each = t.split(/和|跟|与|、/u);
  return each.every((one) => ZH_PERSON.test(one)) || (sure && [...t].length <= 6 && !/[是在有会要能了不吗]/u.test(t)) ? t : '';
}
/** What stands after the person: as content() above, in Chinese. s is what is read, said the same as it was said. */
function zhContent(s, said) {
  const got = { say: '', in: '' };
  let from = 0, mark = '';
  for (let n = 0; n < 5; n++) {
    const now = s.slice(from, from + HEAD), opened = now.match(new RegExp(`^${SPLIT}+`, 'u'));
    if (opened) { mark = /[：:]/u.test(opened[0]) ? ':' : opened[0].trim() ? ',' : mark || ' '; from += opened[0].length; continue; }
    if (mark === ':') return { ...got, say: words(said.slice(from)) };
    if (s.length - from < HEAD && ZH_TAIL.test(now)) return got;
    const language = now.match(new RegExp(`^(?:要)?用${ZH_LANGUAGE}(?:写|说|回复)?`, 'u'));
    if (language) { got.in = zhIn(language[1]); from += language[0].length; mark = ''; continue; }
    const tells = now.match(ZH_TELLS);
    if (tells && !/^是(?:不是|什么|否)/u.test(now)) return { ...got, say: words(said.slice(from + tells[0].length)) };
    if (ZH_KEEP.test(now) || (ZH_STARTS.test(now) && (mark || !ZH_ASKS.test(now))) || (mark && !/^(?:要|怎|如何|应该|该|有什么|用|然后|再|并|谁)/u.test(now))) return { ...got, say: words(said.slice(from)) };
    return null;
  }
  return null;
}
function zhWhom(s, said) {
  const head = s.slice(0, 40);
  for (let n = 1; n <= head.length; n++) {
    const next = s.slice(n, n + 12), over = n >= s.length;
    if (/^[A-Za-z' ]/.test(next) && /[A-Za-z.]$/.test(s.slice(0, n)) && !/^ \p{Script=Han}/u.test(next)) continue;     // inside "Tom Smith"
    if (!over && !new RegExp(`^${SPLIT}`, 'u').test(next) && !ZH_TELLS.test(next) && !ZH_KEEP.test(next) && !ZH_STARTS.test(next) && !/^(?:要)?用[中英汉普国华]/u.test(next) && !/^(?:吧|吗|好吗|谢谢|[。！？!?])/u.test(next)) continue;
    const got = zhContent(s.slice(n), said.slice(n));
    if (!got) return null;
    const to = zhPerson(s.slice(0, n), Boolean(got.say));
    return to ? { ...got, to: said.slice(0, n).trim().slice(0, to.length) } : null;
  }
  return null;
}
const ZH_WRITE = [
  new RegExp(`^(?:用${ZH_LANGUAGE})?(?:给|替我给|对|跟)(.{1,20}?)(?:用${ZH_LANGUAGE})?(?:写|回|草拟|起草|拟)(${ZH_ONE})(?:用${ZH_LANGUAGE}的?)?${ZH_LIKE}${ZH_LANGUAGE}?的?${ZH_FORM}`, 'iu'),
  new RegExp(`^(?:用${ZH_LANGUAGE})?(?:写|草拟|起草|拟)${ZH_ONE}${ZH_LIKE}${ZH_LANGUAGE}?的?${ZH_FORM}(?:给|回给)`, 'iu'),
  new RegExp(`^(?:用${ZH_LANGUAGE})?(?:写)?(?:回复|答复)(?:一下|给|一下给)?`, 'u'),
  new RegExp(`^(?:用${ZH_LANGUAGE})?(?:写|草拟|起草|拟)${ZH_ONE}给(.{1,10}?)的${ZH_LIKE}${ZH_LANGUAGE}?的?${ZH_FORM}`, 'iu'),
  new RegExp(`^(?:用${ZH_LANGUAGE})?(?:写|草拟|起草|拟)(?:一?[个封条])${ZH_LIKE}${ZH_LANGUAGE}?的?${ZH_FORM}(?=[：:]|[，, ]*说(?!明|法))`, 'iu'),
];
const ZH_SENT = '(短信|简讯|消息|信息|讯息|微信|电子邮件|邮件|电邮|email)';
const ZH_SEND_HIM = new RegExp(`^(?:给|向)(.{1,12}?)(?:发送|发|传)${ZH_ONE}${ZH_LIKE}${ZH_LANGUAGE}?的?${ZH_SENT}`, 'iu');
const ZH_SEND = new RegExp(`^(?:发送|发|传)${ZH_ONE}${ZH_LIKE}${ZH_LANGUAGE}?的?${ZH_SENT}给`, 'iu');
// "告诉小李会议改到三点": nothing stands between the name and the words, so only names whose end is sure
const ZH_TOLD = /^告诉((?:我的)?(?:妈妈|爸爸|老板|房东|房客|老婆|老公|妻子|丈夫|邻居|同事|大家)|[王李张刘陈杨黄赵吴周徐孙马朱胡郭何高林罗郑梁谢宋唐许韩冯邓曹彭曾]?(?:老师|经理|医生|律师|先生|女士|小姐|太太|阿姨|叔叔|主任|教授|师傅|教练)|(?!小[爱度冰艺朋孩说]|老实)(?:小|老|阿)(\p{Script=Han})(?:\2(?![天年白]))?(?=$|[\s，,：:。.！!]|我|今|明|后天|昨|下午|上午|晚|中午|早上|周|星期|会|开会|他|她|你|别|记得|等|要|不|改|快|请|这|那)|[A-Z][A-Za-z'-]*(?: [A-Z][A-Za-z'-]*)?)/u;
const ZH_NOT_TOLD = /^(?:的|个|一[个下]|故事|笑话|什么|怎|如何|吗|呢)/u;
const ZH_VIA = /(?:在|用|通过) ?(?:slack|teams|whatsapp|outlook|gmail|telegram) ?(?:上面?|里)?/iu;
function zhSend(read, spoken) {
  const via = read.slice(0, 40).match(ZH_VIA), cut = (t) => (via ? t.slice(0, via.index) + t.slice(via.index + via[0].length) : t);
  const s = cut(read), said = cut(spoken), head = s.slice(0, HEAD), sent = (form, to, say, tone = '', language = '') => ({ do: 'write', form, to, say, tone, in: language, send: true });
  const tone = (like) => Object.keys(ZH_TONES).find((t) => new RegExp(ZH_TONES[t], 'u').test(like)) ?? '';
  let m = head.match(ZH_SEND_HIM);
  if (m) {
    const to = zhPerson(m[1], false), got = to && zhContent(s.slice(m[0].length), said.slice(m[0].length));
    return got ? sent(zhForm(m[4]), said.slice(1, 1 + to.length), got.say, tone(m[2]), got.in || zhIn(m[3])) : null;
  }
  m = head.match(ZH_SEND);
  if (m) {
    const got = zhWhom(s.slice(m[0].length), said.slice(m[0].length));
    return got && zhPerson(got.to, false) ? sent(zhForm(m[3]), got.to, got.say, tone(m[1]), got.in || zhIn(m[2])) : null;
  }
  m = head.match(ZH_TOLD);
  if (!m) return null;
  const after = s.slice(m[0].length), mark = after.match(/^[\s：:，,]*/u)[0], told = after.slice(mark.length, mark.length + HEAD);
  if (!told || ZH_TAIL.test(told) || ZH_NOT_TOLD.test(told) || (!/[：:]/u.test(mark) && ZH_ASKS.test(told))) return null;
  return sent('message', said.slice(2, 2 + m[1].length), words(said.slice(m[0].length + mark.length)));
}
function zhWrite(s, said) {
  const to = s.slice(0, HEAD).match(/^写给([^：:，,。]{1,10})([：:，,])[，, ]*(?=\S)/u);      // "写给小李：可以", only to somebody surely a person
  if (to && zhPerson(to[1], false) && (/[：:]/u.test(to[2]) || !ZH_ASKS.test(s.slice(to[0].length, HEAD)) && !/^(?:要|应该|该|用)/u.test(s.slice(to[0].length)))) {
    return { do: 'write', form: 'message', to: said.slice(2, 2 + to[1].length), say: words(said.slice(to[0].length)), tone: '', in: '' };
  }
  const head = s.slice(0, HEAD), tone = (like) => Object.keys(ZH_TONES).find((t) => new RegExp(ZH_TONES[t], 'u').test(like)) ?? '';
  let m = head.match(ZH_WRITE[0]);
  if (m) {
    const from = m[0].search(/给|对|跟/u), at = m[0].startsWith('替我给') ? 3 : from + 1, got = zhContent(s.slice(m[0].length), said.slice(m[0].length));
    const to = got && zhPerson(m[2], Boolean(got.say) || Boolean(m[4]));
    return to ? { do: 'write', form: zhForm(m[8]), to: said.slice(at, at + to.length), say: got.say, tone: tone(m[6]), in: got.in || zhIn(m[1] ?? m[3] ?? m[5] ?? m[7]) } : null;
  }
  m = head.match(ZH_WRITE[1]);
  if (m) { const got = zhWhom(s.slice(m[0].length), said.slice(m[0].length)); return got && { do: 'write', form: zhForm(m[4]), to: got.to, say: got.say, tone: tone(m[2]), in: got.in || zhIn(m[1] ?? m[3]) }; }
  m = head.match(ZH_WRITE[2]);
  if (m) { const got = zhWhom(s.slice(m[0].length), said.slice(m[0].length)); return got && { do: 'write', form: 'reply', to: got.to, say: got.say, tone: '', in: got.in || zhIn(m[1]) }; }
  m = head.match(ZH_WRITE[3]);
  if (m) {
    const got = zhContent(s.slice(m[0].length), said.slice(m[0].length)), to = got && zhPerson(m[2], true), at = m[0].indexOf('给') + 1;
    return to ? { do: 'write', form: zhForm(m[5]), to: said.slice(at, at + to.length), say: got.say, tone: tone(m[3]), in: got.in || zhIn(m[1] ?? m[4]) } : null;
  }
  m = head.match(ZH_WRITE[4]);                                              // nobody named: "写个回复：可以"
  const got = m && !/便|字条|留言/.test(m[4]) && zhContent(s.slice(m[0].length), said.slice(m[0].length));
  return got?.say ? { do: 'write', form: zhForm(m[4]), to: '', say: got.say, tone: tone(m[2]), in: got.in || zhIn(m[1] ?? m[3]) } : null;
}
const ZH_LAST = '(?:回答|答案|回复|内容|话|草稿|文字|结果)';
const ZH_THAT = `(?:这个|这些|这段|这条|这|它|那个|那段|那|(?:你)?(?:刚才|刚刚|上一个|上个|上一条|最后一个|最后|你|这个|这段|这条|那个|那段)(?:的|那个|说的|写的)?${ZH_LAST}|(?:你)?(?:刚才|刚刚)(?:说的|写的|的|那个)|${ZH_LAST})`;
const ZH_MOVE = '(?:放|发送|传送|发|传|复制|拷贝|拷|保存|存|移|挪|送|弄|写)';
const ZH_COMPUTER = '(?:我的|我|这台)?(?:(?:笔记本)?电脑(?:的?桌面)?|台式机|计算机)(?:上面|里面|上|里|中)?(?:去)?';                 // alone, 笔记本 is a notebook and 桌面 a table top
const ZH_PUT = new RegExp(`^(?:把|将)?(${ZH_THAT})?(?:都)?(${ZH_MOVE})(?:(?:到|在|去|进|至|回)|(?<=放|发|传|存|拷|发送)(?=我的?(?:笔记本)?电脑[上里]))${ZH_COMPUTER}`, 'u');
const ZH_ON = new RegExp(`^在${ZH_COMPUTER}(?:放|写|记|留)(?:上|下)?(?:一?[段句条])?(?:话|字)?(?=[：:])`, 'u');
function zhPut(s, said) {
  const head = s.slice(0, HEAD), on = head.match(ZH_ON), m = on ?? head.match(ZH_PUT);
  if (!m) return null;
  const after = s.slice(m[0].length), own = said.slice(m[0].length), mark = after.match(/^\s*([：:，,。；;、—–-])/u)?.[1] ?? '';
  if (/[：:]/u.test(mark)) return { do: 'own', text: words(own) };
  if (after.length < 30 && ZH_TAIL.test(after)) return on || (m[2] === '写' && !m[1]) ? null : { do: 'that' };
  if (on || !/^(?:放|写|发|存)$/u.test(m[2]) || ZH_ASKS.test(after.slice(0, HEAD))) return null;
  if (mark) return /^(?:然后|再|因为|所以|会|好让|这样|方便|我(?:好|要)复制)/u.test(after.replace(/^[\s，,。]+/u, '')) ? null : { do: 'own', text: words(own) };
  // nothing between them: "放到我的电脑上明天九点给水管工打电话"
  return m[1] || !/^[放写]$/u.test(m[2]) || !/[上里面]$/u.test(m[0]) || [...after].length < 4 || /^(?:的|会|有|是|能|可以|了|要|需|后|以后|之后|就|多|占|安全|比|也|都|还|打|运|播|看|听|用|玩|来|才|不|没)/u.test(after) ? null : { do: 'own', text: words(own) };
}

// "Write a reply to Priya colon yes": the mark itself, said and written down
const SPOKEN = /^((?!.{0,60}\b(?:saying|says|about|that)\b)[^:：,，.。;]{3,60}?)(?: (colon|comma)(?= (?!cancer|surgery|polyps?|cleanse))|(冒[号號]|逗[号號]))/iu;
const ASKS_THEM = /(?:^|[.,:;!?]\s+|\b(?:and|but|or|so) )(?:who|what|where|when|why|how|which|is|are|am|do|does|did|can|could|will|would|shall|should|may|have|has|any|ready|really|okay|ok)\b[^.!?]*\?$/i;

/** null (an ordinary question), or
 *    { do: 'write', form: 'reply' | 'message' | 'text' | 'email' | 'note', to, say, tone, in }   say: what it should say, as it was said, or ''
 *      ... with send: true                the order sounded like sending: a draft all the same
 *    { do: 'that' }                       the answer that is there
 *    { do: 'own', text }                  the person's own words, as they were said, or '' */
const ASKS_ON = /\b(?:how (?:does|would) (?:he|she|it|they) (?:answer|reply|respond|react)|what should (?:it|i) say|what (?:does|would) (?:he|she|it|they) say)\b[^.!?]{0,20}\?*$/i;
export function deskRequest(text) {
  const asked = requestIn(text);
  if (asked?.do === 'write' && elsewhere(String(text), asked.send)) return null;
  if (asked?.send && ASKS_ON.test(asked.say ?? '')) return null;           // "Tell Einstein ... How does he answer?"
  return asked?.do === 'write' && asked.form === 'note' && !asked.say ? null : asked;              // "write a note to my boss" and no more: a note can be anything, the AI asks or writes one
}
// A letter for a service that is connected is not for Home, and two orders are another part's work.
// Only what stands before a colon counts: after it every word is the person's own.
const SERVICE = /\b(?:in|on|via|through|over|using) (?:(?:my|the|our) )?(?:(?:microsoft|google) )?(?:slack|teams|gmail|outlook|whatsapp|wechat|telegram|signal|discord|messenger|imessage|instagram|linkedin|facebook)(?=\s*(?:[,.]|$)|\s+(?:saying|that|about|to say|telling|asking|and)\b)/i;
const TWO_ORDERS = /(?:\b(?:and|then|also)\b|[.;])[\s,]*(?:(?:then|also) )?(?:remind me|wake me|set (?:me )?(?:an?|the) (?:\S+[ -]){0,2}(?:timer|alarm|reminder))\b|(?:然后|然後|再|并|並|还|還|另外).{0,12}(?:提醒我|(?:闹钟|鬧鐘|计时|計時))/i;
function elsewhere(text, send) {
  const before = text.slice(0, HEAD).split(/[:：]|\bcolon\b|冒[号號]/i)[0];
  return (!send && SERVICE.test(before)) || TWO_ORDERS.test(before);          // an order to send may name where: the draft says it was not sent
}
function requestIn(text) {
  const whole = String(text ?? '').trim().replace(SPOKEN, (m, before, mark, zhMark) => `${before}${/colon|冒/i.test(mark ?? zhMark) ? ':' : ','}`);
  if (!whole) return null;
  const zh = plain(whole.slice(0, HEAD));
  if (/^[^A-Za-z]*\p{Script=Han}/u.test(zh)) {
    const from = zh.match(ZH_PLEASE)?.[0].length ?? 0, said = whole.slice(from), s = zh.slice(from) + whole.slice(HEAD);
    return zhPut(s, said) ?? zhWrite(s, said) ?? zhSend(s, said);
  }
  const said = whole.slice(straight(whole.slice(0, HEAD)).match(PLEASE)[0].length), s = said.slice(0, HEAD).replace(/[^\S\n]+/g, ' ') + said.slice(HEAD);
  const asked = (/^(?:write|draft|compose|reply|respond|answer)\b/i.test(s) ? enWrite(s) : null) ?? enPut(s) ?? enSend(s);
  // "Can you write to Tom that I am late?": the question mark belongs to "can you", not to the message
  if (asked?.say && /\byou\b/i.test(whole.slice(0, whole.length - said.length)) && asked.say.endsWith('?') && !ASKS_THEM.test(asked.say.slice(-HEAD))) asked.say = asked.say.slice(0, -1).trim();
  return asked;
}

// ---- a draft on the display: "shorter", "add that I am away on Monday" -------------------------
const IT = '(?:it|this|that|(?:the|this|that|my) (?:message|reply|draft|text|email|note|answer))';
const CORRECTS = new RegExp(`^(?:(?:actually|no|wait|hmm)[ ,]+(?=\\S+ \\S))?${PLEASE.source.slice(1)}`, 'i');              // "actually, make it April"
const BIT = '(?:(?:a (?:bit|little|lot)|much|even|slightly|somewhat|still) )?', MAKE = `(?:(?:make|write|keep|rewrite) ${IT} |make |(?:it|that|this)(?:'s| is| should be| sounds) )?`;
const EN_HOW = [
  ['shorter', `${MAKE}${BIT}(?:shorter|briefer|more (?:concise|brief)|less wordy|short|brief)|(?:${IT}(?:'s| is) |that's )?(?:much |way |a bit |a little )?too (?:long|wordy)|(?:shorten|cut down|trim) ${IT}|cut ${IT} down|shorten`],
  ['friendlier', `${MAKE}${BIT}(?:friendlier|warmer|nicer|kinder|softer|more (?:friendly|warm|casual|personal|relaxed|kind|cheerful)|less (?:formal|cold|stiff|harsh)|friendly|warm|casual)|(?:${IT}(?:'s| is| sounds) |that's )?(?:a bit |a little |much |way )?too (?:formal|cold|stiff|harsh|rude|blunt)`],
  ['formal', `${MAKE}${BIT}(?:politer|more (?:formal|polite|professional|respectful)|less casual|formal|polite|professional)|(?:${IT}(?:'s| is| sounds) |that's )?(?:a bit |a little |much |way )?too (?:casual|informal|friendly)`],
  ['english', `(?:(?:say|write|put|make|translate|rewrite|do) ${IT} |translate |change (?:it|the language) )?(?:(?:in|into|to) )?english|in english`],
  ['mandarin', `(?:(?:say|write|put|make|translate|rewrite|do) ${IT} |translate |change (?:it|the language) )?(?:(?:in|into|to) )?(?:simplified |traditional )?(?:chinese|mandarin)`],
].map(([how, is]) => [how, new RegExp(`^(?:${is})$`, 'i')]);
// Other things that can be added to, removed or changed: those sentences are not about the draft
const ELSEWHERE = /\b(?:lists?|calendar|diary|agenda|schedule|to-?dos?|tasks?|reminders?|timers?|alarms?|apps?|cards?|flash ?cards|playlist|cart|basket|contacts?|conversation|chat|history|data|memory|settings?|model|computer|files?|folders?|photos?|pictures?|glasses|volume|brightness|subject|topic)\b/i;
const MONEY = /\b(?:dollars?|euros?|pounds?|yen|yuan|usd|eur|gbp|cny|rmb|celsius|fahrenheit|miles?|kilomet(?:er|re)s?|kilos?|ounces?|inch(?:es)?|cent\w*|met(?:er|re)s?|feet|litres?|liters?|gallons?|cups?|grams?)\b.*\b(?:to|into|for)\b/i;
const EN_WORDS = [
  [new RegExp(`^${MAKE}${BIT}(?:shorter|friendlier|warmer|nicer|simpler|politer|more \\w+|less \\w+)(?:,| and| but) ${BIT}(?:shorter|friendlier|warmer|nicer|simpler|politer|more \\w+|less \\w+)$`, 'i'), null],
  [/^(?:also )?(?:add|include|mention|put in|write|note)(?: also| in)? (?:that|how|why|when|where) .*\S/i, /\bto (?:my|the|our) [\w -]*$|^add that (?:to|up)\b|^write (?:how|why|when|where)\b/i],
  [/^(?:also )?add(?: also)?(?::|,)? (?:an? |the |my |our |his |her |some |one more |another |at the |please\b|thanks\b|thank you\b|sorry\b|best wishes|greetings|love\b|kisses|emojis?\b|yes\b|no\b|i\b|i'm\b|we\b|["“]).*/i, /\b(?:event|appointment|meeting)$|^add (?:an?|the|another) (?:event|appointment|meeting|number|contact|user|word to)\b|\bto (?:my|the|our) (?!end|start|beginning|top|message|reply|draft|text|email|note)|\d+ (?:and|to|plus) \d/i],
  [/^(?:also )?(?:mention|include) \S.*/i, null],
  [/^(?:leave out|leave off|take out|without) \S.*/i, /^take out (?:the )?(?:trash|garbage|rubbish|bins?|food|a (?:loan|mortgage))\b|^without (?:a|an) \w+,|^leave out\W*$/i],
  [/^(?:remove|delete|drop|cut(?: out)?|skip|get rid of|lose) (?:the|that|this|my|his|her|any|all the|both) \S.*/i, /^\w+(?: \w+)?(?: the)? (?:last|that|this) (?:one|note|answer)$|\b(?:stains?|virus|rust|mold|mould|smell|wart|tick|grass|lawn|hair)\b/i],
  [/^(?:change|replace|swap|switch|turn|correct) .+? (?:to|with|into|for|by) \S.*/i, MONEY],
  [/^(?:make|put) (?:it|that|this) \S.*/i, /^(?:make|put) (?:it|that|this) (?:on|in (?!the message|quotes)|away|back|down|off|stop|rain|snow|so|louder|bigger|larger|smaller|brighter|darker|quieter|work|go|fullscreen|again|up|to)\b/i],
  [/^(?:just |only |also )?say (?:that|it|it's|its|i|i'm|i'll|i've|i'd|we|we're|we'll|he|she|they|there|the|my|only|yes|no|sorry|thanks|thank you|please|hi|hello|goodbye|nothing|at|on|from|until|maybe)\b.+|^say (?:yes|no|sorry|thanks|thank you|please|hello|hi)$/i, /^say (?:it|that|this|hello|hi|goodbye|the \w+|yes|no)(?: again| once more| louder| slower| slowly| out loud| to \w+)$|^say (?:my name|the (?:alphabet|word|time|date))\b/i],
  [/^(?:tell|ask|thank|remind|let) (?:him|her|them) \S.*/i, null],
  [/^(?:don't|do not|never) (?:say|mention|write|include|use|ask|apologi[sz]e|thank|tell (?:him|her|them))\b.+/i, /\bsay that$|^don't mention it$/i],
  [/^use (?:less|more|fewer|simpler|simple|other|different|his|her|their|the word|the name|first|full|no) \S.*/i, null],
  [/^(?:start|begin|end|finish|open|close|sign)(?: it)? (?:with|by saying|off with) \S.*/i, null],
  [/^it should (?:also |only |not |just )?(?:say|mention|be|sound|start|end|ask)\b.+/i, null],
  [/^(?:try again|once more|another (?:version|one|way)|(?:write|try|do) (?:it|that) (?:again|differently|another way)|re-?write it|re-?word it|rephrase it|say it (?:differently|another way|in other words))$/i, null],
  [/^(?:it's |it is |i meant |i mean )\S+(?: \S+){0,2},? not \S+(?: \S+){0,2}$|^(?!why\b|maybe\b|probably\b|of course\b)\S+(?: \S+)?, not \S+(?: \S+)?$/i, null],
];
const ZH_BIT = '(?:一点儿?|一些|点儿?|些)', ZH_IT = '(?:这个|这条|它|信息|消息|草稿)?', ZH_MAKE = `(?:(?:把)?${ZH_IT}(?:写|改|弄|说)(?:得|的|成)?)?(?:再|更|要|稍微)*`;
const ZH_HOW = [
  ['shorter', `${ZH_MAKE}(?:短|简短|简单|简洁)${ZH_BIT}|更短|更简短|(?:太|有点)长了?|缩短${ZH_BIT}?|精简${ZH_BIT}?`],
  ['friendlier', `${ZH_MAKE}(?:亲切|友好|热情|温暖|温和|随意|轻松)${ZH_BIT}|更(?:亲切|友好|热情|温暖|温和)|(?:太|有点)(?:正式|冷淡|生硬)了?`],
  ['formal', `${ZH_MAKE}(?:正式|礼貌|客气|专业)${ZH_BIT}|更(?:正式|礼貌|客气)|太随便了?`],
  ['english', `(?:把${ZH_IT})?(?:用|改成|换成|翻译成|翻成|译成|写成)(?:英文|英语)(?:写|说|来写|来说)?|英文|英语`],
  ['mandarin', `(?:把${ZH_IT})?(?:用|改成|换成|翻译成|翻成|译成|写成)(?:中文|汉语|普通话|国语|华语)(?:写|说|来写|来说)?|中文|普通话`],
].map(([how, is]) => [how, new RegExp(`^(?:${is})$`, 'u')]);
const ZH_ELSEWHERE = /清单|列表|购物|日历|日程|待办|提醒我|计时|闹钟|应用|卡片|对话|聊天|历史|数据|记忆|设置|照片|文件|电脑|手机|一切|美元|人民币|欧元|日元|港币|英镑|摄氏|华氏|公里|英里|公斤|话题/u;
const ZH_CHANGE = [
  /^(?:再|还要|也)?(?:加上|加一[句个]|补充|补上|写上|加入|添上).+/u,
  /^(?:去掉|删掉|删除|拿掉|省略|省掉|去除)(?!所有|全部|这个$|它$|那个$).+/u,
  /^不要(?:提|说|写|用|加|第|最后|那句|这句).*/u,
  /^(?:把|将).+?(?:改成|换成|改为|换为|改到|写成|去掉|删掉|删除|拿掉).*/u,
  /^(?:改成|换成|改为|改到).+/u,
  /^(?:就|也|要|再)?说(?:我|他|她|只|这|明天|今天|可以|不|没|谢谢|是|要|因为|对不起|抱歉).+/u,
  /^(?:告诉|问|感谢|谢谢)(?:他|她|对方).*/u,
  /^不是.{1,12}?[，, ]*(?:而)?是.{1,12}$/u,
  /^(?:重写|重新写|再写一[次遍]|换个说法|换一种说法|重写一[次遍])$/u,
];

// "no, April", "not March, April", "I meant April": what it should have been. Only a name, a day or
// a number, so that "no, thanks" and "I meant it" are not taken.
const DAY = '(?:[Jj]anuary|[Ff]ebruary|[Mm]arch|[Aa]pril|May|[Jj]une|[Jj]uly|[Aa]ugust|[Ss]eptember|[Oo]ctober|[Nn]ovember|[Dd]ecember|(?:[Mm]on|[Tt]ues|[Ww]ednes|[Tt]hurs|[Ff]ri|[Ss]atur|[Ss]un)day|[Tt]omorrow|[Tt]onight|[Tt]oday)';
const NOT_NAMES = "(?:I|I'm|I'll|No|Not|Yes|Thanks|Thank|Stop|Cancel|Sorry|Please|Never|Nothing|Wait|What|Why|Who|How|Where|When|OK|Okay|Shorter|Longer|Don't|Send|Delete|Forget|The|It|That|This)(?![\\w'])";
const ONE = `(?:${DAY}|\\d[\\d:.]*(?: ?[ap]\\.?m\\.?)?|(?!${NOT_NAMES})\\p{Lu}[\\p{L}'-]*)`, VALUE = `${ONE}(?: ${ONE}){0,2}`;
const MEANT = new RegExp(`^(?:[Nn]o,? (?:(?:I|i) (?:said|meant) )?${VALUE}(?:,? not ${VALUE})?|[Nn]ot ${VALUE}, ${VALUE}|(?:I|i) (?:said|meant) ${VALUE}(?:,? not ${VALUE})?)$`, 'u');

/** Only asked while a draft is on the display: null, or
 *    { how: 'shorter' | 'friendlier' | 'formal' | 'english' | 'mandarin' }
 *    { how: 'words', words }              a change in the person's own words ("add that I am away on Monday") */
export function draftChange(text) {
  const whole = String(text ?? '').trim();
  if (!whole || whole.length > LONGEST_CHANGE) return null;
  const asks = /[?？]$/u.test(whole), zh = plain(whole);
  if (/^[^A-Za-z]*\p{Script=Han}/u.test(zh)) {
    const from = zh.match(ZH_PLEASE)?.[0].length ?? 0, read = endless(zh.slice(from)), s = read.replace(/(?:好吗|可以吗|吧|一下|[，, ]谢谢)$/u, '').replace(/[，, ]+$/u, ''), said = whole.slice(from, from + s.length);
    const how = ZH_HOW.find(([, is]) => is.test(s))?.[0];
    if (how) return { how };
    if (ZH_ELSEWHERE.test(s) || (ZH_ASKS.test(s) && !/^(?:再|也)?(?:加上|加一句|补充|告诉|问)(?:问|说|他|她|一句)?/u.test(s)) || /多少|吗$/u.test(s)) return null;
    return ZH_CHANGE.some((is) => is.test(s)) ? { how: 'words', words: said } : null;
  }
  const flat = whole.replace(/\s+/g, ' ');
  if (!asks && MEANT.test(straight(endless(flat)))) return { how: 'words', words: endless(flat) };
  const lead = straight(flat).match(CORRECTS)[0];
  const said = endless(endless(flat.slice(lead.length)).replace(/[ ,.!]+(?:please|now|for me|thanks|thank you)$/i, (m, at) => (/^(?:(?:also |just )?(?:say|add)|.*\b(?:the|a|any|no|my|her|his|say|and|with))$/i.test(flat.slice(lead.length).slice(0, at)) ? m : ''))), s = straight(said);
  const how = EN_HOW.find(([, is]) => is.test(s))?.[0];
  if (how) return { how };
  if (asks && !/\byou\b/i.test(lead) && !/^(?:tell|ask|say|add)\b/i.test(s)) return null;
  const language = new RegExp(`^(?:(?:say|write|put|make|translate|rewrite) ${IT} )?(?:in|into|to) (?:${LANGUAGE})$`, 'i').test(s);
  if (!language && new RegExp(`\\bin (?:${LANGUAGE})$`, 'i').test(s)) return null;          // "say hello in French"
  if (language) return { how: 'words', words: said };
  const rule = EN_WORDS.find(([is, not]) => is.test(s) && !not?.test(s));
  if (!rule) return null;
  // "add that the appointment moved" is about the draft, "add that to my list" is not
  const free = /^(?:also |just |only )?(?:add that|say|mention|tell|ask|it should|don't)\b/i.test(s) && !/^add that (?:to|on|in)\b/i.test(s) && !/\b(?:to|on|in|from) (?:my|the|our) (?:\S+ ){0,2}(?:list|calendar|to-?dos?|diary|agenda)$/i.test(s);
  return free || !ELSEWHERE.test(s) ? { how: 'words', words: said } : null;
}
