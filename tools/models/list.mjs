// Which Kenney (CC0) models the game uses, and how big each one is in the game, in metres.
// h: height, l: longest side on the ground. rot: quarter turns so the front faces +z.
// tools/models/build.mjs turns these into game/assets/models.bin and game/js/models.js.
export const KITS = {
  nature: 'Nature Kit', car: 'Car Kit', suburb: 'City Kit Suburban', shop: 'City Kit Commercial', plant: 'City Kit Industrial',
  road: 'City Kit Roads', boat: 'Watercraft Kit', race: 'Racing Kit', camp: 'Survival Kit', town: 'Fantasy Town Kit', pet: 'Cube Pets',
  people: 'Mini Characters', food: 'Food Kit', xmas: 'Holiday Kit', pirate: 'Pirate Kit', train: 'Train Kit', home: 'Furniture Kit',
};
const L = (kit, rows) => rows.map(([id, file, size, opts]) => ({ id, kit, file, ...size, ...opts }));
const h = (v) => ({ h: v }), l = (v) => ({ l: v });
export const LIST = [
  ...L('nature', [
    ['flowerRed', 'flower_redA', h(0.5)], ['flowerYellow', 'flower_yellowB', h(0.5)], ['flowerPurple', 'flower_purpleC', h(0.5)],
    ['mushroom', 'mushroom_red', h(0.45)], ['mushrooms', 'mushroom_tanGroup', h(0.5)], ['bushSmall', 'plant_bushSmall', l(0.8)],
    ['bush', 'plant_bushDetailed', l(1.3)], ['bushBig', 'plant_bushLarge', l(1.9)], ['pumpkin', 'crop_pumpkin', l(0.7)], ['carrot', 'crop_carrot', h(0.5)],
    ['turnip', 'crop_turnip', h(0.5)], ['melon', 'crop_melon', l(0.7)], ['corn', 'crops_cornStageC', h(1.7)], ['wheat', 'crops_wheatStageB', h(1)],
    ['grassTuft', 'grass_large', l(0.7)], ['log', 'log', l(1.6)], ['logStack', 'log_stack', l(2.4)], ['logPile', 'log_stackLarge', l(3.6)], ['stump', 'stump_round', l(0.9)],
    ['rockSmall', 'rock_smallA', l(0.8)], ['rock', 'rock_largeA', l(2.6)], ['rockTall', 'rock_tallB', h(4)], ['tent', 'tent_detailedOpen', l(3.4)], ['tentSmall', 'tent_smallClosed', l(2.6)],
    ['campfire', 'campfire_logs', l(1.2)], ['canoe', 'canoe', l(3.2)], ['fence', 'fence_simple', l(2)], ['fencePlank', 'fence_planks', l(2)], ['signWood', 'sign', h(1.2)], ['pot', 'pot_small', h(0.5)],
    ['tree', 'tree_default', h(5)], ['treeOak', 'tree_oak', h(6)], ['treeFat', 'tree_fat', h(5)], ['treeDetailed', 'tree_detailed', h(6.5)], ['treeSmall', 'tree_small', h(2.6)], ['treeCone', 'tree_cone', h(6)],
    ['treeFall', 'tree_default_fall', h(5)], ['oakFall', 'tree_oak_fall', h(6)], ['pine', 'tree_pineRoundA', h(6)], ['pineTall', 'tree_pineTallA_detailed', h(9)],
    ['palm', 'tree_palmDetailedTall', h(7)], ['palmShort', 'tree_palmDetailedShort', h(4.2)], ['palmBend', 'tree_palmBend', h(5.5)], ['cactus', 'cactus_tall', h(3)], ['statueHead', 'statue_head', h(6)], ['obelisk', 'statue_obelisk', h(8)],
  ]),
  ...L('car', [
    ['sedan', 'sedan', l(4.4)], ['suv', 'suv', l(4.6)], ['taxi', 'taxi', l(4.4)], ['police', 'police', l(4.6)], ['van', 'van', l(5)], ['hatchback', 'hatchback-sports', l(4)], ['sports', 'sedan-sports', l(4.3)],
    ['race', 'race', l(4.4)], ['truck', 'truck', l(6.8)], ['delivery', 'delivery', l(6.8)], ['ambulance', 'ambulance', l(5.8)], ['firetruck', 'firetruck', l(7.6)], ['garbage', 'garbage-truck', l(7.4)],
    ['tractor', 'tractor', l(3.9)], ['shovelTractor', 'tractor-shovel', l(5.4)], ['flatbed', 'truck-flat', l(6.8)],
  ]),
  ...L('suburb', [...'abcdefghijklmnopqrstu'].map((c) => [`house${c.toUpperCase()}`, `building-type-${c}`, l(12.5)])),
  ...L('suburb', [['planter', 'planter', l(1.4)], ['lawnTree', 'tree-large', h(5.5)], ['lawnTreeSmall', 'tree-small', h(3.4)]]),
  ...L('shop', [...'abcdefghijklmn'].map((c) => [`shop${c.toUpperCase()}`, `building-${c}`, l(17)])),
  ...L('shop', [...'abcde'].map((c) => [`sky${c.toUpperCase()}`, `building-skyscraper-${c}`, l(21), { sy: 0.62 }])),
  ...L('shop', [['parasolA', 'detail-parasol-a', h(2.5)], ['parasolB', 'detail-parasol-b', h(2.5)]]),
  ...L('plant', [...'abcdefghijklmnopqrst'].map((c) => [`plant${c.toUpperCase()}`, `building-${c}`, l(22)])),
  ...L('plant', [['chimneyBig', 'chimney-large', h(26)], ['chimney', 'chimney-basic', h(14)], ['tank', 'detail-tank', l(5)]]),
  ...L('road', [['cone', 'construction-cone', h(0.8)], ['barrier', 'construction-barrier', l(1.9)], ['roadLight', 'construction-light', h(1.2)], ['lamp', 'light-curved', h(6)], ['lampSquare', 'light-square', h(6)], ['highwaySign', 'sign-highway', l(10)]]),
  ...L('boat', [
    ['rowboat', 'boat-row-small', l(3)], ['sailA', 'boat-sail-a', l(8)], ['sailB', 'boat-sail-b', l(9)], ['speedA', 'boat-speed-a', l(6)], ['speedE', 'boat-speed-e', l(7)], ['speedI', 'boat-speed-i', l(8)], ['fishing', 'boat-fishing-small', l(8)],
    ['tug', 'boat-tug-a', l(13)], ['houseboat', 'boat-house-a', l(14)], ['houseboatC', 'boat-house-c', l(15)], ['cargoShip', 'ship-cargo-a', l(60)], ['cargoShipB', 'ship-cargo-b', l(52)], ['liner', 'ship-ocean-liner-small', l(66)], ['shipSmall', 'ship-small', l(26)], ['shipLarge', 'ship-large', l(38)],
    ['buoy', 'buoy', h(1.8)], ['containerA', 'cargo-container-a', l(6.5)], ['containerB', 'cargo-container-b', l(6.5)], ['containerC', 'cargo-container-c', l(6.5)], ['cargoPile', 'cargo-pile-a', l(3)],
  ]),
  ...L('race', [['grandstand', 'grandStandCovered', l(22)], ['marquee', 'tent', l(7)], ['marqueeLong', 'tentLong', l(12)], ['billboard', 'billboard', l(9)], ['flagCheckers', 'flagCheckers', h(3)], ['radar', 'radarEquipment', l(3.4)]]),
  ...L('camp', [['barrel', 'barrel', h(1)], ['crateBig', 'box-large', l(1.3)], ['crate', 'box', l(0.8)], ['chest', 'chest', l(1)], ['bucket', 'bucket', h(0.45)], ['signpost', 'signpost', h(1.8)]]),
  ...L('town', [['fountain', 'fountain-round-detail', l(6)], ['stallRed', 'stall-red', l(3.4)], ['stallGreen', 'stall-green', l(3.4)], ['cart', 'cart', l(2.6)], ['watermill', 'watermill', l(6)]]),
  ...L('pet', [
    ['chick', 'animal-chick', h(0.6)], ['bunny', 'animal-bunny', h(0.8)], ['cat', 'animal-cat', h(0.8)], ['dog', 'animal-dog', h(0.95)], ['pig', 'animal-pig', h(1.25)], ['cow', 'animal-cow', h(1.9)], ['fox', 'animal-fox', h(1)], ['deer', 'animal-deer', h(2.1)],
    ['beaver', 'animal-beaver', h(0.8)], ['crab', 'animal-crab', h(0.6)], ['penguin', 'animal-penguin', h(1)], ['polar', 'animal-polar', h(2.2)], ['parrot', 'animal-parrot', h(0.7)], ['monkey', 'animal-monkey', h(1.2)], ['elephant', 'animal-elephant', h(3.8)],
    ['giraffe', 'animal-giraffe', h(5)], ['lion', 'animal-lion', h(2.1)], ['tiger', 'animal-tiger', h(2)], ['panda', 'animal-panda', h(1.9)], ['koala', 'animal-koala', h(1)], ['cowBig', 'animal-cow', h(12)], ['bee', 'animal-bee', h(0.55)], ['hog', 'animal-hog', h(1.2)], ['fish', 'animal-fish', h(0.7)],
  ]),
  ...L('people', [...[['womanA', 'character-female-a'], ['womanB', 'character-female-b'], ['manA', 'character-male-a'], ['manB', 'character-male-b']].flatMap(([id, f]) => [[id, f, h(1.75), { pose: -1.25 }], [`${id}Up`, f, h(1.75), { pose: 1.1, headTop: 1 }]])]),
  ...L('food', [
    ['burger', 'burgerCheeseDouble', l(0.55)], ['donut', 'donutSprinkles', l(0.5)], ['hotdog', 'hotDog', l(0.65)], ['fries', 'fries', h(0.5)], ['soda', 'soda', h(0.55)], ['cake', 'cakeBirthday', l(0.8)], ['watermelon', 'watermelon', l(0.7)], ['icecream', 'iceCream', h(0.6)],
    ['apple', 'apple', h(0.4)], ['pizza', 'pizza', l(0.9)], ['cupcake', 'cupcake', h(0.42)], ['ham', 'wholeHam', l(0.7)], ['banana', 'banana', l(0.5)], ['pineapple', 'pineapple', h(0.7)], ['ketchup', 'bottleKetchup', h(0.5)],
    ['donutBig', 'donutSprinkles', l(10), { rx: 1 }], ['burgerBig', 'burgerCheeseDouble', l(9)], ['icecreamBig', 'iceCream', h(12)], ['hotdogBig', 'hotDog', l(13)], ['sodaBig', 'soda', h(11)], ['pineappleBig', 'pineapple', h(11)], ['cakeBig', 'cakeBirthday', l(12)],
  ]),
  ...L('xmas', [
    ['candyCane', 'candyCane', h(1.3)], ['candyMint', 'candyCaneMint', h(1.3)], ['present', 'present', l(0.7)], ['presentRound', 'presentRound', l(0.7)], ['snowman', 'snowman', h(1.8)], ['snowmanFancy', 'snowmanFancy', h(2)], ['sled', 'sled', l(1.7)],
    ['xmasTree', 'treeDecorated', h(6)], ['snowPine', 'treePineSnow', h(6)], ['snowPineRound', 'treePineSnowRound', h(5)], ['xmasLamp', 'lightpost', h(3.6)], ['snowFort', 'snowFort', l(3.8)], ['toyLoco', 'trainLocomotive', l(4)], ['toyWagon', 'trainWagon', l(3.4)], ['snowRock', 'rockFormationLarge', l(5)], ['xmasTreeBig', 'treeDecorated', h(30)], ['snowmanBig', 'snowmanFancy', h(13)], ['presentBig', 'present', l(8)],
  ]),
  ...L('pirate', [['pirateShip', 'ship_light', l(28)], ['pirateTower', 'tower', h(11)], ['cannon', 'cannon', l(2)]]),
  ...L('train', [['loco', 'train-locomotive-a', l(11)], ['diesel', 'train-diesel-a', l(13)], ['carBox', 'train-carriage-box', l(10)], ['carLumber', 'train-carriage-lumber', l(10)], ['carTank', 'train-carriage-tank', l(10)]]),
  ...L('home', [
    ['bench', 'bench', l(1.9)], ['tv', 'televisionVintage', l(0.8)], ['bathtub', 'bathtub', l(1.9)], ['washer', 'washer', h(1)], ['sofa', 'loungeSofa', l(2.3)], ['trashcan', 'trashcan', h(0.8)], ['pottedPlant', 'pottedPlant', h(1)], ['radio', 'radio', l(0.5)], ['teddy', 'bear', h(0.5)],
    ['toilet', 'toilet', h(0.9)], ['fridge', 'kitchenFridge', h(1.9)], ['tableRound', 'tableRound', l(1.7)], ['chair', 'chairCushion', h(1)], ['stool', 'stoolBar', h(0.9)],
  ]),
];
