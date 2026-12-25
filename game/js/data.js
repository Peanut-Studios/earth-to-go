// All tuning and content lists. Pure data: no DOM, runs in Node.
import { MODELS } from './models.js';

export const STEP = 1 / 60;
export const ROUND = 180;          // seconds
export const LAST_ORDERS = 30;     // seconds at the end when growth is worth more
export const START_R = 0.5;        // saucer radius in metres

// ---------- things on the ground ----------
// group: [singular, plural, kind, model ids]. The kind picks the sound and the receipt line order.
const G = {
  flower: ['daisy', 'flowers', 'plant', 'flowerRed flowerYellow flowerPurple'],
  mushroom: ['mushroom', 'mushrooms', 'plant', 'mushroom mushrooms'],
  bush: ['bush', 'bushes', 'plant', 'bushSmall bush bushBig grassTuft planter pottedPlant'],
  crop: ['vegetable', 'vegetables', 'plant', 'corn wheat pumpkin carrot turnip melon'],
  snack: ['snack', 'snacks', 'food', 'burger donut hotdog fries soda cake watermelon icecream apple pizza cupcake ham banana pineapple ketchup'],
  treat: ['candy cane', 'candy canes', 'food', 'candyCane candyMint'],
  present: ['present', 'presents', 'wood', 'present presentRound'],
  takeout: ['leftovers', 'leftovers', 'food', 'takeout'],
  chick: ['chicken', 'chickens', 'animal', 'chick'], bunny: ['bunny', 'bunnies', 'animal', 'bunny'], pet: ['pet', 'pets', 'animal', 'cat dog'], pig: ['pig', 'pigs', 'animal', 'pig hog'], cow: ['cow', 'cows', 'animal', 'cow'],
  forest: ['forest animal', 'forest animals', 'animal', 'fox deer beaver bee'], crab: ['crab', 'crabs', 'animal', 'crab'], penguin: ['penguin', 'penguins', 'animal', 'penguin'], fish: ['fish', 'fish', 'animal', 'fish'],
  zoo: ['zoo animal', 'zoo animals', 'animal', 'polar parrot monkey elephant giraffe lion tiger panda koala'],
  human: ['human', 'humans', 'human', 'womanA womanB manA manB'],
  fence: ['fence', 'fences', 'wood', 'fence fencePlank'],
  hay: ['hay bale', 'hay bales', 'plant', 'hay hayRoll'],
  log: ['log', 'logs', 'wood', 'log logStack logPile stump campfire'],
  rock: ['rock', 'rocks', 'stone', 'rockSmall rock rockTall snowRock cargoPile'],
  tent: ['tent', 'tents', 'cloth', 'tent tentSmall marquee marqueeLong'],
  tree: ['tree', 'trees', 'plant', 'tree treeOak treeFat treeDetailed treeSmall treeCone treeFall oakFall pine pineTall cactus lawnTree lawnTreeSmall snowPine snowPineRound xmasTree'],
  palm: ['palm tree', 'palm trees', 'plant', 'palm palmShort palmBend'],
  ornament: ['garden ornament', 'garden ornaments', 'stone', 'gnome flamingo scarecrow mailbox bucket pot'],
  sign: ['street sign', 'street signs', 'metal', 'signWood signpost lamp lampSquare xmasLamp hydrant trashcan cone barrier roadLight flagCheckers highwaySign'],
  furniture: ['bit of furniture', 'bits of furniture', 'wood', 'bench tv bathtub washer sofa radio teddy toilet fridge tableRound chair stool parasolA parasolB'],
  box: ['crate', 'crates', 'wood', 'barrel crateBig crate chest tank'],
  beach: ['beach toy', 'beach toys', 'cloth', 'towel beachball sandcastle'],
  snowman: ['snowman', 'snowmen', 'soft', 'snowman snowmanFancy'], sled: ['sled', 'sleds', 'wood', 'sled snowFort'],
  cart: ['market stall', 'market stalls', 'wood', 'stallRed stallGreen cart'],
  car: ['car', 'cars', 'metal', 'sedan suv taxi police van hatchback sports race'],
  truck: ['truck', 'trucks', 'metal', 'truck delivery ambulance firetruck garbage flatbed'],
  tractor: ['tractor', 'tractors', 'metal', 'tractor shovelTractor'],
  tankUnit: ['army tank', 'army tanks', 'metal', 'tankUnit missileTruck radar cannon'],
  boat: ['small boat', 'small boats', 'wood', 'canoe rowboat sailA sailB speedA speedE speedI fishing buoy'],
  container: ['container', 'containers', 'metal', 'containerA containerB containerC'],
  train: ['train car', 'train cars', 'metal', 'loco diesel carBox carLumber carTank toyLoco toyWagon'],
  house: ['house', 'houses', 'building', 'houseA houseB houseC houseD houseE houseF houseG houseH houseI houseJ houseK houseL houseM houseN houseO houseP houseQ houseR houseS houseT houseU igloo'],
  barn: ['farm building', 'farm buildings', 'building', 'barn silo windmill watermill'],
  shop: ['office block', 'office blocks', 'building', 'shopA shopB shopC shopD shopE shopF shopG shopH shopI shopJ shopK shopL shopM shopN'],
  factory: ['factory', 'factories', 'building', 'plantA plantB plantC plantD plantE plantF plantG plantH plantI plantJ plantK plantL plantM plantN plantO plantP plantQ plantR plantS plantT chimneyBig chimney'],
  sky: ['skyscraper', 'skyscrapers', 'building', 'skyA skyB skyC skyD skyE'],
  ship: ['ship', 'ships', 'building', 'tug houseboat houseboatC cargoShip cargoShipB liner shipSmall shipLarge pirateShip'],
  landmark: ['landmark', 'landmarks', 'building', 'grandstand billboard ferris carousel driveIn dinerSign waterTower radioTower lighthouse crane clockTower fountain iceRink statueHead obelisk pirateTower blimp donutBig burgerBig icecreamBig hotdogBig sodaBig pineappleBig cakeBig xmasTreeBig snowmanBig presentBig cowBig'],
};
export const GROUPS = {}; const groupOf = {};
for (const [id, [one, many, kind, list]] of Object.entries(G)) { GROUPS[id] = { id, one, many, kind }; for (const m of list.split(' ')) groupOf[m] = id; }

// need: the smallest saucer radius (metres) that can lift it. Wide and tall things need more.
const needOf = (dx, dy, dz) => 0.36 * (0.75 * Math.max(dx, dz) + 0.25 * Math.min(dx, dz)) + 0.06 * dy;
const NEED = { ferris: 9.5, crane: 12, billboard: 2.6, radioTower: 5, driveIn: 6.5, grandstand: 8, cargoShip: 16, cargoShipB: 14, liner: 18.5, shipLarge: 10.5, shipSmall: 8, pirateShip: 8, iceRink: 4.5, fountain: 2.6, chick: 0.24, bee: 0.2, fence: 0.5, fencePlank: 0.5, canoe: 0.95, marqueeLong: 3, tankUnit: 2.4, missileTruck: 3.4, takeout: 0.2, towel: 0.45, highwaySign: 2.6, lamp: 1, lampSquare: 1, xmasLamp: 0.7 };
const SOLID = new Set(['house', 'barn', 'shop', 'factory', 'sky']); const SOLID_TOO = new Set(['clockTower', 'pirateTower', 'lighthouse', 'grandstand', 'cakeBig', 'burgerBig', 'presentBig', 'snowmanBig']);
const NOT_SOLID = new Set(['igloo', 'windmill', 'watermill', 'chimney']);
const WATER = new Set(['fish', 'boat', 'ship']);
export const TYPES = {}; // id -> { id, group, need, dx, dy, dz, solid, walks }
const WALK = { chick: 1.4, bunny: 2.2, cat: 1.8, dog: 2.2, pig: 1.1, hog: 1.6, cow: 0.9, fox: 2.4, deer: 2.4, beaver: 1.1, bee: 2, crab: 1.4, penguin: 1, polar: 1.1, parrot: 1.8, monkey: 1.8, elephant: 0.7, giraffe: 0.8, lion: 1.2, tiger: 1.3, panda: 0.7, koala: 0.5, womanA: 1.4, womanB: 1.4, manA: 1.3, manB: 1.2, fish: 1 };
for (const [id, m] of Object.entries(MODELS)) {
  const group = groupOf[id]; if (!group) continue; const [dx, dy, dz] = m.slice(4);
  TYPES[id] = { id, group, kind: GROUPS[group].kind, need: +(NEED[id] || needOf(dx, dy, dz)).toFixed(3), dx, dy, dz, solid: (SOLID.has(group) && !NOT_SOLID.has(id)) || SOLID_TOO.has(id), walks: WALK[id] || 0, water: WATER.has(group) };
}

// ---------- saucers ----------
export const GROW = 0.032;        // growth per bite: R += growOf(R) * R * (need / R)^2 * bonuses
export const growOf = (R) => GROW * (1 + 0.9 * Math.max(0, 1 - (R - START_R) / 1.5)) / (1 + R / 14); // a quicker start, a slower finish
export const speedOf = (R) => 1.2 + 6 * Math.pow(R, 0.56);
export const beamOf = (R) => R * 1.12 + 0.12;
export const altOf = (R) => 1.15 + R * 1.45;
export const FOCUS = { beam: 0.62, cap: 1.35, lift: 1.5, speed: 0.5 };
export const BOOST = { speed: 1.75, burn: 0.42, trickle: 0.025 };
export const CHAIN = { window: 1.7, step: 0.025, max: 40 };   // each bite in a chain adds 2.5% growth, up to double
export const EAT_MARGIN = 1.15;    // how much bigger a saucer must be to swallow another
export const RESPAWN = { wait: 3, keep: 0.72, safe: 3 };

// Rivals far behind the player find a bit more to eat, rivals far ahead a bit less, so the race stays a race.
export const keepUp = (r, me) => Math.max(0.35, Math.min(1.35, Math.pow(me / r, 0.8)));
export const underdog = (r, top) => Math.min(1.6, Math.max(1, Math.pow(top / r, 0.45))); // the player catches up faster from behind

export const SPECIAL_AT = [1, 1.8, 3.1, 5.2, 8];
export const SPECIALS = [
  { id: 'plate', name: 'Bigger Plate', text: 'Beam 15% wider', icon: 'plate', max: 3 },
  { id: 'belly', name: 'Iron Stomach', text: 'Lift things 12% too big for you', icon: 'belly', max: 3 },
  { id: 'slurp', name: 'Extra Slurp', text: 'Things fly up 35% faster', icon: 'straw', max: 3 },
  { id: 'wheels', name: 'Roller Skates', text: 'Fly 12% faster', icon: 'skate', max: 3 },
  { id: 'soda', name: 'Bottomless Soda', text: 'Boost burns half as much fizz', icon: 'soda', max: 2 },
  { id: 'gum', name: 'Bubble Gum', text: 'Chains last 60% longer', icon: 'gum', max: 2 },
  { id: 'tip', name: 'Big Tipper', text: 'Order tickets pay 60% more', icon: 'tip', max: 2 },
  { id: 'cloche', name: 'Silver Cloche', text: 'Blocks one shell or bite, back after 15 s', icon: 'cloche', max: 1 },
  { id: 'menu', name: 'Kids Menu', text: 'Small things pay double', icon: 'crayon', max: 1 },
  { id: 'bell', name: 'Dinner Bell', text: 'People and animals run to you, not away', icon: 'bell', max: 1 },
];

export const RIVALS = [
  { name: 'Gloop', color: '#ff6b5e', trim: '#ffd0a8', nerve: 0.8 }, { name: 'Madame Zorb', color: '#b98cff', trim: '#f0dcff', nerve: 0.35 }, { name: 'Kevin', color: '#4fb3ff', trim: '#d5efff', nerve: 0.2 },
  { name: 'The Colonel', color: '#ffb02e', trim: '#fff0c0', nerve: 0.65 }, { name: 'Sir Slurps', color: '#ff7fb8', trim: '#ffe0ee', nerve: 0.5 }, { name: 'Borble', color: '#7ad14f', trim: '#e2ffc8', nerve: 0.45 },
];
export const HUNGER = { // rivals' difficulty
  peckish: { name: 'Peckish', skill: 0.3, grow: 0.8, think: 0.85 },
  hungry: { name: 'Hungry', skill: 0.65, grow: 0.86, think: 0.5 },
  starving: { name: 'Starving', skill: 1, grow: 1, think: 0.3 },
};

export const SAUCERS = [
  { id: 'hubcap', name: 'The Hubcap', stars: 0, color: '#6fd6bd', trim: '#fff3dc' }, { id: 'cherry', name: 'Cherry Pie', stars: 1, color: '#e2503f', trim: '#ffe0a3' }, { id: 'donut', name: 'Glazed Flyer', stars: 3, color: '#ff9ec2', trim: '#d99a5b' },
  { id: 'burger', name: 'Double Decker', stars: 5, color: '#e3a04f', trim: '#7cb84c' }, { id: 'teacup', name: 'Cup and Saucer', stars: 7, color: '#f6f0e4', trim: '#4f8fc9' }, { id: 'gold', name: 'The Golden Spoon', stars: 10, color: '#ffc83d', trim: '#fff6cf' },
];

// ---------- the army ----------
// Solo: the town counts as eaten at this share of its total size; two time goals per town (seconds).
export const CLEAN = 0.75;
export const PATIENCE = [45, 60]; // seconds an order ticket waits without a bite: at first, and once half full

export const ARMY = { first: 40, every: 20, max: 7, range: 60, reload: 3.4, flight: 1.35, lose: 0.05, bigAt: 105, bigLose: 0.075 };

// ---------- towns ----------
// Each letter is one 62 m block; world.js has a builder for each.
export const TOWNS = [
  {
    id: 'valley', name: 'Buttermilk Valley', blurb: 'Farms, fences and one very large cow', stars: 0, size: 20, tickets: 4, par: [360, 240], hunger: 'peckish',
    map: ['wpPfpwwl', 'pbffhhPw', 'Pffphskc', 'wphhsshP', 'fbPhkshw', 'ffphhggP', 'pPbfcglw', 'wwpfPpww'],
    look: { ground: '#a9cb5b', lawn: '#b9d86c', road: '#6d6a73', walk: '#efe2c6', soil: '#b77f4c', sand: '#f1dca6', water: '#4fc0c4', leaf: ['#5da646', '#79b84a', '#4b9549', '#98c44e', '#e0a23c'], light: '#fff1cf', shade: '#7fa3c7', sun: [0.55, 0.9, 0.35], fog: '#dcebb8', night: 0 },
    walls: ['#fff3dc', '#ffd9a8', '#f7c6b0', '#d7ecd2', '#cfe6f0', '#ffe9a8'], roofs: ['#c8503c', '#3f8f86', '#8a5a44', '#4d6f96', '#d99136'],
  },
  {
    id: 'port', name: 'Port Pickle', blurb: 'Sun, sand and ships the size of streets', stars: 1, size: 20, tickets: 4, par: [360, 240], hunger: 'hungry',
    map: ['~~~~~~~~', '~~~~~~~~', 'aPaaq~qq', 'kshsqqqi', 'PhhPsiii', 'hhgshcPi', 'kPshhskt', 'whhPclhP'],
    ships: [['liner', 1.5, 0.75, 1], ['cargoShip', 5.4, 1.35, 1], ['cargoShipB', 6.6, 0.4, 1], ['pirateShip', 3.4, 1.4, 0], ['shipLarge', 0.4, 1.5, 0], ['shipSmall', 4.35, 0.45, 1], ['tug', 5, 2.4, 0], ['houseboat', 3, 0.4, 1], ['houseboatC', 2.5, 1.55, 0]],
    look: { ground: '#bcd277', lawn: '#c9df86', road: '#75727c', walk: '#f6e8cf', soil: '#c08a56', sand: '#f6dfa4', water: '#29b3c2', leaf: ['#3fa35c', '#58b45a', '#2f9468', '#8cc152'], light: '#fff8e2', shade: '#6fb0cf', sun: [0.35, 1, 0.3], fog: '#c9f0ee', night: 0 },
    walls: ['#fffaf0', '#ffc9b8', '#ffe39c', '#a9e2dc', '#f9b8c6', '#bfe0ff'], roofs: ['#e2674a', '#2f8f9c', '#f0a83a', '#c94f6d', '#3b7bb0'],
  },
  {
    id: 'falls', name: 'Mistletoe Falls', blurb: 'Snowmen, presents and a tree you could retire on', stars: 3, size: 22, tickets: 5, par: [420, 270], hunger: 'hungry',
    map: ['oonPyoon', 'nyyoyyPn', 'oyxysyyo', 'Pysssytt', 'oyysxsyP', 'nPyyssii', 'onyoyPin', 'oonnPono'],
    look: { ground: '#e6eff8', lawn: '#f2f7fd', road: '#8d93ab', walk: '#fbf3ea', soil: '#c9b49c', sand: '#efe9df', water: '#8fd3e8', leaf: ['#3f8f79', '#2f7f74', '#56a088', '#3a8a63'], light: '#ffe6d6', shade: '#8493d6', sun: [0.75, 0.7, 0.3], fog: '#cfd9f2', night: 0.75 },
    walls: ['#e9604b', '#f2b84b', '#5aa58c', '#d9824a', '#7fb0d8', '#c5566b'], roofs: ['#f4f9ff', '#e8f1fb', '#f9f4ee', '#eaf3ff'],
  },
  {
    id: 'chrome', name: 'Chrome City', blurb: 'Dessert is forty storeys tall', stars: 5, size: 24, tickets: 5, par: [450, 300], hunger: 'starving',
    map: ['PhhkhhPl', 'hssdsshc', 'hsddddsP', 'kdddkdsi', 'Psdkddsi', 'zsdddsct', 'zPsdssgP', 'krkhhPhh'],
    look: { ground: '#8fae76', lawn: '#9dbb80', road: '#5a5570', walk: '#e4cfd2', soil: '#a87a58', sand: '#ecd2b0', water: '#5a9fc4', leaf: ['#4f9468', '#6ba868', '#3c8472', '#d58a5c'], light: '#ffd3ae', shade: '#7d72c4', sun: [0.85, 0.6, -0.2], fog: '#f0b8b0', night: 1 },
    walls: ['#ffe2cc', '#f7b7a8', '#b9d8dc', '#e8c7e2', '#ffd58f', '#c6cbe8'], roofs: ['#2f7f86', '#7d4a78', '#c4523f', '#40567f', '#d28b32'],
  },
];
// The big things have names of their own on the "Next on the menu" line.
export const NAMED = { ferris: 'The Ferris wheel', crane: 'The harbor crane', driveIn: 'The drive-in', grandstand: 'The grandstand', cargoShip: 'The container ship', cargoShipB: 'The cargo ship', liner: 'The ocean liner', shipLarge: 'The tall ship', pirateShip: 'The pirate ship', xmasTreeBig: 'The giant tree', cowBig: 'The giant cow', donutBig: 'The giant donut', burgerBig: 'The giant burger', cakeBig: 'The giant cake', pineappleBig: 'The giant pineapple', lighthouse: 'The lighthouse', radioTower: 'The radio tower', snowmanBig: 'The giant snowman', carousel: 'The carousel', iceRink: 'The ice rink', presentBig: 'The giant present', silo: 'Silos', barn: 'Barns', windmill: 'Windmills' };
export const townById = (id) => TOWNS.find((t) => t.id === id);
export const PITCH = 62; export const ROAD_HALF = 4; export const WALK_W = 2;
