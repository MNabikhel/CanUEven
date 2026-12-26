# Confirmed faults of round 1, for the lane sealed (read only; this branch is never merged)

(16) The guide tells an owner of 0.6.0 nowhere that every phone must scan again, and one line there says the phone's code stays
where: docs/guide.md line 561, the heading at line 574 ("New after an update from 0.5.0 or earlier") and line 588 ("Going back to 0.5.0")
proof: Read: line 561 promises that "the phone's code" is not touched, and the scan line stands only under "from 0.5.0 or earlier". Run over the computer's own network address (old.mjs): phone B on the old code worked; 25 s after phone A had used the new code, B said "Not ready: This code is old. Scan the one on CanUEven's Home screen." and could ask nothing. The app itself does warn B beforehand, and docs/security.md line 
repair: Words only: at line 561 say that every phone scans the code on Home once more after this update; put "0.6.0" into the heading of the section with the scan line; name 0.6.0 in the going-back section; the same scan line in the changelog entry.

(17) The phone is asked to scan again without a word that its running timers and list end with that
where: bridge/app.html lines 1597 and 1598, and KEY_WRONG at line 268
proof: Same run (old.mjs): phone B had "Oven: up at 9:40 AM". It stayed on the display after the old code had closed. After the new code was opened, the first screen was only "Local AI ready.": the oven timer was gone, and neither notice says so.
repair: Half a sentence in the two notices, shown only while a timer or a list is there: "Timers and lists on this phone end when you do." Not tried.

(21) If the computer goes away in the first moment of loading, the phone says "Starting..." and Home "Checking the model and the hearing." for good
where: bridge/app.html and bridge/panel.html: the main script and its imports
proof: No requests held back, the server stopped after the page itself had arrived. Phone: 0 ms after (first visit and reload) and 60 ms after (reload) it stayed on "Starting..." with the server back for 9 to 12 s; with the load held at one file, for 25 s. At 100 and 250 ms on a first visit it came up well. Home: stuck at 0 ms, recovered by itself at 40 and 100 ms. So the gap is well under a second on this machine; it will 
repair: A small plain script in both pages that loads the page again once, or says "This page did not load completely. Load it again.", when the main script has not begun after about 15 s. Not tried.

(23) With Work IQ on, Home warns that others on the Wi-Fi could read the pasted text, though it never travels that way
where: bridge/features/along.mjs, wayNow() (line 68)
proof: Run again with a copy of the tester's rig (check-a/cw/one.out): real server, real Home page, stand-in for Work IQ. Before any phone: 'On its way to the phone, others on this Wi-Fi could read it.' After a phone on plain Wi-Fi was refused: 'it is hidden from people who only listen, not from someone who tampers with the network.' That phone got no card, only 'this connection is not encrypted'. After the encrypted phone 
repair: First line of wayNow(ctx): when Work IQ is on, answer 'encrypted'. One check that Home then shows no Wi-Fi sentence. Not built by me.

(24) A Settings tab left open over an update offers the version that is already installed
where: bridge/panel.js, drawUpdate(), line 1447
proof: Real page in Chromium, server really stopped and started; the answers of the update service were played by me (p4.mjs). After the restart the old tab says 'Version 0.6.2 / Version 0.6.2 is available. / Download version 0.6.2', also after going Home and back to Settings. Pressing it gives 'There is nothing newer than version 0.6.2.' and the button stays. A reload puts it right. The tester's picture 60-tab.png, made wi
repair: `found?.newer && found.latest !== upd.ready && found.latest !== upd.version`. Not run by me.