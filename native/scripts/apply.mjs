// Проект Xcode JSON читать не умеет: переносим в него идентификатор, имя и версию из
// app.config.json. Android берёт их сам (android/app/build.gradle).
//   npm run apply            — записать;  npm run apply -- --check — только сверить
import { readFileSync, writeFileSync } from 'node:fs'

const here = (p) => new URL(p, import.meta.url)
const app = JSON.parse(readFileSync(here('../app.config.json'), 'utf8'))
if (!/^[a-zA-Z][\w]*(\.[a-zA-Z][\w]*)+$/.test(app.id)) {
  throw new Error(`id «${app.id}»: только латиница, цифры и точки — иначе не примет Android (дефис нельзя)`)
}
if (!/^\d+(\.\d+){1,2}$/.test(app.version) || !Number.isInteger(app.build) || app.build < 1) {
  throw new Error('version — вида 3.0.0, build — целое от 1 (растёт с каждой загрузкой в магазин)')
}
if (/["\\$]/.test(app.name)) throw new Error('name — без кавычек и знака доллара')

const file = here('../ios/App/App.xcodeproj/project.pbxproj')
const was = readFileSync(file, 'utf8')
let next = was
for (const [key, value] of Object.entries({
  PRODUCT_BUNDLE_IDENTIFIER: app.id,
  MARKETING_VERSION: app.version,
  CURRENT_PROJECT_VERSION: app.build,
  APP_DISPLAY_NAME: `"${app.name}"`,
})) {
  const re = new RegExp(`(\\b${key} = )[^;]+;`, 'g')
  // Два места — Debug и Release: меньше значит, что проект изменился и правка мимо.
  if ((next.match(re) ?? []).length !== 2) throw new Error(`${key}: в project.pbxproj ждал два места`)
  next = next.replace(re, (_, head) => `${head}${value};`)
}
if (next === was) console.log(`iOS: ${app.id} ${app.version} (${app.build}) — уже так`)
else if (process.argv.includes('--check')) {
  console.error('iOS отстал от app.config.json — запусти npm run apply в native/')
  process.exit(1)
} else {
  writeFileSync(file, next)
  console.log(`iOS: записано ${app.id} ${app.version} (${app.build})`)
}
