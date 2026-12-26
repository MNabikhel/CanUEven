# Confirmed faults of round 2 (tested on 7f1efdf5), for: join2. Read only; this branch is never merged.

(7) [matters] Reminders allowed only over an encrypted connection, or switched off, are still shown by the new "Did you mean" offer
where: bridge/server.mjs, offerTo.kept (about line 2444)
proof: Run with HOST=0.0.0.0 and plain requests to this machine's network address. With "only over an encrypted connection" on, "what are my reminders" is refused and do/day is empty. "The Weber thing tomorrow has been called off, we can drop it" answers: Did you mean "cancel the Call Doctor Weber about the biopsy reminder"? With notes switched off, the title comes on the computer and over the network too. In each case one request to the local model held the title. docs/security.md promises the opposite: "what you allowed only over an encrypted connection, stay off it". The stand-in model always picks the reminder. A real model may pick it less often, but the title goes into the form as soon as the sentence names a word of it. Script: rv-work/verdict-half1/rem.mjs. Not run over the new sealed code.
in 6b693315: No, new. 6b693315 gave an ordinary answer and sent no title to the model in the same run.
repair: Tried, one line plus an import: kept() returns [] when the notes switch is off, or when encryptedOnly is on and the request is not encrypted (switches() of features/reminders.mjs). After it, no title is shown and none goes to the model, and the offer still comes when it is allowed. Add a check for both cases.
worth it: Yes, before the release. It breaks a written privacy promise, and it is new.

(20) [small] The Chinese README gives only the old result for freely worded orders
where: README.zh-CN.md line 107; README.md, 'What was tested, and what was not'
proof: Read both at 7f1efdf5. English calls one in three 'an earlier version' and gives 43 to 46 of 60 for now. Chinese still says about one in three right and one in four wrong, with no word about lines to tap.
in 6b693315: No. The two differ since the English text was changed for this version.
repair: Bring the two English sentences over.
worth it: Yes. Two sentences, and the project promises to keep this section true.

(35) [small] The list of known faults still names faults that are repaired
where: docs/known-faults.md, "Timers and lists" (potato timer; the undo at the turn of a minute), title line 1 and date line 7
proof: "Cancel the potato timer" twice now answers: There is no "potato timer". These are running: Potato salad. Nothing is stopped. The neighbouring entry (undo when the clock moved to the next minute) was repaired by 55030070: its own check passes here, but I did not say the sentences themselves. The title still says 0.6.0 and the date December 23, 2026. bridge/package.json is still 0.6.0 too, so the title is right until the version is raised.
in 6b693315: No. In 6b693315 the second "cancel" really stopped the potato salad timer (run), so the entry was true then.
repair: With the release: take both entries out, and set version and date. Add what is left unrepaired from this list.
worth it: Yes, as part of the release. It costs minutes.
