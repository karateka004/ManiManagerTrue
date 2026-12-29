// Собирает src/styles/skins-ranks.css из рисунков shapes.cjs. Файл стилей руками не править.
const G=require('./shapes.cjs');const fs=require('fs');const {F,LIT,OVER}=G
const OUT=require('path').join(__dirname,'../../src/styles/skins-ranks.css')
const url=(s)=>`url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 500 500'>${G.small(s).replace(/#/g,'%23')}</svg>")`
let css=`/* =====================================================================
   Рамки аватара предметами: огранка, венок, шнур, камни в оправе, трубки,
   кристаллы… Свет слева сверху, тень справа снизу. Ленивый CSS: грузит
   lib/rankSkins, когда рамку рисуют (FrameRing); пока едет, видно кольцо из
   каталога (lib/rewards). В стартовый не импортировать.
   --ring-<рамка> — рисунок целиком; --lit — свет и тень отдельным слоем: он
   стоит, пока кольцо под ним вращается; --lit-week и --lit-pulse — то, что
   поверх цвета акцента (в картинку переменные темы не передать).
   Переменные — на самой рамке, не на :root: иначе приход файла пересчитывал бы
   стили всей страницы.
   ===================================================================== */
.frame-ring {
`
for(const[k,v]of Object.entries(F))css+=`  --ring-${k}: ${url(v)};\n`
css+=`  --ring-pulse: rgb(var(--brand-500));\n`
css+=`  --ring2-garland: ${url(G.R2.garland)};\n  --lit: ${url(LIT)};\n`
for(const[k,v]of Object.entries(OVER))css+=`  --lit-${k}: ${url(v)};\n`
css+=`}

/* ---------- Движение (крупный аватар, FrameRing live) ----------
   Паузы и слабые телефоны — общими правилами .frame-ring в skins.css. */
.frame-anim-spin::after,
.frame-anim-garland::after,
.frame-anim-pulse::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  border-radius: inherit;
  background: var(--lit);
}
/* Вращается рисунок, а свет на нём (::after) — на месте. */
.frame-anim-spin::before { animation: frame-spin 7s linear infinite; }
@keyframes frame-spin { to { transform: rotate(360deg); } }
/* Пульс: свечение акцента дышит вокруг кольца — радиальным градиентом, не blur
   (размытый слой слабый Android перерисовывал бы каждый кадр). Два вдоха при появлении. */
.frame-anim-pulse::after {
  inset: -6px;
  z-index: -2;
  background: radial-gradient(closest-side, rgb(var(--brand-400) / 0.55), transparent);
  opacity: 0.35;
  animation: frame-pulse 4s ease-in-out 2;
}
@keyframes frame-pulse {
  0%, 100% { opacity: 0.35; }
  50% { opacity: 1; }
}
html.perf-low .frame-anim-pulse::after { display: none; }
/* Гирлянда: второй набор огоньков (цвета сдвинуты на два места) проявляется и гаснет
   поверх первого. Два перемигивания за круг: конец круга будит главный поток. */
.frame-anim-garland::after {
  background: var(--ring2-garland);
  opacity: 0;
  animation: garland-blink 7.2s ease-in-out infinite;
}
@keyframes garland-blink {
  0%, 50%, 100% { opacity: 0; }
  25%, 75% { opacity: 1; }
}
`
fs.writeFileSync(OUT,css)
let t='';for(const[k,v]of Object.entries(F))t+=k+' '+G.small(v).length+'; ';console.log(t)
console.log(css.length,require('zlib').gzipSync(css).length)
