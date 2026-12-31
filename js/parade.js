// 2体のロボットの登場から退場までの予定表。配置（solveSet）ごとに1回作り、カメラ、羊の変身、周期の計算にも使う。
import { botPlan } from './robot.js';
import { dogPlan } from './dog.js';
import { rocketPlan } from './rocket.js';
import { closingPlan } from './closing.js';

/** set に bot、dog、ship（ロケット）、run、closing（羊の退場）を書き足す。run.back: カメラを下げ始める / run.out: ヒューマノイドが袖へ消える / run.end: 2体とも消えて、カメラが戻る */
export function parade(set) {
  set.bot = botPlan(set); set.dog = dogPlan(set, set.bot.seq[2].from + 100, set.bot.meet); set.ship = rocketPlan(set); set.closing = closingPlan(set);
  set.run = { back: Math.min(set.bot.down, set.dog.down) - 300, out: set.bot.ms, end: Math.max(set.bot.ms, set.dog.ms) + 900 }; return set;
}
