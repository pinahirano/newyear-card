// ヒューマノイド2体の登場から退場までの予定表。配置（solveSet）ごとに1回作り、カメラ、羊の変身、周期の計算にも使う。
import { botPlans } from './robot.js';
import { rocketPlan } from './rocket.js';
import { closingPlan } from './closing.js';

let beat = 60000 / 170;
/** 踊りを合わせる曲の、1拍のミリ秒。変わったら true */
export const tempo = (ms) => ms !== beat && ((beat = ms), true);
/** set に bots、ship（ロケット）、run、closing（羊の退場）を書き足す。run.back: カメラを下げ始める / run.dance, run.leave: 踊りの始まりと終わり / run.out: 2体が袖へ消える / run.end: カメラが戻る */
export function parade(set) {
  const { bots, dance, count, leave, ms } = botPlans(set, beat); set.bots = bots; set.ship = rocketPlan(set); set.closing = closingPlan(set);
  set.run = { back: Math.min(...bots.map((b) => b.down)) - 300, dance, count, leave, out: ms, end: ms + 900 }; return set;
}
