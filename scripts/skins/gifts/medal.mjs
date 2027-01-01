/* Фон вещи в карточке подарка, кадры 60 × 60: синий (редкая, заморозка), фиолетовый (эпическая), янтарный (легендарная, монеты). */
import { T, rays, strip } from './_kit.mjs'
export const W = 180, H = 60
export const scene = (env) => strip(env, 60, [[T.blue, 3], [T.vio, 9], [T.amber, 15]].map(([m, seed]) => (g) => rays(env, g, m, seed, 30, 29, 46, 54)))
