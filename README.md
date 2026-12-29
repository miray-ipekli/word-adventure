# Word Adventure

İngilizce kelime ve konuşma oyunu. Her profil kendi seviyesini ve 5 konusunu (ada) seçer.

## Çalıştırma

```
npm install
npm run dev
```

Sonra tarayıcıda http://localhost:5173 adresini aç. Mikrofonlu sorular için Chrome veya Edge kullan.

## Proje yapısı

- `src/data/topics.js`: konular ve her seviyenin ilk 6 kelimesi. Kelime kimlikleri değişmemeli, kayıtlı ilerleme bunlara bağlı.
- `src/data/content/<konu>.js`: adanın geri kalanı: 6 kelime daha, 6 kalıp, hikâye ve rol yapma sahnesi. `npm test` hepsini kontrol eder.
- `src/lib/islands.js`: ada fethi kuralları (duraklar, kale, sınav, kilitler).
- `src/lib/srs.js`: tekrar sistemi. Kelimeler 1–6 arası kutularda ilerler, yanlış cevapta 1 kutu geri düşer.
- `src/lib/speech.js`: sesli okuma ve konuşma tanıma (tarayıcının kendi özelliği). Bütün okumalar `read()` içinden geçer: Safari `cancel()` ardından hemen gelen metni yutar ve ilk okumayı yalnızca dokunuş içinde kabul eder.
- `src/lib/audio.js`: efektlerin ve müziğin ortak ses motoru (Web Audio). Her dokunuşta uyandırılır, çünkü Safari onu mikrofon, arama ya da başka bir uygulama yüzünden durdurur. `<audio>` kullanma: Safari her biri için ayrı dokunuş ister.
- `src/lib/progress.js`: ilerleme verisi ve iki cihazdaki kopyaların birleştirilmesi.
- `src/lib/cloud.js`: Firestore'a kaydetme, PIN ile giriş.
- `src/lib/storage.js`: bu tarayıcıdaki yerel kopya (hızlı açılış ve internetsiz oynama için).
- `src/components/`: ekranlar (sorular, hikâye, mini oyunlar, Speak Studio, My words, ayarlar).
- `src/data/manifest.js` ve `src/assets/manifest/`: Manifest üyelerinin avatarları. Fotoğraflar proje sahibinin seçtiği
  görsellerden kırpıldı ve arka planları silindi (saydam WebP), böylece arkada profilin seçtiği renk görünür.
  Grup logosu Wikimedia Commons'tan ([Manifest-logo.svg](https://commons.wikimedia.org/wiki/File:Manifest-logo.svg), kamu malı yazı logosu).

## Yılbaşı teması (geçici)

Ada, `src/winter/season.js` içindeki son güne kadar (15 Ocak 2027) kış görünümünde açılır: karlı zemin, kar yağışı,
kardan adam ve yılbaşı ağacı. O günden sonra kendiliğinden normal görünümüne döner.

- Erken kapatmak için: `src/winter/season.js` içinde `WINTER_ON = false`.
- Tamamen kaldırmak için: `src/winter/` klasörünü, `src/island/Winter.jsx` ve `tests/winter.test.js` dosyalarını sil, sonra
  `src/island/` içinde `isWinter` geçen satırları kaldır (`IslandWorld.jsx` ve `Land.jsx`).

## Ada fethi

Her ada 5-6 kısa **aşamadan** oluşur, yolun üstünde Hikâye Kulesi ve Kale vardır. Bir aşamada en çok 5 kelime ve
kalıp bulunur; orta ve ileri seviyede bir oturumda bitecek kadar.

- ⭐ her kelime bir kez doğru bilinince, ⭐⭐ sonraki bir oturumda yeniden hatırlanınca, ⭐⭐⭐ hepsi "güçlü" (5. basamak) olunca.
  Yıldızlar kelimenin ulaştığı en yüksek basamağa (`best`) bakar, yanlış cevap yıldızı geri almaz.
- Hikâye Kulesi ilk 3 aşama yıldız alınca açılır. Kale, her aşama 2 yıldız olunca ve hikâye okununca açılır: rol yapma
  sahnesi + 18 soruluk final sınavı (Beginner %70, diğerleri %85). Kalınırsa ertesi gün tekrar denenir.
- Sıradaki ada, bu adanın her aşamasında bir yıldız olunca açılır; bayrak için sınav gerekir.
- Ada oturumu yeni kelime kaldığı sürece her zaman yeni kelime getirir (en çok 5, Beginner 3) ve yanına en çok 4 tekrar koyar
  (yeni kelime azsa daha çok). Kalan tekrarlar günlük tekrarda çıkar.
- `src/data/more-words.js`: her adanın ikinci kelime takımı (Beginner 6, diğerleri 12) ve `TOO_EASY`: seviyesine göre kolay
  kaldığı için artık sorulmayan kelimeler. Kimlikleri silinmez, kayıtlı ilerleme ve albüm kartları durur.

## Bulut (Firebase)

Profiller ve ilerleme Firebase Firestore'da (proje: `word-adventure-game`, konum: europe-west3) saklanır.

- `profiles/{id}`: başlangıç ekranındaki herkese açık kart (ad, avatar, seviye, rütbe, seri).
- `progress/{anahtar}`: ilerleme. Anahtar, profil kimliği + PIN'in SHA-256 özeti; PIN hiçbir yerde saklanmaz.
- Güvenlik kuralları `firestore.rules` dosyasında. Değiştirirsen Firebase konsolunda Firestore → Rules sekmesine yapıştırıp yayınla.

Testler: `npm test`

Tarayıcı testleri: `npm run e2e`. Önce oyunu canlıdaki gibi derler, bu yüzden testler sürerken `src` değişse de sonuç etkilenmez. Oyunu bu bilgisayardaki Chrome'da gerçekten oynar ve ekran görüntülerini
`e2e/screenshots/` klasörüne kaydeder. Firestore'a giden her istek engellenir, yani canlı veritabanına hiçbir şey yazılmaz.

## Pip (papağan maskot)

`src/lib/mascot.js`: Pip, güçlü kelime sayısıyla büyür: yavru (0) → genç papağan (10) → kaptan (50).
XP ya da oynanmayan günler Pip'i etkilemez. Çizim `src/components/Parrot.jsx`, tepkiler `Companion.jsx`; doğru cevapta
uçan altınlar `src/lib/juice.js` içinde. Kombo kutlamaları 3, 5 ve 10 doğru üst üste gelince çıkar.

## Aile görevi

Başlangıç ekranındaki herkes haftalık bir çubuğu birlikte doldurur: o hafta oynayan kişi başına 150 XP, hafta pazartesi başlar.
Kazanılan her hafta ortak koleksiyona bir parça ekler. Kurallar `src/lib/family.js`, kart `FamilyQuest.jsx`. Haftalık XP ve kazanılan
haftalar herkese açık profil kartında (`weeks`, `wins`) paylaşılır; bunun için `firestore.rules` konsolda yayınlanmış olmalı.
Yayınlanmadıysa oyun kaydetmeye devam eder ama aile çubuğunda başkalarının XP'si görünmez.

## Kelime anlamları

Hikâye, rol yapma ve örnek cümlelerde her kelimenin üzerine gelince ya da dokununca Türkçesi çıkar (`Glossed.jsx`, `src/lib/gloss.js`).
Oyunun kendi kelimeleri dışındaki anlamlar `src/data/glossary.js` dosyasında. Yeni metin eklersen eksik kelimeleri test söyler.

## Kelime resimleri ve kart albümü

Her kelimenin resmi `src/data/pictures.js` dosyasında bir emoji olarak seçilir ve `public/words/` içindeki 3D çizimle gösterilir
(Microsoft Fluent Emoji, MIT lisansı). Listeyi değiştirince `scripts/word-pictures.mjs` gereken çizimleri kopyalar; eksik çizimi test söyler.
Resim, kelime keşfedilirken ve cevaptan sonra görünür; soruda görünmez, çünkü cevabı ele verir.
Albüm (`Album.jsx`, `src/lib/album.js`) ayrıca bir şey kaydetmez: kartın rengi kelimenin kutusundan gelir (keşfedildi bronz, kutu 5 gümüş,
kutu 6 altın). Yanlış cevap kutuyu düşürdüğü için kart da bir alt renge inebilir.

## Mini oyunlar

`src/lib/games.js` ortak kuralları tutar: sadece keşfedilmiş kelimeler çıkar, cevaplar kelimelerin kutusunu değiştirmez,
günün ilk 3 oyunu XP verir (oyun başına en çok 30), sonrası rekor içindir. Rekor ve günlük sayaç profilin `games` alanında
saklanır ve cihazlar arasında birleşir.

- Hazine dalışı (`TreasureDive.jsx`, deniz çizimi `DiveSea.jsx`): 60 saniyelik hava, doğru baloncuk 5 m derine indirir,
  yanlış 3 saniye götürür ve doğrusunu gösterirken süre durur. Bilinemeyen kelime birkaç soru sonra yeniden gelir.
- Hafıza kartları (`MemoryGame.jsx`, kurallar `src/lib/memory.js`): resim ile İngilizce kelimeyi eşleştirme, 4, 6 ve 8 çiftlik üç tur.
  Süre yok; az hamle daha çok puan ve yıldız verir. Yanlış eşleşmede resmin Türkçesi görünür. Aynı tabloda resmi veya anlamı
  karışabilecek iki kelime çıkmaz. Resimler kartlar dağıtılmadan önce iner, inmezse yerine emoji görünür. Yarıda çıkılırsa biten turlar sayılır.
- Düşen kelimeler (`FallingWords.jsx`, çizimler `FallingScene.jsx`, hızlar `src/lib/falling.js`): İngilizce kelimeli sandık paraşütle iner,
  suya değmeden 3 Türkçe anlamdan doğrusu seçilir. 3 can var, her 5 doğruda hız artar (9 saniyeden 3,8 saniyeye).

Oyunların yerleri tamir edildikten sonra iki kez geliştirilir (80 ve 160 altın, `src/lib/places.js`). Seviye 2 ve 3 her oyuna yeni bir şey katar:
dalışta daha derin deniz, batık gemi ve dev inci (`DIVES`); kumsalda altın ve hazine sandıkları (`worthOf`); masada 10 ve 12 çiftlik turlar
(`MORE_ROUNDS`). XP ve kurallar değişmez, rekor tektir. Adadaki görünümleri `Improved.jsx` çizer.

## Ada ziyareti

Aile görevi kartından ailedeki diğer adalar gezilir. Ziyaretçi hiçbir şeyi değiştiremez: eşyaya dokununca İngilizcesi okunur, üç kısa
sorudan sonra hazır altı hediyeden biri bırakılır (her adaya günde bir). Ada sahibi 3 altın ve bir kalp, ziyaretçi 2 altın alır.
Kurallar `src/lib/visit.js`, ekranlar `src/island/Visit.jsx`. Adanın görünüşü `islands/{id}` belgesinde paylaşılır (kelime, PIN ve hayvan
isimleri olmadan), hediyeler `islands/{id}/gifts` altında bekler. Bunun için `firestore.rules` konsolda yayınlanmış olmalı.
Ayarlar'dan ada ziyarete kapatılınca belge silinir.

## Haftanın teknesi

Her pazartesi kıyıya yeni bir temayla bir tekne gelir: üç küçük görev (her biri 5 altın) ve yalnızca o hafta kazanılan bir ada eşyası.
Sekiz tema sırayla döner, kaçan hediye 8 hafta sonra yine gelir. Kurallar `src/lib/week.js`, eşyalar `decor.js` içindeki `WEEKLY`,
tekne `Merchant.jsx`, kart `Week.jsx`. Sayaçlar cihaz başına tutulur (`village.week`), biten görevler `village.weeks` içinde kalır.

## 3D ada

Oyunun ana ekranı `Island.jsx`: dersler, hikâyeler, sınavlar ve mini oyunlar burada oynanır. Kelimelerim, albüm, konuşma ve ayarlar adanın üstünde açılır.
Cihaz 3D çizemezse ya da modeller inmezse aynı oyun düz bir liste ile açılır (`FlatIsland.jsx`). Kendi kelimelerin evindedir (`Evin`).
Hikâye ilk aşamalar yıldız alınca, rol yapma ve kale sınavı bütün aşamalar iki yıldız alınca açılır (kurallar `src/lib/islands.js`).
Kod `src/island/` içinde: adanın şekli `terrain.js`, zemin ve deniz `Land.jsx`, binalar ve kişiler `Things.jsx`, sahne `IslandWorld.jsx`.
Mini oyunlar da adada oynanır: dalış iskelenin altında, sandıklar kumsalda, kartlar piknik masasında. Sahneleri `GameScenes.jsx`, kuralları normal oyunun bileşenlerinde (`world` verilince 3D sahneyi kullanırlar). Pip'in üç evresi `Pip3D.jsx`.
Hikâye ve rol yapma binanın önünde sakinle geçer, sınavlar kalededir (kapıdaki şövalye karşılar). Geçilen sınav binaya bayrak diker.
Altın ve inşaat kuralları `src/lib/village.js` içinde: 5 XP 1 altın eder, ilk bina hediyedir, sonrakiler 30, 45, 60, 75 ve 90 altındır. Altın ayrıca saklanmaz; XP'den ve kurulan binalardan hesaplanır, böylece iki cihaz sorunsuz birleşir. Eski XP en çok 135 altın hediye olur, daha önce fethedilen konuların binası bedavadır. Yeni bina yalnızca temel olarak başlar ve 6 adımda tamamlanır (`PARTS`, `stepOf`): zemin kat, üst kat ve çatı o binada bitirilen her ders, hikâye ya da rol yapmayla; bahçe ve ışıklar konunun en az bir kez doğru bilinen kelimeleriyle gelir. Her adım 5 altın getirir, bina hiç geri gitmez. Bu kuraldan önce kurulan ve fethedilen binalar bitmiş sayılır. Yükselen duvarları `Things.jsx` içindeki `Building` çizer.

**Karakter:** Her kaşifin kendi 3D karakteri olabilir. Görünüşü `@` ve 13 harflik kısa bir metindir (`src/lib/look.js`) ve avatar olarak kaydedilir, bu yüzden veritabanı kuralları değişmeden ailedeki herkes görür. Hayvan ya da fotoğraf avatarı kalırsa karakter `look` alanında durur. Parçalar `public/models/hero.glb` içindedir (`blender -b --factory-startup --python scripts/blender-hero.py -- public/models/hero.glb`), `src/island/hero.js` seçilenleri boyayıp ada sakinlerinin iskeletinde tek modelde birleştirir, `portrait.js` profil resmini çeker. Özel parçalar `src/lib/wardrobe.js` içindedir: bazıları altınla alınır (`PRICED`), bazıları bir hedefle kazanılır (`GOALS`); alınanlar `village.wear` kaydında durur ve hiç geri alınmaz. Yeni parça eklerken listelerin **sonuna** ekle. Karakterlerin görünüşü değişirse `HeroPicture.jsx` içindeki `STORE` numarasını artır.
Ada binalarla büyür: 4, 8 ve 12. binada sis kalkar ve doğu, batı, kuzey bölgeleri açılır (`REGIONS`, arsaların yeri `terrain.js` içinde). Oyuncu boş arsaya istediği konuyu kurar; konuların binaları ve sakinleri `src/island/buildings.js` içindedir. Fethedilmiş konular ilk boş arsalara yerleşir.
Dükkândan alınan süsler adada istenen yere konur, döndürülür, taşınır ya da depoya kalkar; altın geri gelmez, süs de kaybolmaz. Liste, fiyatlar (5-250 altın) ve kurallar `src/lib/decor.js`, nereye konabileceği `src/island/placing.js`, görünüşleri `src/island/Decor.jsx`, dükkân ekranı `Shop.jsx`. Adada en çok 80 süs durur. Düz listede dükkân yoktur. Süs listesi ya da görünüşü değişince `node scripts/decor-pictures.mjs` dükkân resimlerini yeniden çeker.
Ada başta yabanidir: çimende ot, dikenli çalı, kütük ve kaya, kumsalda gemi enkazı durur. Her biri 2-8 altınla kaldırılır, kaldırılmadan yerine süs konmaz; bazen altından birkaç altın ya da küçük bir süs çıkar. Açık bölgelerde 8'den az engel kalınca her 8 saatte 2 yenisi çıkar (en çok 8). Kurallar `src/island/wild.js`, görünüşleri ve kartı `Wild.jsx`, kayıt `village.wild`. İlk engellerin yeri sabittir ve kaydedilmez; yerleri değiştirilirse eski oyuncularda temizlenmiş yerler yeniden dolabilir. Çiçekler artık yalnızca oyuncu dikince vardır, kelebekler de onlara gelir. Düz listede engel yoktur.
Kış rafı (`winter`) yalnızca `src/winter/season.js` içindeki son güne kadar satılır, alınan süs hep kalır. Yeni süsler `src/island/more-shapes.js` içinde. 10 altın ve altındaki süs listesini değiştirme: yabani engellerin altından çıkan sürprizler ona göre seçilir.
Mini oyunların yerleri bozuk başlar (`src/lib/places.js`): sandıklar 25, dalış iskelesi 50 altınla onarılır, kart masası ilk binayla açılır. Daha önce oynanmış oyun açık kalır. Kayıt `village.games`.
Koleksiyon ödülleri: bir raftaki her süse sahip olan (depodakiler ve bulunanlar da sayılır) satılmayan bir ödül alır (`PRIZES`, `src/lib/decor.js`). Kayıt `village.decor['set-<raf>']`; rafa sonradan süs eklemek kazanılmış ödülü geri almaz. Tren istasyonu adadayken tren yollarda gezer (`src/island/train.js`).
Hayvanlar (`src/lib/pets.js`, ekranı `src/island/Pets.jsx`): adadaki her hayvan günde bir kez, öğrenilmiş kelimelerden 3 doğru cevapla beslenir. Öğün 2 altındır; 3 öğünde genç olur (+10), 10 öğünde yetişkin olur (+25) ve tasma takar. Beslenmeyen hayvana bir şey olmaz. Kelimelerin kutusu ve XP değişmez. Kayıt `village.fed`. Hayvan adaya ilk konunca adı sorulur, en çok 12 harf (`village.pets`); isim yalnızca oyuncunun kendi kaydında durur.
Sakinlerin istekleri: her gün en çok üç sakin kısa bir İngilizce istek söyler (ders, hikâye, rol yapma, mini oyun ya da adaya bir süs). Kurallar, isimler ve cümleler `src/lib/residents.js`, ekranı `src/island/Wishes.jsx`. İsteğin yerine gelip gelmediği ilerleme kaydından anlaşılır. Her istek 5-10 altın ve bir kalp getirir; beşinci kalpte sakin, dükkânda satılmayan kendi süsünü verir (`GIFTS`, `src/lib/decor.js`) ve süs depoya gelir. Atlanan isteğin cezası yoktur.
Gece ve gündüz oyuncunun saatini izler. Saatlere göre ışık `src/island/daylight.js` içindeki `KEYS` listesinde, lamba ışıkları ve ateş böcekleri `Daylight.jsx`, binaların yanan pencereleri `Things.jsx` (`GLOW`). Ayarlardaki "Hep gündüz" bunu kapatır; dalış her zaman gündüz ışığındadır.
Görünüm: gökyüzü, uzaktaki pus ve denizdeki yansıma aynı hava formülünü kullanır (`sky.js`). `Look.jsx` gökyüzü fotoğrafının ışığını (HDRI) ve çizimden sonraki adımları yapar: köşe gölgeleri (ambient occlusion), ışıma (bloom), renk tonu. Yavaş cihazda önce çözünürlük düşer, sonra köşe gölgesi ve ışıma kapanır (`quality`). Kum, çimen, su ve ahşabın normal haritaları `bumps.js` içinde kodla üretilir; dalgalar ve zemin `Land.jsx`, kıvılcım, duman, toz ve konfeti `Particles.jsx`.
Batık gemi, palmiye ve kaya kemer bu oyun için Blender'da kodla yapıldı: `blender -b --factory-startup --python scripts/blender-models.py -- public/models/own.glb`. Gökyüzü ışığı polyhaven.com'dan (kloofendal_48d_partly_cloudy_puresky, CC0), `scripts/sky-light.mjs` ile küçültüldü.
Giriş ekranının arkasındaki resimler adanın kendisinden çekilir: ada değişince `npm run build` ardından `node scripts/start-pictures.mjs` çalıştır.
Modeller KayKit setlerinden (Kay Lousberg, CC0). `scripts/island-models.mjs` kullanılanları `public/models/` içinde iki küçük dosyada toplar.

## Müzik

`public/music/` içindeki parçalar acemusic.ai'de ACE-Step v1.5 XL ile üretildi (bu model ücretsiz ve ticari kullanıma açık):
`map` (ada, döngü), `session` (oturum, hikâye, rol yapma, mini oyunlar), `castle` (kale sınavı), `win` (oturum bitişi), `grow` (Pip büyüdü).
`src/lib/music.js` ekrana göre parçayı seçer, döngünün sonunu başına yumuşak geçişle bağlar, mikrofon dinlerken müziği kısar
ve Speak Studio'da susar. Tarayıcılar ses için bir dokunuş beklediğinden müzik ilk dokunuşla başlar. Haritadaki 🎵 düğmesi
müziği efekt seslerinden ayrı açıp kapatır (bu cihazda saklanır).

## Yayına alma

`npm run build` komutu `dist/` klasörünü üretir. Bu klasör GitHub Pages gibi herhangi bir statik barındırma servisine yüklenebilir.
