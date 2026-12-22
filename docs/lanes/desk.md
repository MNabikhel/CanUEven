# Lane desk: "put that on my computer"

NOT FINISHED in one point: **the card is not on Home.** It waits for the new look, which was not in
claude/peaceful-gates-7kx47g when this was written. Until it is mounted the glasses say "on Home" and no page
shows the text, so **do not release it like this**.

## What a person can say
- "Write a reply to Priya: yes, but only from March" (also: message, email, text, note; in Chinese
  给小李写个回复：可以). The draft is read on the glasses. Tap: onto the computer. Hold and say "shorter",
  "friendlier", "more formal", "in Chinese", "add that I am away Monday", "no, April". Double tap: drop.
- "Write a reply to Priya": it asks what it should say.
- "Put that on my computer", after an answer.
- "Put on my computer: call the plumber at nine": their own words, no model.
- On the computer (once mounted): Copy, "Put it back" for 20 seconds, Remove.
- "Send Priya a message saying ...", "text Tom that ...", "email my landlord about ...", "tell Priya that ...",
  给小李发消息说……: written like any draft, and the screen says first "Not sent".
- "Send it" is answered with: CanUEven sends nothing.

## Putting the card on Home
- an empty `<section id="desk" hidden></section>` on Home
- `import('./panel/desk.js').then(({ mountDesk }) => mountDesk($('desk'), { post: (name, body) => post(`pc/${name}`, body), say: (text) => { $('say').textContent = text; } })).catch(() => {});`
- the translation of the page (`inPlace()`) must skip the section: it would take the line breaks out of the texts.

## What is left
- "tell Priya about ...", a send order that names nobody and 告诉 with a full name are not taken.
- A service that can really send (lane-assistant): `ctx.sends(asked)` answering true leaves the order alone.
  Nothing sets it yet; "on Slack" is dropped from `asked`, so it has to read it from the text.
- Missed: "Put on my computer milk and eggs" without a colon or comma; names longer than four words; on a draft
  "no, at five", "no, next week". Taken although a film title: "Put on my computer meet the parents".
- The invented-facts check sees numbers, days and months, not places or promises.
- A tap followed by a hold within a second takes the tap back (Even's menu); the draft stays.
- Once copied, the old words of a text changed in the same moment are in the clipboard; the card says so.

## Not tried
Even's simulator, real glasses, a microphone, a real model, LM Studio, a real Work IQ, Windows, macOS, the card
in Safari or Firefox or CanUEven's own window, a screen reader, two phone pages at once. Tried with a stand-in
model in Chromium only. The card was tried there by itself at 1366x768, 1920x1080 and 320 px (400% zoom), by keyboard and
in Chinese; after "Show all", "Show less" can sit below the window until the next Tab.

## Words proposed for docs/security.md
> Texts you put on the computer from the glasses wait in CanUEven's memory, at most five, until you copy or
> remove them, say "forget everything", or close CanUEven. They are not written to a file or the log, and CanUEven
> sends them to nobody. Only CanUEven's own page on this computer shows them. After Copy a text can be put back
> for 20 seconds. What you copy is then in your computer's clipboard; Windows can keep a history of that and share
> it between your devices if you switched this on. LM Studio can keep log files of its own, with drafts in them.

For README.md: "Say 'Write a reply to Priya: yes, but only from March', read it, tap, and copy it on your
computer. CanUEven does not send it."

## Files outside this lane's own
`server.mjs` (a few marked places: import, what "that" means, and words for the computer are no answer to the app
builder), `glasses/index.js` (`onlyShown`, the import), `glasses/sayings.js`, `package.json` (the check files),
`test/touch.test.mjs` and `test/first-screen.test.mjs` (one line each).
