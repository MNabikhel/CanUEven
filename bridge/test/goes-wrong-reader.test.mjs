// What the second reader of "goes wrong" found. Nothing leaves this computer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ZH, FORMS } from '../glasses/phone.js';
import { wordsIn } from '../glasses/language.js';

test('in Chinese, the phone and the glasses say the new troubles in Chinese', () => {
  const t = wordsIn('zh', ZH, FORMS);
  for (const said of [
    'The model server stopped in the middle of its reply.',
    'Anthropic stopped in the middle of its reply.',
    'The model server sent something that is not an answer. Try again. If it goes on, restart the model server.',
    'LM Studio put the model away before the answer was finished. Try again: CanUEven loads it again.',
    'The model in LM Studio stopped working. Try again. If it happens again, choose a smaller model in Settings.',
    'That is too much for this OpenAI account to take at once. Ask something shorter.',
  ]) assert.doesNotMatch(t(said), /[a-z]{3,} [a-z]{3,}/, said);
  for (const why of [
    'This network sent a web page of its own in place of OpenAI, as sign-in and block pages do. Open any website in your browser and sign in if it asks. On a company network, ask IT whether that service is allowed.',
    'OpenAI could not prove who it is, so nothing was sent. On hotel Wi-Fi, open any website in your browser and sign in. On a company network, ask IT.',
    'OpenAI could not be reached safely: its certificate looks out of date to this computer. Check that the date and time on the computer are right (switch on automatic time), then try again.',
    'OpenAI sent something that is not an answer. Check the internet connection (a guest Wi-Fi may want you to sign in first), then try again.',
    'OpenAI says: too many requests, or the account is out of credit. Try again in a moment. If it goes on, look at your account at OpenAI.',
    'OpenAI had a problem answering (error 500). Try again in a minute.',
  ]) assert.doesNotMatch(t(`Not ready: ${why}`), /[a-z]{3,} [a-z]{3,}/, why);
});
