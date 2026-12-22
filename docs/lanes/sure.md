# Lane "sure": exact answers by code

`bridge/features/sure.mjs` answers sums, tips, units, the time, dates and small games of chance
by itself, at once, without the model. It answers only when it has understood the whole sentence;
every other sentence goes to the model as before.

## For the README

**Exact answers, at once.** Small models are bad at sums and do not know what time it is. So
CanUEven works these out itself, in no time, and writes "(worked out)" under the answer. The answer
repeats the sum the way it was understood, so you see at once if a number was misheard. Say, for
example:

- "What is 15 percent of 80?", "What's 12 times 13?", "the square root of 225", and then "times two"
- "How much is a 20 percent tip on 64 dollars, split three ways?", "Split 120 dollars between four
  people", "What's 20 percent off 85 dollars?"
- and then "times 3", "split that three ways", "and with 25 percent?", "and in Paris?"
- "How many tablespoons in a quarter cup?", "What's 5 foot 11 in centimetres?", "350 degrees
  Fahrenheit in Celsius", "How many grams is two cups of flour?"
- "What time is it in Tokyo?", "If it's 3 pm in London, what time is it in New York?"
- "How many days until Christmas?", "What day of the week is July 4th?", "What's the date 90 days
  from today?"
- "Flip a coin", "Roll two dice", "Pick a number between 1 and 10"
- In Mandarin: "十五乘以八等于多少", "120块四个人平分每人多少钱", "东京现在几点", "离春节还有几天"

Good to know:

- Cups, pints and gallons are the American ones, and the answer says so. For pints and gallons on
  their own the British size is shown as well.
- What a cup of flour, sugar or butter weighs is a usual value, not an exact one.
- "What time is it" is answered for where your phone is.
- It does not know exchange rates, and says so.
- What can be meant in two ways ("the square root of 16 plus 9", "days until 3/5", "the time in
  Georgia") is left to the model.

## For the security notes

- Nothing new is stored, and nothing is looked up on the internet: the time is the computer's clock,
  the time zones come with Node.js.
- The phone's page now sends its time zone (such as "Europe/Berlin") with each question, to the
  owner's own computer only, so that the time is right for a wearer on a journey. It is not logged
  and not stored, and its name is not passed on to the model.
- When a question is about now ("today", "tomorrow", "this year"), the date and the time where the phone is are
  added to it for the model, which has no clock. With a cloud model the cloud service therefore gets
  them with such a question. They are not shown and not kept in the conversation.
- Of the last exact answer, its result and a fingerprint are held in memory, so that "times three" goes on from
  it and never from a line of the model's or of Work IQ's.
- The question and its exact answer become part of the conversation, like any other question and
  answer, so that the next question can go on from them. With a cloud model they are therefore sent
  along with the next question, and they are forgotten when the conversation is.
- While Work IQ is on, these answers end with "(not from Work IQ)" like others that were not looked up.

## Decisions

- Numbers are kept as fractions of whole numbers, so nothing is rounded before the end. "=" stands
  before an exact result, "≈" before a rounded one.
- Shares of a bill are rounded up to the cent, so that the shares cover it.
- The result stands on the first line. A sum on one line stays whole ("15% of 80 = 12"), because it shows
  what was understood.
- Going on uses the exact result: 10 divided by 3, "times 3", is 10. After a tip it is the total, after
  a split it is one share.
- What is usually a name goes to the model, also when it looks like a sum: 9-1-1, 4-3-3, 24/7, 120/80, a
  telephone number, 4 x 4 ("4 times 4" is worked out). So does what needs brackets that nobody says
  ("10 minus 2, divided by 4") and "the difference between 911 and 999".
- Some places changed their clocks after some versions of Node.js were made. The code tests for five it knows
  of (Vancouver, Edmonton, Winnipeg, Casablanca, Havana) and leaves their time to the model if Node.js has the old rule.
- "Next Friday" means two different days to different people: both are shown.
- The dates of Chinese New Year, the Dragon Boat and the Mid-Autumn Festival are a table made from
  the Hong Kong Observatory's, for 2020 to 2050. Node.js has a Chinese calendar, but it has the New Year
  of 2027 and of 2030 on the wrong day.
- 斤, 两 and 亩 are the mainland's; with Traditional characters chosen they are left to the model, because
  they have another size in Taiwan and Hong Kong.
- `keepInTalk` (`server.mjs`) now waits its turn, so that an answer cannot land between another question and
  its answer, and does nothing when the conversation was forgotten meanwhile.
- Existing checks, also those of the lanes "look" and "touch", asked "what is two plus two" to see the model's
  answer. The model no longer gets that question, so they ask "what comes after three".
- In the order of the features, sure comes before kept and photo: a sum is a sum, whatever was kept, and also
  while a picture waits for its question.
- The three examples in the help are each tried by a check.

## What was tried, with what, and what was not

- **Checks:** `bridge/test/sure.test.mjs`, 19 checks with well over 60 sentences that have to be answered and
  well over 60 that must not be. The whole of `npm test` passes on Linux.
- **Three helpers who did not write it** looked for faults. One threw about 2,400 sentences at the sums and
  worked 1,251 results out again with another program. One did the same for times and dates, with about
  1,100 sentences and 11,000 cases. The arithmetic was right; what they found was sentences
  understood wrongly, and an afternoon taken for a morning. The third used it as a wearer in Even's
  simulator, 140 typed sentences and 44 recordings. What they found wrong was fixed. Afterwards the
  sentences of the first two were run again.
- **Nonsense:** some 400,000 random strings of words gave no crash and none took longer than 40 thousandths of
  a second.
- **Even's simulator, last version:** 14 sentences given as text (4 in Mandarin) and 7 spoken by a computer voice and
  heard by the real speech recognition. The pictures were looked at: nothing cut off, every sign drawn.
- **Speech:** of 36 English sentences in a computer voice, 23 were heard well enough to be answered. The
  other 13 were misheard and went to the model; none got a wrong exact answer.

Not tried:

- Real glasses, a real phone, a human voice, noise.
- Spoken Mandarin: no usable Chinese voice was at hand. Mandarin was tried as text only.
- Windows and macOS, and a real model in LM Studio or in the cloud: a stand-in took its place.
- Node.js 20, which the start files also allow; only Node.js 22 was used.

Known gaps: "What time is it in Portland?" and other names that two places share go to the model. So do
"choose between pizza and sushi" (say "randomly choose") and "I leave at 9:40 and it takes two hours".
