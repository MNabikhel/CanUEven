# Round 11 evenings: one JSON file each, played on two versions by play.mjs

{ "id": "en1", "who": "one line", "lang": "en" | "zh",
  "setup": { "ai": "local" | "chatgpt" | "none", "workiq": false, "notes": false },
  "steps": [ { "do": "say" | "type" | "tap" | "double_tap" | "swipe_up" | "swipe_down" | "wait" | "workiq_off" | "notes_on"
                     | "credit_out" | "credit_back" | "apps_switch_on",
               "text": "the sentence (say = spoken to the glasses, type = the computer page's line) or seconds for wait",
               "expect": "what a person rightly expects, in plain words" } ] }

Made-up data only. The model and the cloud are stand-ins that only echo: expect no real knowledge from them,
only that a question reaches the model. With "workiq": true a stand-in calendar and mail answer.

credit_out / credit_back (only with "ai": "chatgpt"): the stand-in OpenAI refuses every question with 429
insufficient_quota, or answers again. apps_switch_on (same setup): presses the Settings switch that lets
ChatGPT see one app after a tap (POST pc/assistant-may), not by clicking Settings.
