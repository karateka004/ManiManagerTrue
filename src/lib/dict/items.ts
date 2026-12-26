/**
 * Словарь ленивых экранов — Вещи, редкость и уровни: «Прогресс», Магазин, Профиль, рейтинг, новый уровень, адвент, тост подарка за серию.
 * Ключи регистрируются при импорте модуля (addDict): файл, который берёт ключ
 * отсюда, импортирует словарь сам — `import '…/lib/dict/items'`. Так тексты едут
 * с чанком экрана, а не в стартовом (см. lib/i18n.ts; сторожит scripts/check-i18n.mjs).
 */
import { addDict } from '../i18n'

addDict({
  /* Навигация / вкладки */
  'shop.buy': { ru: 'Купить за', en: 'Buy for' },
  'shop.not_enough_btn': { ru: 'Не хватает {n} {word}', en: '{n} {word} short' },
  'shop.left_of': { ru: 'останется {left} из {all}', en: '{left} of {all} left after' },
  'shop.bought': { ru: 'Куплено и надето', en: 'Bought and equipped' },
  'shop.balance': { ru: 'У тебя', en: 'You have' },

  /* Новый уровень */
  'lvlup.kicker_n': { ru: 'Новый уровень · {level}', en: 'Level up · {level}' },
  'lvlup.title_ready': { ru: 'Титул «{name}» ждёт тебя на «Прогрессе»', en: 'The “{name}” title is waiting for you in Progress' },
  'lvlup.title_days': { ru: 'Титул «{name}» откроется при серии {n} дней', en: 'The “{name}” title unlocks with a {n}-day streak' },
  'lvlup.cta': { ru: 'Продолжить', en: 'Continue' },

  /* Названия уровней (levels.ts) */
  'level.t1': { ru: 'Новичок', en: 'Novice' },
  'level.t2': { ru: 'Счетовод', en: 'Bookkeeper' },
  'level.t3': { ru: 'Бережливый', en: 'Saver' },
  'level.t4': { ru: 'Финансист', en: 'Financier' },
  'level.t5': { ru: 'Капиталист', en: 'Capitalist' },
  'level.t6': { ru: 'Магнат', en: 'Magnate' },
  'level.t7': { ru: 'Легенда', en: 'Legend' },
  'level.t8': { ru: 'Магистр финансов', en: 'Master of Finance' },
  'level.t9': { ru: 'Олигарх', en: 'Oligarch' },
  'level.t10': { ru: 'Император', en: 'Emperor' },

  /* Рарность наград (rewards.ts) */
  'rarity.common': { ru: 'Обычная', en: 'Common' },
  'rarity.rare': { ru: 'Редкая', en: 'Rare' },
  'rarity.epic': { ru: 'Эпическая', en: 'Epic' },
  'rarity.legendary': { ru: 'Легендарная', en: 'Legendary' },

  /* Награды: акценты */
  'reward.accent_mint.name': { ru: 'Мятный', en: 'Mint' },
  'reward.accent_mint.hint': { ru: 'Классический зелёный акцент', en: 'Classic green accent' },
  'reward.accent_ocean.name': { ru: 'Океан', en: 'Ocean' },
  'reward.accent_ocean.hint': { ru: 'Спокойный синий', en: 'Calm blue' },
  'reward.accent_grape.name': { ru: 'Виноград', en: 'Grape' },
  'reward.accent_grape.hint': { ru: 'Глубокий фиолетовый', en: 'Deep purple' },
  'reward.accent_sunset.name': { ru: 'Закат', en: 'Sunset' },
  'reward.accent_sunset.hint': { ru: 'Тёплый оранжевый', en: 'Warm orange' },
  'reward.accent_rose.name': { ru: 'Роза', en: 'Rose' },
  'reward.accent_rose.hint': { ru: 'Яркий розовый', en: 'Vivid pink' },
  'reward.accent_lagoon.name': { ru: 'Лагуна', en: 'Lagoon' },
  'reward.accent_lagoon.hint': { ru: 'Бирюзовая свежесть', en: 'Turquoise freshness' },
  'reward.accent_gold.name': { ru: 'Золотой', en: 'Golden' },
  'reward.accent_gold.hint': { ru: 'Роскошный янтарь', en: 'Luxurious amber' },
  'reward.accent_graphite.name': { ru: 'Графит', en: 'Graphite' },
  'reward.accent_graphite.hint': { ru: 'Строгий монохром', en: 'Sleek monochrome' },

  /* Награды: титулы */
  'reward.title_newbie.name': { ru: 'Новенький', en: 'Newbie' },
  'reward.title_newbie.hint': { ru: 'Все с чего-то начинают', en: 'Everyone starts somewhere' },
  'reward.title_saver.name': { ru: 'Хранитель монет', en: 'Coin Keeper' },
  'reward.title_saver.hint': { ru: 'Бережёшь каждую копейку', en: 'You save every penny' },
  'reward.title_budget.name': { ru: 'Магистр бюджета', en: 'Budget Master' },
  'reward.title_budget.hint': { ru: 'Бюджет под контролем', en: 'Budget under control' },
  'reward.title_guru.name': { ru: 'Гуру финансов', en: 'Finance Guru' },
  'reward.title_guru.hint': { ru: 'Деньги слушаются тебя', en: 'Money obeys you' },
  'reward.title_lord.name': { ru: 'Властелин кошелька', en: 'Wallet Lord' },
  'reward.title_lord.hint': { ru: 'Вершина мастерства', en: 'Peak of mastery' },
  'reward.title_investor.name': { ru: 'Инвестор', en: 'Investor' },
  'reward.title_investor.hint': { ru: 'Деньги работают на тебя', en: 'Money works for you' },
  'reward.title_shark.name': { ru: 'Акула бизнеса', en: 'Business Shark' },
  'reward.title_shark.hint': { ru: 'В финансах — как рыба в воде', en: 'In finance like a fish in water' },
  'reward.title_crypto.name': { ru: 'Криптомагнат', en: 'Crypto Tycoon' },
  'reward.title_crypto.hint': { ru: 'Портфель в цифре', en: 'A fully digital portfolio' },
  'reward.title_minimal.name': { ru: 'Минималист', en: 'Minimalist' },
  'reward.title_minimal.hint': { ru: 'Меньше вещей — больше свободы', en: 'Fewer things, more freedom' },
  'reward.title_treasurer.name': { ru: 'Казначей', en: 'Treasurer' },
  'reward.title_treasurer.hint': { ru: 'Каждая монета на учёте', en: 'Every coin accounted for' },
  'reward.title_stoic.name': { ru: 'Стоик', en: 'Stoic' },
  'reward.title_stoic.hint': { ru: 'Распродажи тебя не берут', en: 'Sales don’t move you' },

  /* Награды: рамки */
  'reward.frame_none.name': { ru: 'Без рамки', en: 'No frame' },
  'reward.frame_none.hint': { ru: 'Простой вид', en: 'Plain look' },
  'reward.frame_bronze.name': { ru: 'Бронза', en: 'Bronze' },
  'reward.frame_bronze.hint': { ru: 'Тёплый бронзовый ободок', en: 'Warm bronze ring' },
  'reward.frame_silver.name': { ru: 'Серебро', en: 'Silver' },
  'reward.frame_silver.hint': { ru: 'Холодный серебряный блеск', en: 'Cool silver shine' },
  'reward.frame_gold.name': { ru: 'Золото', en: 'Gold' },
  'reward.frame_gold.hint': { ru: 'Статусное золото', en: 'Prestigious gold' },
  'reward.frame_rainbow.name': { ru: 'Радуга', en: 'Rainbow' },
  'reward.frame_rainbow.hint': { ru: 'Переливается всеми цветами', en: 'Shimmers all colors' },
  'reward.frame_emerald.name': { ru: 'Изумруд', en: 'Emerald' },
  'reward.frame_emerald.hint': { ru: 'Драгоценная зелень', en: 'Precious green' },
  'reward.frame_neon.name': { ru: 'Неон', en: 'Neon' },
  'reward.frame_neon.hint': { ru: 'Киберпанк-свечение', en: 'Cyberpunk glow' },
  'reward.frame_ice.name': { ru: 'Лёд', en: 'Ice' },
  'reward.frame_ice.hint': { ru: 'Прозрачный холодный блеск', en: 'Clear cold shine' },
  'reward.frame_week.name': { ru: 'Неделя', en: 'Week' },
  'reward.frame_week.hint': { ru: 'Семь делений — дни твоей серии', en: 'Seven segments — your streak days' },
  'reward.frame_pulse.name': { ru: 'Пульс', en: 'Pulse' },
  'reward.frame_pulse.hint': { ru: 'Дышит цветом твоего акцента', en: 'Breathes in your accent colour' },
  'reward.frame_vortex.name': { ru: 'Вихрь', en: 'Vortex' },
  'reward.frame_vortex.hint': { ru: 'Кольцо, которое не стоит на месте', en: 'A ring that never stands still' },

  /* Обложки карты (2.1) */
  'reward.card_classic.name': { ru: 'Классика', en: 'Classic' },
  'reward.card_classic.hint': { ru: 'Глубина цвета акцента', en: 'Deep tone of your accent' },
  'reward.card_midnight.name': { ru: 'Полночь', en: 'Midnight' },
  'reward.card_midnight.hint': { ru: 'Чернильная синь и холодный свет', en: 'Ink blue and cold light' },
  'reward.card_titan.name': { ru: 'Титан', en: 'Titanium' },
  'reward.card_titan.hint': { ru: 'Холодный металл с бликом', en: 'Cool metal with a glint' },
  'reward.card_dawn.name': { ru: 'Рассвет', en: 'Dawn' },
  'reward.card_dawn.hint': { ru: 'Сливовый вечер и янтарный свет', en: 'Plum dusk and amber light' },
  'reward.card_onyx.name': { ru: 'Оникс', en: 'Onyx' },
  'reward.card_onyx.hint': { ru: 'Чёрный камень с мягкими прожилками', en: 'Black stone with soft veins' },
  'reward.card_blackgold.name': { ru: 'Чёрное золото', en: 'Black Gold' },
  'reward.card_blackgold.hint': { ru: 'Золотая кромка на чёрном', en: 'A gold edge on black' },
  'reward.card_aurora.name': { ru: 'Северное сияние', en: 'Aurora' },
  'reward.card_aurora.hint': { ru: 'Всполохи света в углу карты', en: 'Northern lights in the corner' },
  'reward.card_holo.name': { ru: 'Голограмма', en: 'Hologram' },
  'reward.card_holo.hint': { ru: 'Переливается под пальцем', en: 'Shimmers under your finger' },

  /* Эффекты записи (2.1) */
  'reward.effect_none.name': { ru: 'Без эффекта', en: 'No effect' },
  'reward.effect_none.hint': { ru: 'Запись без украшений', en: 'Plain saving' },
  'reward.effect_sparks.name': { ru: 'Искры', en: 'Sparks' },
  'reward.effect_sparks.hint': { ru: 'Вспышка цвета акцента', en: 'A burst in your accent colour' },
  'reward.effect_confetti.name': { ru: 'Конфетти', en: 'Confetti' },
  'reward.effect_confetti.hint': { ru: 'Маленький праздник для привычки', en: 'A little party for the habit' },
  'reward.effect_stars.name': { ru: 'Звездопад', en: 'Starfall' },
  'reward.effect_stars.hint': { ru: 'Звёзды летят из кнопки «Записать»', en: 'Stars fly out of the Save button' },

  /* Награды: титулы за уровень */
  'reward.title_lvl1.name': { ru: 'Первопроходец', en: 'Pioneer' },
  'reward.title_lvl1.hint': { ru: 'Начало пути', en: 'The journey begins' },
  'reward.title_lvl2.name': { ru: 'Копилка', en: 'Piggy Bank' },
  'reward.title_lvl2.hint': { ru: 'Монетка к монетке', en: 'Coin by coin' },
  'reward.title_lvl3.name': { ru: 'Знаток монет', en: 'Coin Connoisseur' },
  'reward.title_lvl3.hint': { ru: 'Видит цену всему', en: 'Knows the price of everything' },
  'reward.title_lvl4.name': { ru: 'Мастер учёта', en: 'Ledger Master' },
  'reward.title_lvl4.hint': { ru: 'Ни одной потерянной траты', en: 'Not a single expense lost' },
  'reward.title_lvl5.name': { ru: 'Стратег', en: 'Strategist' },
  'reward.title_lvl5.hint': { ru: 'Планирует на ходы вперёд', en: 'Plans moves ahead' },
  'reward.title_lvl6.name': { ru: 'Кит', en: 'Whale' },
  'reward.title_lvl6.hint': { ru: 'Крупная рыба в финансах', en: 'Big fish in finance' },
  'reward.title_lvl7.name': { ru: 'Живая легенда', en: 'Living Legend' },
  'reward.title_lvl7.hint': { ru: 'О тебе уже рассказывают', en: 'People already tell stories about you' },
  'reward.title_lvl8.name': { ru: 'Финансовый маг', en: 'Money Wizard' },
  'reward.title_lvl8.hint': { ru: 'Деньги появляются из воздуха', en: 'Money out of thin air' },
  'reward.title_lvl9.name': { ru: 'Мидас', en: 'Midas' },
  'reward.title_lvl9.hint': { ru: 'Всё, к чему прикасаешься, — золото', en: 'Everything you touch turns to gold' },
  'reward.title_lvl10.name': { ru: 'Император Кошеля', en: 'Koshel Emperor' },
  'reward.title_lvl10.hint': { ru: 'Вершина. Выше только звёзды', en: 'The summit. Only stars above' },

  /* Награды: персональные подарки */
  'reward.title_ambassador.name': { ru: 'Амбассадор', en: 'Ambassador' },
  'reward.title_ambassador.hint': { ru: 'Особый знак от команды Кошеля', en: 'A special token from the Koshel team' },
  'reward.title_fan.name': { ru: 'Преданный фанат', en: 'True fan' },
  'reward.title_fan.hint': { ru: 'За подписку на канал обновлений', en: 'For following the updates channel' },

  /* Кнопки вещей */
  'roadpass.equipped': { ru: 'Надето', en: 'Equipped' },
  'roadpass.equip': { ru: 'Надеть', en: 'Equip' },

  /* Имя и уровень рядом с вещами: Профиль, рейтинг, примерка */
  'profile.guest': { ru: 'Гость', en: 'Guest' },
  'profile.level': { ru: 'Уровень {level} из {max}', en: 'Level {level} of {max}' },
  'lb.level_short': { ru: 'ур.', en: 'lvl' },
})
