# Confirmed faults of round 1, for the lane along (read only; this branch is never merged)

(6) "帮我记着钥匙在抽屉里" is not kept, and the AI's "我已经记住了" stands there with no warning
where: bridge/features/chinese/lists.mjs lines 167 and 168 (keep) and bridge/assistant/meant.mjs line 123 (SHORT, used at line 151)
proof: Notes on. 帮我记着钥匙在抽屉里, 幫我記著鑰匙在抽屜裡 and 记着牛奶在冰箱里 went to the model; 帮我记着，…, 你帮我记着… and 帮我记住… all ask 要记下这个吗？ With a stand-in answer, six claims were shown without a warning: 我已经记住了：…, 已记住, 已为你记录：…, 我已经记住了。, 已经记住了，…, 我已经帮你记下了，… Correction to the report: a bare 已经帮你记下了。 and 我会记住… do get 什么都没有做. Files z1.txt and z4.txt.
repair: First: let a sentence that begins with 记着 or 記著 be offered as a note (帮我 is already cut off by then). Tried in my copy: both scripts ask 要记下这个吗？, 帮我记着点时间 and 记着…方法有哪些 stay with the model; chinese (11), kept (39) and kept-words (12) still pass. Second, not tried: count 记住了, 已记住 and 已为你记录 as a claim after a sentence with 记.

(9) '把鸡蛋删掉，不行，别删' deletes the eggs: 别 with its verb behind an order to delete is not understood as taking it back
where: bridge/features/reminders.mjs, TAKING (lines 625-626)
proof: Real server and real glasses code (z1.txt, z1-whole.out). All eight sentences were carried out: 已去掉：鸡蛋 / 面包 / 酱油 / 苹果 / 香蕉 / 葱 / 牛奶, 已打勾：大米. In the same run '删掉面包，不行' and '把酱油删掉，先别' gave 你收回了，所以什么都没有做. 撤销 can bring back the last one.
repair: Add to TAKING: (先|还是)?(别|不要)(删|划|拿|去|清|停|取消|勾)(掉|了)*, plus 等等 and a 不 before a comma, in both scripts. I tried this in a copy: all eight sentences are taken back, '把酱油去掉，不对，别去掉' too, and the reminders, taking-back, takeback-list and traditional checks stay green.

(11) With Traditional characters chosen, the shopping list, the timer and the interpreter still show Simplified words
where: bridge/features/chinese/lists.mjs titleOf() (line 40); bridge/glasses/menu.js withHold() (line 36); the interpreter's language names and its note about small models
proof: Real page in Chromium with Traditional saved, phone in zh-TW and again in English, same result (p3.mjs, p3-whole.out). '购物清单 0/3', '要刪除购物清单嗎？', '购物清单：還剩 3 項' on the first screen, '說「撤銷」找回购物清单', '行李清单'. Timer and ringing timer: '輕點：暫停 按住：说话 上下滑：加減1分鐘'. Interpreter: '英语, 西班牙语, 法语, 德语...', '日语和中文', and a whole sentence, '小模型翻译日语效果较差，请核对意思。请说短句。'. I did not check the 連接 sentence with 里.
repair: withHold(): look for 輕點/點兩下 before 上滑/下滑, which are written the same in both scripts. Tried in a copy, it gives 按住：說話, and Simplified stays right. Put the list title through the chosen script before it is sent, and the interpreter's names and note through the same conversion (not built by me).

(18) "删掉第二个" answers "清单上没有第二个" although the list has three lines
where: bridge/talk/list.mjs line 27 (ZH_PLACE) and lines 219 to 225
proof: 购物清单：牛奶、鸡蛋和面包. Then 删掉第二个 and 去掉第二个: 清单上没有第二个。 打勾第一个: 清单上没有第一个。 划掉第一个 and 删掉第一个 work. In English "check off number two" says "There is no number two on this list." and "remove the second item" goes to the AI. File z2.txt.
repair: Let ZH_PLACE take 第一 to 第十 and 打勾, and use the number as the line. Tried in my copy, two lines: the second line goes, 打勾第二个 ticks it, and 第五个 of two lines still says there is none. understand-list (15) and second-reading-lists (7) still pass. For a list kept behind the display it must stay with first and last, which I did not check.

(19) "加两个苹果" is not understood while a list is open
where: The short add orders for a list: bridge/talk/list.mjs (ZH_LONE) and bridge/talk/on-list.mjs (things)
proof: List open. 加苹果: 已加上：苹果。 加两个苹果, 加两瓶水 and 加三个鸡蛋 went to the model and showed 什么都没有做。以下只是回答：… English "add two apples" works. File z2.txt.
repair: With a list on the display, take 加 + number + measure word + thing as a line, and keep 加两分钟 for timers and 加两分 for scores. Not tried.

(28) '鸡蛋别删' and '别把牛奶删了' are answered with '清单上没有鸡蛋别' and '清单上没有别把牛奶'
where: bridge/talk/list.mjs, bridge/talk/on-list.mjs
proof: z1-whole.out: 清单上没有鸡蛋别。 / 清单上没有牛奶别。 / 清单上没有别把牛奶。 / 清单上没有别去掉。 Nothing is deleted in any of them. '别删鸡蛋' goes to the AI and changes nothing.
repair: When the name found for an order to take off begins with 别/不要, or ends with 别 right before the verb, treat the sentence as a refusal and change nothing. The repair of the first Chinese fault already cures '把酱油去掉，不对，别去掉' (tried in a copy), but not the other three.