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

const GUESS_HINTS = {
  beach: ['People bring towels here', 'Sand and waves', 'Good for swimming'],
  library: ['Quiet place with books', 'You can borrow stories here', 'Shelves and reading'],
  kitchen: ['Meals are cooked here', 'Stove and sink', 'Pots and pans live here'],
  airport: ['Planes take off from here', 'Gates and boarding passes', 'Travelers wait for flights'],
  museum: ['Art and old objects on display', 'Quiet halls and exhibits', 'A place to look, not touch'],
  pancake: ['Flat breakfast on a griddle', 'Often served with syrup', 'Flipped while cooking'],
  spaghetti: ['Long pasta with sauce', 'Twirl it on a fork', 'Italian noodle dinner'],
  popcorn: ['Movie snack that pops', 'Buttery and salty', 'Kernels that puff up'],
  sandwich: ['Filling between two slices', 'Easy lunch to hold', 'Bread on both sides'],
  chocolate: ['Sweet brown treat', 'Melts in your hand', 'Used in many desserts'],
  thunder: ['Loud sound after lightning', 'Booms during a storm', 'You hear it in the sky'],
  waterfall: ['Water dropping off a cliff', 'Loud rushing stream', 'Mist at the bottom'],
  desert: ['Very dry and sandy', 'Little rain falls here', 'Hot days, cold nights'],
  forest: ['Lots of trees together', 'Shade and wildlife', 'A walk under the canopy'],
  glacier: ['Slow river of ice', 'Found on cold mountains', 'Melts into streams'],
  doctor: ['Helps sick people', 'Works in a clinic', 'Checks your health'],
  teacher: ['Helps students learn', 'Works in a classroom', 'Gives lessons'],
  astronaut: ['Travels into space', 'Wears a special suit', 'Rides a rocket'],
  chef: ['Cooks for a restaurant', 'Wears a tall hat', 'Leads the kitchen'],
  detective: ['Solves mysteries', 'Looks for clues', 'Asks lots of questions'],
  guitar: ['Has strings you strum', 'Used in many songs', 'Held across your lap'],
  backpack: ['Carried on your shoulders', 'Holds books or snacks', 'Used on hikes and school days'],
  mirror: ['Shows your reflection', 'Hangs on a wall', 'Glass that looks back'],
  candle: ['Gives light when lit', 'Wax and a wick', 'Used on a birthday cake'],
  compass: ['Needle points north', 'Helps you find direction', 'Used when you are lost'],
  soccer: ['Kick a ball into a net', 'Played on a grass field', 'Teams of eleven'],
  chess: ['Board game with kings', 'Black and white squares', 'Checkmate wins'],
  karaoke: ['Sing along to a track', 'Lyrics on a screen', 'Microphone and music'],
  camping: ['Sleep outside in a tent', 'Campfire and stars', 'A trip in the woods'],
  parade: ['Marching band in the street', 'Floats and cheering', 'A celebration on the road'],
};

const GUESS_KEYS = {
  beach: ['sand', 'ocean', 'waves', 'swim', 'shore', 'towel', 'seaside'],
  library: ['books', 'quiet', 'read', 'stories', 'shelves', 'borrow'],
  kitchen: ['cook', 'stove', 'sink', 'meals', 'pans', 'oven'],
  airport: ['planes', 'flight', 'gates', 'travel', 'boarding', 'runway'],
  museum: ['art', 'exhibits', 'paintings', 'history', 'gallery'],
  pancake: ['breakfast', 'syrup', 'griddle', 'flat', 'flipped'],
  spaghetti: ['pasta', 'noodles', 'sauce', 'italian', 'fork'],
  popcorn: ['movie', 'snack', 'kernels', 'buttery', 'pops'],
  sandwich: ['bread', 'lunch', 'slices', 'filling'],
  chocolate: ['sweet', 'candy', 'dessert', 'cocoa', 'brown'],
  thunder: ['lightning', 'storm', 'boom', 'loud'],
  waterfall: ['cliff', 'cascade', 'rushing', 'falls'],
  desert: ['dry', 'sandy', 'dunes', 'cactus', 'hot'],
  forest: ['trees', 'woods', 'plants', 'wildlife', 'animals', 'green', 'canopy', 'woodland'],
  glacier: ['ice', 'frozen', 'cold', 'mountain'],
  doctor: ['sick', 'clinic', 'health', 'medicine', 'hospital'],
  teacher: ['students', 'classroom', 'lessons', 'school', 'learn'],
  astronaut: ['space', 'rocket', 'orbit', 'suit'],
  chef: ['cook', 'restaurant', 'kitchen', 'recipes'],
  detective: ['mystery', 'clues', 'investigate', 'case'],
  guitar: ['strings', 'strum', 'music', 'songs', 'instrument'],
  backpack: ['shoulders', 'school', 'hike', 'bag', 'books'],
  mirror: ['reflection', 'glass', 'look'],
  candle: ['flame', 'wax', 'wick', 'light', 'birthday'],
  compass: ['north', 'direction', 'needle', 'navigate'],
  soccer: ['ball', 'kick', 'goal', 'field', 'net'],
  chess: ['board', 'king', 'checkmate', 'squares'],
  karaoke: ['sing', 'lyrics', 'microphone', 'song'],
  camping: ['tent', 'campfire', 'outdoors', 'stars'],
  parade: ['march', 'floats', 'street', 'band', 'celebration'],
};

function pick(list, rng = Math.random) {
  return list[Math.floor(rng() * list.length)];
}

function keysFor(word, category) {
  const hints = hintsFor(word, category).join(' ');
  return [...new Set([...(GUESS_KEYS[word] || []), ...normalizeGuess(hints).split(' '), category].map((part) => normalizeGuess(part)).filter((part) => part.length > 2))];
}

function hintsFor(word, category) {
  const custom = GUESS_HINTS[word];
  if (custom && custom.length) return custom.slice();
  const letter = String(word || '?')[0].toUpperCase();
  return [
    `It belongs with ${category || 'this category'}`,
    `It starts with the letter ${letter}`,
    `It has ${String(word || '').length} letters`,
  ];
}

function normalizeGuess(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

module.exports = { PICTIONARY, GUESS_WORD, GUESS_HINTS, GUESS_KEYS, pick, hintsFor, keysFor, normalizeGuess };
