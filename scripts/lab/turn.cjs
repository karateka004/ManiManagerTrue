// Браузеры стенда — по очереди: на машине мало памяти, одновременно не больше двух.
// const { launch } = require('./turn.cjs'); const b = await launch(); … await b.close()
const fs = require('fs'), os = require('os'), path = require('path')
const { chromium } = require('playwright')
const dir = path.join(os.tmpdir(), 'koshel-lab-turn')
const alive = (pid) => { try { process.kill(pid, 0); return true } catch { return false } }
exports.launch = async (opts) => {
  fs.mkdirSync(dir, { recursive: true })
  for (;;) {
    for (const n of [0, 1]) {
      const f = path.join(dir, String(n))
      try {
        fs.writeFileSync(f, String(process.pid), { flag: 'wx' })
        const free = () => { try { if (fs.readFileSync(f, 'utf8') === String(process.pid)) fs.unlinkSync(f) } catch {} }
        process.on('exit', free)
        const b = await chromium.launch(opts)
        b.on('disconnected', free)
        return b
      } catch (e) {
        if (e.code !== 'EEXIST') throw e
        // Занято. Хозяин умер, не убрав за собой, — место свободно.
        try { if (!alive(+fs.readFileSync(f, 'utf8'))) fs.unlinkSync(f) } catch {}
      }
    }
    await new Promise((r) => setTimeout(r, 400))
  }
}
