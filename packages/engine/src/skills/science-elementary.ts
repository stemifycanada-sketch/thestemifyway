import { classify, match, meta } from './builders.ts';

/**
 * Science for Grades 1 to 6. Topics follow the Ontario Science and Technology
 * curriculum (2022). A starter set: a few skills per grade, not the whole course.
 */

/* ---------- Grade 1 ---------- */

export const sciLiving = classify(meta('sci-living', 1, 'life', 'Needs and characteristics of living things', 'Alive or not?', 'Tell living things from non-living things.'), 'Is this living or non-living?', [
  { name: 'living thing', label: 'Living', about: 'Living things grow, need food and water, and can make more of their own kind.', members: ['a dog', 'an oak tree', 'a mushroom', 'a bee', 'grass', 'a goldfish', 'a baby', 'a sunflower'] },
  { name: 'non-living thing', label: 'Non-living', about: 'Non-living things do not grow, eat or breathe.', members: ['a rock', 'a spoon', 'a toy car', 'a pencil', 'a cloud', 'a bicycle', 'a snowman', 'a chair'] },
]);

export const sciMaterials = match(meta('sci-materials', 1, 'matter', 'Everyday materials, objects and structures', 'What is it made of?', 'Describe everyday materials by their properties.'), 'Which words describe this material?', 'Which material is this?', [
  ['glass', 'see-through, hard and easy to break'],
  ['rubber', 'stretchy, bouncy and waterproof'],
  ['metal', 'hard, shiny and strong'],
  ['wool', 'soft, fuzzy and warm'],
  ['paper', 'thin, light and easy to tear'],
  ['wood', 'comes from trees and floats on water'],
]);

export const sciSeasons = classify(meta('sci-seasons', 1, 'earth', 'Daily and seasonal changes', 'Four seasons', 'Match signs in nature to the season they belong to.'), 'Which season does this belong to?', [
  { name: 'sign of winter', plural: 'signs of winter', label: 'Winter', about: 'Winter is the coldest season, with the shortest days.', members: ['snow on the ground', 'ponds frozen over', 'the shortest days of the year', 'wearing mittens and a toque'] },
  { name: 'sign of spring', plural: 'signs of spring', label: 'Spring', about: 'In spring the days get longer and warmer, and plants start to grow.', members: ['buds opening on the trees', 'the snow melting away', 'birds building nests', 'tulips coming up'] },
  { name: 'sign of summer', plural: 'signs of summer', label: 'Summer', about: 'Summer is the warmest season, with the longest days.', members: ['the longest days of the year', 'swimming at the lake', 'the hottest weather of the year', 'tomatoes ripening in the garden'] },
  { name: 'sign of fall', plural: 'signs of fall', label: 'Fall', about: 'In fall the days get shorter and cooler, and many trees lose their leaves.', members: ['leaves turning red and orange', 'raking leaves into piles', 'pumpkins ready to pick', 'geese flying south'] },
]);

/* ---------- Grade 2 ---------- */

export const sciAnimalGroups = classify(meta('sci-animal-groups', 2, 'life', 'Growth and changes in animals', 'Animal groups', 'Sort animals into mammals, birds, fish, reptiles, amphibians and insects.'), 'Which animal group does this belong to?', [
  { name: 'mammal', about: 'Mammals have hair or fur and feed their babies milk.', members: ['a dog', 'a whale', 'a bat', 'a mouse', 'a horse', 'a beaver'] },
  { name: 'bird', about: 'Birds have feathers and wings, and lay eggs with hard shells.', members: ['a robin', 'an owl', 'a penguin', 'a duck', 'an eagle'] },
  { name: 'fish', plural: 'fish', about: 'Fish live in water, breathe with gills and have fins.', members: ['a salmon', 'a shark', 'a goldfish', 'a trout'] },
  { name: 'reptile', about: 'Reptiles have dry, scaly skin, and most lay their eggs on land.', members: ['a snake', 'a turtle', 'a lizard', 'a crocodile'] },
  { name: 'amphibian', about: 'Amphibians start life in water and can live on land as adults.', members: ['a frog', 'a toad', 'a salamander', 'a newt'] },
  { name: 'insect', about: 'Insects have six legs and three body parts.', members: ['an ant', 'a butterfly', 'a bee', 'a grasshopper', 'a ladybug'] },
]);

export const sciSolidsLiquids = classify(meta('sci-solids-liquids', 2, 'matter', 'Properties of liquids and solids', 'Solid or liquid?', 'Tell solids from liquids by how they behave.'), 'Is this a solid or a liquid?', [
  { name: 'solid', about: 'A solid keeps its own shape.', members: ['an ice cube', 'a rock', 'a wooden block', 'a coin', 'a spoon', 'a brick', 'a sugar cube'] },
  { name: 'liquid', about: 'A liquid flows and takes the shape of its container.', members: ['milk', 'water', 'orange juice', 'honey', 'cooking oil', 'maple syrup', 'vinegar'] },
]);

export const sciSimpleMachines = classify(meta('sci-simple-machines', 2, 'energy', 'Simple machines and movement', 'Simple machines', 'Name the simple machine in an everyday object.'), 'Which simple machine is this?', [
  { name: 'lever', about: 'A lever is a bar that turns on a fixed point to lift or move things.', members: ['a seesaw', 'a crowbar', 'a bottle opener'] },
  { name: 'inclined plane', about: 'An inclined plane is a slanted surface that makes it easier to move things up or down.', members: ['a wheelchair ramp', 'a playground slide', 'a loading ramp'] },
  { name: 'wedge', about: 'A wedge is thick at one end and thin at the other, and pushes things apart.', members: ['an axe blade', 'a doorstop', 'a knife blade'] },
  { name: 'screw', about: 'A screw is an inclined plane wrapped around a rod.', members: ['a jar lid', 'the base of a light bulb', 'a bolt'] },
  { name: 'wheel and axle', plural: 'wheels and axles', about: 'A wheel and axle is a wheel joined to a rod so that they turn together.', members: ['a doorknob', 'a steering wheel', 'the wheels on a wagon'] },
  { name: 'pulley', about: 'A pulley is a wheel with a rope around it, used to lift things.', members: ['the rope on a flagpole', 'the cord on a window blind', 'the hoist on a crane'] },
]);

/* ---------- Grade 3 ---------- */

export const sciPlantParts = match(meta('sci-plant-parts', 3, 'life', 'Growth and changes in plants', 'Parts of a plant', 'Say what each part of a plant does.'), 'What does this part of a plant do?', 'Which part of a plant does this job?', [
  ['roots', 'take in water and hold the plant in the soil'],
  ['stem', 'carries water up the plant and holds it upright'],
  ['leaves', 'make food for the plant using sunlight'],
  ['flower', 'attracts pollinators and makes seeds'],
  ['seed', 'can grow into a new plant'],
  ['fruit', 'protects the seeds and helps them spread'],
]);

export const sciForces = classify(meta('sci-forces', 3, 'energy', 'Forces and motion', 'Which force?', 'Recognise gravity, magnetic force, friction and muscular force.'), 'Which force is at work?', [
  { name: 'example of gravity', plural: 'examples of gravity', label: 'Gravity', about: 'Gravity pulls everything toward the centre of the Earth.', members: ['an apple falling from a tree', 'a ball rolling downhill', 'rain falling to the ground', 'a dropped pencil hitting the floor'] },
  { name: 'example of magnetic force', plural: 'examples of magnetic force', label: 'Magnetic force', about: 'Magnetic force pulls on some metals, such as iron, without touching them.', members: ['a magnet sticking to a fridge', 'a compass needle pointing north', 'paper clips jumping to a magnet'] },
  { name: 'example of friction', plural: 'examples of friction', label: 'Friction', about: 'Friction slows things down when two surfaces rub together.', members: ['bike brakes slowing a wheel', 'a sled stopping on bare pavement', 'shoes gripping the gym floor'] },
  { name: 'example of muscular force', plural: 'examples of muscular force', label: 'Muscular force', about: 'Muscular force is a push or a pull made by muscles.', members: ['kicking a soccer ball', 'pulling a wagon', 'lifting a backpack'] },
]);

export const sciSoils = match(meta('sci-soils', 3, 'earth', 'Soils in the environment', 'What is in soil?', 'Describe the parts that make up soil.'), 'Which words describe this?', 'What is being described?', [
  ['sand', 'large, gritty grains that let water drain through quickly'],
  ['clay', 'tiny grains that feel sticky when wet and hold water'],
  ['silt', 'fine, smooth grains, smaller than sand and larger than clay'],
  ['humus', 'dark material made from rotted plants and animals'],
  ['loam', 'a mix of sand, silt and clay that is good for growing plants'],
  ['bedrock', 'solid rock found under the layers of soil'],
]);

/* ---------- Grade 4 ---------- */

export const sciFoodChains = classify(meta('sci-food-chains', 4, 'life', 'Habitats and communities', 'Who eats what?', 'Name the role a living thing plays in a food chain.'), 'What role does this play in a food chain?', [
  { name: 'producer', about: 'Producers make their own food using sunlight.', members: ['grass', 'an oak tree', 'algae', 'a dandelion', 'wheat'] },
  { name: 'herbivore', about: 'Herbivores eat only plants.', members: ['a rabbit', 'a deer', 'a cow', 'a moose', 'a caterpillar'] },
  { name: 'carnivore', about: 'Carnivores eat only other animals.', members: ['a wolf', 'a hawk', 'a lynx', 'an owl', 'a spider'] },
  { name: 'omnivore', about: 'Omnivores eat both plants and animals.', members: ['a black bear', 'a raccoon', 'a human', 'a skunk', 'a crow'] },
  { name: 'decomposer', about: 'Decomposers break down dead plants and animals and return nutrients to the soil.', members: ['a mushroom', 'bacteria', 'mould', 'bracket fungus'] },
]);

export const sciLightMaterials = classify(meta('sci-light-materials', 4, 'energy', 'Light and sound', 'Light gets through?', 'Sort materials into transparent, translucent and opaque.'), 'How much light passes through this?', [
  { name: 'transparent material', label: 'Transparent', about: 'Transparent materials let almost all light through, so you can see clearly through them.', members: ['clear glass', 'clean water', 'air', 'clear plastic wrap'] },
  { name: 'translucent material', label: 'Translucent', about: 'Translucent materials let some light through, but you cannot see clearly through them.', members: ['wax paper', 'frosted glass', 'tissue paper', 'a thin white curtain'] },
  { name: 'opaque material', label: 'Opaque', about: 'Opaque materials let no light through.', members: ['a wooden door', 'a brick wall', 'aluminum foil', 'thick cardboard'] },
]);

export const sciRocks = classify(meta('sci-rocks', 4, 'earth', 'Rocks, minerals and geological processes', 'Three kinds of rock', 'Sort rocks into igneous, sedimentary and metamorphic.'), 'Which type of rock is this?', [
  { name: 'igneous rock', label: 'Igneous', about: 'Igneous rocks form when melted rock cools and hardens.', members: ['granite', 'basalt', 'obsidian', 'pumice'] },
  { name: 'sedimentary rock', label: 'Sedimentary', about: 'Sedimentary rocks form when layers of sand, mud or shells are pressed together.', members: ['sandstone', 'limestone', 'shale', 'conglomerate'] },
  { name: 'metamorphic rock', label: 'Metamorphic', about: 'Metamorphic rocks are rocks that have been changed by heat and pressure.', members: ['marble', 'slate', 'gneiss', 'quartzite'] },
]);

/* ---------- Grade 5 ---------- */

export const sciBodySystems = classify(meta('sci-body-systems', 5, 'life', 'Human health and body systems', 'Body systems', 'Match organs to the body system they belong to.'), 'Which body system is this part of?', [
  { name: 'part of the digestive system', plural: 'parts of the digestive system', label: 'Digestive system', about: 'The digestive system breaks food down so the body can use it.', members: ['the stomach', 'the small intestine', 'the esophagus', 'the large intestine'] },
  { name: 'part of the respiratory system', plural: 'parts of the respiratory system', label: 'Respiratory system', about: 'The respiratory system brings oxygen into the body and removes carbon dioxide.', members: ['the lungs', 'the trachea', 'the diaphragm', 'the bronchi'] },
  { name: 'part of the circulatory system', plural: 'parts of the circulatory system', label: 'Circulatory system', about: 'The circulatory system moves blood around the body.', members: ['the heart', 'the arteries', 'the veins', 'the capillaries'] },
  { name: 'part of the nervous system', plural: 'parts of the nervous system', label: 'Nervous system', about: 'The nervous system carries messages between the brain and the rest of the body.', members: ['the brain', 'the spinal cord', 'the nerves'] },
  { name: 'part of the skeletal system', plural: 'parts of the skeletal system', label: 'Skeletal system', about: 'The skeletal system supports the body and protects its organs.', members: ['the skull', 'the ribs', 'the thigh bone'] },
]);

export const sciChanges = classify(meta('sci-changes', 5, 'matter', 'Properties of and changes in matter', 'Physical or chemical?', 'Tell a physical change from a chemical change.'), 'Is this a physical change or a chemical change?', [
  { name: 'physical change', label: 'Physical change', about: 'In a physical change the substance stays the same substance. Only its form changes.', members: ['ice melting', 'cutting paper', 'sugar dissolving in water', 'crushing a can', 'water freezing', 'chopping wood'] },
  { name: 'chemical change', label: 'Chemical change', about: 'In a chemical change a new substance forms.', members: ['wood burning', 'iron rusting', 'a cake baking', 'milk going sour', 'fireworks exploding', 'an egg frying'] },
]);

export const sciEnergySources = classify(meta('sci-energy-sources', 5, 'earth', 'Conservation of energy and resources', 'Will it run out?', 'Sort energy sources into renewable and non-renewable.'), 'Is this energy source renewable or non-renewable?', [
  { name: 'renewable energy source', label: 'Renewable', about: 'Renewable sources are replaced naturally, so they will not run out.', members: ['sunlight', 'wind', 'moving water', 'heat from inside the Earth', 'ocean tides', 'wood from managed forests'] },
  { name: 'non-renewable energy source', label: 'Non-renewable', about: 'Non-renewable sources take millions of years to form, so they can run out.', members: ['coal', 'oil', 'natural gas', 'uranium', 'gasoline', 'diesel'] },
]);

/* ---------- Grade 6 ---------- */

export const sciBackbones = classify(meta('sci-backbones', 6, 'life', 'Biodiversity', 'Backbone or not?', 'Classify animals as vertebrates or invertebrates.'), 'Is this animal a vertebrate or an invertebrate?', [
  { name: 'vertebrate', about: 'Vertebrates have a backbone.', members: ['a salmon', 'an eagle', 'a frog', 'a snake', 'a bat', 'a human', 'a turtle'] },
  { name: 'invertebrate', about: 'Invertebrates have no backbone.', members: ['a spider', 'an earthworm', 'a jellyfish', 'a snail', 'a butterfly', 'a crab', 'an octopus'] },
]);

export const sciConductors = classify(meta('sci-conductors', 6, 'energy', 'Electrical phenomena, energy and devices', 'Will it conduct?', 'Sort materials into electrical conductors and insulators.'), 'Does electricity flow through this easily?', [
  { name: 'conductor', about: 'Conductors let electric current flow through them easily. Metals are good conductors.', members: ['copper wire', 'aluminum foil', 'an iron nail', 'a steel spoon', 'a silver ring', 'a brass key'] },
  { name: 'insulator', about: 'Insulators do not let electric current flow through them easily.', members: ['a rubber band', 'a plastic ruler', 'a glass jar', 'a dry wooden stick', 'a wool sock', 'a cotton shirt'] },
]);

export const sciPlanets = match(meta('sci-planets', 6, 'earth', 'Space', 'Know your planets', 'Match each planet to a fact about it.'), 'Which fact fits this planet?', 'Which planet is this?', [
  ['Mercury', 'the closest planet to the Sun'],
  ['Venus', 'the hottest planet, wrapped in thick clouds'],
  ['Earth', 'the only planet known to have life'],
  ['Mars', 'the red planet, home to the tallest volcano in the solar system'],
  ['Jupiter', 'the largest planet'],
  ['Saturn', 'known for its wide, bright rings'],
  ['Uranus', 'spins tilted on its side'],
  ['Neptune', 'the farthest planet from the Sun'],
]);

export const SCIENCE_ELEMENTARY = [sciLiving, sciMaterials, sciSeasons, sciAnimalGroups, sciSolidsLiquids, sciSimpleMachines, sciPlantParts, sciForces, sciSoils, sciFoodChains, sciLightMaterials, sciRocks, sciBodySystems, sciChanges, sciEnergySources, sciBackbones, sciConductors, sciPlanets];
