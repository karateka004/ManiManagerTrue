/**
 * Списки ключей для ежечасного крона — один проход `list` на префикс за запуск.
 *
 * Крон каждый час идёт цепочкой: недельный отчёт → «пора записать регулярный
 * платёж» → срок долга → напоминания (index.ts → scheduled). Каждое звено само
 * перебирало `data:` (четыре раза за час) и `inbox:` (дважды), хотя ни одно из
 * них эти ключи не пишет: метаданные за секунды между звеньями меняются только
 * синхронизацией самого человека, а `list` KV и так отстаёт от записей до минуты.
 * `list` стоит как запись (в ~10 раз дороже чтения) и растёт страницами с базой —
 * теперь цепочка берёт списки здесь, один раз на запуск.
 *
 * Выборы `remind:` сюда не входят: звенья пишут их по ходу (markUnreachable), и
 * каждое читает их заново, как раньше.
 *
 * Звено, вызванное без общих списков (тесты, ручной запуск), создаёт свои —
 * ровно то же поведение, что до общего прохода.
 */
import type { Env } from './env'
import { DATA_PREFIX, type DataMeta } from './analytics'
import { INBOX_PREFIX, type InboxMeta } from './inbox'

export type ListedKey<M> = KVNamespaceListKey<M>

export interface CronLists {
  /** Все `data:<id>` с метаданными (карточка, пояс, отметки визита). */
  data(): Promise<ListedKey<DataMeta>[]>
  /** Все `inbox:<id>` с метаданными (первая и последняя запись боту, сколько). */
  inbox(): Promise<ListedKey<InboxMeta>[]>
}

async function listAll<M>(env: Env, prefix: string): Promise<ListedKey<M>[]> {
  const out: ListedKey<M>[] = []
  let cursor: string | undefined
  do {
    const page: KVNamespaceListResult<M> = await env.REFERRALS.list<M>({ prefix, cursor })
    for (const k of page.keys) out.push(k)
    cursor = page.list_complete ? undefined : page.cursor
  } while (cursor)
  return out
}

/**
 * Списки на один запуск крона. Сбой `list` не запоминаем: следующее звено
 * попробует снова (раньше у каждого был свой проход, и сбой ронял одно звено).
 */
export function cronLists(env: Env): CronLists {
  let data: Promise<ListedKey<DataMeta>[]> | undefined
  let inbox: Promise<ListedKey<InboxMeta>[]> | undefined
  return {
    data: () =>
      (data ??= listAll<DataMeta>(env, DATA_PREFIX).catch((e) => {
        data = undefined
        throw e
      })),
    inbox: () =>
      (inbox ??= listAll<InboxMeta>(env, INBOX_PREFIX).catch((e) => {
        inbox = undefined
        throw e
      })),
  }
}
