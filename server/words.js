const PICTIONARY = [
  'apple', 'airplane', 'banana', 'bicycle', 'birthday', 'bridge', 'camera', 'castle',
  'cat', 'cloud', 'coffee', 'cookie', 'dinosaur', 'dragon', 'elephant', 'fireworks',
  'football', 'guitar', 'hamburger', 'hospital', 'island', 'kangaroo', 'ladder',
  'lighthouse', 'moon', 'mountain', 'octopus', 'penguin', 'piano', 'pirate',
  'pizza', 'rainbow', 'robot', 'rocket', 'snowman', 'spider', 'sunflower',
  'telescope', 'train', 'treehouse', 'umbrella', 'volcano', 'whale', 'wizard',
];

const GUESS_WORD = [
  { word: 'beach', category: 'Places' },
  { word: 'library', category: 'Places' },
  { word: 'kitchen', category: 'Places' },
  { word: 'airport', category: 'Places' },
  { word: 'museum', category: 'Places' },
  { word: 'pancake', category: 'Food' },
  { word: 'spaghetti', category: 'Food' },
  { word: 'popcorn', category: 'Food' },
  { word: 'sandwich', category: 'Food' },
  { word: 'chocolate', category: 'Food' },
  { word: 'thunder', category: 'Nature' },
  { word: 'waterfall', category: 'Nature' },
  { word: 'desert', category: 'Nature' },
  { word: 'forest', category: 'Nature' },
  { word: 'glacier', category: 'Nature' },
  { word: 'doctor', category: 'People' },
  { word: 'teacher', category: 'People' },
  { word: 'astronaut', category: 'People' },
  { word: 'chef', category: 'People' },
  { word: 'detective', category: 'People' },
  { word: 'guitar', category: 'Things' },
  { word: 'backpack', category: 'Things' },
  { word: 'mirror', category: 'Things' },
  { word: 'candle', category: 'Things' },
  { word: 'compass', category: 'Things' },
  { word: 'soccer', category: 'Play' },
  { word: 'chess', category: 'Play' },
  { word: 'karaoke', category: 'Play' },
  { word: 'camping', category: 'Play' },
  { word: 'parade', category: 'Play' },
];

function pick(list, rng = Math.random) {
  return list[Math.floor(rng() * list.length)];
}

function normalizeGuess(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

module.exports = { PICTIONARY, GUESS_WORD, pick, normalizeGuess };
