import { useStore } from '../../store/transactions'

/**
 * Тексты блока рядом с блоком: const useSay = says({ ru: {…}, en: {…} }).
 * Ключи обоих языков обязаны совпадать — за этим следит тип. Переменные — {name}.
 */
export function says<K extends string>(dict: { ru: Record<K, string>; en: Record<K, string> }) {
  return function useSay() {
    const lang = useStore((s) => s.lang)
    const d = lang === 'en' ? dict.en : dict.ru
    return (key: K, vars?: Record<string, string | number>): string =>
      vars ? d[key].replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : d[key]
  }
}

/** Прогноз не бывает точным до рубля: три значащие цифры («≈ 116 000», «≈ 14 500»). */
export function roundish(v: number): number {
  const p = 10 ** Math.max(0, Math.floor(Math.log10(Math.abs(v) || 1)) - 2)
  return Math.round(v / p) * p
}
