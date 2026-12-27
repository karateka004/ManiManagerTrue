import type { ButtonHTMLAttributes, ReactNode } from 'react'

/**
 * «Забрать» — одна на всю вкладку «Прогресс». На бархате и герое — белая, на
 * обычной карточке — зелёная. Видна пилюля 36 (в тесной ячейке 32), нажимается
 * поле 44 px: сама пилюля такой высоты распирала бы строки.
 */
export function ClaimButton({
  tone = 'green',
  small,
  className = '',
  children,
  ...rest
}: { tone?: 'green' | 'white'; small?: boolean; children: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" {...rest} className={`press -my-1 flex min-h-[44px] shrink-0 items-center ${className}`}>
      <span
        className={`sheen flex items-center justify-center rounded-full font-bold ${small ? 'h-8 px-3 text-[13px]' : 'h-9 px-4 text-[14px]'} ${
          tone === 'white' ? 'bg-white text-[#14181c]' : 'bg-brand-600 text-white'
        }`}
      >
        {children}
      </span>
    </button>
  )
}
