# Lane goes-wrong: when things go wrong

Branch claude/lane-goes-wrong, on top of claude/lane-joined. **Not finished yet.**

Tried with the real app and stand-ins. Every repair has a check in `bridge/test/goes-wrong-*.test.mjs`
that failed before it. A second helper, who built none of it, repeated the faults and attacked the repairs.

## What goes wrong, and what the person sees now

| What goes wrong | What the person sees now | Tried how |
| --- | --- | --- |
| A hotel or company network answers every address with its own page, or with its own certificate | It is named as that, with what to do (sign in; on a company network, ask IT). The page is no longer kept as the speech model, nor called a wrong key or a wrong address | Real app, stand-in network |
| A company answers with a web page, nothing, half an answer or an error page | A plain sentence. No program errors, account codes or half an answer shown as whole. A key is not saved as working against a web page | Stand-ins |
| A key is revoked, the account is out of credit, a question is too large for the account | Said at once on Home, the glasses and the computer chat | Stand-ins, Home in a browser |
| A speech server of your own stops working | Said on the question and on Home | Stand-in |
| LM Studio is starting, updating, unloads or loses the model, or a reply just stops | Said in plain words; half a reply or half an app is not taken for the whole | Stand-in; what a real LM Studio sends is assumed |
| A service takes back its key, ends a calendar address, renames or removes a tool | Connectors keeps saying to sign in; a renamed tool is found again (switched off until you switch it on) | Real app and browser, stand-ins |
| A service fails at the moment of your tap | Says first whether nothing was changed, or that it may have been done | Stand-ins |
| One of several calendars cannot be read | It is named, and the answer says it is not all | Stand-in |
| A connected program crashes or is gone | Named, without its error text for programmers | Real child process |
| What an app kept is damaged | The glasses say so; the damaged file is kept aside | Real app |
| A newer version wrote more into a kept file | The extra is no longer thrown away at the next save | Real code |
| A change to an app is cut off | Undo still works | Real code, half folder made by hand |
| A half written settings file or key is left over | Removed at the next start | Real app |
| An update is cut off, and the download is damaged or the port is taken at the next start | The old version is put back, or the new one finished; never a silent mix | Real start program, kill at many points |
| Another program sits where CanUEven was | Not taken for CanUEven | Real browser |
| CanUEven comes back after being closed | The screens stop saying it has stopped | Real browser |
| CanUEven is frozen | "CanUEven is not answering", not "Ready" | Real browser, process stopped |
| The browser keeps nothing | The language buttons work all the same | Real browser |
| The computer sleeps over a reminder | It still comes, and says when it was due | Real runner |

## What is left

See each part's lines below the table as the report is finished.

## What was not tried

No glasses, simulator, phone, Windows or Mac, LM Studio, real cloud account, real service, real hotel
or company network, real proxy or real power cut. The new Chinese sentences have not been read by a
native speaker.
