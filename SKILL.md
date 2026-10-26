---
name: dribbble-trend-mockups
description: Use when kullanıcı tasarım maketlerini "eski geldi", "sıradan", "kurumsal", "ısınmadım", "içime sinmedi" diye reddettiğinde; "güncel tasarımları Dribbble'dan çek", "modern trendlere bak", "referans topla" dediğinde; bir arayüz yönü üst üste beğenilmeyip somut güncel referansa ihtiyaç duyulduğunda.
---

# Dribbble trendinden maket

## Genel bakış
"Eski görünüyor" bir tahmin değil, ölçülebilir bir şeydir: güncel shot'lardan büyük bir örneklem topla, her birine ayrı bağlamlı ajanlarla bak, trendleri **konsept bazında say**, sonucu bağımsız bir eleştirmene çürüttür, fizibiliteyi küçük bir probe ile doğrula, sonra her yönü paralel prototiple ve bağımsızca eleştirt.

**Zaman baskısı eleştiri adımını atlatmaz.** Gerekirse örneklemi küçült (≥60 shot), eleştiriyi değil.

## Ne zaman değil
Kullanıcı belirli bir referans/marka verdiyse (o referansla çalış); yalnızca küçük bir görsel düzeltme istendiyse.

## Akış
Aşağıdaki `scripts/` ve `workflows/` yolları bu skill'in klasörüne görelidir: skill yüklenince gösterilen "Base directory" yolunun önüne ekle (`<skill>`).

**Ön koşullar:** Hasat MCP sunucusu (Chrome eklentisi bağlıysa `browser:"chrome"`, değilse `browser:"headless"` da çalışır), Python 3, Node + projede `playwright` (prototip ekran görüntüleri için). Görseller `cwebp` varsa WebP, yoksa macOS `sips` ile JPEG olarak 1000 px'e küçültülür; ikisi de yoksa orijinaller kullanılır (okuma maliyeti piksele bağlıdır, bayta değil). Workflow aracı yoksa aynı adımlar paralel `Agent` çağrılarıyla koşar.

0. **Teşhis (tek AskUserQuestion, multiSelect; araç yoksa aynı soruları metinle sor):** neyi sevmedi (alan hissi yok / ilk ekran yanlış şeyi gösteriyor / sıradan-kurumsal / karmaşık), ilk ekranda ne görmek istiyor, alan hissini ne verir. Reddedilen her maketi bir satırla ve **neden** reddedildiğiyle yaz: bu `rejected` listesi her ajana gider. Adım 1–2 cevaplara bağlı değil; cevap beklerken başlayabilir.
1. **Topla (Hasat, `hasat` skill'i; `browser:"auto"`: Chrome eklentisi bağlıysa onu, değilse headless'ı kullanır):** 10–14 arama URL'si `https://dribbble.com/search/<terim>` (alan + app/dashboard/web/ui/analytics/alt konular).
   - Görseller: TEK `scrape mode:"images"` koşusu, `urls` = tüm arama sayfaları, `images:{largest_only:true, exclude:["avatar","icon"], min_width:800}` (shot başına bir görsel); sonra `export_run format:"json"` ve `export_run format:"images_dir" template:"{index}"`. Klasör yolunu cevabın `path` alanından al.
   - Shot listesi (zorunlu; reklamları eler, başlık/shot URL'si/tasarımcı ekler): her arama için `scrape mode:"api" api:{url_pattern:"embedded:ld_json/0", items_path:"$.@graph[?(@['@type']=='ItemList')].itemListElement"}` + `export_run format:"json"`. Sayfa başı ~48 satır gelir.
2. **Seç:** `python3 -I <skill>/scripts/select_shots.py --images <img.json> --images-dir <dir> --ld <q1.json> --ld <q2.json> … --top 120 --out <scratchpad>/dribbble` → en yeni 120 shot (shot id azalan; yeniden yüklenmiş eski shot'lar elenir), 1000 px WebP/JPEG + `manifest.json`. 60'tan az yazılırsa sorgu ekle.
3. **Analiz:** `<skill>/workflows/analyze-trends.js` (Workflow aracına `scriptPath` olarak ver) (args: `manifest`, `count` = manifest'teki gerçek satır sayısı, `product`, `rejected`, `wants`, `constraints`). 10'arlık paralel analiz → sentez (trend + anti-trend + 3 yön) → adversarial eleştiri.
4. **Fizibilite probe'u:** eleştirinin `feasibility_claims_to_probe` maddelerini ölç, tahmin etme (ör. görsel boyutu/alfa: tarayıcı panelinde `naturalWidth` + köşe pikselinin alfa değeri; API'de alan var mı; fontun dil glifleri).
5. **Yönleri revize et:** eleştiri düzeltmelerini uygula; her yönün kahramanı farklı; probe sonuçları `requirements`'a girer. Tüm yönler için aynı veri dosyasını hazırla (adil karşılaştırma): projede gerçek veri varsa ondan (ör. test kaydı), yoksa gerçekçi örnek veri; hassas/kişisel veri asla.
6. **Prototip:** `<skill>/workflows/build-prototypes.js` (args: `repo`, `outDir`, `dataFile`, `refsDir`, `shotScript`=`<skill>/scripts/mockup-shot.mjs`, `shotsDir`, `product`, `rejected`, `wants`, `states`, `interactions`, `requirements`, `directions`). Yön başına: kur → ekran görüntüsüyle öz-kontrol → bağımsız eleştiri → düzelt. Ekran görüntüsü script'i playwright'ı `repo`'dan çözer; projede yoksa kurmadan önce kullanıcıya sor.
7. **Sun:** üç prototipe bağlantı veren bir karşılaştırma sayfası: brainstorming görsel companion'ı açıksa onun `content/` klasörüne (`/files/<ad>.html` ile erişilir), değilse tarayıcı panelinde `file://`. Trend özeti 3–5 madde, her yön tek satır; "Hangi yön?" sorusu.

Workflow aracı yalnızca kullanıcı bu skill'i çağırdıysa ya da workflow'a onay verdiyse kullanılır; değilse aynı istemleri paralel `Agent` çağrılarıyla koş.

## Hızlı başvuru
| Adım | Sayı |
|---|---|
| Arama | 10–14 sorgu (sayfa başı ~24–48 shot) |
| Analiz | 120 shot, 10'arlık 12 ajan |
| Yön | 3, kahramanları farklı |
| Prototip durumu | 3–4 hash durumu, 1440×900 + 1024 kontrolü |

## Bilinen tuzaklar (Dribbble + Hasat)
- İlk ziyarette Dribbble bir doğrulama sayfası gösterir; 15 sn'ye kadar beklenebilir. Geçmezse satırlar `blocked:waf_challenge` / `blocked:custom_captcha` olur: biraz sonra tekrar dene, aşmaya çalışma.
- Arama başına ~48 sonuçtan fazlası oturum açılmış Chrome ister (`browser:"chrome"`); sayfalama giriş duvarında durursa ipucu bunu söyler.
- Arama sırası popülerliktir (eski shot'lar üstte); `?s=latest` etkisiz. Yenilik için shot id'sine göre sırala (script yapar); upload id yeniden yüklenen eski shot'ları yeni gösterir.
- Shot sayfalarına tarih için fan-out yapma: 120 sayfa gezmek yavaş; shot id sıralaması yeterli.

## Sık hatalar
- 12–30 shot'a tek başına bakmak → paralel ajan, ≥60 shot.
- Aynı konseptin 5 ekranını 5 trend kanıtı saymak → konsept bazında say.
- Eleştiriyi "zaman yok" diye atlamak → asla; örneklemi küçült.
- Varlık/veri kısıtını varsaymak (dev dekupe portre, olmayan API alanı) → probe et.
- Üç yönün aynı kahramanı paylaşması ya da reddedilen maketin kılık değiştirmiş hâli olması → eleştirmen bunu ayrıca kontrol eder.
- Yönleri metinle sormak → kullanıcıya çalışan prototip göster.
