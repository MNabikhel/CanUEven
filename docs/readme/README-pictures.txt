Pictures for README.md (all at least 2x: set the width shown here).

How they were made: the real code with stand-ins (a made-up model and speech-to-text, the built-in
sample calendar and to-do list, made-up names). The tiles are screenshots from Even's simulator
(assist and connect show part of the screen), brightened with the app's own curve (panel/picture.js), in one rounded light frame. apps.png and the large
screen in the banner are the apps' sample screens painted by glasses/paint.js. No real glasses, no
real model, no real calendar. No QR code is in any picture.
hero-light.png and hero-dark.png are gone: the banner takes their place.

No tables are needed: say-*, assist, connect and chat carry their words inside the picture, on a
light frame that reads on light and dark GitHub. Place them inline; they go two or three across on a
computer and one per line on a phone.

file                width  alt text

banner-light.png    830    CanUEven: ask your glasses anything. For Even Realities G2. A glasses screen counts down to coffee with Priya.
banner-dark.png     830    (same, for dark GitHub)
banner-tall-light.png  400  Phone version (800x1000), same alt text
banner-tall-dark.png   400  (same, for dark GitHub)
apps.png            830    Eight apps on the glasses: Next Meeting, Time Plan, Speaking Time, Day Board, Friend Sky, Focus Tree, Look Up and Spin It.
apps-tall.png       400    Phone version (800x1120), 2 across and 4 down, same alt text

say-1..say-6 (all 1216x752), width 410
say-1.png  alt: "How does rain form?" How rain forms: a circle of four signs, with Evaporation explained.
say-2.png  alt: "How do you write thank you in Chinese?" Thank you written large in Chinese characters, with how to say it.
say-3.png  alt: "Set a timer for ten minutes" A ten minute timer with 9:55 left.
say-4.png  alt: "Open Time Plan" Time Plan: a ring with 25 minutes for Email, then Write the report.
           (After opening it, say "email 25 minutes, write the report 50 minutes, a walk 20 minutes" and tap.)
say-5.png  alt: "Open Next Meeting" 24 minutes to go until coffee with Priya.
           (The first time, a tap allows it to read the calendar.)
say-6.png  alt: "When can we meet?" Three free hours: today at 12:30, tomorrow and Friday at 9.
           (Needs a connected calendar.)

assist, connect, chat (all 1216x1000), width 270
assist.png   alt: One assistant for everything. "Put milk on my list and give me ten minutes for the pasta": milk is on the list and a pasta timer is running.
connect.png  alt: Your calendar and to-do list. "Open Day Board": sample to-dos sorted into Now and Later.
             (Part of the screen. The first time, a tap allows it to read the to-do list.)
chat.png     alt: Ask the chat on the computer. "Where do I add my calendar?": it explains where to paste a calendar address.

computer-light.png  830    The Apps screen on the computer, with three apps shown as they look on the glasses.
computer-dark.png   830    (same, dark)


home-by-day-en.png, home-by-day-zh.png (2368x1280), width 830: four moments of Home By, painted by bridge/glasses/paint.js from
the app with made-up tasks. Not from the simulator: its microphone would not start when they were renewed.

Banner markup (tall on a phone):
<picture><source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/readme/banner-tall-dark.png"><source media="(max-width: 600px)" srcset="docs/readme/banner-tall-light.png"><source media="(prefers-color-scheme: dark)" srcset="docs/readme/banner-dark.png"><img src="docs/readme/banner-light.png" width="830" alt="..."></picture>

Apps markup:
<picture><source media="(max-width: 600px)" srcset="docs/readme/apps-tall.png"><img src="docs/readme/apps.png" width="830" alt="..."></picture>

assistant.webp      600    Moving picture, plays once: one sentence, three things done. The real app's glasses
                           screens from Even's simulator, a stand-in in place of the AI model, waiting shortened.
