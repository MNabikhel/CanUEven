# Round 11 evenings: one JSON file each, played on two versions by play.mjs

{ "id": "en1", "who": "one line", "lang": "en" | "zh",
  "setup": { "ai": "local" | "chatgpt" | "none", "workiq": false, "notes": false },
  "steps": [ { "do": "say" | "type" | "tap" | "double_tap" | "swipe_up" | "swipe_down" | "wait" | "workiq_off" | "notes_on",
               "text": "the sentence (say = spoken to the glasses, type = the computer page's line) or seconds for wait",
               "expect": "what a person rightly expects, in plain words" } ] }

Made-up data only. The model and the cloud are stand-ins that only echo: expect no real knowledge from them,
only that a question reaches the model. With "workiq": true a stand-in calendar and mail answer.
