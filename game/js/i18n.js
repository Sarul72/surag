// User-facing text. Mongolian first, English fallback for players whose Usions language is English.

export const STRINGS = {
  mn: {
    score: 'Оноо',
    best: 'Шилдэг',
    season0: 'Хавар',
    season1: 'Зун',
    season2: 'Намар',
    season3: 'Өвөл',
    year: '{n}-р жил',
    seasonArrive: '{season} ирлээ',
    herd: 'Сүрэг!',
    perfect: 'Тал нутаг цэлмэв!',
    gameOver: 'Зай дууслаа',
    newRecord: 'Шинэ рекорд!',
    playAgain: 'Дахин тоглох',
    friends: 'Найзууд',
    global: 'Бүгд',
    loading: 'Ачаалж байна…',
    emptyFriends: 'Найзууд чинь хараахан тоглоогүй байна',
    loadError: 'Ачаалж чадсангүй',
    retry: 'Дахин оролдох',
    myBest: 'Миний шилдэг',
    rankN: '{n}-р байр',
  },
  en: {
    score: 'Score',
    best: 'Best',
    season0: 'Spring',
    season1: 'Summer',
    season2: 'Autumn',
    season3: 'Winter',
    year: 'Year {n}',
    seasonArrive: '{season} has come',
    herd: 'Herd!',
    perfect: 'Clear steppe!',
    gameOver: 'No more room',
    newRecord: 'New record!',
    playAgain: 'Play again',
    friends: 'Friends',
    global: 'Everyone',
    loading: 'Loading…',
    emptyFriends: 'None of your friends have played yet',
    loadError: "Couldn't load",
    retry: 'Retry',
    myBest: 'My best',
    rankN: '#{n}',
  },
};

let lang = 'mn';

export function setLang(code) {
  lang = typeof code === 'string' && code.toLowerCase().startsWith('en') ? 'en' : 'mn';
}

export const getLang = () => lang;

export function t(key, vars) {
  let s = STRINGS[lang][key] ?? STRINGS.mn[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}
