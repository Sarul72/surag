# Usions-д бүртгэх утгууд

usions.com → **Service Creator** → **Already have a game? Make it Usions friendly** → **My game is ready. Add it**

| Талбар | Утга |
|---|---|
| Нэр | `Сүрэг` |
| Тайлбар | `Дүрс тавьж мөр арилга, малаа сүрэглүүл, зудыг даван туул!` |
| Төрөл | Тоглоом · genre `puzzle` |
| Тоглогч | Single-player · дээд тоо 1 |
| Үнэ | 0 |
| Төлөв | Public |
| Hosting | Static hosting (өөрийн хостинг) |
| Game link | `https://sarul72.github.io/surag/` |
| Зураг | `https://sarul72.github.io/surag/icon.png` |
| Leaderboard | enabled · order **desc** (их нь сайн) · mode **best** · metric **score** |
| SDK | v2 (тогтвортой) |

⚠️ Leaderboard тохиргоо анх нийтлэхэд тогтоод дараа нь өөрчлөгдөхгүй. **Нийтлэхээс өмнө** дахин шалгана уу.

## Бүртгэсний дараа утсаар шалгах

1. Тоглоом нээгдэхэд цэсгүй шууд тоглогдож байна уу, хэл монгол байна уу.
2. Нэг тоглолтыг дуустал тоглоод үр дүнгийн дэлгэц дээр **Найзууд / Бүгд** таб гарч, өөрийн оноо харагдаж байна уу.
3. Game Center / Records хуудсанд «Сүрэг» болон таны оноо харагдаж байна уу.
4. Тоглолтын дундуур аппаа хаагаад дахин нээхэд тоглолт үргэлжилж байна уу.
5. Утасны light ба dark горимд хоёуланд нь зөв харагдаж байна уу.

## Бүртгэл (2026-11-28)

- **Service ID:** `service-087912d2` — нийтэд нээлттэй, leaderboard `desc / best / score`.
- Тоглоом **Usions hosting** дээр байрлана (token-оор upload хийсэн). GitHub Pages нь эх код болон нөөц холбоос.
- Genre нь `strategy` (Usions-д зөвхөн `strategy` эсвэл `action` гэсэн хоёр утга байдаг).

### Шинэчлэх (код өөрчлөгдөх бүрт)

Skill хавтаснаас (token файлыг хэвлэхгүй) дараахыг ажиллуулна:

```sh
python -I -X utf8 scripts/registry.py upload <repo>/game --output deployment.json
python -I -X utf8 scripts/registry.py check-hosting deployment.json
python -I -X utf8 scripts/registry.py update service-087912d2 registration.json --deployment deployment.json --icon icon.png
python -I -X utf8 scripts/registry.py verify service-087912d2
```

`-X utf8` заавал хэрэгтэй. Үгүй бол Windows дээр кирилл үсэгтэй JSON уншиж чадахгүй.
