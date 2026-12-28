// What stands on the island for every topic. `fit` brings models of different packs to the same size,
// `lift` is how high the name hangs above a building of level 3, and `name` is translated where it is shown.
export const BUILDINGS = {
  daily: { model: 'home_C', fit: 1, lift: 2.4, resident: 'Rogue', icon: '🏠', name: 'Town house' },
  food: { model: 'market', fit: 1, lift: 1.95, resident: 'Rogue', icon: '☕', name: 'Café' },
  travel: { model: 'tower_A', fit: 0.85, lift: 3.2, resident: 'Barbarian', icon: '🧳', name: 'Lighthouse' },
  airport: { model: 'tower_B', fit: 0.8, lift: 3.3, resident: 'Mage', icon: '🛫', name: 'Airport' },
  office: { model: 'city_H', fit: 0.68, lift: 3.4, resident: 'Rogue', icon: '💼', name: 'Office' },
  interviews: { model: 'city_C', fit: 0.82, lift: 3.2, resident: 'Mage', icon: '🤝', name: 'Career house' },
  school: { model: 'home_B', fit: 1, lift: 2.4, resident: 'Mage', icon: '🏫', name: 'School' },
  tech: { model: 'city_D', fit: 0.76, lift: 3, resident: 'Barbarian', icon: '💻', name: 'Software house' },
  hobbies: { model: 'blacksmith', fit: 1, lift: 2.05, resident: 'Barbarian', icon: '🎨', name: 'Workshop' },
  nature: { model: 'lumbermill', fit: 1, lift: 2.05, resident: 'Mage', icon: '🌿', name: 'Forest lodge' },
  animals: { model: 'windmill', fit: 1, lift: 2.6, resident: 'Barbarian', icon: '🐾', name: 'Farm' },
  feelings: { model: 'watermill', fit: 0.95, lift: 2.6, resident: 'Rogue', icon: '💛', name: 'Friendship house' },
  music: { model: 'city_A', fit: 0.92, lift: 2.6, resident: 'Mage', icon: '🎤', name: 'Music house' },
  sports: { model: 'archeryrange', fit: 0.85, lift: 2.7, resident: 'Barbarian', icon: '⚽', name: 'Sports ground' },
  movies: { model: 'city_E', fit: 0.72, lift: 2.9, resident: 'Rogue', icon: '🎬', name: 'Cinema' },
  shopping: { model: 'city_G', fit: 0.72, lift: 2.9, resident: 'Mage', icon: '🛍️', name: 'Shop' },
}

export const LAND_NAMES = { first: 'Centre', east: 'East side', west: 'West side', north: 'North hill' }
