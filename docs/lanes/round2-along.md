# Confirmed faults of round 2 (tested on 7f1efdf5), for: along. Read only; this branch is never merged.

(22) [small] The answers to the password question do not look like buttons
where: bridge/panel/along.js line 63; .care and .btn in bridge/panel.html
proof: Pasted a made-up password on Home. The notice and both buttons have the same ground, rgb(236,238,239), and rgb(42,46,49) in the dark. Partly softened: 'Keep it here' gets the keyboard at once and has a clear frame around it, so the safe answer does look like a button. 'Send it' is only bold words. Picture shots/e3-1200.png. I did not try the notice for the eighth card.
in 6b693315: The question is new. The same two styles already stood together there.
repair: One style line: .care .btn:not(.next) { background: var(--paper); }. Tried in light and dark, both then look like buttons (shots/m3.png). It also reaches the other notices with buttons, so look at those once.
worth it: Yes, one line at a place where a password may leave the computer.

(31) [small] "Take it along" button touches the first card
where: bridge/panel/along.js, STYLE.field
proof: Measured gap of 0 px between the button row and the first card at 1200 and at 390 wide. In the picture rv-work/verdict-half1/eye/shots/e-1200-field.png the grey button sits on the black card. It looks unfinished, but nothing is unusable.
in 6b693315: No, new.
repair: marginBottom: '24px' in STYLE.field, as STYLE.care has.
worth it: Yes. One line without risk.

(30) [small] On the phone, the line that says what a card's code is for can hardly be read
where: bridge/glasses/phone.js, paintOn (light 4 is painted one to one)
proof: "Room B2.14, door code 0917#" taken along, phone page at 390 wide. "With you" and "Room B2.14, door code" are rgb(21,64,38) on black, a contrast of 1.79 to 1. The code itself is 14.16 to 1 and the touches line 4.28 to 1. In the picture shots/e-phone.png under rv-work/verdict-half1/eye the line is nearly invisible. On the glasses' picture and on the computer's picture it can be read.
in 6b693315: The painting function is the same in 6b693315, for apps drawn with light 4. The cards are new, and there the faint line carries the meaning.
repair: Lift the faint levels in that paintOn, as the computer's picture does (asTheySee in panel/picture.js). Look at a few app pictures on the phone afterwards. Not tried.
worth it: Yes. One place, and the phone is what many people look at while they try this.

(21) [small] The new code to scan sticks out of its column on both sides
where: bridge/panel.html line 155, #qr (width 122.7%, margin -11.35%)
proof: Measured: black squares from 866 to 1166 in a column of 872 to 1160 at 1200 wide, and 19 to 269 in 24 to 264 at 390. The code is now 53 units wide. In 6b693315 it was 41 units and stood 2 px inside the column. Nothing is cut off. Scanning was not tested.
in 6b693315: No, not visibly: the style line is the same, but the shorter code fitted.
repair: width 117.8% and margin -8.9%. Tried: exactly 872 to 1160 and 24 to 264. For a code of any length, work it out from the picture's size. Do not cut the white border away, as the tester suggests first: on the dark screen the code would lose the light edge that phones need.
worth it: Yes, two numbers. Few people would notice it.

(25) [small] 他一天到晚都在喝茶 ("he drinks tea all day long") is saved in Coffee Round as a person
where: bridge/glassapps/included/coffee-round/about.json (hears "{name}(爱喝|要喝|喝){text}") and the name cleaning in its app.js
proof: 他一天到晚都在喝茶, 我爸天天在家喝茶 and 小王老在办公室喝咖啡 each give "记下了" and a person of that name. "Open coffee round" then shows "他一天到晚都在's turn to make". 小王喝茶 is kept rightly, 他喝茶 is not taken, and the English "My dad drinks tea all day" is answered normally. Rated lower than reported: it needs somebody to say this while talking to the glasses, the card shows at once what was kept, and "上滑：撤回" (swipe up) takes it back. Script: rv-work/verdict-half1/s7.mjs.
in 6b693315: Yes, the same.
repair: In Coffee Round, refuse a name that holds 天天, 一天到晚, 老在, 都在, 在家, 在办公室, 整天 or 总, or that begins with 他, 她 or 我. One pattern. Not tried.
worth it: Cheap and safe, so fine to take along. Not needed for the release.
