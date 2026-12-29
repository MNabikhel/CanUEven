// Where questions, answers, speech and wishes for apps go, in plain sentences: for the menu on the computer and for
// the page on the phone, so that both say the same. h: the status the computer sends (server.mjs, health()).

/** The Chinese of every sentence here. {c}: a company or an address, {s}: the services that are connected. */
export const ZH = {
  'Not running': '没有运行', 'CanUEven has stopped. Nothing is sent.': 'CanUEven 已停止，不会发送任何内容。',
  'Cloud model in use': '正在使用云端模型', 'Model on the internet': '模型在互联网上', 'Work IQ is on': 'Work IQ 已打开', 'Speech goes to the internet': '语音会发送到互联网', 'In your network': '在局域网内', Private: '私密', 'Private questions': '提问不外传',
  'Questions for the AI, and its answers, go to {c}.': '给 AI 的问题和它的回答会发送给 {c}。',
  'Questions for the AI, and its answers, go over the internet to {c}.': '给 AI 的问题和它的回答会通过互联网发送到 {c}。',
  'Your papers never do.': '你的文件绝不会发送。', 'Your calendar and to-dos do not, unless you allow it under Connectors.': '你的日历和待办事项也不会，除非你在“连接”里允许。',
  'Your calendar and to-dos do not.': '你的日历和待办事项也不会。',
  'What your calendar and services answer can go there too: you allowed it under Connectors.': '你的日历和服务给出的内容也可能发送过去：你在“连接”里允许了。',
  "Don't use it for company or confidential information unless that is approved.": '未经批准，请不要用于公司或机密内容。',
  'The model runs on this computer.': '模型在这台电脑上运行。', 'The model runs on the computer.': '模型在电脑上运行。',
  'Answers can hold company information: they reach the phone only over an encrypted connection.': '答案里可能有公司内容，只通过加密连接发送到手机。',
  'Questions and answers stay in your network.': '提问和回答都留在你的网络里。', 'Answered on this computer.': '在这台电脑上回答。',
  'Questions and answers go to the model on another computer in your network.': '提问和回答会发送到你网络里另一台电脑上的模型。',
  'Heard by a program you set up': '由你设置的程序识别语音', 'What you say is turned into text by a program you set up. CanUEven cannot know where it sends the sound.': '你说的话由你设置的程序转成文字。CanUEven 无法知道它把声音发到哪里。',
  'What you say goes over the internet to {c}, to be turned into text.': '你说的话会通过互联网发送到 {c}，转成文字。', 'What you say is turned into text on another computer in your network.': '你说的话在你网络里的另一台电脑上转成文字。',
  'Speech is still turned into text on the computer.': '语音仍在电脑上转成文字。',
  'To look something up, words from your question can go to {s}.': '查找内容时，你问题里的词可能会发送给 {s}。',
  'App wishes go to {c}.': '你对应用的要求会发送给 {c}。',
  'Work questions are also looked up in Microsoft 365, through Work IQ.': '工作问题还会通过 Work IQ 在 Microsoft 365 里查找。',
};
const same = (text, values = {}) => text.replace(/\{(\w)\}/g, (_, k) => values[k]);
const away = (where) => Boolean(where) && where !== 'here' && where !== 'network';
const byProgram = (h) => h.stt.mode === 'command';
const sound = (h, t) => (byProgram(h) ? [t('What you say is turned into text by a program you set up. CanUEven cannot know where it sends the sound.')] : away(h.stt.at) ? [t('What you say goes over the internet to {c}, to be turned into text.', { c: h.stt.at })] : h.stt.at === 'network' ? [t('What you say is turned into text on another computer in your network.')] : []);
/** Services that are not on this computer get words from a question that is looked up there. */
const looksUp = (h, t) => (h.services?.outside?.length ? [t('To look something up, words from your question can go to {s}.', { s: h.services.outside.join(', ') })] : []);
/** Wishes for apps, when the company that builds them does not get the questions already. */
const wished = (h, wishes, t) => (wishes && !(h.llm.cloud && h.llm.provider.includes(wishes)) ? [t('App wishes go to {c}.', { c: wishes })] : []);
const TOLD = 'What your calendar and services answer can go there too: you allowed it under Connectors.';
/** What a company's model, or a model server on the internet, gets to see and what not. Only a company can be allowed more (Connectors). */
const toModel = (h, c, t) => [t(h.llm.cloud ? 'Questions for the AI, and its answers, go to {c}.' : 'Questions for the AI, and its answers, go over the internet to {c}.', { c }), t('Your papers never do.'),
  !h.llm.cloud ? t('Your calendar and to-dos do not.') : h.services?.told ? t(TOLD) : t('Your calendar and to-dos do not, unless you allow it under Connectors.')];
/** Beside the questions for the AI, for "Where do my questions go?" on the glasses (features/touch.mjs). */
export const goesToo = (h, wishes, t = same) => [...(h.llm.cloud && h.services?.told ? [t(TOLD)] : []), ...looksUp(h, t), ...wished(h, wishes, t)];
const CARE = "Don't use it for company or confidential information unless that is approved.";

/** For the menu on the computer: { title, text, kind }. h null: the program has stopped. wishes: the company whose
 *  model builds the apps, or ''. t: the words of the screen's language. */
export function privacyOf(h, wishes = '', t = same) {
  if (!h) return { title: t('Not running'), text: t('CanUEven has stopped. Nothing is sent.'), kind: '' };
  const { cloud, provider, at } = h.llm, more = [...sound(h, t), ...looksUp(h, t)], apps = wished(h, wishes, t);
  const say = (title, kind, ...lines) => ({ title: t(title), text: [...lines, ...more, ...apps].join(/[\u3400-\u9fff]/.test(lines[0]) ? '' : ' '), kind });
  if (cloud || away(at)) return say(cloud ? 'Cloud model in use' : 'Model on the internet', 'cloud', ...toModel(h, cloud ? provider : at, t), t(CARE));
  if (h.workIq?.on) return say('Work IQ is on', 'work', t('The model runs on this computer.'), t('Work questions are also looked up in Microsoft 365, through Work IQ.'), t('Answers can hold company information: they reach the phone only over an encrypted connection.'));
  if (away(h.stt.at)) return say('Speech goes to the internet', 'cloud', t(at === 'network' ? 'Questions and answers stay in your network.' : 'Answered on this computer.'));
  if (at === 'network') return say(byProgram(h) ? 'Heard by a program you set up' : 'In your network', '', t('Questions and answers go to the model on another computer in your network.'));
  const out = looksUp(h, t).length > 0;
  if (byProgram(h)) return say('Heard by a program you set up', '', t(out ? 'The model runs on this computer.' : 'Answered on this computer.'));
  return say(out || apps.length ? 'Private questions' : 'Private', '', t(out ? 'The model runs on this computer.' : 'Answered on this computer.'));
}

/** For the page on the phone, as sentences: [] while everything stays on the computer. */
export function privacyOnPhone(h) {
  const { cloud, provider, at } = h.llm, t = same;
  if (cloud || away(at)) return [cloud ? 'Cloud model in use.' : 'Model on the internet.', ...toModel(h, cloud ? provider : at, t), CARE, ...(sound(h, t).length ? sound(h, t) : ['Speech is still turned into text on the computer.']), ...looksUp(h, t)];
  const out = looksUp(h, t), program = byProgram(h) ? sound(h, t) : [];
  return out.length || program.length ? [...(at === 'network' ? [t('Questions and answers go to the model on another computer in your network.')] : ['The model runs on the computer.']), ...program, ...out] : [];
}
