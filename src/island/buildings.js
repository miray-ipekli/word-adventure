// What stands on the island for every topic. `fit` brings models of different packs to the same size,
// `lift` is how high the name hangs above a building of level 3, and `words` completes "… kelimeleri".
export const BUILDINGS = {
  daily: { model: 'home_C', fit: 1, lift: 2.4, resident: 'Rogue', icon: '🏠', name: 'Mahalle evi', words: 'Günlük yaşam ve ev' },
  food: { model: 'market', fit: 1, lift: 1.95, resident: 'Rogue', icon: '☕', name: 'Kafe', words: 'Yemek ve içecek' },
  travel: { model: 'tower_A', fit: 0.85, lift: 3.2, resident: 'Barbarian', icon: '🧳', name: 'Deniz feneri', words: 'Seyahat' },
  airport: { model: 'tower_B', fit: 0.8, lift: 3.3, resident: 'Mage', icon: '🛫', name: 'Havaalanı', words: 'Havaalanı' },
  office: { model: 'city_H', fit: 0.68, lift: 3.4, resident: 'Rogue', icon: '💼', name: 'Ofis', words: 'Ofis' },
  interviews: { model: 'city_C', fit: 0.82, lift: 3.2, resident: 'Mage', icon: '🤝', name: 'Kariyer evi', words: 'İş görüşmesi' },
  school: { model: 'home_B', fit: 1, lift: 2.4, resident: 'Mage', icon: '🏫', name: 'Okul', words: 'Okul ve öğrenme' },
  tech: { model: 'city_D', fit: 0.76, lift: 3, resident: 'Barbarian', icon: '💻', name: 'Yazılım evi', words: 'Yazılım ve teknoloji' },
  hobbies: { model: 'blacksmith', fit: 1, lift: 2.05, resident: 'Barbarian', icon: '🎨', name: 'Atölye', words: 'Hobi' },
  nature: { model: 'lumbermill', fit: 1, lift: 2.05, resident: 'Mage', icon: '🌿', name: 'Orman evi', words: 'Doğa ve hava' },
  animals: { model: 'windmill', fit: 1, lift: 2.6, resident: 'Barbarian', icon: '🐾', name: 'Çiftlik', words: 'Hayvan' },
  feelings: { model: 'watermill', fit: 0.95, lift: 2.6, resident: 'Rogue', icon: '💛', name: 'Dostluk evi', words: 'Duygu ve insan' },
  music: { model: 'city_A', fit: 0.92, lift: 2.6, resident: 'Mage', icon: '🎤', name: 'Müzik evi', words: 'Müzik' },
  sports: { model: 'archeryrange', fit: 0.85, lift: 2.7, resident: 'Barbarian', icon: '⚽', name: 'Spor alanı', words: 'Spor ve sağlık' },
  movies: { model: 'city_E', fit: 0.72, lift: 2.9, resident: 'Rogue', icon: '🎬', name: 'Sinema', words: 'Film ve dizi' },
  shopping: { model: 'city_G', fit: 0.72, lift: 2.9, resident: 'Mage', icon: '🛍️', name: 'Mağaza', words: 'Alışveriş ve para' },
}

export const LAND_NAMES = { first: 'Merkez', east: 'Doğu yakası', west: 'Batı yakası', north: 'Kuzey tepesi' }
