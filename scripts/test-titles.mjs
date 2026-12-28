/**
 * shared/titles.ts против каталога, словаря и «Пути»: таблица титулов, по которой
 * воркер подписывает карточку, не должна разойтись с приложением.
 *
 * Запуск: `node --import ./worker/scripts/ts-resolve.mjs scripts/test-titles.mjs`
 */
const mem = new Map()
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) }
globalThis.sessionStorage = globalThis.localStorage
globalThis.window = globalThis
globalThis.addEventListener = () => {}
globalThis.document = { documentElement: { classList: { add() {}, remove() {}, toggle() {} }, style: {} }, addEventListener() {}, visibilityState: 'visible' }
const { registerHooks } = await import('node:module')
registerHooks({
  resolve(spec, ctx, next) {
    try {
      return next(spec, ctx)
    } catch (err) {
      if (/^dayjs\/(locale|plugin)\/[\w-]+$/.test(spec)) return next(spec + '.js', ctx)
      throw err
    }
  },
})
const { TITLES, cardButton, cardCaption, titleAllowed, titleName, titleTag } = await import('../shared/titles.ts')
const { REWARDS } = await import('../src/lib/rewards.ts')
const { translate } = await import('../src/lib/i18n.ts')
await import('../src/lib/dict/items.ts')
const { PATH } = await import('../src/lib/prizes.ts')

let failed = 0, passed = 0
const check = (name, ok, detail) => { if (ok) passed++; else { failed++; console.error('✗ ' + name + (detail !== undefined ? ' — ' + JSON.stringify(detail) : '')) } }

const catalog = REWARDS.filter((r) => r.kind === 'title' && r.id !== 'title_newbie')
check('каталог и таблица — одни и те же титулы', JSON.stringify(catalog.map((r) => r.id).sort()) === JSON.stringify(Object.keys(TITLES).sort()), {
  'нет в таблице': catalog.filter((r) => !TITLES[r.id]).map((r) => r.id),
  'нет в каталоге': Object.keys(TITLES).filter((id) => !catalog.some((r) => r.id === id)),
})
const need = new Map(PATH.filter((p) => p.reward).map((p) => [p.reward, p]))
for (const r of catalog) {
  const t = TITLES[r.id]
  if (!t) continue
  for (const lang of ['ru', 'en']) {
    const name = translate(lang, `reward.${r.id}.name`)
    check(`${r.id}: имя ${lang}`, t[lang] === name, { table: t[lang], dict: name })
    const tag = titleTag(r.id, lang)
    check(`${r.id}: метка ${lang} — до 16 знаков, без эмодзи`, tag.length > 0 && [...tag].length <= 16 && !/\p{Extended_Pictographic}/u.test(tag), tag)
  }
  check(`${r.id}: откуда`, t.from === (r.source ?? 'shop'), { table: t.from, catalog: r.source })
  const step = need.get(r.id)
  if (t.from === 'level' || t.from === 'path') check(`${r.id}: уровень и дни — как на «Пути»`, step?.level === t.level && step?.needDays === t.days, { t, step })
  else check(`${r.id}: не за уровень — условий нет`, t.level === undefined && t.days === undefined && !step, t)
}
check('метка длиннее 16 — только у «Властелина кошелька»', Object.entries(TITLES).filter(([, t]) => t.tag_ru !== t.ru || t.tag_en !== t.en).map(([id]) => id).join() === 'title_lord')
check('незнакомый id, «Новенький», мусор — нет титула', ['title_x', 'title_newbie', '__proto__', 'constructor', undefined, 5].every((id) => titleName(id, 'ru') === null && !titleAllowed(id, 30)))
check('уровень сверяем, дни — нет', titleAllowed('title_moon', 13) && !titleAllowed('title_moon', 12) && titleAllowed('title_stoic', 1))
for (const lang of ['ru', 'en']) {
  const all = [cardCaption(null, lang), cardButton(lang), ...Object.keys(TITLES).map((id) => cardCaption(titleName(id, lang), lang))]
  check(`подписи ${lang}: без цифр, ссылок и обычного пробела перед тире`, all.every((s) => !/\d|https?:|@| —/.test(s)), all.filter((s) => /\d|https?:|@| —/.test(s)))
}

console.log(failed ? `test-titles: упало ${failed}` : `test-titles: ${passed} проверок — имена, метки, условия, подписи`)
process.exit(failed ? 1 : 0)
