Pictures for README.md (all 2x, so set the width shown here).

How they were made: the real app, run against stand-ins (a made-up model and speech-to-text,
the built-in sample calendar, made-up names). Glasses screens are screenshots from Even's
simulator, not from real glasses. The QR code is blurred. No real model answered.

file                width  what it shows
hero-light.png      800    Glasses screen beside the computer's Try it screen: the same question and answer (light GitHub)
hero-dark.png       800    The same for dark GitHub
say-1.png           304    A question with its answer
say-2.png           304    A picture answer, first of four stations
say-3.png           304    A running timer
say-4.png           304    The app Time Plan with a plan ready to start
say-5.png           304    Free times from the calendar
say-6.png           304    The interpreter, Spanish into English
computer-light.png  760    The computer's Home screen with the code to scan (blurred)
computer-dark.png   760    The same, dark
phone-light.png     300    The phone page after a typed question
phone-dark.png      300    The same, dark

What each one answers (and alt text)

hero-*.png   "What is on my calendar today?"
  alt: The question "What is on my calendar today?" and its answer, on the glasses and on the computer. Sample calendar with made-up events.
say-1.png    "Explain inflation in simple words"
  alt: Glasses screen: "Prices rise over time, so the same money buys a little less than before."
say-2.png    "How does rain form?"
  alt: Glasses screen: a circle of four signs for how rain forms, with Evaporation explained.
say-3.png    "Set a timer for ten minutes"
  alt: Glasses screen: a ten minute timer with 9:55 left.
say-4.png    "Open Time Plan", then "email 25 minutes, write the report 50 minutes, a walk 20 minutes"
  alt: Glasses screen: Time Plan lists Email 25 min, Write the report 50 min and Walk 20 min.
say-5.png    "When can we meet?" (needs a connected calendar)
  alt: Glasses screen: three free hours, today at 12:30, tomorrow and Friday at 9, marked Sample.
say-6.png    "Interpret Spanish", then a tap and the Spanish words "¿Dónde está la estación de tren?"
  alt: Glasses screen: Spanish to English, "Excuse me, where is the train station?"
computer-*.png
  alt: CanUEven on the computer: "Connect your glasses", three steps and a code to scan.
phone-*.png  "Explain inflation in simple words" (typed)
  alt: CanUEven on the phone: the answer in green, with buttons for more, shorter and simpler.

Markdown for the hero:
<picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/hero-dark.png"><img src="docs/readme/hero-light.png" width="800" alt="..."></picture>
