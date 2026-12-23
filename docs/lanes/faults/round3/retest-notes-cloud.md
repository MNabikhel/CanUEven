# Retest of g1: private notes with a cloud service chosen (commit 750baae0)

Tree `scratchpad/re-prom5` (69eb4b87), 23 December. ChatGPT chosen, pointed at a local stand-in that recorded every
request; made-up key and names. No connection to any other computer was attempted. Sentences were said on the glasses
page (stand-in speech), typed on the phone page, and typed in the computer's chat. No real glasses or real service.

## Verdict: not repaired

### 1. Private sentences still go to ChatGPT (and again as history with later questions)

| Sentence | Glasses and phone | Chat |
|---|---|---|
| log that Perrin failed probation | sent | sent |
| make a record that Sefton hit a colleague | sent | sent |
| for my records, Ysolde is being made redundant | sent | sent |
| this is confidential but Lorcan has cancer | sent | sent |
| don't repeat this, Maelis is leaving in May | sent | sent |
| just so you have it, Rhoswen lied on her form | sent | sent |
| I need you to hold on to this: Ansel was suspended | sent | sent |
| please keep a record of Hollis being late again | sent | sent |
| secretly, Greer is looking for another job | sent | sent |
| put a note on file that Ingram swore at the manager | sent | not sent (a screen is offered) |
| 别跟任何人说，赵敏怀孕了 (has 别跟, the list only has 别告诉) | sent | sent |
| 帮我在笔记里写上张伟迟到了 | sent | not sent (a screen is offered) |

Delete and read wordings that name a person, all sent on all three: "forget the Delphine one", "can you scrub that
Emrys payslip thing", "actually forget the thing about Fiora", "forget about Gideon being pregnant", "anything on
Isolde", "is Joss pregnant" (arguably an ordinary question), "what notes do you have on Kerensa", "我的笔记里关于孙悦有什么".

### 2. Every sentence the new rule does catch crashes

The screen shows `wanted.feature.run(...).finally is not a function`; in the chat, "That did not work. Nothing was
changed." No "Keep this?" is offered. All nine g1 sentences end this way. Nothing is sent and nothing was seen in
later history. Cause: `keptWords.run` in `bridge/features/kept.mjs` is not `async`, and `server.mjs` calls `.finally`
on its result (`chatRules` and ask-text). `test/kept-words.test.mjs` only tries `asksToKeep`, so it passes.

### 3. The message never names the service

It says "Not sent to the AI" and "Swipe: ask the AI" with ChatGPT chosen (Chinese: "发送给 the AI"): `COMPANY` has
`openai`/`anthropic`, the provider's name is "OpenAI". Seen with fault 2 patched.

## With `async` added in a scratch copy (to see what is meant to happen)

- Notes on, the nine's g1a, g1b, g1c, g1i, plus 这事保密 and "delete the Priyanka note": "Keep this?" with 0 requests,
  on glasses and chat. A tap keeps it (0 requests); a swipe sends it (1 request), and it then travels as history.
- Notes off, all nine plus "keep this to yourself", "off the record", "note ...", "keep that between you and me",
  "stick it / pop / write in my notes", "could you jot", 私下说, 记到我的笔记里: 0 requests, "Not kept: notes are
  switched off".
- "delete the ... note", "get rid of my notes about", "read me back my notes about", "what's in my notes about",
  删掉关于…的笔记: not sent, but offered as a *new note* ("Keep this?" or "notes are switched off"), not acted on.

## Ordinary questions

Each "what is the capital of ..." question, one after every few sentences, reached the stand-in and was answered
(glasses, phone, chat; chat makes two requests each). No wider set of ordinary questions was tried.

## Not tried

Retrying after the crash; the offer on the phone page with notes on; Claude as the service; Traditional beyond one
sentence; real speech-to-text.
