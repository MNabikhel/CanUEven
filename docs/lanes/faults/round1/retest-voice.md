# Round 1 retest: voice (re-talk 1c89ea54) and computer chat (re-chat 268ba720)

Rig `docs/lanes/people-tools/rig.mjs`, stand-in model and speech, made-up data. No real model, glasses or speech.
Glasses sentences were held, not tapped. Chat sentences went to the page's own route (`chat/say`), not typed in a browser.

## Still there, or half

### A bare "no wait" / "wait" pauses the reminder: HALF, and one wording is worse
Each after "remind me at three to call Mrs Patel".
- Gone: "no wait" and "oh hang on" say "Nothing was changed."
- Still pauses it ("Tap: go on ... paused"): "wait" (named in the finding's title), "wait a second", "wait a minute", "hold on", "sorry wait wait", "no wait a second". "what reminders do I have" then shows it still paused.
- Worse: "no no wait a second" turns the 3:00 PM reminder into a 1-second one. Screen: "Timer 0:01, Call Mrs Patel, up at 4:28 AM".

### "set a timer for twenty minutes... no wait, ten" overwrites the reminder: HALF
- Gone: the exact step (2 timers: 10 min and Call Mrs Patel). Also "set a twenty minute egg timer, no, make that ten" and "start a timer for twenty minutes, actually ten".
- Still there: "timer for twenty minutes... no wait, ten" and "set the timer for twenty minutes... no wait, ten". The reminder becomes a 10 minute timer ("9:55, Call Mrs Patel, up at 4:37"). "stop the timer" says "Call Mrs Patel: stopped." and "what reminders do I have" says "No timer is running."

### "never mind" inside a list order becomes an item: HALF
- Gone: the exact step and "put ladder wax, forget it, on my shopping list" both say "OK, nothing was set."; no list is made.
- Still there: "add rope, ladder wax, never mind, to the shopping list" lists rope / ladder wax / never mind.
- Still there without commas (speech to text may give none): "add ladder wax never mind to the shopping list" lists "ladder wax never mind".
- "add to the shopping list ladder wax, never mind": nothing added ("I could not work that out. Say one thing at a time.").

### "bin bags" taken off the list: HALF (gone for bin bags and liners, not sacks)
Each on "make a shopping list, apples and pears".
- Gone: the exact step (bin bags stays once; tea, coffee, sugar added); "add washing powder, bin bags, a large pack of kitchen roll"; "add soap, black bin bags, tea"; "add eggs, bin bags, soap"; "put tea, a roll of bin bags, sugar on the list"; "put ham, bin liners and rice on the shopping list" (no list made first).
- Still there: "add soap, bin sacks, tea" adds soap and tea only, "bin sacks" is silently lost.

### Computer chat: ordinary question with "glasses" or "code": HALF
- Gone for "code": "my door code question, is 4417 a prime number", "is 2931 a good door code", "what does error code 404 mean", the funeral dress code and the dialling code for France all reach the model and show its answer.
- Still there for "glasses": the exact step "what colour glasses should a welder wear" no longer gives pairing help, but answers **"I don't know that, and I won't guess."** The model is asked only to sort the sentence, never to answer it. The same for "which glasses should I wear for woodturning", "are reading glasses bad for my eyes", "why do my glasses fog up", "how do I clean my glasses". Checked with a stand-in sorter replying `{"none":true}` and a ready answer, which was never asked for. Cause: `ABOUT_CANUEVEN` in `bridge/chat/engine.mjs` (lines 46 and 266) takes any sentence with "glasses" or "settings". The new test only checks `setupHelp`, so it does not see this.
- "can I have that plan on the glasses, one section per screen" and the epoxy wish: no pairing help now, but the same "I don't know that".
- "how do I get this on my glasses" now says "I don't know that" (stand-in; a real sorter may pick the pairing passage).
- Still pairing help, model never asked: "why won't my phone charge", "is it bad to sleep with my phone by my head".

## Plain intended uses: working
- "set a timer for ten minutes, never mind": nothing set. "never mind" held after a list was made says "OK." and keeps it. After a timer was set it also says "OK." and the timer runs on.
- "never mind the milk" and "bin the milk" take milk off.
- "set a timer for twenty minutes" then "no wait, ten" makes it 10 minutes.
- "how do I pair my glasses", "help me pair the glasses", "how do I connect my phone", "where is the QR code", "my glasses will not connect", "I cannot scan the code", "where do I scan": set-up help, no model.

## Seen in passing
"add washing powder, bin bags, ..." with no list made yet goes to the model (as did "add bin bags" alone); nothing is added.

## Computer chat again, re-chat 948ee814: STILL HALF (replaces the chat result above)
Same route, stand-in sorter replying `{"none":true}`, stand-in answer "ORDINARY ANSWER". Made-up sentences.

Now answered by the model: the welder step, woodturning glasses, every "code" question, "why won't my phone charge", sleeping with a phone by the head, camera settings, photo settings for the moon, a cracked phone screen, "戴什么眼镜焊接比较好".

Still pairing or set-up help, model never asked:
- "are reading glasses bad for my eyes", "why do my glasses fog up", "how do I clean my glasses" (these three gave no pairing help at 268ba720), "how do I stop my glasses slipping down my nose", "where did I put my glasses", "what wine glasses go with port".
- "how do I connect a hose to a tap", "can you scan a fax for viruses", "how do I install a shelf" (first-steps help).
- "can I have that plan on the glasses, one section per screen" and the epoxy wish (the t3 "on the glasses" finding): pairing help again.

Real set-up questions:
- Working: pair my glasses, help me pair the glasses, connect my phone, QR code, where do I scan, cannot scan the code, camera will not read the code, glasses or phone will not connect, phone cannot reach or find the computer, nothing shows on my glasses, glasses blank, two phones, android app, iPhone blank page or "get it on my iphone", 手机连不上啊, 怎么连接眼镜.
- Now missed (go to the model as ordinary questions): "how do I use this on my phone", "how do I set up my phone", "it stopped working on my phone today".
- "how do I get this on my glasses": still "I don't know that, and I won't guess."

Likely cause: the bare word `glasses` was added to `NEEDS['connect-phone']` in `bridge/chat/setup.mjs`, and `phone` was taken out of it.

## Computer chat once more, re-chat 14e5f375: pairing help on ordinary questions GONE, a few set-up pleas now missed
Same route and stand-ins as above (sorter `{"none":true}`). This replaces the two chat results above.

- Gone: every earlier "glasses" and "code" question and the new ones (glasses and eyesight, frames, face shape, dishwasher, 如何清洁眼镜, connect to my bank, scan a document) reach the model and show its answer.
- Still wrong help, model never asked: "where can I get my glasses repaired" (check the glasses are connected), "how do I install a shelf" (first steps).
- The two "on the glasses" wishes (t3): no pairing help. Both are answered as ordinary questions, so with the stand-in nothing is made and nothing says how to get it made. Whether a real sorter offers to build was not tried.
- Set-up pleas working: pairing, connecting, QR code, cannot scan, camera will not read, not connecting or not reaching the computer, blank glasses, use or set up on my phone, stopped working today, two phones, Android, both Chinese ones.
- Now go to the model as ordinary questions: "where do I scan", "how do I get this on my glasses" (before: "I don't know that"), "how do I get it on my iphone" (worked at 948ee814), "my iphone shows a blank page" (worked at 948ee814), "where are the settings for the glasses". A real sorter may still pick a help passage.
