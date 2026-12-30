/** Предметы привычек — 11 × 11, стоят на нижней кромке. Краски — материалы Q.*. */
import { ink, sprite, type Layer, type Ramp } from './core'
import { M } from './kit'

export type Thing = 'cup' | 'mug' | 'bowl' | 'bag' | 'taxi' | 'metro' | 'ticket' | 'pills' | 'box' | 'phone' | 'house' | 'shirt' | 'gift' | 'ball' | 'plane' | 'paw' | 'coin'

/** Место красок предметов в палитре сцены. */
export const Q = { red: 40, yel: 41, blu: 42, grn: 43, brn: 44, vio: 45 } as const
export const THING_RAMPS: [number, Ramp][] = [
  [Q.red, ['#4a1226', '#8a2030', '#c93a3a', '#f0665a', '#ffa38a']],
  [Q.yel, ['#5a3010', '#a8621a', '#f0a530', '#ffd05c', '#fff0ae']],
  [Q.blu, ['#152650', '#24508e', '#3f8acb', '#7cc2ee', '#cdeeff']],
  [Q.grn, ['#0f3230', '#1c5c44', '#3a965a', '#7cc87a', '#d0f0b0']],
  [Q.brn, ['#2c1418', '#5a2c24', '#8f4c30', '#c07c4a', '#e8b67c']],
  [Q.vio, ['#26164e', '#4a2c86', '#7c52c4', '#b48cec', '#e6d2ff']],
]
const K: Record<string, number> = { k: ink(M.dark, 2), K: ink(M.dark, 9) }
const tones = (ch: string, mat: number) => {
  // Строчная — средний тон, заглавная — светлый; цифра рядом не нужна.
  K[ch] = ink(mat, 8)
  K[ch.toUpperCase()] = ink(mat, 12)
}
tones('w', M.white)
tones('r', Q.red)
tones('y', Q.yel)
tones('b', Q.blu)
tones('g', Q.grn)
tones('n', Q.brn)
tones('v', Q.vio)
K['1'] = ink(M.white, 6)
K['2'] = ink(Q.red, 4)
K['3'] = ink(Q.yel, 5)
K['4'] = ink(Q.blu, 4)
K['5'] = ink(Q.brn, 4)
K['*'] = ink(M.white, 15)

const ART: Record<Thing, string[]> = {
  cup: ['..WWWWWW1..', '.WWWWWWWW1.', '.w1111111w.', '..WWWWWW1..', '..NNnnnn5..', '..NNnnnn5..', '..Nn*wnn5..', '..NNnnnn5..', '...WWWW1...', '...WWWW1...', '....www1...'],
  mug: ['..*WWWWw...', '.*WWWWWWw..', '.WWWwWWww..', '.YYyWYyy33.', '.YYyyyyy3.3', '.Y*yyyyy3.3', '.Y*yyyyy3.3', '.Y*yyyyy3.3', '.YYyyyyy33.', '.YYyyyyy3..', '..33333333.'],
  bowl: ['....W.w....', '...w.W.....', '....W.w....', '...........', '..GgRrYyn..', '.nRrnnyGgn.', 'WWWWWWWWWW1', '.BbbbbbbB4.', '.BBbbbbbb4.', '..Bbbbbb4..', '...44444...'],
  bag: ['......G....', '.NN..GgG...', '.Nn5.gGg.R.', '..Nn5gg.RrR', '.NNNNNNNNN5', '.Nnnnnnnn55', '.NnNNnnnn55', '.NnNnnnnn55', '.Nnnnnnnn55', '.Nnnnnnnn55', '.555555555.'],
  taxi: ['...........', '....WW.....', '...YYYYY...', '..YBBYBBy..', '.YYBbYBbyy.', 'YYYYYYYYYyy', 'Ykwkwkwkwky', 'YYYYYYYYyy3', '3KKk333KKk3', '.KwK...KwK.', '..k.....k..'],
  metro: ['.RRRRRRRRR.', 'RRrrrrrrrr2', 'RBBBrRBBBr2', 'RBbbrRBbbr2', 'RBbbrRBbbr2', 'RRrrrrrrrr2', 'WWWWWWWWWW1', 'R*yrrrr*yr2', 'Rrrrrrrrrr2', '.222222222.', '..kk...kk..'],
  ticket: ['...W.WW....', '..WYWWYW...', '.WYWWYWWW..', '..WWYWWYW..', '.RRWWRRWW2.', '.RRWWRRWW2.', '.RRWWRRWW2.', '..RWWRRW2..', '..RWWRRW2..', '..RWWRRW2..', '..RWWRRW2..'],
  pills: ['...WWWWW1..', '..WWWWWWW1.', '..11111111.', '...NNnnn5..', '..NNnnnn55.', '..WWWWWW15.', '..WWrrWW15.', '..WrrrrW15.', '..WWrrWW15.', '..NNnnnn55.', '..55555555.'],
  box: ['...........', '..NNNNNNNN.', '.NNNwwNNNn5', '.NNNwwNNn55', '.nnnwwnnn55', '.nnnwwnnn55', '.nnnnnnnn55', '.nWWWnnnn55', '.nW1Wnnnn55', '.nnnnnnnn5.', '.55555555..'],
  phone: ['...KKKKK...', '..KBBBBBk..', '..KBbbbbk..', '..KBWWbbk..', '..KBbbbbk..', '..KBWWWbk..', '..KBbbbbk..', '..KBWWbbk..', '..KBbbbbk..', '..KKKwKKk..', '...kkkkk...'],
  house: ['.....R.....', '....RRr.55.', '...RRRrr55.', '..RRRRrrr5.', '.RRRRRrrrr2', '..WWWWWww..', '..WYYWWnw..', '..WYYWNnw..', '..WWWWNnw..', '..WWWWNnw..', '..1111551..'],
  shirt: ['..VV...Vv..', '.VVVv.vVvv.', 'VVVVVvVVvvv', 'VvVVVVVVvvv', 'Vv.VVVVv.vv', '...VWWVv...', '...VWWVv...', '...VVVVv...', '...VVVvv...', '...Vvvvv...', '...vvvvv...'],
  gift: ['..YY...YY..', '.Y..Y.Y..Y.', '..YYYyYYy..', '.RRRRYrrrr.', 'RRRRRYrrrr2', '.rrrrYrrr2.', '.RrrrYrrr2.', '.RrrrYrrr2.', '.RrrrYrrr2.', '.RrrrYrrr2.', '.2222322222'],
  ball: ['...........', '...NNNNn...', '..NNNkNnn..', '.NNNkNNnnn.', '.kNNkNNnkn.', '.NkkkkkkNn.', '.NNkNNkNnn.', '.NkNNNNknn.', '..NNNNNnn..', '...Nnnn5...', '...........'],
  plane: ['...55555...', '...5...5...', '.BBBBBBBBB.', 'BBBBBBBBbb4', 'BBbRRbbbbb4', 'BBbRRbYYbb4', 'BBbbbbYYbb4', 'BBWWbbbbbb4', 'BBWWbbbbbb4', '.bbbbbbbb4.', '..k.....k..'],
  paw: ['...........', '...........', '..WWWWWWW..', '.WWWWWWWWw.', '.1n5n5n5n1.', 'RRRRRRRRRR2', 'RRrWrrWrrr2', 'RrrrWWrrrr2', 'RRrWrrWrrr2', '.Rrrrrrrr2.', '..2222222..'],
  coin: ['...YYYYy...', '..YYYYYyy..', '.YY33333yy.', '.Y3YYYyy3y.', '.Y3YyyYy33.', '.Y3YyyYy33.', '.Y3YYYyy33.', '.YY3yyy3y3.', '..YYyyyy3..', '...33333...', '...........'],
}
export const thing = (k: Thing): Layer => sprite(ART[k], K)
/** Какой предмет стоит за словом или категорией. */
const WORDS: [Thing, RegExp][] = [
  ['cup', /коф|капуч|латте|(^|\s)раф(\s|$)|эспресс|американо|матча|coffee|latte|espresso|starbucks|(^|\s)чай|\btea\b/i],
  ['taxi', /такси|uber|убер|bolt|болт|каршер|taxi|cab\b|бензин|заправ|парков|gas\b|fuel|parking/i],
  ['metro', /метро|автобус|трамва|проезд|электрич|поезд|троллейб|маршрут|metro|subway|bus\b|train|tram/i],
  ['mug', /^бар(\s|$)|пиво|паб(\s|$)|вино|beer|pub\b|bar\b|wine/i],
  ['bowl', /обед|ланч|ужин|завтрак|суш|пицц|бургер|шаурм|столов|кафе|ресторан|lunch|dinner|breakfast|sushi|pizza|burger/i],
  ['ticket', /кино|концерт|театр|билет|музей|music|cinema|movie|concert|theatre|theater/i],
  ['pills', /аптек|лекарств|витамин|pharma|medicine/i],
  ['box', /озон|ozon|wildberries|вайлдберр|\bwb\b|доставк|amazon|посылк|delivery/i],
  ['bag', /продукт|рынок|пят[её]роч|магнит|перекр[её]ст|вкусвилл|лента|ашан|дикси|супермаркет|хлеб|фрукт|овощ|grocer|market|food|bread/i],
  ['ball', /зал(\s|$)|спорт|фитнес|йога|бассейн|трениров|gym|fitness|yoga|sport/i],
  ['plane', /отпуск|отель|самол[её]т|поездк|trip|hotel|flight|travel/i],
  ['paw', /корм|питом|собак|кошк|\bкот|ветерин|pet\b|dog\b|cat\b|vet\b/i],
]
const BY_ICON: Record<string, Thing> = {
  cafe: 'bowl', food: 'bag', transport: 'metro', car: 'taxi', health: 'pills', fun: 'ticket', gift: 'gift', home: 'house', clothes: 'shirt', sport: 'ball', phone: 'phone',
}
export const thingOf = (title: string, icon: string): Thing => WORDS.find(([, re]) => re.test(title))?.[0] ?? BY_ICON[icon] ?? 'coin'
