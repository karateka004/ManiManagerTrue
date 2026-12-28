// Расписание напоминаний (src/plan.ts): сегодня, поздний вечер, перевод часов.
import assert from 'node:assert/strict'
process.env.TZ = 'Europe/Berlin'
const { reminderTimes, REMIND_HOUR, REMIND_DAYS } = await import('../src/plan.ts')
const day = (d) => `${d.getMonth() + 1}-${d.getDate()} ${d.getHours()}`

const noon = new Date(2027, 0, 5, 12)
assert.equal(reminderTimes(noon, false).length, REMIND_DAYS, 'не записывал — с сегодняшнего вечера')
assert.equal(day(reminderTimes(noon, false)[0]), `1-5 ${REMIND_HOUR}`)
assert.equal(day(reminderTimes(noon, true)[0]), `1-6 ${REMIND_HOUR}`, 'записал — с завтрашнего')
assert.equal(day(reminderTimes(new Date(2027, 0, 5, 22), false)[0]), `1-6 ${REMIND_HOUR}`, 'час прошёл — с завтрашнего')
// 28 марта 2027 в Европе переводят часы — напоминание остаётся в 20:00.
assert.ok(reminderTimes(new Date(2027, 2, 27, 12), false).every((d) => d.getHours() === REMIND_HOUR), 'перевод часов')
assert.equal(day(reminderTimes(new Date(2027, 11, 31, 12), true)[0]), `1-1 ${REMIND_HOUR}`, 'через Новый год')
console.log('напоминания: 6 проверок — ок')
