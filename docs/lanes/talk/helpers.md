# CanUEven: understanding how people talk (brief for one helper = one area)

CanUEven: a node program ("bridge") behind smart glasses with a small text display. No keyboard. People do not learn
commands, they talk. Rules (regular code, NO model call) decide whether a sentence is a wish for a tool; else it goes to the AI model.
Now only 13 % of natural sentences are understood. You raise that for ONE area, without ever taking an ordinary question for a wish.

Your own copy of the code: /tmp/claude-0/s/640383035059/scratchpad/w/<area>/bridge (node_modules there is a link: do not change it).
Work ONLY in your copy, ONLY in the files named as yours. Never touch /home/user/CanUEven. No git, no installs, no agents.
Read first (in your copy): features/talk.mjs (the frame; its header explains what a rule answers), talk/words.mjs (loosen),
features/index.mjs header, features/said.mjs (numbers and lengths of time), and the feature your area belongs to.

You write `means(said, now)` in talk/<area>.mjs. Best way: say the wish again in plain words a feature knows ({ say: 'Set a timer for 20 minutes' });
reply in the same language as the sentence. Where no feature can do it, { tool, reply } with a new `do` in the glasses tool that is yours.
- It is asked only AFTER all features passed on the sentence, unless you answer `sure: true` (then it is asked before all others): use that only
  when another feature takes the sentence wrongly and nobody could mean anything else.
- Use what is there: now.about (what is on the display), now.has, now.last, now.calendar. A sentence like "make that twenty" means something only
  with a timer there; "how long is left" with nothing there is not yours. The more a rule needs the display, the looser it may be.
- "never mind" / "stop" / "close this" / "enough": yours only when now.about.kind is your tool. With another tool or nothing: null (area "answers" does it).
- An ordinary question stays a question: also with your tool on the display ("how long do eggs take?" while a timer runs, "is oat milk healthy?" with a list).
- When it is unsure which of two is meant: offer a choice to tap if the tool has one (timer `pick`, app list), do not guess.
- Whatever deletes something kept, spends money or sends something: only say words that make the feature ask first.
- GENERAL patterns built from parts (verbs, fillers, numbers), not a list of the sentences you see. Other people's sentences, which you do not
  get, decide whether you succeeded. After the set is good, invent 40 more ways people say it (native, second-language, Mandarin, mixed; polite,
  hurried, rambling, corrected) and make those work too. Do NOT open said/people-e.jsonl, said/people-f.jsonl or tts/h.*: they are held back for the final exam.
- What arrives is what a speech model heard: wrong commas, digits or words for numbers, near-miss words. See tts/t.heard.jsonl when it is there
  (`spoken` = what was said, `say` = what arrived).
- Style: like the code around it: ES modules, plain comments that say why, few but clear regular expressions, no dependencies. Aim for < 170 lines.
  A regular expression must not be able to run away (no nested stars over the same characters).
- Words a person reads (reply): plain, short, English, Simplified, and for tools in glasses/ also zh-Hant. No layout changes.

Try it: bash /tmp/claude-0/s/640383035059/scratchpad/t.sh <area> '<situations regex>' [heard]   (a few seconds; prints all that is not right, and every
one of 720 ordinary questions that was taken for a wish). `BRIDGE=<your copy> node /tmp/claude-0/s/640383035059/scratchpad/try.mjs "sentence 1" "sentence 2"` plays a conversation.
The judge in trial.mjs can be wrong: if so say it in your report, do not change it. The computer has 4 cores for 8 of you: no long loops.
The situations are described in said/BRIEF.md.

Report (short): right/total before -> after for your situations (written and heard), false orders among questions, files changed, what stays misunderstood
and why, judge faults, and anything the frame should do differently.
Also write w/<area>/examples.json: { "yes": [[sentence, before-or-null, what it should become], ...about 40, your own invented ones, both languages],
"no": [about 25 near-miss ordinary questions/sentences that must stay questions, with your tool on the display where that matters: {"say","about"}] }.
