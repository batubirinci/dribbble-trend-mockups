---
name: dribbble-trend-mockups-flash
description: Use when kullanıcı bir maketi "eski", "sıradan", "içime sinmedi" diye reddedip hızlı bir güncel tasarım turu istediğinde ("hızlıca", "flash", "kısa tur", "çabuk bak"), ya da tam Dribbble trend araştırması için zaman veya bütçe yokken iki yönlü hızlı prototip gerektiğinde.
---

# Dribbble trendinden maket — flash

## Genel bakış
`dribbble-trend-mockups`'ın hızlı sürümü. Akış aynı ama ölçek küçük: daha az arama, daha az shot, iki yön. Analiz ve prototip tek bir workflow'da koşar. **Eleştiri yine atlanmaz**: sentezden sonra bir adversarial geçiş vardır, prototipler bu düzeltmelerle yapılır.

Script'ler ana skill'den gelir. `<ana>`, bu klasörün gerçek yolunun üst klasörüdür: `dirname "$(realpath <bu klasör>)"` ile bulunur. Bu klasör çoğunlukla bir symlink'tir, bu yüzden yol çözülmeden üst klasör alınmaz. `<ana>` genelde `~/.agents/skills/dribbble-trend-mockups` ya da `~/.claude/skills/dribbble-trend-mockups` olur.

| | Tam | Flash |
|---|---|---|
| Arama | 10–14 | 4–5 |
| Shot | 120 | 40 |
| Analiz ajanı | 12 | 4 (düşük efor) |
| Yön | 3 | 2 |
| Prototip denetimi | öz-kontrol + direktör eleştirisi + düzeltme | öz-kontrol (tek tur) |
| Ajan sayısı | ~26 | 8 |

## Akış
1. **Teşhis:** tek `AskUserQuestion` (multiSelect): neyi sevmedi, ilk ekranda ne olmalı. Reddedilen maketleri birer satırla yaz (`rejected`).
2. **Topla (Hasat, `browser:"auto"`; Chrome eklentisi bağlı değilse headless da çalışır):** 4–5 arama URL'si `https://dribbble.com/search/<terim>`.
   - Görseller: tek `scrape mode:"images"` koşusu, `images:{largest_only:true, exclude:["avatar","icon"], min_width:800}`; ardından `export_run json` ve `export_run images_dir template:"{index}"` (klasör: cevaptaki `path`).
   - Shot listesi: her arama için `scrape mode:"api" api:{url_pattern:"embedded:ld_json/0", items_path:"$.@graph[?(@['@type']=='ItemList')].itemListElement"}` ve `export_run json`.
3. **Seç:** `python3 -I <ana>/scripts/select_shots.py --images <img.json> --images-dir <dir> --ld <q1.json> … --top 40 --out <scratchpad>/dribbble`
4. **Veri dosyası:** iki yön için aynı, gerçekçi içerik. Projede gerçek veri varsa onu kullan; uydurma değerleri etiketle.
5. **Workflow:** `<bu klasör>/workflows/flash.js` (Workflow aracına `scriptPath` olarak). Args:
   `{manifest, count, product, rejected, wants, constraints, dataFile, outDir, shotsDir, shotScript: "<ana>/scripts/mockup-shot.mjs", repo: <playwright olan klasör>, states: ["home", "results", "detail"]}`
   - Workflow aracı yalnızca kullanıcı skill'i çağırdıysa ya da workflow'a onay verdiyse kullanılır. Değilse aynı adımları paralel `Agent` çağrılarıyla koş.
6. **Sun:** iki prototip ve 3–4 maddelik trend özeti; tek soru: "Hangi yön?". Kullanıcı daha derin bir tur isterse ana skill'e geç; topladığın shot'lar ve `manifest.json` orada da kullanılır.

## Ne zaman ana skill
- Kullanıcı ilk turu da beğenmediyse.
- Karar uzun ömürlü bir ürün için verilecekse.
- Üç farklı yön ya da prototiplerin bağımsız bir eleştirmenden geçmesi isteniyorsa.

## Sık hatalar
- Hız için eleştiriyi atlamak → atlanmaz; flash zaten küçük.
- 40 shot'u tek ajana okutmak → 4 paralel ajan.
- İki yönün aynı ana öğeyi paylaşması → sentez farklı ana öğe ister, eleştirmen kontrol eder.
