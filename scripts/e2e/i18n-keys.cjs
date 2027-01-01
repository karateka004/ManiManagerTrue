// Ни одного сырого ключа словаря на экранах (vite preview :4180). Тексты ленивых
// экранов живут в словарях разделов (src/lib/dict/*, регистрируются импортом): забытый
// импорт не ловят ни tsc, ни сборка — экран просто показывает «settings.theme» вместо
// «Тема». Обходим экраны и шторки по-русски и по-английски и ищем в тексте страницы,
// подписях и подсказках ключи словарей (и всё, что похоже на ключ: «раздел.что_то»).
const { chromium } = require('playwright')
const fs = require('node:fs')
const path = require('node:path')

const BASE = process.env.BASE || 'http://localhost:4180/'
const ROOT = path.join(__dirname, '..', '..')
let fails = 0
let checks = 0
const ok = (c, m, extra) => { checks++; if (!c) fails++; console.log((c ? 'OK   ' : 'FAIL ') + m + (c || extra === undefined ? '' : '  ' + JSON.stringify(extra))) }

// Все ключи: ядро и словари разделов (строки вида `  'раздел.ключ': {`).
const KEYS = new Set()
const dictFiles = [path.join(ROOT, 'src/lib/i18n.ts')]
const dictDir = path.join(ROOT, 'src/lib/dict')
if (fs.existsSync(dictDir)) for (const f of fs.readdirSync(dictDir)) dictFiles.push(path.join(dictDir, f))
for (const f of dictFiles) for (const m of fs.readFileSync(f, 'utf8').matchAll(/^ {2}'([a-z_0-9]+\.[a-z_0-9.]+)':/gm)) KEYS.add(m[1])
const PREFIXES = [...new Set([...KEYS].map((k) => k.split('.')[0]))]
const LOOKS_LIKE = new RegExp(`(?<![\\w@/.-])(?:${PREFIXES.join('|')})\\.[a-z_0-9]+(?:\\.[a-z_0-9]+)?(?![\\w-])`, 'g')

// ~4 месяца операций, бюджет, лимит, цель, актив, долг — чтобы открылось побольше строк.
function blob(lang) {
  const txs = []
  const cats = ['food', 'transport', 'cafe', 'home', 'health', 'clothes', 'fun']
  const now = new Date('2026-12-21T12:00:00+03:00').getTime()
  for (let d = 0; d < 120; d++) {
    for (let j = 0; j < 2; j++) {
      const at = new Date(now - d * 86400000 - j * 3600000)
      const id = 'e2e' + d + '_' + j + '_' + at.getTime().toString(36)
      txs.push({ id, type: 'expense', amount: 150 + ((d * 37 + j * 91) % 900), categoryId: cats[(d + j) % cats.length], date: at.toISOString(), currency: 'RUB', note: '' })
    }
    if (d % 30 === 3) txs.push({ id: 'inc' + d + '_' + now.toString(36), type: 'income', amount: 90000, categoryId: 'salary', date: new Date(now - d * 86400000).toISOString(), currency: 'RUB', note: '' })
  }
  return JSON.stringify({
    state: {
      currency: 'RUB', lastTxCurrency: 'RUB', themeMode: 'dark', lang, transactions: txs,
      monthlyBudget: 60000, limits: { food: 15000 },
      goals: [{ id: 'g1', name: 'Отпуск', target: 100000, saved: 20000, currency: 'RUB' }],
      coins: 500, bonusXp: 400,
    },
    version: 18,
  })
}
const PRESET = { 'koshel:onboarded': '1', 'koshel:lastVersion': '9.9.9', 'koshel:curAsked': '1', 'koshel:tourDone': '1', 'koshel:remindAsked': '1' }

async function newApp(browser, lang) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, timezoneId: 'Europe/Moscow', colorScheme: 'dark' })
  await ctx.route('https://telegram.org/**', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }))
  await ctx.route('https://*.clarity.ms/**', (r) => r.abort())
  await ctx.route('https://koshel-worker.karateka004.workers.dev/**', (r) => {
    const url = r.request().url()
    if (url.includes('/leaderboard')) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, top: [{ id: 1, name: 'Аня', xp: 900, level: 4 }, { id: 4242, name: 'Тест', xp: 500, level: 3 }], me: { rank: 2 } }) })
    if (url.includes('/ask')) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, card: { title: 'Ответ', text: 'Проверочный ответ' } }) })
    return r.fulfill({ contentType: 'application/json', body: '{"ok":true,"referrals":0,"friends":[]}' })
  })
  // Часы страницы — на дне фикстуры: иначе в начале месяца Аналитика пуста и карточку категории не открыть.
  await ctx.addInitScript((at) => {
    const D = Date, off = at - D.now()
    globalThis.Date = class extends D { constructor(...a) { super(...(a.length ? a : [D.now() + off])) } static now() { return D.now() + off } }
  }, new Date('2026-12-21T12:00:00+03:00').getTime())
  await ctx.addInitScript(({ preset }) => {
    if (!sessionStorage.getItem('__p')) {
      for (const [k, v] of Object.entries(preset)) localStorage.setItem(k, v)
      sessionStorage.setItem('__p', '1')
    }
    const noop = () => {}
    window.Telegram = {
      WebApp: {
        initData: 'user=%7B%22id%22%3A4242%7D&hash=x',
        initDataUnsafe: { user: { id: 4242, first_name: 'Тест', allows_write_to_pm: true } },
        platform: 'ios', version: '8.0', colorScheme: 'dark', themeParams: {},
        isVersionAtLeast: () => true,
        ready: noop, expand: noop, close: noop,
        setHeaderColor: noop, setBackgroundColor: noop, setBottomBarColor: noop,
        disableVerticalSwipes: noop, enableVerticalSwipes: noop,
        onEvent: noop, offEvent: noop, openLink: noop, openTelegramLink: noop,
        showConfirm: (m, cb) => cb && cb(true),
        requestWriteAccess: (cb) => cb && cb(true),
        HapticFeedback: { impactOccurred: noop, notificationOccurred: noop, selectionChanged: noop },
        BackButton: { show: noop, hide: noop, onClick: noop, offClick: noop },
        MainButton: { show: noop, hide: noop, enable: noop, disable: noop, onClick: noop, offClick: noop, setParams: noop },
      },
    }
  }, { preset: { ...PRESET, 'finance-mini-app:v1': blob(lang) } })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(BASE)
  await page.waitForTimeout(1500)
  return { ctx, page, errors }
}

/** Текст страницы целиком (и скрытых вкладок) + подписи, подсказки, placeholder. */
async function scan(page) {
  return page.evaluate(() => {
    const parts = [document.body.textContent || '']
    for (const el of document.querySelectorAll('[aria-label],[title],[placeholder],[alt]')) {
      for (const a of ['aria-label', 'title', 'placeholder', 'alt']) { const v = el.getAttribute(a); if (v) parts.push(v) }
    }
    return parts.join('\n')
  })
}

async function step(page, name, fn, seen) {
  let did = true
  try { await fn() } catch (e) { did = false; console.log('---- шаг «' + name + '» не удался: ' + String(e).split('\n')[0]) }
  await page.waitForTimeout(700)
  const text = await scan(page)
  const raw = [...new Set(text.match(LOOKS_LIKE) || [])].filter((k) => KEYS.has(k) || /^[a-z]+\.[a-z_]+/.test(k))
  // «hub.kicker»-подобные строки адвента — свой словарь, у него тоже нет сырых ключей.
  ok(raw.length === 0, `${name}: сырых ключей нет`, raw.slice(0, 8))
  seen.steps += did ? 1 : 0
}

const clickText = (page, re) => page.getByRole('button', { name: re }).first().click({ timeout: 4000 })
const closeSheet = async (page) => { await page.keyboard.press('Escape'); await page.waitForTimeout(500) }

;(async () => {
  const browser = await chromium.launch()
  try {
    for (const lang of ['ru', 'en']) {
      const L = (ru, en) => (lang === 'ru' ? ru : en)
      const { ctx, page, errors } = await newApp(browser, lang)
      const seen = { steps: 0 }
      await step(page, `${lang} Главная`, async () => {}, seen)
      await step(page, `${lang} шторка записи`, async () => { await page.locator('[data-tour="plus"]').click(); await page.waitForTimeout(900) }, seen)
      await step(page, `${lang} шторка записи → валюта`, async () => { await page.getByRole('button', { name: /Валюта записи|Entry currency/ }).first().click({ timeout: 3000 }); await page.waitForTimeout(600) }, seen)
      await closeSheet(page); await closeSheet(page)
      await step(page, `${lang} поиск`, async () => { await clickText(page, L(/Поиск по записям/, /Search entries/)); await page.waitForTimeout(800) }, seen)
      await closeSheet(page)
      await step(page, `${lang} Аналитика`, async () => { await page.locator('[data-tour="tab-analytics"]').click(); await page.waitForTimeout(1500) }, seen)
      await step(page, `${lang} Аналитика → карточка категории`, async () => {
        await page.locator('.tab-panel:not([data-off]) button:has-text("' + L('Еда', 'Groceries') + '")').last().click({ timeout: 3000 }); await page.waitForTimeout(900)
      }, seen)
      await closeSheet(page)
      await step(page, `${lang} Прогресс`, async () => { await page.locator('[data-tour="tab-rewards"]').click(); await page.waitForTimeout(1500) }, seen)
      await step(page, `${lang} Магазин`, async () => { await page.locator('.tab-panel:not([data-off])').getByRole('button', { name: L(/Магазин/, /Shop/) }).first().click({ timeout: 4000 }); await page.waitForTimeout(1200) }, seen)
      await step(page, `${lang} Магазин → вещь`, async () => { await page.locator('[data-item="card_midnight"]').click({ timeout: 4000 }); await page.waitForTimeout(900) }, seen)
      await closeSheet(page); await closeSheet(page)
      await step(page, `${lang} Путь`, async () => { await page.locator('.tab-panel:not([data-off])').getByRole('button', { name: L(/Путь/, /Path/) }).first().click({ timeout: 4000 }); await page.waitForTimeout(1200) }, seen)
      await closeSheet(page)
      await step(page, `${lang} Рейтинг`, async () => { await page.locator('.tab-panel:not([data-off])').getByRole('button', { name: L(/Рейтинг/, /Leaderboard/) }).first().click({ timeout: 4000 }); await page.waitForTimeout(1200) }, seen)
      await closeSheet(page)
      await step(page, `${lang} Профиль`, async () => { await page.locator('[data-tour="tab-profile"]').click(); await page.waitForTimeout(1500) }, seen)
      await step(page, `${lang} Планирование`, async () => { await page.locator('.tab-panel:not([data-off])').getByRole('button', { name: L(/Планирование/, /Planning/) }).first().click({ timeout: 4000 }); await page.waitForTimeout(1200) }, seen)
      for (const [ru, en] of [['Лимиты', 'Limits'], ['Цели', 'Goals'], ['Активы', 'Assets'], ['Бюджет', 'Budget']]) {
        await step(page, `${lang} Планирование → ${ru}`, async () => { await page.locator('[role="dialog"], [aria-modal]').last().getByRole('button', { name: L(new RegExp('^' + ru), new RegExp('^' + en)) }).first().click({ timeout: 3000 }); await page.waitForTimeout(800) }, seen)
      }
      await closeSheet(page)
      await step(page, `${lang} Обновления`, async () => { await page.locator('.tab-panel:not([data-off])').getByRole('button', { name: L(/Обновления/, /What’s new/) }).first().click({ timeout: 4000 }); await page.waitForTimeout(1000) }, seen)
      await closeSheet(page)
      await step(page, `${lang} Настройки`, async () => { await page.locator('.tab-panel:not([data-off])').getByRole('button', { name: L(/Настройки/, /Settings/) }).first().click({ timeout: 4000 }); await page.waitForTimeout(1500) }, seen)
      await step(page, `${lang} Настройки → валюта`, async () => { await page.locator('.tab-panel:not([data-off])').getByRole('button', { name: L(/Российский рубль/, /Russian Ruble/) }).first().click({ timeout: 4000 }); await page.waitForTimeout(900) }, seen)
      await closeSheet(page)
      ok(errors.length === 0, `${lang}: без ошибок страницы`, errors.slice(0, 3))
      console.log(`---- ${lang}: шагов выполнено ${seen.steps}`)
      await ctx.close()
    }
  } finally {
    await browser.close()
  }
  console.log(`\n${checks - fails}/${checks} OK, ключей в словарях: ${KEYS.size}`)
  process.exit(fails ? 1 : 0)
})()
