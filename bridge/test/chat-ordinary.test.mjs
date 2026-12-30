// Ordinary questions that share a word with the set-up help are answered by the AI, not by the help.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ours } from '../chat/ours.mjs';

const ORDINARY = `what is the key to a good risotto?
what is the server in tennis?
how do I ask my employer for a raise?
what key is this song in
what does a car key fob do
how do I start a business
how do I open a bank account
how do I connect two resistors in series
what is a model citizen
how much does a puppy cost
how do I install a shelf
why is the sky blue
how do I update my CV
where do I begin with gardening
how do I download a song legally
what is a good answer to "tell me about yourself"
how do I set a table
what is the server's tip usually
how do I charge a customer
what is the code of conduct at a pool
how do I cut a key
who invented the telephone
what is wifi short for
how do I calm my nerves before an interview
what is a fair rent increase
how do I load a dishwasher
what runs faster, a cat or a dog
how do I hear back from a job application sooner
what do I need to make pancakes
how do I sign in to my library
what is the company of wolves about
how do I test a car battery
what is a pairing for salmon
how do I scan a room for damp
how do I pay off a loan
what is a password manager
how do I close a tennis match
how do I save for a house
what is the microphone made of
how do I get a permit to fish
what does it take to run a marathon
how do I check my tyre pressure
what is an account manager
how do I change a flat tyre
how do I stop hiccups
what is the screen size of an IMAX
how do I join a choir
what is a network effect
how do I fix a leaking tap
what is the address of a good pasta recipe
怎么做红烧肉
网球里发球方叫什么
怎么向老板要求加薪
做意面的关键是什么
狗多大可以洗澡`.split('\n');

test('ordinary questions are not taken for questions about this program', () => {
  const taken = ORDINARY.filter((q) => ours(q));
  assert.ok(taken.length <= 5, `${taken.length} of ${ORDINARY.length}: ${taken.join(' | ')}`);
  for (const q of ['how often should I scan again for viruses', 'I have to scan again for my knee', 'the answer to a strange riddle', 'a strange story please', 'my answer sounds weird, make it better', '这道题的答案很奇怪', '说一个奇怪的故事']) assert.ok(!ours(q), q);
});

test('questions about this program still are', () => {
  for (const q of ['where do I put my key', 'how do I connect my phone', 'what is LM Studio', 'it does not work', 'how do I set this up', 'my glasses show nothing', 'which model should I use', 'is this thing free',
    'I need to scan again', 'where do i start', 'what do I do now', '手机连不上怎么办', '密钥在哪里填', '怎么开始', '它为什么听不见我', 'the answers are strange', '回答很奇怪']) assert.ok(ours(q), q);
});
