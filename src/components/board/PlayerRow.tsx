import { memo } from 'react'
import { Send, UserRound } from 'lucide-react'
import { getReward, RARITY } from '../../lib/rewards'
import { MAX_LEVEL } from '../../lib/levels'
import type { LeaderEntry } from '../../lib/api'
import { MASK } from '../../lib/clarity'
import { useT } from '../../lib/i18n'
import '../../lib/dict/items'
import { openTitleCard, canOpenTitleCard } from '../../lib/openTitleCard'
import { hapticTap } from '../../lib/telegram'
import { useStore } from '../../store/transactions'
import { Plaque } from '../shop/Plaque'
import { FrameRing, hasFrameRing } from '../rewards/FrameRing'
import { RankSign } from '../rewards/RankSign'
import { initialOf, shownName, type BoardKind, type Player } from './model'
import type { BoardText } from './text'

/** Уровень приходит с сервера: чужое число зажимаем в границы лестницы. */
export const safeLevel = (level: number): number => Math.min(MAX_LEVEL, Math.max(1, Math.floor(level) || 1))

/** Надетый титул — по каталогу (данные чужие); стартовый «Новенький» не показываем. */
export function flexTitle(e: LeaderEntry) {
  const r = e.title && e.title !== 'title_newbie' ? getReward(e.title) : undefined
  return r?.kind === 'title' ? r : undefined
}

/**
 * Кружок игрока: надетая рамка, а без неё — тонкий ободок надетого цвета. Внутри
 * первая буква имени (она тоже личное — под маской Clarity).
 */
export function Avatar({ e, size, live }: { e: LeaderEntry; size: number; live?: boolean }) {
  const letter = initialOf(shownName(e.name))
  const frameId = getReward(e.frame)?.kind === 'frame' ? e.frame : undefined
  const framed = hasFrameRing(frameId)
  const palette = !framed && e.accent && e.accent !== 'accent_mint' ? getReward(e.accent)?.palette : undefined
  const face = (
    <span className={framed || palette ? 'pgb-face pgb-face-in' : 'pgb-face'} style={{ fontSize: Math.round(size * 0.38) }} {...MASK}>
      {letter || <UserRound size={Math.round(size * 0.46)} strokeWidth={2} />}
    </span>
  )
  if (framed)
    return (
      <FrameRing frameId={frameId} size={size} animate={live ?? false}>
        {face}
      </FrameRing>
    )
  return (
    <span
      className="block shrink-0 rounded-full"
      style={{ width: size, height: size, ...(palette ? { padding: 2, background: `rgb(${palette[500]})` } : {}) }}
    >
      {face}
    </span>
  )
}

const METAL = ['', 'pgb-m1', 'pgb-m2', 'pgb-m3']

/** Строка рейтинга. Титулу — своя строка с переносом: ради него его и надевают. */
export const PlayerRow = memo(function PlayerRow({
  p,
  kind,
  bt,
  days,
  still,
  pinned,
}: {
  p: Player
  kind: BoardKind
  bt: BoardText
  /** Своя строка недели: дней с записью. */
  days?: number
  /** Строка под нижним краем — встаёт без появления. */
  still?: boolean
  /** Закреплена внизу: она сама — кнопка «к своей строке». */
  pinned?: boolean
}) {
  const t = useT()
  const { e } = p
  const lvl = safeLevel(e.level)
  const title = flexTitle(e)
  const name = shownName(e.name)
  const tap = p.me && !pinned && canOpenTitleCard()
  return (
    <div role="listitem" className={p.me ? 'pgb-row pgb-me' : 'pgb-row'} data-me={p.me ? '' : undefined} style={still ? STILL : undefined}>
      <span className="pgb-place">
        {p.rank && p.rank <= 3 ? <i className={METAL[p.rank]}>{p.rank}</i> : p.rank ? bt.n(p.rank) : '100+'}
      </span>
      <span className="pgb-ava">
        <Avatar e={e} size={40} />
      </span>
      {/* На узком экране знак — на углу аватара, на обычном CSS уводит его вправо. */}
      <span className="pgb-sign">
        <RankSign level={lvl} size={lvl > 25 ? 30 : 28} />
      </span>
      <span className="pgb-main">
        <span className="pgb-name">
          <bdi {...MASK}>{name || bt('noname')}</bdi>
          {p.me && <em>{bt('you')}</em>}
          {tap && <Send size={14} strokeWidth={2.3} className="pgb-send" aria-hidden />}
        </span>
        <span className="pgb-sub">
          {days ? (
            bt(days === 7 ? 'days.max' : 'days.rec', { n: days })
          ) : title ? (
            // Табличка — только первым трём и себе: иначе список пёстрый.
            p.me || (p.rank && p.rank <= 3) ? (
              <Plaque reward={title} className="pgb-plq" />
            ) : (
              <b style={{ color: `color-mix(in srgb, ${RARITY[title.rarity].color} 72%, rgb(var(--c-ink)))` }}><Quoted id={title.id} /></b>
            )
          ) : (
            t('level.t' + lvl)
          )}
        </span>
      </span>
      <span className="pgb-val">
        {bt.n(p.v)}
        <span className="sr-only"> {kind === 'xp' ? 'XP' : bt.w(kind === 'week' ? 'points' : 'friends', p.v)}</span>
      </span>
      {tap && <TitleTap label={bt('show')} />}
    </div>
  )
})

/** Титул в кавычках языка: «Стоик» / “Stoic”. */
export function Quoted({ id }: { id: string }) {
  const t = useT()
  const en = useStore((s) => s.lang) === 'en'
  return <>{en ? '“' : '«'}{t('reward.' + id + '.name')}{en ? '”' : '»'}</>
}

/** Касание своей строки или ступени — «Карточка титула». */
export function TitleTap({ label }: { label: string }) {
  return (
    <button
      type="button"
      className="pgb-tap"
      aria-label={label}
      data-title-tap
      onClick={() => {
        hapticTap()
        openTitleCard()
      }}
    />
  )
}

const STILL = { animation: 'none' } as const
