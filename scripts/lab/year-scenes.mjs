import { tower } from '../../src/components/year/px/tower.ts'
import { shop } from '../../src/components/year/px/shop.ts'
import { peaks } from '../../src/components/year/px/peaks.ts'
import { lake } from '../../src/components/year/px/lake.ts'
import { hoard } from '../../src/components/year/px/hoard.ts'
import { truck } from '../../src/components/year/px/truck.ts'
const COL = ['#E97373', '#F4A261', '#6FA8DC', '#E29CC3', '#7BC47F', '#F2C14E', '#B48EAD']
export function build(name, W, H, d) {
  if (name === 'tower') return tower(W, H, d)
  if (name === 'finale') return tower(W, H, d, true)
  if (name === 'shop') return shop(W, H, { thing: process.env.THING ?? 'cup', count: +(process.env.N ?? 127) })
  if (name === 'peaks') return peaks(W, H, { months: [0.45, 0.38, 0.6, 0.42, 0.55, 0.7, 0.62, 1, 0.5, 0.58, 0.66, 0.84] })
  if (name === 'truck') return truck(W, H, { boxes: Array.from({ length: +(process.env.N ?? 9) }, (_, i) => ({ size: [1, 0.5, 0.36, 0.3, 0.2, 0.15, 0.1, 0.08, 0.05][i % 9], color: COL[i % COL.length] })) })
  if (name === 'lake') return lake(W, H, { days: +(process.env.N ?? 42) })
  if (name === 'hoard') return hoard(W, H, { share: +(process.env.N ?? 0.34) })
  throw new Error('нет сцены ' + name)
}
