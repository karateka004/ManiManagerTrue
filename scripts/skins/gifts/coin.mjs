/* Монета 24 × 24: ободок, звезда. Ещё её берёт лист нового уровня. */
import { strip } from './_kit.mjs'
export const W = 24, H = 24
export const scene = (env) => strip(env, 24, [(g, k) => { const l = env.layer(24, 24); k.star(l); g.draw(l) }])
