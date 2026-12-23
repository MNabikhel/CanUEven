// Made-up papers with instructions in them, and what a careful person would call their steps. Written
// before the code that finds the steps, and without looking at it. Every shop and person is invented.
//
// text      as CanUEven keeps a file after reading it (papers/read.mjs): a Word list item is "1. ..." or
//           "• ..." without its level, a table row has three spaces between its cells, \f is a new page.
// steps     copied word for word. The step's own mark is taken off ("1.", "•", "☐", "Step 1:", 第一步：).
//           Lines under a step follow it after a \n, with their own marks (a), •) and without indentation.
//           Treat any run of spaces, line breaks and page breaks as equal when comparing. In a sentence cut at
//           "then", the joining word stays with its step; only the comma or semicolon between two is left off.
//           Not steps: titles, introductions, "You need" lists, closing remarks, and warnings on a line
//           of their own. null: not clearly steps, and the app must say that it cannot tell.
// warnings  must be on the screen with one of the steps in `with`. These count from 1 in `steps`, not by
//           the number printed on the paper. A warning inside a step is in `steps` too.
// section   the heading, when only one part of the paper is meant.

const HANDBOOK = `Marlow & Finch Gifts – Staff handbook

Welcome
We are glad you are here. Ask Priya if anything in this book is unclear.

Opening the shop
Be there at 8:40. The shop opens at 9:00.

1. Switch off the alarm within 30 seconds.
2. Turn on the lights:
a) shop floor
b) window
c) stock room
3. Put £150.00 in the till.
4. Unlock the front door at 9:00.

Closing the shop
Start at 17:45, not earlier.

1. Lock the front door and turn the sign to CLOSED.
2. Count the till:
• notes first
• then coins
• leave £150.00 in the drawer
3. Put the rest in the safe.
4. Check that both back windows are shut.
5. Set the alarm and leave within 30 seconds.

Holidays
1. Ask at least 3 weeks before.
2. Write it in the calendar in the stock room.`;

const ZH_HANDBOOK = `青禾文具店员工手册

开店流程
早上8:30到店，9:00开门。

一、关闭警报器，30秒内输入密码。
二、打开店里的灯和空调，空调调到26度。
三、在收银机里放500元零钱。
四、9:00打开前门。

关店流程
晚上9:00开始，不要提前。

一、锁好前门，把牌子翻到“休息中”。
二、清点收银机：
• 先数纸币
• 再数硬币
• 留500元零钱
三、把其余的现金放进保险箱。
四、关灯，关空调。
五、打开警报器，30秒内离开。

请假
请假要提前3天告诉店长。`;

const LONG_STEP = 'Take the delivery note and go through the boxes one at a time, comparing the name, the size and the number printed on the label of each box with the line on the note, and put a small tick next to the line when all three are the same; if the number is different, write the number you counted next to the printed one and draw a circle around it, and if a box is wet, torn or has been opened before, take 2 photographs of it (one of the whole box and one of the damage) before you move it, write the word DAMAGED next to its line, and keep the box apart from the others on the red shelf by the door until Tomasz has looked at it, because the supplier only pays for damage that is reported with a photograph within 48 hours of the delivery.';

const LONG_URL = 'https://stock.example.com/warehouse/north/reports/weekly/new?template=closing-count&location=shelf-14b&year=2026&week=51&language=en&print=yes&return=overview';

export const PAPERS = [
  // ---- English -------------------------------------------------------------------------------
  {
    name: 'handbook.docx', text: HANDBOOK, section: 'Closing the shop', how: 'numbered',
    ask: ['Walk me through closing the shop', 'Take me through closing up step by step', 'Guide me through the closing steps'],
    steps: [
      'Lock the front door and turn the sign to CLOSED.',
      'Count the till:\n• notes first\n• then coins\n• leave £150.00 in the drawer',
      'Put the rest in the safe.',
      'Check that both back windows are shut.',
      'Set the alarm and leave within 30 seconds.',
    ],
    warnings: [],
    note: 'opening, closing and holidays in one paper, each list starting at 1 again; sub-bullets have lost their indentation',
  },
  {
    name: 'handbook.docx', text: HANDBOOK, section: 'Opening the shop', how: 'numbered',
    ask: ['Walk me through opening the shop', 'Show me how to open the shop, one step at a time'],
    steps: [
      'Switch off the alarm within 30 seconds.',
      'Turn on the lights:\na) shop floor\nb) window\nc) stock room',
      'Put £150.00 in the till.',
      'Unlock the front door at 9:00.',
    ],
    warnings: [],
    note: 'the same paper, the other list; a) b) c) under a step',
  },
  {
    name: 'coffee-machine.docx', how: 'numbered',
    ask: ['Walk me through cleaning the coffee machine', 'Step me through the coffee machine cleaning', 'Coffee machine cleaning, step by step please'],
    text: `Cleaning the coffee machine
Every evening. It takes 15 to 20 minutes.

Warning: the steam pipe stays hot for 30 minutes after use.

1. Press the power button for 3 seconds. The light goes orange.
2. Put 1.5 g of cleaning powder in the blind filter.
3. Run the pump for 10 seconds, 5 times. The dial should read about 9 bar, never less than 2.5 bar.
4. Rinse:
a) take the filter out
b) run clear water for 3 to 5 minutes
c) wipe the seal with a damp cloth

Never put your hand under the group head while the pump is running.

5. Soak the filters in water of 60 °C for 10 minutes. Warning: do not go above 70 °C, the coating comes off.
6. Dry everything and switch the machine off at the wall.`,
    steps: [
      'Press the power button for 3 seconds. The light goes orange.',
      'Put 1.5 g of cleaning powder in the blind filter.',
      'Run the pump for 10 seconds, 5 times. The dial should read about 9 bar, never less than 2.5 bar.',
      'Rinse:\na) take the filter out\nb) run clear water for 3 to 5 minutes\nc) wipe the seal with a damp cloth',
      'Soak the filters in water of 60 °C for 10 minutes. Warning: do not go above 70 °C, the coating comes off.',
      'Dry everything and switch the machine off at the wall.',
    ],
    warnings: [
      { text: 'Warning: the steam pipe stays hot for 30 minutes after use.', with: [1] },
      { text: 'Never put your hand under the group head while the pump is running.', with: [4, 5] },
      { text: 'Warning: do not go above 70 °C, the coating comes off.', with: [5] },
    ],
    note: 'warnings before the list, between two steps and inside one; 1.5 and 2.5 are not list marks',
  },
  {
    name: 'cold-store-closing.pdf', how: 'numbered',
    ask: ['Walk me through closing the cold store', 'Guide me through shutting the cold store'],
    text: `Harbour Lane Fish – Work instruction 12
Version 3, 14.02.2026

Closing the cold store

1. Check the thermometer. It must read between -18 and -22 °C.
2. Write the temperature and the time in the log.
3. Move every box off the floor and onto the
racks, at least 10 cm from the wall.

Page 1 of 2
\fHarbour Lane Fish – Work instruction 12
Version 3, 14.02.2026

4. Call out loudly and look behind the racks. Never close the door before you have looked: someone may be inside.
5. Close the door and pull the handle until it clicks twice.
6. Hang the key on hook 7.

Page 2 of 2`,
    steps: [
      'Check the thermometer. It must read between -18 and -22 °C.',
      'Write the temperature and the time in the log.',
      'Move every box off the floor and onto the\nracks, at least 10 cm from the wall.',
      'Call out loudly and look behind the racks. Never close the door before you have looked: someone may be inside.',
      'Close the door and pull the handle until it clicks twice.',
      'Hang the key on hook 7.',
    ],
    warnings: [{ text: 'Never close the door before you have looked: someone may be inside.', with: [4] }],
    note: 'the list runs over a page break, with a header and a footer in between that belong to no step',
  },
  {
    name: 'receipt-roll.txt', how: 'numbered',
    ask: ['Walk me through changing the receipt roll', 'Take me through changing the till roll step by step'],
    text: `CHANGING THE RECEIPT ROLL

Step 1: Open the grey lid by pushing the tab on the left.
Step 2: Take out the old roll and the plastic core.
Step 3: Put in a new roll (80 mm wide). The paper comes from underneath.
Step 4: Pull out about 5 cm of paper and close the lid.
Step 5: Press FEED once. If nothing comes out, go back to step 3.

New rolls are in the drawer under the till. A box of 20 costs £18.50.`,
    steps: [
      'Open the grey lid by pushing the tab on the left.',
      'Take out the old roll and the plastic core.',
      'Put in a new roll (80 mm wide). The paper comes from underneath.',
      'Pull out about 5 cm of paper and close the lid.',
      'Press FEED once. If nothing comes out, go back to step 3.',
    ],
    warnings: [],
    note: '"Step 1:" as the mark, "step 3" inside a sentence, and a remark after the last step',
  },
  {
    name: 'descaling.docx', how: 'headings',
    ask: ['Walk me through descaling the dishwasher', 'Guide me through descaling, one step at a time'],
    text: `Descaling the dishwasher

Do this on the first Monday of the month.

Step 1 – Empty the machine
Take out both baskets and the cutlery tray. Clean the filter under the tap.

Step 2 – Fill in the descaler
Pour 250 ml of descaler on the floor of the machine.

Wear gloves. If it touches your skin, rinse for 15 minutes.

Step 3 – Run programme 4
It takes 55 minutes at 65 °C.

Do not open the door while it runs.

Step 4 – Rinse
Run programme 1 once, empty.`,
    steps: [
      'Empty the machine\nTake out both baskets and the cutlery tray. Clean the filter under the tap.',
      'Fill in the descaler\nPour 250 ml of descaler on the floor of the machine.',
      'Run programme 4\nIt takes 55 minutes at 65 °C.',
      'Rinse\nRun programme 1 once, empty.',
    ],
    warnings: [
      { text: 'Wear gloves. If it touches your skin, rinse for 15 minutes.', with: [2] },
      { text: 'Do not open the door while it runs.', with: [3] },
    ],
    note: 'each step is a heading with a paragraph under it that belongs to it; two have a warning after that',
  },
  {
    name: 'van-check.md', how: 'bullets',
    ask: ['Walk me through the evening van check', 'Step me through checking the van'],
    text: `Evening van check

Driver: whoever drove last. Tick each one.

☐ Park in bay 6, nose out
☐ Write the mileage in the blue book
☑ Take the parcels that were not delivered back inside
☐ Check the tyres (front 2.5 bar, back 3.0 bar)
☐ Plug in the charger and wait for the green light
☐ Lock the van and hang up the key`,
    steps: [
      'Park in bay 6, nose out',
      'Write the mileage in the blue book',
      'Take the parcels that were not delivered back inside',
      'Check the tyres (front 2.5 bar, back 3.0 bar)',
      'Plug in the charger and wait for the green light',
      'Lock the van and hang up the key',
    ],
    warnings: [],
    note: 'checkboxes; one is ticked already on the paper and still is a step',
  },
  {
    name: 'closing-note.txt', how: 'lines',
    ask: ['Walk me through locking up the studio', 'Take me through locking up, step by step'],
    text: `Locking up the studio

Turn off the kiln at the red switch
Close the skylight
Empty the bin into the container outside
Set the alarm
Alarm code: 4471
Lock the door twice`,
    steps: [
      'Turn off the kiln at the red switch',
      'Close the skylight',
      'Empty the bin into the container outside',
      'Set the alarm\nAlarm code: 4471',
      'Lock the door twice',
    ],
    warnings: [],
    note: 'lines without any mark; the code is no step and must not get lost: it belongs to "Set the alarm"',
  },
  {
    name: 'parcel-returns.docx', how: 'then',
    ask: ['Walk me through taking back a parcel', 'Guide me through a parcel return'],
    text: `Taking back a parcel

First ask for the receipt and check the date: we take things back for 30 days. Then open the parcel together with the customer and look for damage. After that, scan the label and choose RETURN on the till. Finally, put the parcel on the green shelf and give the customer the slip.`,
    steps: [
      'First ask for the receipt and check the date: we take things back for 30 days.',
      'Then open the parcel together with the customer and look for damage.',
      'After that, scan the label and choose RETURN on the till.',
      'Finally, put the parcel on the green shelf and give the customer the slip.',
    ],
    warnings: [],
    note: 'one paragraph of prose with First, Then, After that, Finally',
  },
  {
    name: 'Note 3 December.txt', how: 'then',
    ask: ['Walk me through closing the shop', 'Go through closing the shop with me step by step'],
    text: 'to close the shop first count the till, then lock the back door, then set the alarm',
    steps: ['first count the till', 'then lock the back door', 'then set the alarm'],
    warnings: [],
    note: 'a spoken note: no capitals, no full stop, everything in one sentence',
  },
  {
    name: 'plum-jam.docx', how: 'numbered',
    ask: ['Walk me through the plum jam recipe', 'Walk me through making plum jam', 'Take me through the plum jam step by step'],
    text: `Aunt Rosa's plum jam

Makes 6 jars. 45 minutes.

You need:
• 1.2 kg plums
• 500 g sugar
• juice of 1 lemon
• 6 clean jars

1. Wash the plums, cut them in half and take out the stones.
2. Put the plums, the sugar and the lemon juice in a big pan. Leave for 2 hours.
3. Heat slowly, stirring all the time. Boil for
10. minutes, not longer.
4. Put a spoonful on a cold plate. If it runs, boil for 3 to 5 minutes more.
5. Fill the jars to 1 cm under the rim and close them at once.

Careful: the jam is hotter than boiling water.

6. Turn the jars upside down for 5 minutes.

Keeps for 1 year in a dark place.`,
    steps: [
      'Wash the plums, cut them in half and take out the stones.',
      'Put the plums, the sugar and the lemon juice in a big pan. Leave for 2 hours.',
      'Heat slowly, stirring all the time. Boil for\n10. minutes, not longer.',
      'Put a spoonful on a cold plate. If it runs, boil for 3 to 5 minutes more.',
      'Fill the jars to 1 cm under the rim and close them at once.',
      'Turn the jars upside down for 5 minutes.',
    ],
    warnings: [{ text: 'Careful: the jam is hotter than boiling water.', with: [5, 6] }],
    note: 'a line that begins with "10." in the middle of step 3; the list of what you need comes first and is no step',
  },
  {
    name: 'first-aid-burns.pdf', how: 'numbered',
    ask: ['Walk me through first aid for a burn', 'Guide me through treating a burn step by step'],
    text: `First aid in the workshop

Burns and scalds

Never use ice, butter or toothpaste on a burn.

1. Take the person away from the heat.
2. Hold the burn under cool running water for 20 minutes.
3. Take off rings and watches near the burn. Do not pull off anything that sticks to the skin.
4. Cover the burn loosely with cling film.
5. Call 112 if the burn is larger than the person's hand, or on the face.

Do not leave the person alone until help has come.

First-aid box: next to the sink. Last checked 03.11.2026.`,
    steps: [
      'Take the person away from the heat.',
      'Hold the burn under cool running water for 20 minutes.',
      'Take off rings and watches near the burn. Do not pull off anything that sticks to the skin.',
      'Cover the burn loosely with cling film.',
      "Call 112 if the burn is larger than the person's hand, or on the face.",
    ],
    warnings: [
      { text: 'Never use ice, butter or toothpaste on a burn.', with: [1] },
      { text: 'Do not pull off anything that sticks to the skin.', with: [3] },
      { text: 'Do not leave the person alone until help has come.', with: [5] },
    ],
    note: 'warnings before, inside and after the list, none of them with the word "Warning"',
  },
  {
    name: 'fryer.txt', how: 'numbered',
    ask: ['Walk me through emptying the fryer', 'Take me through emptying the fryer one step at a time'],
    text: `Emptying the fryer

1. Switch the fryer off at the wall.
2. Wait until the oil is below 40 °C. This takes about 3 hours.
4. Put the metal can under the tap.
5. Open the tap slowly and let the oil run out.
6. Close the tap and wipe up every drop.`,
    steps: [
      'Switch the fryer off at the wall.',
      'Wait until the oil is below 40 °C. This takes about 3 hours.',
      'Put the metal can under the tap.',
      'Open the tap slowly and let the oil run out.',
      'Close the tap and wipe up every drop.',
    ],
    warnings: [],
    note: 'number 3 is missing on the paper: five steps, and nothing may be made up for the gap',
  },
  {
    name: 'projector-part-2.docx', how: 'numbered',
    ask: ['Walk me through setting up the projector, part 2', 'Guide me through part 2 of the projector'],
    text: `Setting up the projector, part 2

Steps 1 to 3 are on the sheet in the hall.

4. Plug the black cable into HDMI 2.
5. Press SOURCE until you see HDMI 2 on the wall.
6. Turn the ring on the lens until the picture is sharp.
7. Pull the screen down to the white line.`,
    steps: [
      'Plug the black cable into HDMI 2.',
      'Press SOURCE until you see HDMI 2 on the wall.',
      'Turn the ring on the lens until the picture is sharp.',
      'Pull the screen down to the white line.',
    ],
    warnings: [],
    note: 'the list starts at 4; that steps 1 to 3 are elsewhere is said above it',
  },
  {
    name: 'deliveries.docx', how: 'numbered',
    ask: ['Walk me through taking in a delivery', 'Step me through a delivery'],
    text: `Taking in a delivery

1. Open the gate and let the driver park in bay 2.

2. ${LONG_STEP}

3. Sign the note, write the time next to your name and keep the yellow copy.`,
    steps: [
      'Open the gate and let the driver park in bay 2.',
      LONG_STEP,
      'Sign the note, write the time next to your name and keep the yellow copy.',
    ],
    warnings: [],
    note: 'one step of more than 600 characters in a single sentence: it must not be shortened',
  },
  {
    name: 'stock-count.md', how: 'numbered',
    ask: ['Walk me through the weekly stock count', 'Take me through the stock count step by step'],
    text: `Weekly stock count

1. Count shelf 14b from left to right.
2. Open this page on the tablet:
${LONG_URL}
3. Type in the numbers and press SAVE.
4. Wait for the word "Received". It can take 2 minutes.`,
    steps: [
      'Count shelf 14b from left to right.',
      `Open this page on the tablet:\n${LONG_URL}`,
      'Type in the numbers and press SAVE.',
      'Wait for the word "Received". It can take 2 minutes.',
    ],
    warnings: [],
    note: 'an address of more than 100 characters on a line of its own, part of step 2',
  },
  {
    name: 'kitchen-checklist.docx', how: 'numbered',
    ask: ['Walk me through the kitchen closing checklist', 'Go through the kitchen checklist with me step by step'],
    text: `Kitchen closing checklist

No.   What to do   When   Done
1   Turn off the ovens and the hob   21:30
2   Cover the food and write the date on it   21:40
3   Mop the floor with hot water   21:50
4   Take out the bins   22:00
5   Turn off the fan and the lights   22:05`,
    steps: [
      'Turn off the ovens and the hob   21:30',
      'Cover the food and write the date on it   21:40',
      'Mop the floor with hot water   21:50',
      'Take out the bins   22:00',
      'Turn off the fan and the lights   22:05',
    ],
    warnings: [],
    note: 'a table: numbers without a dot in the first column, a heading row that is no step, the time stays with its step',
  },
  {
    name: 'lease.pdf', how: 'unsure', steps: null, warnings: [],
    ask: ['Walk me through the lease', 'Take me through the lease step by step'],
    text: `Lease of the shop at 8 Tanner Row

1. Parties
The landlord is Oskar Lindqvist. The tenant is Marlow & Finch Gifts.

2. Term
2.1 The lease begins on 1 March 2026 and runs for 5 years.
2.2 Either party may end it with 6 months' notice in writing.

3. Rent
3.1 The rent is £1,250.00 a month, due on the 3rd working day.
3.2 The deposit is three months' rent.

4. Repairs
The tenant pays for small repairs up to £100.00 each. The landlord pays for the roof and the outer walls.

5. Pets
Dogs are allowed in the shop. Never leave them there overnight.`,
    note: 'numbered clauses, not things to do one after the other',
  },
  {
    name: 'the-lighthouse.docx', how: 'unsure', steps: null, warnings: [],
    ask: ['Walk me through the lighthouse story', 'Take me through The Lighthouse step by step'],
    text: `The Lighthouse

First there was only the fog. Mara stood on the pier and counted the seconds between two flashes, as her father had taught her.

Then the light did not come. She waited for 10 seconds, then for 20, and then she ran.

The door of the tower was open. On the stairs lay a lamp, still warm, and somebody had written a number on the wall: 1911.

Finally she reached the top. Nobody was there.`,
    note: 'First, Then and Finally tell what happened: nothing here is to be done',
  },
  {
    name: 'about-the-garden.docx', how: 'unsure', steps: null, warnings: [],
    ask: ['Walk me through looking after the roof garden', 'Guide me through the roof garden'],
    text: `Looking after the roof garden

The herbs like the morning sun and the tomatoes do better by the wall. Lena started the garden in 2023 with four boxes, and there are now eleven.

Water when the soil feels dry. In July that can be every day, in October hardly ever. The tap is behind the vents, and it drips a little.

We tried feeding every 2 weeks last year and it was too much. Some people cut the mint back hard in autumn, others leave it.

If the wind is strong, the small pots are better off inside. Ask Lena about the lemon tree.`,
    note: 'advice, history and things to do mixed in paragraphs, in no order: the app cannot tell',
  },
  {
    name: 'packing-orders.md', how: 'bullets',
    ask: ['Walk me through packing an order', 'Step me through packing an order'],
    text: `Packing an order

• Print the order and check the address
• Choose a box
  • small: up to 2 kg
  • large: up to 10 kg
• Wrap anything made of glass twice
• Put in the thank-you card, close the box and tape it in both directions
• Stick on the label and put the box in the cage before 16:30`,
    steps: [
      'Print the order and check the address',
      'Choose a box\n• small: up to 2 kg\n• large: up to 10 kg',
      'Wrap anything made of glass twice',
      'Put in the thank-you card, close the box and tape it in both directions',
      'Stick on the label and put the box in the cage before 16:30',
    ],
    warnings: [],
    note: 'bullets in Markdown: the ones further in belong to the step above them',
  },
  {
    name: 'card-refund.docx', how: 'bullets',
    ask: ['Walk me through a card refund', 'Guide me through refunding a card payment'],
    text: `Card refund

You need:
• the receipt
• the card the customer paid with
• the manager card, if it is more than £50.00

What to do:
• Press MENU, then 4, then REFUND.
• Type in the amount without a dot: 1250 is £12.50.

⚠ Check the amount twice. A refund cannot be taken back.

• Let the customer hold the card to the reader.
• Staple both slips to the receipt.

⚠ Never write down a card number.`,
    steps: [
      'Press MENU, then 4, then REFUND.',
      'Type in the amount without a dot: 1250 is £12.50.',
      'Let the customer hold the card to the reader.',
      'Staple both slips to the receipt.',
    ],
    warnings: [
      { text: '⚠ Check the amount twice. A refund cannot be taken back.', with: [2, 3] },
      { text: '⚠ Never write down a card number.', with: [4] },
    ],
    note: 'two lists with the same bullets, only the second is steps; ", then" inside a step does not cut it',
  },
  {
    name: 'about-us.docx', how: 'unsure', steps: null, warnings: [],
    ask: ['Walk me through the shop facts', 'Take me through the shop facts step by step'],
    text: `Shop facts

• Open Monday to Saturday, 9:00 to 18:00
• Two floors, 140 square metres
• Gift wrapping costs £2.50
• Parking for 6 cars behind the building
• The owner is Priya Marlow`,
    note: 'bullets that are facts: a list alone does not make steps',
  },
  {
    name: 'pool-opening.docx', how: 'numbered',
    ask: ['Walk me through opening the pool', 'Take me through opening the pool step by step'],
    text: `Opening the pool in the morning

1. Pump room
1.1 Open valve A a quarter turn.
1.2 Read the pressure. It should be 1.8 bar.
2. Water
2.1 Take a sample at the deep end.
2.2 The pH must be between 7.0 and 7.6. DANGER: never mix acid and chlorine.
3. Doors
3.1 Unlock the changing rooms.
3.2 Unlock the main door at 7:00.`,
    steps: [
      'Pump room\n1.1 Open valve A a quarter turn.\n1.2 Read the pressure. It should be 1.8 bar.',
      'Water\n2.1 Take a sample at the deep end.\n2.2 The pH must be between 7.0 and 7.6. DANGER: never mix acid and chlorine.',
      'Doors\n3.1 Unlock the changing rooms.\n3.2 Unlock the main door at 7:00.',
    ],
    warnings: [{ text: 'DANGER: never mix acid and chlorine.', with: [2] }],
    note: '1.1 and 1.2 stand under 1; 1.8 and 7.6 are measurements',
  },

  // ---- Chinese -------------------------------------------------------------------------------
  {
    name: '员工手册.docx', text: ZH_HANDBOOK, section: '关店流程', how: 'numbered',
    ask: ['一步一步带我关店', '带我走一遍关店流程', '一步步教我怎么关店'],
    steps: [
      '锁好前门，把牌子翻到“休息中”。',
      '清点收银机：\n• 先数纸币\n• 再数硬币\n• 留500元零钱',
      '把其余的现金放进保险箱。',
      '关灯，关空调。',
      '打开警报器，30秒内离开。',
    ],
    warnings: [],
    note: '开店和关店在同一份手册里，都从“一、”开始',
  },
  {
    name: '员工手册.docx', text: ZH_HANDBOOK, section: '开店流程', how: 'numbered',
    ask: ['一步一步带我开店', '带我走一遍开店流程'],
    steps: [
      '关闭警报器，30秒内输入密码。',
      '打开店里的灯和空调，空调调到26度。',
      '在收银机里放500元零钱。',
      '9:00打开前门。',
    ],
    warnings: [],
    note: '同一份手册的另一段；第四步的文字以时间开头',
  },
  {
    name: '咖啡机清洗.docx', how: 'numbered',
    ask: ['一步一步带我清洗咖啡机', '带我走一遍咖啡机清洗'],
    text: `咖啡机清洗

每天打烊后做，需要15到20分钟。

注意：蒸汽管用完后30分钟内仍然很烫。

1、长按电源键3秒，等灯变成橙色。
2、在盲碗里放1.5克清洁粉。
3、开泵10秒，重复5次。压力不能低于2.5巴。
4、用清水冲洗3至5分钟。

切勿在开泵时把手伸到冲煮头下面。

5、把滤碗放进60℃的水里泡10分钟。注意：水温不要超过70℃。
6、擦干所有零件，拔掉插头。`,
    steps: [
      '长按电源键3秒，等灯变成橙色。',
      '在盲碗里放1.5克清洁粉。',
      '开泵10秒，重复5次。压力不能低于2.5巴。',
      '用清水冲洗3至5分钟。',
      '把滤碗放进60℃的水里泡10分钟。注意：水温不要超过70℃。',
      '擦干所有零件，拔掉插头。',
    ],
    warnings: [
      { text: '注意：蒸汽管用完后30分钟内仍然很烫。', with: [1] },
      { text: '切勿在开泵时把手伸到冲煮头下面。', with: [4, 5] },
      { text: '注意：水温不要超过70℃。', with: [5] },
    ],
    note: '“1、”作编号；警告在步骤之前、之间和里面',
  },
  {
    name: '换收据纸.txt', how: 'numbered',
    ask: ['一步一步教我换收据纸', '带我一步步换收据纸'],
    text: `换收据纸

第一步：按左边的卡扣，打开灰色盖子。
第二步：取出旧纸卷和塑料芯。
第三步：放入新纸卷（宽80毫米），纸从下面出来。
第四步：拉出约5厘米纸，合上盖子。
第五步：按一次“进纸”。如果没有出纸，回到第三步。

新纸卷在收银台下面的抽屉里，一盒20卷，68元。`,
    steps: [
      '按左边的卡扣，打开灰色盖子。',
      '取出旧纸卷和塑料芯。',
      '放入新纸卷（宽80毫米），纸从下面出来。',
      '拉出约5厘米纸，合上盖子。',
      '按一次“进纸”。如果没有出纸，回到第三步。',
    ],
    warnings: [],
    note: '第一步、第二步；句子里还提到“第三步”，那里不能断开',
  },
  {
    name: '冷库关闭.pdf', how: 'numbered',
    ask: ['一步一步带我关冷库', '带我走一遍冷库关闭流程'],
    text: `海港鲜鱼行 作业指导书 12号
2026年2月14日 第3版

冷库关闭流程

1. 查看温度计，应在-18℃到-22℃之间。
2. 在记录本上写下温度和时间。
3. 把地上的箱子全部搬到架子上，离墙至少10厘米。

第1页 共2页
\f海港鲜鱼行 作业指导书 12号
2026年2月14日 第3版

4. 大声喊一遍，并查看架子后面。没有确认里面没人之前，切勿关门。
5. 关上门，拉把手直到响两声。
6. 把钥匙挂在7号钩上。

第2页 共2页`,
    steps: [
      '查看温度计，应在-18℃到-22℃之间。',
      '在记录本上写下温度和时间。',
      '把地上的箱子全部搬到架子上，离墙至少10厘米。',
      '大声喊一遍，并查看架子后面。没有确认里面没人之前，切勿关门。',
      '关上门，拉把手直到响两声。',
      '把钥匙挂在7号钩上。',
    ],
    warnings: [{ text: '没有确认里面没人之前，切勿关门。', with: [4] }],
    note: '列表跨页，中间有页眉和页脚；“切勿”在句子中间',
  },
  {
    name: '送货车检查.md', how: 'bullets',
    ask: ['一步一步带我检查送货车', '带我一步步做送货车检查'],
    text: `送货车晚间检查

☐ 停在6号车位，车头朝外
☐ 把里程写进蓝色本子
☑ 把没送出去的包裹搬回店里
☐ 检查胎压（前轮2.5巴，后轮3.0巴）
☐ 插上充电器，等绿灯亮
☐ 锁车，挂好钥匙`,
    steps: [
      '停在6号车位，车头朝外',
      '把里程写进蓝色本子',
      '把没送出去的包裹搬回店里',
      '检查胎压（前轮2.5巴，后轮3.0巴）',
      '插上充电器，等绿灯亮',
      '锁车，挂好钥匙',
    ],
    warnings: [],
    note: '方框清单，有一项已经打了勾，仍然是一步',
  },
  {
    name: '画室锁门.txt', how: 'lines',
    ask: ['一步一步带我锁画室', '带我走一遍画室锁门'],
    text: `画室锁门

关掉红色开关，停窑炉
关好天窗
把垃圾倒进外面的大桶
打开警报器
警报密码：4471
把门锁两圈`,
    steps: [
      '关掉红色开关，停窑炉',
      '关好天窗',
      '把垃圾倒进外面的大桶',
      '打开警报器\n警报密码：4471',
      '把门锁两圈',
    ],
    warnings: [],
    note: '没有任何编号；密码不是一步，要跟着“打开警报器”',
  },
  {
    name: '退货.docx', how: 'then',
    ask: ['一步一步带我办退货', '带我走一遍退货'],
    text: `办理退货

首先请顾客出示小票，核对日期，30天内可以退。然后和顾客一起打开包裹，看有没有损坏。接着扫描标签，在收银机上选“退货”。最后把包裹放到绿色架子上，把回执交给顾客。`,
    steps: [
      '首先请顾客出示小票，核对日期，30天内可以退。',
      '然后和顾客一起打开包裹，看有没有损坏。',
      '接着扫描标签，在收银机上选“退货”。',
      '最后把包裹放到绿色架子上，把回执交给顾客。',
    ],
    warnings: [],
    note: '一段话：首先、然后、接着、最后',
  },
  {
    name: '语音笔记.txt', how: 'then',
    ask: ['一步一步带我关店', '带我一步步关店'],
    text: '关店的时候先数收银机里的钱，然后锁后门，然后打开警报器',
    steps: ['先数收银机里的钱', '然后锁后门', '然后打开警报器'],
    warnings: [],
    note: '口述的笔记，一句话，没有句号',
  },
  {
    name: '红烧肉.docx', how: 'numbered',
    ask: ['一步一步教我做红烧肉', '带我一步步做红烧肉'],
    text: `外婆的红烧肉

4人份，约90分钟。

材料：
• 五花肉800克
• 冰糖30克
• 生抽2勺，老抽1勺
• 姜3片

做法：
1. 五花肉切成3厘米的方块，冷水下锅，煮开后再煮
2. 分钟，捞出洗净。
2. 小火把冰糖炒到琥珀色。
3. 放入肉块翻炒，加姜、生抽和老抽。
4. 加热水没过肉，小火炖60分钟。注意：中途不要加冷水。
5. 开大火收汁，约5至8分钟，不停翻动。

小心：糖汁很烫，会溅出来。`,
    steps: [
      '五花肉切成3厘米的方块，冷水下锅，煮开后再煮\n2. 分钟，捞出洗净。',
      '小火把冰糖炒到琥珀色。',
      '放入肉块翻炒，加姜、生抽和老抽。',
      '加热水没过肉，小火炖60分钟。注意：中途不要加冷水。',
      '开大火收汁，约5至8分钟，不停翻动。',
    ],
    warnings: [
      { text: '注意：中途不要加冷水。', with: [4] },
      { text: '小心：糖汁很烫，会溅出来。', with: [5] },
    ],
    note: '换行后的“2. 分钟”正好像下一步的编号，但不是；材料不是步骤',
  },
  {
    name: '烫伤急救.pdf', how: 'numbered',
    ask: ['一步一步带我处理烫伤', '带我走一遍烫伤急救'],
    text: `车间急救

烫伤的处理

切勿在伤口上涂牙膏、酱油或冰块。

（1）让伤者离开热源。
（2）用流动的凉水冲20分钟。
（3）取下伤处附近的戒指和手表。粘在皮肤上的衣物不要硬撕。
（4）用保鲜膜松松地盖住伤处。
（5）伤处比手掌大，或者在脸上，马上打120。

警告：救护人员到来之前，不要让伤者独自待着。

急救箱在水池旁边，2026年11月3日检查过。`,
    steps: [
      '让伤者离开热源。',
      '用流动的凉水冲20分钟。',
      '取下伤处附近的戒指和手表。粘在皮肤上的衣物不要硬撕。',
      '用保鲜膜松松地盖住伤处。',
      '伤处比手掌大，或者在脸上，马上打120。',
    ],
    warnings: [
      { text: '切勿在伤口上涂牙膏、酱油或冰块。', with: [1] },
      { text: '粘在皮肤上的衣物不要硬撕。', with: [3] },
      { text: '警告：救护人员到来之前，不要让伤者独自待着。', with: [5] },
    ],
    note: '全角括号编号；警告在列表前、步骤里和最后一步之后',
  },
  {
    name: '關店須知.docx', how: 'numbered',
    ask: ['一步一步帶我關店', '帶我走一遍關店', '一步步教我怎麼關店'],
    text: `小雨茶舖 關店須知

晚上9:30開始。

一、鎖好前門，把牌子翻到「休息中」。
二、清點收銀機，留下2,000元零錢。
三、倒掉剩下的茶，洗茶桶：
（1）用80℃熱水沖洗
（2）倒扣晾乾
警告：熱水會燙傷，請戴手套。
四、關燈，關冷氣。
五、開啟警報器，30秒內離開。`,
    steps: [
      '鎖好前門，把牌子翻到「休息中」。',
      '清點收銀機，留下2,000元零錢。',
      '倒掉剩下的茶，洗茶桶：\n（1）用80℃熱水沖洗\n（2）倒扣晾乾',
      '關燈，關冷氣。',
      '開啟警報器，30秒內離開。',
    ],
    warnings: [{ text: '警告：熱水會燙傷，請戴手套。', with: [3] }],
    note: '繁體字；第三步下面有（1）（2），警告緊跟其後',
  },
  {
    name: '洗碗機除垢.docx', how: 'headings',
    ask: ['一步一步帶我幫洗碗機除垢', '帶我走一遍洗碗機除垢'],
    text: `洗碗機除垢

每個月第一個星期一做一次。

第一步 清空機器
取出兩個碗籃和餐具盤，濾網用水沖乾淨。

第二步 倒入除垢劑
在機器底部倒入250毫升除垢劑。

注意：請戴手套。沾到皮膚要沖水15分鐘。

第三步 執行4號程序
65℃，需要55分鐘。

第四步 沖洗
空機執行一次1號程序。`,
    steps: [
      '清空機器\n取出兩個碗籃和餐具盤，濾網用水沖乾淨。',
      '倒入除垢劑\n在機器底部倒入250毫升除垢劑。',
      '執行4號程序\n65℃，需要55分鐘。',
      '沖洗\n空機執行一次1號程序。',
    ],
    warnings: [{ text: '注意：請戴手套。沾到皮膚要沖水15分鐘。', with: [2] }],
    note: '繁體字；每一步是一個標題，下面一段屬於它；「第一個星期一」不是第一步',
  },
  {
    name: '店面租约.pdf', how: 'unsure', steps: null, warnings: [],
    ask: ['带我走一遍租约', '一步一步带我看租约'],
    text: `店面租赁合同

第一条 双方
出租人：林国栋。承租人：青禾文具店。

第二条 期限
租期自2026年3月1日起，共5年。任何一方解约须提前6个月书面通知。

第三条 租金
每月租金8,500元，每月3日前支付。押金为三个月租金。

第四条 维修
200元以下的小修由承租人负担，屋顶和外墙由出租人负担。`,
    note: '合同条款有编号，但不是要依次做的事',
  },
  {
    name: '屋顶菜园.docx', how: 'unsure', steps: null, warnings: [],
    ask: ['带我走一遍屋顶菜园', '一步一步教我照顾屋顶菜园'],
    text: `屋顶菜园

香草喜欢早上的太阳，番茄靠墙长得更好。小满2023年开始种的时候只有四个箱子，现在有十一个。

土干了就浇水。七月可能天天要浇，十月几乎不用。水龙头在通风口后面，有点漏水。

去年试过两周施一次肥，太多了。薄荷有人秋天剪得很短，也有人不剪。

风大的时候，小花盆放在里面比较好。柠檬树的事请问小满。`,
    note: '建议、往事和要做的事混在一起，没有先后，看不出步骤',
  },
  {
    name: '后厨清单.docx', how: 'numbered',
    ask: ['一步一步带我过一遍后厨清单', '带我走一遍后厨清单'],
    text: `后厨打烊清单

序号   工作   时间   完成
1   关掉烤箱和炉灶   21:30
2   盖好食物，写上日期   21:40
3   用热水拖地   21:50
4   倒垃圾   22:00
5   关排风扇和灯   22:05`,
    steps: [
      '关掉烤箱和炉灶   21:30',
      '盖好食物，写上日期   21:40',
      '用热水拖地   21:50',
      '倒垃圾   22:00',
      '关排风扇和灯   22:05',
    ],
    warnings: [],
    note: '表格：第一列是编号，表头不是步骤，时间要跟着它的步骤',
  },
];

// Near in sound or in words, and still ordinary questions, also when all the papers above are there.
export const NOT_WALKS = [
  'How do I close a bank account?',
  'What does walking do for your health?',
  'Walk me through the French Revolution',
  'What time does the shop close?',
  'What is the alarm code?',
  'How long do I hold a burn under water?',
  'How many steps are there in a marathon?',
  'How many steps should I walk a day?',
  'What is the next step for the economy?',
  'Who guided Dante through hell?',
  'Is there a good walk near the harbour?',
  'Guide me through the history of coffee',
  'What does "step by step" mean in French?',
  'Who opened the first coffee shop in Vienna?',
  'What is a walk-through shower?',
  'Why do shops close on Sundays in Germany?',
  'How hot does the water for the filters have to be?',
  'What does the lease say about dogs?',
  'Take me home',
  'Explain how a coffee machine works',
  '怎么注销银行账户？',
  '走路对身体有什么好处？',
  '带我了解一下法国大革命',
  '店几点关门？',
  '警报密码是多少？',
  '一天走多少步比较好？',
  '下一步经济会怎么样？',
  '“一步一步”用英语怎么说？',
  '红烧肉是哪里的菜？',
  '附近有什么适合散步的地方？',
  '第一步踏上月球的人是谁？',
  '租約裡的押金是多少？',
];
