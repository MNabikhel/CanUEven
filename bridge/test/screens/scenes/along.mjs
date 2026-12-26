// What was taken along (glasses/along-shapes.js): every kind of card, in both languages, short and long.
import { cardOf, shapesOf } from '/glasses/along-shapes.js';
const LONG = 'The delivery entrance is on the north side of the building, behind the car park. Ring the lower bell twice and wait; the upper one belongs to the neighbours.\n\nThe lift stops on the second floor only between eight and ten. After that, take the stairs beside the kitchen, turn left at the top and go through the glass door. The meeting room is the third one on the right, with the yellow sign. If it is locked, the key hangs in the kitchen, in the cupboard over the sink, on the hook with the number 14.';
const ZH = '送货入口在大楼北侧，停车场后面。请按两次下面的门铃，然后稍等；上面的门铃是邻居家的。\n\n电梯只在八点到十点之间停二楼。之后请走厨房旁边的楼梯，上楼后左转，穿过玻璃门。会议室是右边第三间，门上有黄色标志。如果门锁着，钥匙挂在厨房水槽上方的柜子里，写着数字 14 的钩子上。如果没有找到，请到一楼前台询问，工作人员会帮助你。会议结束后请把钥匙放回原处，并关掉灯和投影仪。';
const EN = { code: 'Room B2.14, door code 0917#', phone: '+49 30 23125 014', price: '1.234,56 €', people: '12 people', figures: 'Revenue\t1,204,500 €\nCosts\t980,310 €\nMargin\t18.6 %', six: 'January\t4,210\nFebruary\t3,980\nMarch\t4,655\nApril\t4,120\nMay\t4,870\nJune\t5,015',
  codes: 'Front door: 4711#\nGarage: 0917', list: '- Book the room\n- Print the badges\n- Order coffee for the people who come from far away\n- Test the microphone\n- Collect the keys', agenda: '09:00 Welcome\n09:15 Figures of the last quarter\n10:00 Break\n10:20 Next steps', address: 'Beispiel & Co.\nMusterweg 12\n01234 Beispielstadt', word: 'Hinterhof', url: 'https://example.com/a/very/long/way/to/the/document/that-nobody-can-remember?id=4711', long: LONG };
const CN = { code: '门禁码 0917#', phone: '电话：138 0000 0000', price: '¥12,800', figures: '收入：120万元\n成本：98万元\n利润：22万元', list: '• 预订会议室\n• 打印名牌\n• 准备咖啡\n• 测试麦克风', agenda: '09:00 欢迎\n09:15 上季度数据\n10:00 休息', address: '示例市样例区\n测试路 12 号 3 楼', long: ZH };
export default function make({ add }) {
  for (const [lang, all] of [['en', EN], ['zh', CN], ['zh-Hant', { figures: '收入：120萬元\n利潤：22萬元' }]]) for (const [name, text] of Object.entries(all)) {
    const card = cardOf(text), steps = name === 'figures' ? [0, 2] : name === 'list' ? [0, 2] : name === 'long' ? [0, card.screens - 1] : [0];
    for (const screen of steps) { const { shapes, bottom, words } = shapesOf(card, { lang, screen, at: 0, of: 3, ticked: name === 'list' && screen ? [0, 1] : [] }); add(`along-${name}-${screen}`, lang, { text: words.join('\n'), picture: { shapes, bottom } }, card.kind); }
  }
}
