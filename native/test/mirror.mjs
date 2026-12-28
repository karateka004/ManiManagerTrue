// Вторая копия данных (src/mirror.ts): стёртое и откатившееся хранилище, оборванная
// запись, две записи подряд, стирание на ходу. Без телефона: файлы — в памяти.
import assert from 'node:assert/strict'
import { restore, startMirror, REV_KEY, SLOTS, STORE_KEY } from '../src/mirror.ts'

let n = 0
const ok = (name, cond) => {
  assert.ok(cond, name)
  n++
}
/** Свой класс на каждый «запуск»: startMirror подменяет методы прототипа. */
function makeStorage(from = {}) {
  class Store {
    m = new Map(Object.entries(from))
    get length() {
      return this.m.size
    }
    key(i) {
      return [...this.m.keys()][i] ?? null
    }
    getItem(k) {
      return this.m.get(k) ?? null
    }
    setItem(k, v) {
      this.m.set(k, String(v))
    }
    removeItem(k) {
      this.m.delete(k)
    }
    clear() {
      this.m.clear()
    }
    dump() {
      return Object.fromEntries(this.m)
    }
  }
  return new Store()
}
function makeFiles() {
  const disk = new Map()
  let gate = null
  return {
    disk,
    fail: false,
    hold() {
      let open
      gate = new Promise((r) => (open = r))
      return () => {
        gate = null
        open()
      }
    },
    async read(f) {
      return disk.get(f) ?? null
    },
    async write(f, text) {
      if (gate) await gate
      if (this.fail) throw new Error('disk')
      disk.set(f, text)
    },
  }
}
const best = (files) => Math.max(...SLOTS.map((s) => JSON.parse(files.disk.get(s) ?? '{"rev":0}').rev))

// 1. Чистая установка.
{
  const files = makeFiles()
  const ls = makeStorage()
  ok('пусто — empty', (await restore(files, ls)) === 'empty')
  const m = startMirror(files, ls)
  await m.flush()
  ok('пустое не пишем', files.disk.size === 0)
  ls.setItem(STORE_KEY, '{"a":1}')
  ls.setItem('koshel:onboarded', '1')
  ls.setItem('CapacitorStorage.x', 'чужое')
  await m.flush()
  ok('записалось', best(files) === 1)
  ok('чужих ключей в копии нет', !files.disk.get(SLOTS[1]).includes('чужое'))

  // 2. Система стёрла хранилище.
  const wiped = makeStorage()
  ok('стёрли — restored', (await restore(files, wiped)) === 'restored')
  ok('стор вернулся', wiped.getItem(STORE_KEY) === '{"a":1}' && wiped.getItem('koshel:onboarded') === '1')
  ok('номер вернулся', wiped.getItem(REV_KEY) === '1')

  // 3. Всё цело — ничего не трогаем, даже если в localStorage правка новее файла.
  ls.setItem(STORE_KEY, '{"a":2}')
  const alive = makeStorage(ls.dump())
  ok('цело — kept', (await restore(files, alive)) === 'kept' && alive.getItem(STORE_KEY) === '{"a":2}')

  // 4. WebKit не успел записать: в localStorage предыдущее состояние целиком.
  const before = ls.dump()
  await m.flush()
  ls.setItem(STORE_KEY, '{"a":3}')
  await m.flush()
  const stale = makeStorage({ ...before, 'koshel:old': '1' })
  ok('откат — restored', (await restore(files, stale)) === 'restored')
  ok('взято последнее', stale.getItem(STORE_KEY) === '{"a":3}')
  ok('лишнего старого не осталось', stale.getItem('koshel:old') === null)

  // 5. Последний файл оборван — берём предыдущий.
  const top = best(files)
  files.disk.set(SLOTS[top % 2], files.disk.get(SLOTS[top % 2]).slice(0, 40))
  const cut = makeStorage()
  ok('оборван — предыдущий', (await restore(files, cut)) === 'restored' && cut.getItem(STORE_KEY) === '{"a":2}')
}

// 6. Правки во время записи: очередь, последняя не теряется, снимки не меняются местами.
{
  const files = makeFiles()
  const ls = makeStorage()
  let err = 0
  const m = startMirror(files, ls, () => err++)
  ls.setItem(STORE_KEY, '1')
  const open = files.hold()
  const p = m.flush()
  ls.setItem(STORE_KEY, '2')
  ls.setItem(STORE_KEY, '3')
  open()
  await p
  await m.flush()
  const back = makeStorage()
  await restore(files, back)
  ok('последняя правка в файле', back.getItem(STORE_KEY) === '3')

  // 7. Диск отказал — правка не потеряна, следующий раз допишет.
  files.fail = true
  ls.setItem(STORE_KEY, '4')
  await m.flush()
  files.fail = false
  await m.flush()
  const again = makeStorage()
  await restore(files, again)
  ok('после отказа диска', again.getItem(STORE_KEY) === '4' && err === 1)
}

// 8. Хранилище стёрли, пока приложение в памяти: пустота копию не затирает.
{
  const files = makeFiles()
  const ls = makeStorage()
  const m = startMirror(files, ls)
  ls.setItem(STORE_KEY, 'всё')
  ls.setItem('koshel:onboarded', '1')
  await m.flush()
  ls.m.clear() // мимо наших обёрток — так стирает система
  ls.setItem('koshel:curAsked', '1')
  await m.flush()
  const next = makeStorage()
  await restore(files, next)
  ok('копия со стором цела', next.getItem(STORE_KEY) === 'всё')
  ls.setItem(STORE_KEY, 'всё+1')
  await m.flush()
  const next2 = makeStorage()
  await restore(files, next2)
  ok('дальше пишем как обычно', next2.getItem(STORE_KEY) === 'всё+1')
  ok('отметки вернулись', next2.getItem('koshel:onboarded') === '1' && next2.getItem('koshel:curAsked') === '1')
}

// 9. Удалённая отметка не воскресает; таймер пишет и без flush.
{
  const files = makeFiles()
  const ls = makeStorage({ [STORE_KEY]: 's', 'koshel:x': '1' })
  startMirror(files, ls)
  ls.removeItem('koshel:x')
  await new Promise((r) => setTimeout(r, 900))
  const next = makeStorage()
  await restore(files, next)
  ok('таймер записал, удалённого нет', next.getItem(STORE_KEY) === 's' && next.getItem('koshel:x') === null)
}
// 10. Мусор вместо файла.
{
  const files = makeFiles()
  files.disk.set(SLOTS[0], 'null')
  files.disk.set(SLOTS[1], '{"rev":"9","data":{}}')
  ok('мусор — empty', (await restore(files, makeStorage())) === 'empty')
}
console.log(`копия данных: ${n} проверок — ок`)
