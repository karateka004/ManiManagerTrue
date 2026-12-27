/**
 * Награды «Дороги достижений» (роудпасс).
 *
 * Пять типов косметики, которую можно НАДЕТЬ (equip):
 *   - accent — акцентная палитра приложения (меняет CSS-переменные --brand-*);
 *   - title  — косметический титул в профиле;
 *   - frame  — рамка вокруг аватара (с 2.1 бывают живые: вращение, дыхание);
 *   - card   — обложка тёмной карты-героя (баланс на Главной, уровень);
 *   - effect — эффект при записи операции (искры, монетки, конфетти).
 *
 * У каждой награды есть рарность и уровень разблокировки: «просто так всё
 * быть не должно» — крутое открывается только с ростом уровня.
 * Прогресс по уровням идёт от активности (XP), см. lib/levels.ts.
 */

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary'
export type RewardKind = 'accent' | 'title' | 'frame' | 'card' | 'effect'

/**
 * Особая рамка (см. components/rewards/FrameRing и styles/skins.css):
 *   spin  — кольцо медленно вращается;
 *   pulse — дышит цветом акцента;
 *   week  — семь сегментов, закрашены дни текущей серии (данные, а не узор);
 *   garland — огоньки гирлянды по кругу, перемигиваются (2.12, адвент).
 * Анимируется только на крупном аватаре (от 56 px): на 40 px движение не
 * разглядеть, и оно читается как мельтешение.
 */
export type FrameAnim = 'spin' | 'pulse' | 'week' | 'garland'

/** Эффект записи операции (см. lib/saveEffect.ts). */
export type SaveEffect = 'none' | 'sparks' | 'confetti' | 'stars' | 'snow' | 'coins'

export interface RarityMeta {
  label: string
  /** Цвет рамки/акцента бейджа рарности. */
  color: string
}

export const RARITY: Record<Rarity, RarityMeta> = {
  common: { label: 'Обычная', color: '#94A3B8' },
  rare: { label: 'Редкая', color: '#3B82F6' },
  epic: { label: 'Эпическая', color: '#A855F7' },
  legendary: { label: 'Легендарная', color: '#F59E0B' },
}

/** Полная палитра акцента: 10 RGB-триплетов «r g b» для --brand-50..900. */
export type AccentPalette = Record<50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900, string>

export interface RewardDef {
  id: string
  kind: RewardKind
  /**
   * Название и описание (`hint`) — в словаре раздела lib/dict/items.ts
   * (`reward.<id>.name` / `.hint`, ru и en); в каталоге их нет: каталог едет в
   * стартовом чанке (надетое рисуется с первого кадра), а тексты нужны только
   * экранам наград. Исключение — новогодняя коллекция: её name/hint/en живут
   * здесь, translate берёт их отсюда (rewardText в lib/i18n.ts). Сверяет
   * scripts/test-advent.mjs.
   */
  name?: string
  rarity: Rarity
  /** Уровень, с которого награда разблокирована. */
  unlockLevel: number
  /**
   * Для титулов за уровень — сколько нужно дней учёта (lib/prizes: trackedDays),
   * второе условие вдобавок к уровню. XP набивается пачкой операций за вечер,
   * а дни — нет.
   */
  unlockDays?: number
  /** Короткое описание для витрины (см. name). */
  hint?: string
  /**
   * Откуда берётся награда. Не задано — обычный товар магазина (за монеты);
   * 'level' — выдаётся бесплатно по достижении unlockLevel (экран «Титулы уровня»);
   * 'gift' — персональный подарок от команды (PERSONAL_GIFTS), в магазине не виден;
   * 'quest' — награда особого задания (QuestDef.reward), выдаётся вместе с его XP;
   * 'advent' — новогодняя коллекция: только из окошек адвент-календаря (lib/advent);
   * 'path' — вещь «Пути»: награда за уровень 11–30 (lib/prizes).
   */
  source?: 'level' | 'gift' | 'quest' | 'advent' | 'path'
  /**
   * Для title — текст титула: только у новогодней коллекции (длину сверяет
   * test-advent). У остальных титул на экране — название из словаря (см. name).
   */
  title?: string
  /** Для accent — палитра. */
  palette?: AccentPalette
  /** Для frame — CSS-стиль кольца (применяется к аватару через style.background для ring). */
  frame?: { ring: string; glow?: string; anim?: FrameAnim; ring2?: string }
  /** Для card — id обложки: класс `skin-<id>` на .hero-surface ('' — классика). */
  card?: string
  /** Для effect — что проигрывается при записи операции. */
  effect?: SaveEffect
  /** Своя цена в монетах; нет — по редкости (RARITY_PRICE). Читать через rewardPrice. */
  price?: number
  /** Новинка релиза: в магазине помечается «Новое». */
  fresh?: boolean
  /**
   * Название и описание по-английски — у вещей, которых нет в общем словаре
   * (новогодняя коллекция): translate берёт их отсюда (lib/i18n.ts).
   */
  en?: { name: string; hint: string }
}

/* ---------- Акцентные палитры ---------- */

const MINT: AccentPalette = {
  50: '241 250 245', 100: '220 242 229', 200: '184 229 204', 300: '143 211 172',
  400: '93 185 150', 500: '60 163 123', 600: '45 136 102', 700: '36 110 84',
  800: '29 87 67', 900: '20 63 48',
}
const OCEAN: AccentPalette = {
  50: '239 246 255', 100: '219 234 254', 200: '191 219 254', 300: '147 197 253',
  400: '96 165 250', 500: '59 130 246', 600: '37 99 235', 700: '29 78 216',
  800: '30 64 175', 900: '30 58 138',
}
const GRAPE: AccentPalette = {
  50: '245 243 255', 100: '237 233 254', 200: '221 214 254', 300: '196 181 253',
  400: '167 139 250', 500: '139 92 246', 600: '124 58 237', 700: '109 40 217',
  800: '91 33 182', 900: '76 29 149',
}
const SUNSET: AccentPalette = {
  50: '255 247 237', 100: '255 237 213', 200: '254 215 170', 300: '253 186 116',
  400: '251 146 60', 500: '249 115 22', 600: '234 88 12', 700: '194 65 12',
  800: '154 52 18', 900: '124 45 18',
}
const ROSE: AccentPalette = {
  50: '255 241 242', 100: '255 228 230', 200: '254 205 211', 300: '253 164 175',
  400: '251 113 133', 500: '244 63 94', 600: '225 29 72', 700: '190 18 60',
  800: '159 18 57', 900: '136 19 55',
}
const LAGOON: AccentPalette = {
  50: '240 253 250', 100: '204 251 241', 200: '153 246 228', 300: '94 234 212',
  400: '45 212 191', 500: '20 184 166', 600: '13 148 136', 700: '15 118 110',
  800: '17 94 89', 900: '19 78 74',
}
const GOLD: AccentPalette = {
  50: '255 251 235', 100: '254 243 199', 200: '253 230 138', 300: '252 211 77',
  400: '251 191 36', 500: '245 158 11', 600: '217 119 6', 700: '180 83 9',
  800: '146 64 14', 900: '120 53 15',
}
/** Иней (2.12, адвент): холодный небесно-голубой — не синий «Океан» и не бирюзовая «Лагуна». */
const FROST: AccentPalette = {
  50: '240 249 255', 100: '224 242 254', 200: '186 230 253', 300: '125 211 252',
  400: '56 189 248', 500: '14 165 233', 600: '2 132 199', 700: '3 105 161',
  800: '7 89 133', 900: '12 74 110',
}
/** Клюква — новогодний красный акцент (адвент). */
const CRANBERRY: AccentPalette = {
  50: '255 241 242', 100: '255 226 229', 200: '254 202 207', 300: '252 156 166',
  400: '246 98 115', 500: '225 49 72', 600: '196 30 58', 700: '163 21 47',
  800: '136 20 45', 900: '112 19 41',
}
const GRAPHITE: AccentPalette = {
  50: '248 250 252', 100: '241 245 249', 200: '226 232 240', 300: '203 213 225',
  400: '148 163 184', 500: '100 116 139', 600: '71 85 105', 700: '51 65 85',
  800: '30 41 59', 900: '15 23 42',
}
/** Палитра по id акцента (для применения в useTheme). */
export const ACCENT_PALETTES: Record<string, AccentPalette> = {
  accent_mint: MINT,
  accent_ocean: OCEAN,
  accent_grape: GRAPE,
  accent_sunset: SUNSET,
  accent_rose: ROSE,
  accent_lagoon: LAGOON,
  accent_gold: GOLD,
  accent_graphite: GRAPHITE,
  accent_frost: FROST,
  accent_cranberry: CRANBERRY,
}

/**
 * Гирлянда: двенадцать огоньков по кругу на тёмном проводе. Второй набор —
 * те же места, цвета со сдвигом: слои перемигиваются прозрачностью (styles/skins.css).
 */
function garlandRing(colors: string[], shift: number): string {
  const n = 12
  const step = 360 / n
  const wire = '#173225'
  const parts: string[] = []
  for (let i = 0; i < n; i++) {
    const a = i * step
    const c = colors[(i + shift) % colors.length]
    parts.push(`${wire} ${a}deg ${(a + 8).toFixed(1)}deg`, `${c} ${(a + 8).toFixed(1)}deg ${(a + step - 8).toFixed(1)}deg`, `${wire} ${(a + step - 8).toFixed(1)}deg ${(a + step).toFixed(1)}deg`)
  }
  return `conic-gradient(${parts.join(', ')})`
}
const GARLAND = ['#FF5A5F', '#FFD166', '#3DDC97', '#4CC9F0']

/**
 * Рамка, чьё кольцо и свечение — CSS-переменные ленивого styles/skins-ranks.css
 * (его зовёт FrameRing, lib/rankSkins); пока он едет — ровное кольцо `base`.
 */
const cssFrame = (id: string, base: string, anim?: FrameAnim) => ({ ring: `var(--ring-${id},${base})`, glow: `var(--glow-${id},0 0 #0000)`, anim })

/** Три вещи ранга на «Пути»: обложка, титул, рамка. */
const rankItems = (id: string, unlockLevel: number, card: Rarity, frame: Rarity, base: string, anim?: FrameAnim): RewardDef[] => [
  { id: 'card_' + id, kind: 'card', rarity: card, unlockLevel, source: 'path', card: id },
  { id: 'title_' + id, kind: 'title', rarity: card, unlockLevel: unlockLevel + 2, source: 'path' },
  { id: 'frame_' + id, kind: 'frame', rarity: frame, unlockLevel: unlockLevel + 4, source: 'path', frame: cssFrame(id, base, anim) },
]

/* ---------- Каталог наград ---------- */

export const REWARDS: RewardDef[] = [
  // Акценты
  { id: 'accent_mint', kind: 'accent', rarity: 'common', unlockLevel: 1, palette: MINT },
  { id: 'accent_ocean', kind: 'accent', rarity: 'rare', unlockLevel: 3, palette: OCEAN },
  { id: 'accent_grape', kind: 'accent', rarity: 'epic', unlockLevel: 5, palette: GRAPE },
  { id: 'accent_sunset', kind: 'accent', rarity: 'epic', unlockLevel: 6, palette: SUNSET },
  { id: 'accent_rose', kind: 'accent', rarity: 'legendary', unlockLevel: 7, palette: ROSE },
  { id: 'accent_lagoon', kind: 'accent', rarity: 'rare', unlockLevel: 3, palette: LAGOON },
  { id: 'accent_gold', kind: 'accent', rarity: 'epic', unlockLevel: 8, palette: GOLD },
  { id: 'accent_graphite', kind: 'accent', rarity: 'legendary', unlockLevel: 9, palette: GRAPHITE },

  // Титулы
  { id: 'title_newbie', kind: 'title', rarity: 'common', unlockLevel: 1 },
  { id: 'title_saver', kind: 'title', rarity: 'rare', unlockLevel: 2 },
  { id: 'title_budget', kind: 'title', rarity: 'rare', unlockLevel: 4 },
  { id: 'title_guru', kind: 'title', rarity: 'epic', unlockLevel: 5 },
  { id: 'title_lord', kind: 'title', rarity: 'legendary', unlockLevel: 7 },
  { id: 'title_investor', kind: 'title', rarity: 'rare', unlockLevel: 3 },
  { id: 'title_shark', kind: 'title', rarity: 'epic', unlockLevel: 6 },
  { id: 'title_crypto', kind: 'title', rarity: 'legendary', unlockLevel: 9 },
  // 2.1 — короткие (до 14 знаков): длинный титул под именем режется многоточием.
  { id: 'title_minimal', kind: 'title', rarity: 'rare', unlockLevel: 1 },
  { id: 'title_treasurer', kind: 'title', rarity: 'rare', unlockLevel: 1 },
  { id: 'title_stoic', kind: 'title', rarity: 'epic', unlockLevel: 1 },

  // Рамки аватара
  { id: 'frame_none', kind: 'frame', rarity: 'common', unlockLevel: 1, frame: { ring: 'transparent' } },
  // Металлы — коническим градиентом: блики по кругу, как на настоящем ободке,
  // а не плоский переход из угла в угол.
  { id: 'frame_bronze', kind: 'frame', rarity: 'rare', unlockLevel: 2, frame: { ring: 'conic-gradient(from 200deg,#8C5326,#E8B07A,#B87333,#F3CDA4,#8C5326,#CD7F32,#8C5326)' } },
  { id: 'frame_silver', kind: 'frame', rarity: 'rare', unlockLevel: 4, frame: { ring: 'conic-gradient(from 200deg,#8E959C,#F4F6F8,#B6BCC2,#FFFFFF,#8E959C,#D3D8DC,#8E959C)' } },
  { id: 'frame_gold', kind: 'frame', rarity: 'epic', unlockLevel: 6, frame: { ring: 'conic-gradient(from 200deg,#A87A12,#FFE9A8,#E2B23C,#FFF4CC,#A87A12,#F4C430,#A87A12)', glow: '0 0 12px rgba(244,196,48,0.45)' } },
  { id: 'frame_rainbow', kind: 'frame', rarity: 'legendary', unlockLevel: 7, frame: { ring: 'conic-gradient(from 0deg,#F43F5E,#F59E0B,#22C55E,#3B82F6,#A855F7,#F43F5E)', glow: '0 0 14px rgba(168,85,247,0.45)' } },
  { id: 'frame_emerald', kind: 'frame', rarity: 'epic', unlockLevel: 5, frame: { ring: 'linear-gradient(135deg,#10B981,#6EE7B7)', glow: '0 0 12px rgba(16,185,129,0.5)' } },
  { id: 'frame_neon', kind: 'frame', rarity: 'legendary', unlockLevel: 8, frame: { ring: 'linear-gradient(135deg,#22D3EE,#E879F9)', glow: '0 0 14px rgba(34,211,238,0.55)' } },
  // 2.1 — особые рамки (CSS, только transform/opacity; анимация — от 56 px).
  { id: 'frame_ice', kind: 'frame', rarity: 'rare', unlockLevel: 1, frame: { ring: 'conic-gradient(from 200deg,#7DD3FC,#F0F9FF,#38BDF8,#E0F2FE,#7DD3FC,#BAE6FD,#7DD3FC)', glow: '0 0 10px rgba(56,189,248,0.35)' } },
  { id: 'frame_week', kind: 'frame', rarity: 'epic', unlockLevel: 1, frame: { ring: 'rgb(var(--brand-500))', anim: 'week' } },
  { id: 'frame_pulse', kind: 'frame', rarity: 'epic', unlockLevel: 1, frame: { ring: 'conic-gradient(from 210deg, rgb(var(--brand-300)), rgb(var(--brand-600)), rgb(var(--brand-300)))', anim: 'pulse' } },
  { id: 'frame_vortex', kind: 'frame', rarity: 'legendary', unlockLevel: 1, frame: { ring: 'conic-gradient(from 0deg,#22D3EE,#818CF8,#E879F9,#FB7185,#FBBF24,#22D3EE)', glow: '0 0 14px rgba(129,140,248,0.45)', anim: 'spin' } },

  // Обложки карты-героя (2.1). Все тёмные: светлота фона под текстом не выше
  // 0,08, подписи white/70 читаются на худшем участке (контраст от 4,5).
  { id: 'card_classic', kind: 'card', rarity: 'common', unlockLevel: 1, card: '' },
  { id: 'card_midnight', kind: 'card', rarity: 'rare', unlockLevel: 1, card: 'midnight' },
  { id: 'card_titan', kind: 'card', rarity: 'rare', unlockLevel: 1, card: 'titan' },
  { id: 'card_dawn', kind: 'card', rarity: 'rare', unlockLevel: 1, card: 'dawn' },
  { id: 'card_onyx', kind: 'card', rarity: 'epic', unlockLevel: 1, card: 'onyx' },
  { id: 'card_blackgold', kind: 'card', rarity: 'epic', unlockLevel: 1, card: 'blackgold' },
  { id: 'card_aurora', kind: 'card', rarity: 'legendary', unlockLevel: 1, card: 'aurora' },
  { id: 'card_holo', kind: 'card', rarity: 'legendary', unlockLevel: 1, card: 'holo' },

  // Эффекты записи операции (2.1).
  { id: 'effect_none', kind: 'effect', rarity: 'common', unlockLevel: 1, effect: 'none' },
  { id: 'effect_sparks', kind: 'effect', rarity: 'rare', unlockLevel: 1, effect: 'sparks' },
  { id: 'effect_confetti', kind: 'effect', rarity: 'epic', unlockLevel: 1, effect: 'confetti' },
  { id: 'effect_stars', kind: 'effect', rarity: 'legendary', unlockLevel: 1, effect: 'stars' },

  // Новое в «Прогрессе» 3.0 — со своей ценой; рисунок — styles/skins-ranks.css.
  { id: 'card_leather', kind: 'card', rarity: 'rare', price: 200, unlockLevel: 1, card: 'leather', fresh: true },
  { id: 'card_velvet', kind: 'card', rarity: 'epic', price: 300, unlockLevel: 1, card: 'velvet', fresh: true },
  { id: 'card_guilloche', kind: 'card', rarity: 'legendary', price: 900, unlockLevel: 1, card: 'guilloche', fresh: true },
  { id: 'frame_stitch', kind: 'frame', rarity: 'rare', price: 200, unlockLevel: 1, frame: cssFrame('stitch', '#7A4526'), fresh: true },
  { id: 'frame_milled', kind: 'frame', rarity: 'epic', price: 350, unlockLevel: 1, frame: cssFrame('milled', '#8D98A3'), fresh: true },
  { id: 'effect_coins', kind: 'effect', rarity: 'epic', price: 300, unlockLevel: 1, effect: 'coins', fresh: true },

  // Вещи «Пути» (source: 'path') — за уровни 11–30, в Магазине не продаются.
  ...rankItems('moon', 11, 'epic', 'epic', '#8896A5'),
  ...rankItems('sun', 16, 'epic', 'legendary', '#E08E14'),
  ...rankItems('stars', 21, 'legendary', 'legendary', '#3A4FA8'),
  ...rankItems('galaxy', 26, 'legendary', 'legendary', '#F0B54A', 'spin'),

  // Титулы за уровень (source: 'level') — бесплатные, открываются прогрессом.
  // Два условия сразу: уровень И дни учёта (5/10/15/20, дальше шаг 10; lib/prizes).
  // Основной «флекс»: надетый титул виден другим в таблице лидеров.
  { id: 'title_lvl1', kind: 'title', rarity: 'common', unlockLevel: 1, unlockDays: 5, source: 'level' },
  { id: 'title_lvl2', kind: 'title', rarity: 'common', unlockLevel: 2, unlockDays: 10, source: 'level' },
  { id: 'title_lvl3', kind: 'title', rarity: 'rare', unlockLevel: 3, unlockDays: 15, source: 'level' },
  { id: 'title_lvl4', kind: 'title', rarity: 'rare', unlockLevel: 4, unlockDays: 20, source: 'level' },
  { id: 'title_lvl5', kind: 'title', rarity: 'rare', unlockLevel: 5, unlockDays: 30, source: 'level' },
  { id: 'title_lvl6', kind: 'title', rarity: 'epic', unlockLevel: 6, unlockDays: 40, source: 'level' },
  { id: 'title_lvl7', kind: 'title', rarity: 'epic', unlockLevel: 7, unlockDays: 50, source: 'level' },
  { id: 'title_lvl8', kind: 'title', rarity: 'epic', unlockLevel: 8, unlockDays: 60, source: 'level' },
  { id: 'title_lvl9', kind: 'title', rarity: 'legendary', unlockLevel: 9, unlockDays: 70, source: 'level' },
  { id: 'title_lvl10', kind: 'title', rarity: 'legendary', unlockLevel: 10, unlockDays: 80, source: 'level' },

  // Персональные подарки (source: 'gift') — выдаются вручную через PERSONAL_GIFTS.
  { id: 'title_ambassador', kind: 'title', rarity: 'legendary', unlockLevel: 1, source: 'gift' },
  // За особое задание (source: 'quest') — подписка на канал обновлений, только неделю.
  { id: 'title_fan', kind: 'title', rarity: 'legendary', unlockLevel: 1, source: 'quest' },

  // Новогодняя коллекция (2.12, source: 'advent') — только из окошек адвент-календаря.
  { id: 'title_snowman', kind: 'title', name: 'Снеговик', rarity: 'rare', unlockLevel: 1, hint: 'Первое окошко адвента', source: 'advent', title: 'Снеговик', en: { name: 'Snowman', hint: 'The first advent window' } },
  { id: 'accent_frost', kind: 'accent', name: 'Иней', rarity: 'rare', unlockLevel: 1, hint: 'Морозный голубой', source: 'advent', palette: FROST, en: { name: 'Frost', hint: 'Frosty sky blue' } },
  { id: 'effect_snow', kind: 'effect', name: 'Снегопад', rarity: 'epic', unlockLevel: 1, hint: 'Снежинки летят из «Записать»', source: 'advent', effect: 'snow', en: { name: 'Snowfall', hint: 'Snowflakes fly out of Save' } },
  { id: 'frame_tinsel', kind: 'frame', name: 'Мишура', rarity: 'epic', unlockLevel: 1, hint: 'Золото, серебро и ёлочный блеск', source: 'advent', frame: { ring: 'conic-gradient(from 15deg,#E8B83A,#FFF4C9,#D7263D,#F2F4F7,#1E9E5A,#FFE08A,#B9BFC8,#E8B83A)', glow: '0 0 12px rgba(232,184,58,0.45)' }, en: { name: 'Tinsel', hint: 'Gold, silver and festive sparkle' } },
  { id: 'card_lights', kind: 'card', name: 'Ёлочные огни', rarity: 'epic', unlockLevel: 1, hint: 'Хвоя и тёплые огоньки', source: 'advent', card: 'lights', en: { name: 'Tree lights', hint: 'Pine and warm little lights' } },
  { id: 'frame_garland', kind: 'frame', name: 'Гирлянда', rarity: 'legendary', unlockLevel: 1, hint: 'Огоньки перемигиваются', source: 'advent', frame: { ring: garlandRing(GARLAND, 0), ring2: garlandRing(GARLAND, 2), glow: '0 0 14px rgba(255,209,102,0.45)', anim: 'garland' }, en: { name: 'Garland', hint: 'Lights that twinkle' } },
  { id: 'title_santa', kind: 'title', name: 'Дед Мороз', rarity: 'epic', unlockLevel: 1, hint: 'Последнее окошко декабря', source: 'advent', title: 'Дед Мороз', en: { name: 'Father Frost', hint: 'The last window of December' } },
  { id: 'card_newyear', kind: 'card', name: 'Новогодняя ночь', rarity: 'legendary', unlockLevel: 1, hint: 'Снег, луна и гирлянда', source: 'advent', card: 'newyear', en: { name: 'New Year night', hint: 'Snow, moon and a garland' } },
  // 2.13: титулы-никнеймы и рамки для аватара в рейтинге — по окошкам декабря.
  { id: 'title_elf', kind: 'title', name: 'Бюджетный эльф', rarity: 'rare', unlockLevel: 1, hint: 'Помогает Деду Морозу не уйти в минус', source: 'advent', title: 'Бюджетный эльф', en: { name: 'Budget elf', hint: 'Keeps Santa out of the red' } },
  { id: 'title_tangerine', kind: 'title', name: 'Барон Мандарин', rarity: 'rare', unlockLevel: 1, hint: 'Главный актив декабря — мандарины', source: 'advent', title: 'Барон Мандарин', en: { name: 'Baron Tangerine', hint: 'December’s top asset: tangerines' } },
  { id: 'title_reindeer', kind: 'title', name: 'Олень-эконом', rarity: 'epic', unlockLevel: 1, hint: 'Везёт подарки, но строго в рамках лимита', source: 'advent', title: 'Олень-эконом', en: { name: 'Budget reindeer', hint: 'Delivers gifts, strictly within the limit' } },
  { id: 'title_strategist', kind: 'title', name: 'Хладнокровный', rarity: 'epic', unlockLevel: 1, hint: 'Холодная голова в сезон распродаж', source: 'advent', title: 'Хладнокровный', en: { name: 'Cool-headed', hint: 'A cool head in sale season' } },
  { id: 'title_drifts', kind: 'title', name: 'Царь сугробов', rarity: 'epic', unlockLevel: 1, hint: 'Копит, как снег зимой: тихо и много', source: 'advent', title: 'Царь сугробов', en: { name: 'Snowdrift king', hint: 'Saves like winter snow: quietly and a lot' } },
  { id: 'frame_icerim', kind: 'frame', name: 'Ледяная кромка', rarity: 'rare', unlockLevel: 1, hint: 'Прозрачный лёд с голубым отблеском', source: 'advent', frame: { ring: 'conic-gradient(from 210deg,#BFE8FF,#FFFFFF,#7CC8F2,#E6F6FF,#9AD7F7,#FFFFFF,#BFE8FF)', glow: '0 0 12px rgba(124,200,242,0.5)' }, en: { name: 'Ice rim', hint: 'Clear ice with a blue glint' } },
  { id: 'frame_candy', kind: 'frame', name: 'Леденец', rarity: 'epic', unlockLevel: 1, hint: 'Красно-белые полоски бегут по кругу', source: 'advent', frame: { ring: 'repeating-conic-gradient(#E23B4B 0deg 18deg,#FFF7F2 18deg 36deg)', glow: '0 0 10px rgba(226,59,75,0.4)', anim: 'spin' }, en: { name: 'Candy cane', hint: 'Red and white stripes run around' } },
  { id: 'frame_aurora', kind: 'frame', name: 'Северное сияние', rarity: 'legendary', unlockLevel: 1, hint: 'Зелёные и сиреневые всполохи', source: 'advent', frame: { ring: 'conic-gradient(from 0deg,#34E3A4,#2BB8E8,#8B6CFF,#E06CFF,#34E3A4)', glow: '0 0 16px rgba(52,227,164,0.45)', anim: 'spin' }, en: { name: 'Northern lights', hint: 'Green and lilac flashes' } },
  { id: 'accent_cranberry', kind: 'accent', name: 'Клюква', rarity: 'rare', unlockLevel: 1, hint: 'Новогодний красный', source: 'advent', palette: CRANBERRY, en: { name: 'Cranberry', hint: 'Festive red' } },
  { id: 'title_newyear', kind: 'title', name: 'Новогодний дух', rarity: 'legendary', unlockLevel: 1, hint: 'Главный подарок адвента', source: 'advent', title: 'Новогодний дух', en: { name: 'Holiday spirit', hint: 'The advent’s grand prize' } },
]

/** Новогодняя коллекция — вещи адвент-календаря (Магазин показывает их отдельной группой). */
export const ADVENT_REWARDS: RewardDef[] = REWARDS.filter((r) => r.source === 'advent')

/** Вещи «Пути» — по возрастанию уровня. */
export const PATH_REWARDS: RewardDef[] = REWARDS.filter((r) => r.source === 'path')

/* ---------- Хелперы ---------- */

export const getReward = (id: string | null | undefined): RewardDef | undefined =>
  id ? REWARDS.find((r) => r.id === id) : undefined

/** Товары магазина (без уровневых и подарочных наград). */
export const SHOP_REWARDS: RewardDef[] = REWARDS.filter((r) => !r.source)

/** Товары магазина заданного типа. */
export const rewardsByKind = (kind: RewardKind): RewardDef[] =>
  SHOP_REWARDS.filter((r) => r.kind === kind)

/** Титулы за уровень — по возрастанию уровня (экран «Титулы уровня»). */
export const LEVEL_REWARDS: RewardDef[] = REWARDS.filter((r) => r.source === 'level').sort(
  (a, b) => a.unlockLevel - b.unlockLevel,
)

/**
 * Персональные подарки от команды: TG user id → id наград.
 * Выдаются автоматически при запуске (см. useGrantPersonalGifts в App.tsx),
 * идемпотентно через grantReward. Добавлять по согласованию с владельцем.
 */
export const PERSONAL_GIFTS: Record<string, string[]> = {
  // '<tg-user-id>': ['title_ambassador'],
}

/** То же по @username (в нижнем регистре, без @) — когда численный id неизвестен. */
export const PERSONAL_GIFTS_BY_USERNAME: Record<string, string[]> = {
  mikhail7182: ['title_ambassador'],
}

/** Подарки для конкретного пользователя: по id и/или username (пустой массив, если нет). */
export const giftsFor = (
  userId: number | string | undefined | null,
  username?: string | null,
): string[] => {
  const byId = userId == null ? [] : PERSONAL_GIFTS[String(userId)] ?? []
  const byName = username ? PERSONAL_GIFTS_BY_USERNAME[username.toLowerCase()] ?? [] : []
  return [...new Set([...byId, ...byName])]
}

export const isRewardUnlocked = (r: RewardDef, level: number): boolean =>
  level >= r.unlockLevel

/* ---------- Экономика: цена награды по рарности ---------- */

/**
 * Цена награды в монетах. Рарность = ценник: обычные в наборе бесплатно,
 * легендарные стоят дорого. Монеты копятся за ежедневную серию и задания —
 * так получается осмысленный сток валюты (см. lib/streak.ts, lib/quests.ts).
 */
export const RARITY_PRICE: Record<Rarity, number> = {
  common: 0,
  rare: 100,
  epic: 250,
  legendary: 600,
}

export const rewardPrice = (r: RewardDef): number => r.price ?? RARITY_PRICE[r.rarity]

/** Награды, которыми владеешь сразу (бесплатные common из магазина; уровневые и подарочные — нет). */
export const DEFAULT_OWNED: string[] = SHOP_REWARDS.filter((r) => RARITY_PRICE[r.rarity] === 0).map((r) => r.id)

/** Дефолтные надетые награды (когда ничего не выбрано). */
export const DEFAULT_EQUIPPED = {
  title: 'title_newbie',
  accent: 'accent_mint',
  frame: 'frame_none',
  card: 'card_classic',
  effect: 'effect_none',
} as const

/** Порядок разделов магазина: сначала то, что видно каждый день. */
export const SHOP_KINDS: RewardKind[] = ['card', 'accent', 'frame', 'title', 'effect']

/* ---------- Витрина дня (ежедневная ротация со скидкой) ---------- */

/** Скидка витрины дня, %. */
export const DAILY_DISCOUNT_PCT = 30
/** Сколько предметов в витрине дня. */
const FEATURED_COUNT = 3
/** Покупаемые предметы (не бесплатные common; только товары магазина). */
const BUYABLE_IDS: string[] = SHOP_REWARDS.filter((r) => RARITY_PRICE[r.rarity] > 0).map((r) => r.id)

/** Детерминированный сид из строки (FNV-1a). */
function hashSeed(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** mulberry32 — детерминированный PRNG (тот же приём, что в demo.ts). */
function mulberry32(seed: number): () => number {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Набор «витрины дня» — детерминированно по дате (`YYYY-MM-DD`) и меняется
 * ежедневно. Сидированный Фишер-Йейтс по покупаемым предметам; уже купленное
 * пропускается — скидка на то, что у человека есть, витрину только занимала.
 * Порядок одинаков для всех, поэтому у двух людей витрины совпадают, пока
 * они не купили разное.
 */
export function featuredToday(dateKey: string, owned: readonly string[] = []): string[] {
  const rnd = mulberry32(hashSeed('shop:' + dateKey))
  const pool = [...BUYABLE_IDS]
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    const tmp = pool[i]
    pool[i] = pool[j]
    pool[j] = tmp
  }
  return pool.filter((id) => !owned.includes(id)).slice(0, FEATURED_COUNT)
}

/* ---------- Подарок за серию ---------- */

/**
 * Рубежи серии, за которые дарится вещь из магазина, и её редкость. Вместо
 * сундука за монеты: подарок — за привычку заходить каждый день, а не за азарт.
 */
export const STREAK_GIFTS: Record<number, Exclude<Rarity, 'common' | 'legendary'>> = {
  7: 'rare',
  14: 'rare',
  30: 'epic',
}

/**
 * Случайная ещё не купленная вещь нужной редкости; если такой не осталось —
 * следующей редкости (дарим лучше, а не ничего). null — всё уже есть.
 */
export function pickGift(owned: readonly string[], rarity: Rarity, rnd: () => number = Math.random): string | null {
  const order: Rarity[] = ['rare', 'epic', 'legendary']
  for (const r of order.slice(Math.max(0, order.indexOf(rarity)))) {
    const pool = SHOP_REWARDS.filter((x) => x.rarity === r && !owned.includes(x.id))
    if (pool.length) return pool[Math.min(pool.length - 1, Math.floor(rnd() * pool.length))].id
  }
  return null
}

/** Мс до полуночи по местному времени — витрина дня обновится в этот момент. */
export function msToMidnight(now: Date = new Date()): number {
  const next = new Date(now)
  next.setHours(24, 0, 0, 0)
  return next.getTime() - now.getTime()
}

/** Цена со скидкой витрины дня (округление вниз до 5). */
export function discountedPrice(reward: RewardDef, pct: number = DAILY_DISCOUNT_PCT): number {
  const full = rewardPrice(reward)
  return Math.max(0, Math.floor((full * (100 - pct)) / 100 / 5) * 5)
}
