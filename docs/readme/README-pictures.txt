Pictures for README.md (all at least 2x: set the width shown here).

How they were made: the real code with stand-ins (a made-up model and speech-to-text, the built-in
sample calendar and to-do list, made-up names). The tiles are screenshots from Even's simulator,
brightened with the app's own curve (panel/picture.js), in one rounded frame. apps.png and the large
screen in the banner are the apps' sample screens painted by glasses/paint.js. No real glasses, no
real model, no real calendar. No QR code is in any picture.
hero-light.png and hero-dark.png are gone: the banner takes their place.

file                width  alt text

banner-light.png    830    CanUEven: ask your glasses anything. For Even Realities G2. A glasses screen counts down to coffee with Priya.
banner-dark.png     830    (same, for dark GitHub)

say-1.png ... say-6.png   two across, 410 each
say-1.png  "How does rain form?"
           alt: How rain forms: a circle of four signs, with Evaporation explained.
say-2.png  "How do you write thank you in Chinese?"
           alt: Thank you written large in Chinese characters, with how to say it.
say-3.png  "Set a timer for ten minutes"
           alt: A ten minute timer with 9:55 left.
say-4.png  "Open Time Plan", then "email 25 minutes, write the report 50 minutes, a walk 20 minutes", then a tap
           alt: Time Plan: a ring with 25 minutes for Email, then Write the report.
say-5.png  "Open Next Meeting" (the first time, a tap allows it to read the calendar)
           alt: Next Meeting: 24 minutes to go until coffee with Priya.
say-6.png  "When can we meet?" (needs a connected calendar)
           alt: Three free hours: today at 12:30, tomorrow and Friday at 9.

apps.png            830    Eight apps on the glasses: Next Meeting, Time Plan, Speaking Time, Day Board, Friend Sky, Focus Tree, Look Up and Spin It.

three across, 270 each
assist.png   "Put milk on my list and give me ten minutes for the pasta"
             alt: Two orders done at once: milk is on the list and a pasta timer is running.
connect.png  "Open Day Board" (the first time, a tap allows it to read the to-do list)
             alt: Day Board sorts sample to-dos into Now, Later and Not today.
chat.png     Typed on the computer: "Where do I add my calendar?"
             alt: The chat line on the computer explains where to paste a calendar address.

computer-light.png  830    The Apps screen on the computer, with three apps shown as they look on the glasses.
computer-dark.png   830    (same, dark)

phone-light.png     300    Not part of round 2, still usable: the phone page after "Explain inflation in simple words".
phone-dark.png      300    (same, dark)

Banner markup:
<picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/banner-dark.png"><img src="docs/readme/banner-light.png" width="830" alt="..."></picture>
