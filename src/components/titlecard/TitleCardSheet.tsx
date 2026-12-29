import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link2, Send, Share2 } from 'lucide-react'
import { BottomSheet } from '../ui/BottomSheet'
import { RankSign } from '../rewards/RankSign'
import { metal } from '../shop/Plaque'
import { Sky } from '../path/Sky'
import { TITLES, titleLang, titleName } from '../../../shared/titles'
import { BOT_USERNAME } from '../../lib/api'
import { copyText } from '../../lib/clipboard'
import { clarityEvent, MASK } from '../../lib/clarity'
import { translate } from '../../lib/i18n'
import '../../lib/dict/items'
import { levelFor } from '../../lib/levels'
import { rankOf } from '../../lib/ranks'
import { getReward } from '../../lib/rewards'
import { inviteLink, openStory } from '../../lib/openStory'
import { canSendCard, prepareMessage, sendLink, shareMessage } from '../../lib/sendCard'
import { canShareToStory, hapticNotify, hapticSelect, hapticTap, tg } from '../../lib/telegram'
import { clip, paintCard, toJpeg, type CardData, type Metal } from '../../lib/titleCard'
import { showToast } from '../../lib/toast'
import { selectXp, useStore } from '../../store/transactions'
import { cardText, daysPhrase, type CardText } from './text'
import '../../styles/pg-path.css'
import '../../styles/title-card.css'

/** Рисуем, когда лист уже доехал: иначе полотно делит кадры с его выездом. */
const AFTER_OPEN_MS = 420

/** Что на карточке. Титул уровня показан своим уровнем: «13-й уровень и 100 дней учёта». */
function cardOf(asked: string | undefined, lang: 'ru' | 'en', x: CardText): { data: CardData; level: number; title?: string } {
  const s = useStore.getState()
  const id = asked ?? s.equipped.title
  const name = titleName(id, lang)
  const reward = name ? getReward(id) : undefined
  const def = reward && TITLES[reward.id]
  const level = def?.level ?? levelFor(selectXp(s)).level
  const rank = rankOf(level).id
  const why = !def || (def.level && !def.days)
    ? x.why_level
    : def.level ? x.why_path : { shop: x.why_shop, advent: x.why_advent, gift: x.why_gift, quest: x.why_quest, level: '', path: '' }[def.from]
  return {
    level,
    title: reward?.id,
    data: {
      rank,
      title: name && reward ? name : translate(lang, 'level.t' + level),
      metal: reward ? (metal(reward) as Metal) : ({ trail: 'steel', summit: 'copper', moon: 'silver', sun: 'gold', stars: 'enamel', galaxy: 'lacquer' } as const)[rank],
      name: clip((tg.user?.first_name ?? '').replace(/\s+/g, ' ').trim(), 24),
      why: why.replace('{n}', String(level)).replace('{d}', daysPhrase(lang, def?.days ?? 0)),
      foot: x.foot,
      bot: '@' + BOT_USERNAME,
    },
  }
}

/** Шторка «Карточка титула»: её поднимает App по событию openTitleCard. */
export function TitleCardSheet({ ask }: { ask: Event }) {
  const lang = titleLang(useStore((s) => s.lang))
  const [open, setOpen] = useState(true)
  useEffect(() => setOpen(true), [ask])
  const close = useCallback(() => setOpen(false), [])
  return createPortal(
    // Выше праздника нового уровня (85), ниже тоста (90).
    <BottomSheet open={open} onClose={close} z={86} title={cardText(lang).title}>
      <Body key={ask.timeStamp} asked={(ask as CustomEvent<string | undefined>).detail} lang={lang} onDone={close} />
    </BottomSheet>,
    document.body,
  )
}

function Body({ asked, lang, onDone }: { asked?: string; lang: 'ru' | 'en'; onDone: () => void }) {
  const x = cardText(lang)
  const [card] = useState(() => cardOf(asked, lang, x))
  const [busy, setBusy] = useState<'send' | 'story' | null>(null)
  const working = useRef(false)
  /** Образцы для полотна: знак уровня и место ранга с «Пути», в тёмных красках. */
  const art = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  /** Полотно для сообщения: рисуется один раз, его же видно в превью. */
  const painted = useRef<Promise<HTMLCanvasElement> | null>(null)
  /** Готовое сообщение: человек закрыл окно выбора чата и нажал снова — второй раз не грузим. */
  const ready = useRef<string | null>(null)

  const paint = useCallback(() => (painted.current ??= paintCard(card.data, art.current!, false)), [card])

  useEffect(() => {
    useStore.getState().track('card_open')
    clarityEvent('title_card_open')
    let alive = true
    const timer = setTimeout(() => {
      paint().then((canvas) => {
        if (!alive || !frame.current) return
        canvas.className = 'tcard-img'
        frame.current.append(canvas)
      }).catch(() => {})
    }, AFTER_OPEN_MS)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [paint])

  /** Одно дело за раз: второе касание, пока идёт первое, не срабатывает. */
  const once = (what: 'send' | 'story', job: () => Promise<void>) => async () => {
    if (working.current) return
    working.current = true
    hapticTap()
    setBusy(what)
    await job().catch(() => {})
    working.current = false
    setBusy(null)
  }

  const send = once('send', async () => {
    const { track } = useStore.getState()
    track('card_send')
    clarityEvent('title_card_send')
    const link = () => {
      clarityEvent('title_card_link')
      sendLink(card.title, lang)
    }
    if (!canSendCard()) return link()
    let away = document.hidden
    const watch = () => { away ||= document.hidden }
    document.addEventListener('visibilitychange', watch)
    ready.current ??= await prepareMessage(paint().then(toJpeg), card.title, lang)
    document.removeEventListener('visibilitychange', watch)
    // Свернули приложение — касание устарело: окно само собой уже не всплывёт.
    if (away) return
    if (!ready.current) return link()
    const how = await shareMessage(ready.current)
    if (how === 'sent') {
      track('card_sent')
      clarityEvent('title_card_sent')
      hapticNotify('success')
      onDone()
      showToast({ icon: 'check', text: x.sent })
    } else if (how !== 'declined') {
      ready.current = null
      showToast({ icon: 'link', text: x.fail })
    }
  })

  const story = once('story', async () => {
    useStore.getState().track('card_story')
    clarityEvent('title_card_story')
    const text = card.title ? `${x.story_text}\u00A0— ${lang === 'en' ? `“${card.data.title}”` : `«${card.data.title}»`}.` : `${x.story_text_none}.`
    const ok = await paintCard(card.data, art.current!, true).then(toJpeg).then((b) => openStory(b, text, x.story_link)).catch(() => false)
    if (!ok) showToast({ text: x.fail_story })
  })

  const copy = async () => {
    hapticSelect()
    clarityEvent('title_card_link')
    const url = inviteLink('c')
    const sub = url.replace(/^https?:\/\//, '')
    showToast({ icon: 'link', text: (await copyText(url)) ? x.copied : x.copy_failed, sub })
  }

  return (
    <div className="tcard px-5" data-title-card>
      <div ref={art} className="tcard-art dark" aria-hidden>
        <RankSign level={card.level} size={260} />
        <div className="pth">
          <Sky rank={card.data.rank} />
        </div>
      </div>
      <div ref={frame} className="tcard-frame" data-rank={card.data.rank} role="img" aria-label={`${card.data.title}. ${card.data.name}. ${card.data.why}`} {...MASK} />
      <p className="tcard-hint">{x.hint}</p>
      <button type="button" onClick={send} aria-busy={busy === 'send' || undefined} className="tcard-main press-soft">
        <Send size={18} strokeWidth={2.3} aria-hidden />
        {busy === 'send' ? x.wait : x.send}
      </button>
      {canShareToStory() && (
        <button type="button" onClick={story} aria-busy={busy === 'story' || undefined} className="tcard-quiet press-soft">
          <Share2 size={17} strokeWidth={2.2} aria-hidden />
          {busy === 'story' ? x.wait : x.story}
        </button>
      )}
      <button type="button" onClick={copy} className="tcard-link press-soft">
        <Link2 size={16} strokeWidth={2.2} aria-hidden />
        {x.copy}
      </button>
    </div>
  )
}
