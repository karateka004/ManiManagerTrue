import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { User } from 'lucide-react'
import '../../styles/pg-scene.css'
import '../../styles/pg-plaque.css'
import '../../lib/dict/items'
import { useStore } from '../../store/transactions'
import { useT } from '../../lib/i18n'
import { MASK } from '../../lib/clarity'
import { rankOf } from '../../lib/ranks'
import { isLowEnd } from '../../lib/perf'
import { hapticNotify, syncTelegramChrome, tg } from '../../lib/telegram'
import { useBackButton } from '../../lib/useBackButton'
import { hideToast } from '../../lib/toast'
import { FrameRing, hasFrameRing } from '../rewards/FrameRing'
import { RankSign } from '../rewards/RankSign'
import type { Scene, SceneRank } from './scene'
import { useSceneT, type SceneKey } from './text'

/** Металл таблички с именем уровня — материал ранга. */
const METAL: Record<SceneRank, string> = { moon: 'silver', sun: 'gold', stars: 'enamel', galaxy: 'lacquer' }

/**
 * Вход в ранг выше прежних десяти (Луна, Солнце, Созвездие, Галактика) — во весь
 * экран. Здесь — готовый итог: знак, имя, табличка с именем уровня под ником, вещи. Катсцена
 * (scene.ts, ленивая) разыгрывается поверх и приходит ровно к нему: не загрузилась,
 * «меньше движения» или слабый телефон — итог просто стоит.
 *
 * Фазы: load — собираем слои; ask — ждём броска монеты (Луна); play — полёт;
 * done — обычный экран с прокруткой и кнопками.
 */
export function RankEntry({ level, gains, actions, onClose }: { level: number; gains?: ReactNode; actions: ReactNode; onClose: () => void }) {
  const t = useT()
  const st = useSceneT()
  const rank = rankOf(level)
  const id = rank.id as SceneRank
  const root = useRef<HTMLDivElement>(null)
  const scene = useRef<Scene | null>(null)
  const skip = useRef(() => {})
  const press = useRef<{ y: number } | null>(null)
  const playedAt = useRef(0)
  const [still] = useState(() => isLowEnd() || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || !Element.prototype.animate)
  const [phase, setPhase] = useState<'load' | 'ask' | 'play' | 'done'>(still ? 'done' : 'load')
  const [live, setLive] = useState(still)
  // «Назад» Telegram и Escape — через общую стопку (закрывает только этот слой).
  useBackButton(true, onClose, true)

  useEffect(() => {
    // Тост «Записано · Отменить» лёг бы поверх (он выше слоем).
    hideToast()
    let off = false
    // Итог показан (сцена кончилась, её не дождались или пропустили) — она уже не начнётся.
    let over = still
    const finish = () => {
      if (off || over) return
      over = true
      setPhase('done')
      setLive(true)
    }
    // Не дождались сцены (сеть) — показываем итог.
    const late = still ? 0 : window.setTimeout(finish, 4000)
    skip.current = () => (scene.current ? scene.current.skip() : finish())
    import('./scene')
      .then((m) => {
        if (off || !root.current) return
        if (over) {
          m.paintSky(root.current)
          return
        }
        clearTimeout(late)
        scene.current = m.startScene({
          rank: id,
          root: root.current,
          name: st('craft'),
          onReady: () => !off && setPhase('ask'),
          onPlay: () => {
            playedAt.current = performance.now()
            if (!off) setPhase('play')
          },
          onSettled: () => !off && setLive(true),
          onDone: finish,
        })
      })
      .catch(finish)
    if (still) hapticNotify('success')
    return () => {
      off = true
      clearTimeout(late)
      scene.current?.destroy()
      scene.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, still])

  // Диктору — фокус на окне: он читает имя ранга и что вручено. Шапка и нижняя полоса Telegram — в цвет неба.
  useLayoutEffect(() => {
    const back = document.activeElement as HTMLElement | null
    root.current?.focus({ preventScroll: true })
    const wa = tg.webApp
    try {
      wa?.setBackgroundColor(EDGE[id][1])
      wa?.setHeaderColor(EDGE[id][0])
      if (wa?.setBottomBarColor && wa.isVersionAtLeast?.('7.10')) wa.setBottomBarColor(EDGE[id][1])
    } catch {
      /* старый клиент */
    }
    return () => {
      syncTelegramChrome(document.documentElement.classList.contains('dark'))
      if (back?.isConnected) back.focus({ preventScroll: true })
    }
  }, [id])

  // Страница под сценой стоит: палец и колесо двигают только длинный итог.
  useEffect(() => {
    const el = root.current
    if (!el) return
    const list = el.querySelector('.rs-scroll')!
    const stop = (e: Event) => {
      if (e.cancelable && (phase !== 'done' || list.scrollHeight <= list.clientHeight)) e.preventDefault()
    }
    el.addEventListener('touchmove', stop, { passive: false })
    el.addEventListener('wheel', stop, { passive: false })
    return () => {
      el.removeEventListener('touchmove', stop)
      el.removeEventListener('wheel', stop)
    }
  }, [phase])

  const release = () => {
    if (!press.current) return
    press.current = null
    scene.current?.press(false)
    scene.current?.toss()
  }
  const onDown = (e: PointerEvent) => {
    if ((e.target as Element).closest('.rs-skip')) return
    if (phase === 'ask') {
      press.current = { y: e.clientY }
      scene.current?.press(true)
    } else if (phase === 'play' && !live && performance.now() - playedAt.current > 600) scene.current?.skip()
    // Второе касание двойного нажатия сцену не обрывает: 600 мс после броска.
  }
  const onMove = (e: PointerEvent) => {
    if (press.current && press.current.y - e.clientY > 22) release()
  }

  return (
    <div
      ref={root}
      className="rs dark"
      data-v={id}
      data-phase={phase}
      data-live={live ? '' : undefined}
      data-levelup={level}
      role="dialog"
      aria-modal="true"
      aria-labelledby="lvlup-title"
      aria-describedby="lvlup-text"
      tabIndex={-1}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={release}
      onPointerCancel={release}
    >
      <div className="rs-world" aria-hidden />
      <div className="rs-scroll">
        <div className="rs-col">
          <div className="rs-seat">
            <div className="rs-body" aria-hidden>
              <span className="rs-glow" />
              <span className="rs-face">
                <RankSign level={level} size={156} bare />
              </span>
              <span className="rs-num">
                <RankSign level={level} size={156} />
              </span>
              {phase !== 'done' && (
                <span className="rs-prev">
                  <RankSign level={rank.from - 1} size={156} />
                </span>
              )}
            </div>
          </div>
          <div className="rs-in mt-5 text-[14px] font-semibold text-white/75">{st('level', { n: level })}</div>
          <div id="lvlup-title" className="rs-in mt-1 text-[44px] font-extrabold leading-none tracking-tight">
            {t('rank.' + id)}
          </div>
          <p id="lvlup-text" className="rs-in mt-2.5 max-w-[300px] text-[15px] leading-relaxed text-white/80 [text-wrap:balance]">
            {st(id as SceneKey)}
          </p>
          <Me level={level} metal={METAL[id]} />
          <div className="rs-in rs-gains w-full">{gains}</div>
          {/* Пока кнопок не видно, клавиатура до них не доходит. */}
          <div className="rs-in rs-foot" {...(live ? null : { inert: '' })}>
            {actions}
          </div>
        </div>
      </div>
      <div className="rs-front" aria-hidden />
      {phase !== 'done' && id === 'moon' && (
        <>
          {/* Стоит до конца сцены: снятая посреди своей анимации, надпись будила бы главный поток каждый кадр. */}
          <div className="rs-ask" aria-hidden>
            <div className="text-[14px] font-semibold text-white/75">{st('ask.kicker')}</div>
            <div className="mt-1 text-[32px] font-extrabold leading-tight tracking-tight">{st('ask.title')}</div>
            <div className="mt-2 text-[15px] text-white/80">{st('ask.hint')}</div>
          </div>
          {phase !== 'play' && (
            // Палец ведёт весь экран (onPointerDown выше); кнопка — клавиатуре и диктору.
            <button type="button" className="rs-toss" aria-label={st('ask.label')} onClick={(e) => e.detail === 0 && scene.current?.toss()}>
              <i aria-hidden />
              <i aria-hidden />
              <i aria-hidden />
            </button>
          )}
        </>
      )}
      {phase !== 'done' && !live && (
        <button type="button" className="rs-skip" onClick={() => skip.current()}>
          <span>{st('skip')}</span>
        </button>
      )}
    </div>
  )
}

/** Верх и низ неба — цвета шапки и нижней полосы Telegram. */
const EDGE: Record<SceneRank, [string, string]> = { moon: ['#081c26', '#1b5966'], sun: ['#2a1420', '#7f4a1d'], stars: ['#0d1540', '#23479a'], galaxy: ['#0b0a1a', '#33297a'] }

/** Твоя строка: под ником — табличка с новым именем. */
function Me({ level, metal }: { level: number; metal: string }) {
  const t = useT()
  const st = useSceneT()
  const frame = useStore((s) => s.equipped.frame)
  const worn = useStore((s) => s.equipped.title)
  const name = tg.user?.first_name
  const letter = name?.[0]?.toUpperCase()
  // Надетый титул в рейтинге сильнее имени уровня — тогда не обещаем.
  const plain = !worn || worn === 'title_newbie'
  const face = (
    <span className="flex h-full w-full items-center justify-center rounded-full bg-white/15 text-[18px] font-bold" aria-hidden {...MASK}>
      {letter ?? <User size={22} strokeWidth={2.2} />}
    </span>
  )
  return (
    <div className="rs-in rs-me">
      {hasFrameRing(frame) ? (
        <FrameRing frameId={frame} size={56} animate={false}>
          {face}
        </FrameRing>
      ) : (
        <span className="block h-14 w-14 shrink-0">{face}</span>
      )}
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate text-[17px] font-bold leading-tight" {...MASK}>
          {name || st('you')}
        </span>
        <span className="rs-plate mt-1.5 block w-fit max-w-full">
          <span className={`plq plq-${metal} rs-plq`}>{t('level.t' + level)}</span>
        </span>
        <span className="mt-1.5 block text-balance text-[13px] leading-snug text-white/70">{st(plain ? 'seen' : 'name')}</span>
      </span>
    </div>
  )
}
