/**
 * Выгрузка файлов. В WebView ссылка `<a download>` на blob: не делает ничего, а
 * именно так отдают CSV Настройки вне Telegram. Перехватываем нажатие и вместо
 * скачивания открываем системное «Поделиться»: «Файлы», почта, Telegram, Excel.
 * Загрузка файла (`<input type="file">`) в обеих оболочках работает сама.
 */
import { Directory, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'

/** blob: адреса живы, пока их не отозвали, а отзывают их сразу после нажатия. */
const blobs = new Map<string, Blob>()

function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    // Через data:, а не blob.text(): тот выбросил бы BOM, и Excel испортил бы кириллицу.
    r.onload = () => resolve(String(r.result).split(',')[1] ?? '')
    r.onerror = () => reject(r.error)
    r.readAsDataURL(blob)
  })
}

export async function shareBlob(blob: Blob, name: string): Promise<void> {
  const { uri } = await Filesystem.writeFile({ path: name, data: await toBase64(blob), directory: Directory.Cache })
  // Закрыли окно, никуда не отправив, — плагин считает это ошибкой, мы — нет.
  await Share.share({ files: [uri] }).catch(() => {})
}

export function interceptDownloads() {
  const { createObjectURL, revokeObjectURL } = URL
  URL.createObjectURL = (obj: Blob | MediaSource) => {
    const url = createObjectURL.call(URL, obj)
    if (obj instanceof Blob) blobs.set(url, obj)
    return url
  }
  URL.revokeObjectURL = (url: string) => {
    blobs.delete(url)
    revokeObjectURL.call(URL, url)
  }
  document.addEventListener(
    'click',
    (e) => {
      const a = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a[download]') : null
      const blob = a && blobs.get(a.href)
      if (!blob) return
      e.preventDefault()
      void shareBlob(blob, a.download || 'koshel').catch((err) => console.error('[native] файл не отправлен', err))
    },
    true,
  )
}
