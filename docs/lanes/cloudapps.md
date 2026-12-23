# The app switch: not in until two reading teams say it holds

A switch, off by default, that lets a cloud service see what one app holds when a question names it with
the word "app" ("my Water app"). `cloudapps.patch` is one commit for `git am` on top of claude/lane-joined
edc8f6fc. Checked with stand-ins only; no full run since its last rule; no second reader since the repairs.

Still sends: a refusal worded as a question ("can you keep my Water app to yourself?"), and "what is the water
app I should get" when an app is called Water. The "Sent to" line shows it. Copying the whole data folder, or
editing CanUEven's own files, keeps or turns the switch on; docs/security.md says so.

**Read by lane-joined-apps, 07:40: does not hold. It is not in.** When an app's data is damaged or forgotten, the
earlier answer still goes with a follow-up ("why is that?"). "What is two and two? Keep my Water Log app out of
it" sends the app: "keep ... out" is not among the no-words.

**Next try (not started), as the main chat put it at 07:40.** A sentence that names an app sends nothing by
itself. CanUEven asks, with a tap, in the chat, on the phone and on the glasses ("Send what your Water app holds
to OpenAI?"); only that tap lets out exactly that content with that question, once. The answer is shown and never
kept in the conversation. "Sent to" is shown only after the request really went out. No word lists, no marks.
