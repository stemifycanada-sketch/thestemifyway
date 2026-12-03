import { classify, formula, match, meta } from './builders.ts';

/**
 * Science for Grades 7 to 12. Grades 7 and 8 follow the Ontario Science and
 * Technology curriculum; Grades 9 and 10 follow the science courses; Grades 11
 * and 12 draw on the Biology, Chemistry and Physics courses. A starter set:
 * a few skills per grade, not the whole course.
 */

const TERM = 'What does this term mean?';
const DESCRIBED = 'Which term is being described?';

/* ---------- Grade 7 ---------- */

export const sciBioticAbiotic = classify(meta('sci-biotic-abiotic', 7, 'life', 'Interactions in the environment', 'Biotic or abiotic?', 'Sort the parts of an ecosystem into biotic and abiotic factors.'), 'Is this part of an ecosystem biotic or abiotic?', [
  { name: 'biotic factor', label: 'Biotic', about: 'Biotic factors are the living parts of an ecosystem.', members: ['fungi', 'bacteria', 'moss', 'insects', 'a deer', 'pine trees'] },
  { name: 'abiotic factor', label: 'Abiotic', about: 'Abiotic factors are the non-living parts of an ecosystem.', members: ['sunlight', 'water', 'temperature', 'rocks', 'air', 'wind'] },
]);

export const sciSubstances = classify(meta('sci-substances', 7, 'matter', 'Pure substances and mixtures', 'Pure or mixed?', 'Classify matter as an element, a compound, a solution or a mechanical mixture.'), 'How is this classified?', [
  { name: 'element', about: 'An element is a pure substance made of only one kind of atom.', members: ['gold', 'oxygen', 'copper', 'helium', 'iron'] },
  { name: 'compound', about: 'A compound is a pure substance made of two or more elements joined together.', members: ['water', 'table salt', 'carbon dioxide', 'sugar', 'baking soda'] },
  { name: 'solution', about: 'A solution is a mixture that looks like one substance all the way through.', members: ['salt water', 'air', 'vinegar', 'clear apple juice', 'brass'] },
  { name: 'mechanical mixture', about: 'In a mechanical mixture you can see the different parts.', members: ['trail mix', 'a garden salad', 'granola', 'sand and gravel', 'a pizza'] },
]);

export const sciHeatTransfer = classify(meta('sci-heat-transfer', 7, 'energy', 'Heat in the environment', 'How heat moves', 'Recognise conduction, convection and radiation.'), 'How is the heat moving?', [
  { name: 'example of conduction', plural: 'examples of conduction', label: 'Conduction', about: 'Conduction is heat moving through direct contact.', members: ['a metal spoon heating up in hot soup', 'a hot pan burning your hand', 'an ice cube melting in your palm'] },
  { name: 'example of convection', plural: 'examples of convection', label: 'Convection', about: 'Convection is heat carried by a moving liquid or gas.', members: ['warm air rising from a heater', 'water circulating in a pot as it boils', 'a sea breeze blowing in from the water'] },
  { name: 'example of radiation', plural: 'examples of radiation', label: 'Radiation', about: 'Radiation is heat travelling as waves, with no contact needed.', members: ['the Sun warming your face', 'feeling the heat of a campfire from beside it', 'food staying warm under a heat lamp'] },
]);

/* ---------- Grade 8 ---------- */

export const sciCells = match(meta('sci-cells', 8, 'life', 'Cells', 'Inside a cell', 'Say what each part of a cell does.'), 'What does this part of a cell do?', 'Which part of a cell does this job?', [
  ['nucleus', 'controls the cell and holds its DNA'],
  ['cell membrane', 'controls what enters and leaves the cell'],
  ['cell wall', 'gives a plant cell its stiff shape'],
  ['chloroplast', 'captures sunlight to make food'],
  ['mitochondrion', 'releases energy from food'],
  ['vacuole', 'stores water, food and waste'],
  ['cytoplasm', 'jelly-like fluid that holds the organelles'],
  ['ribosome', 'builds proteins'],
]);

export const sciDensity = formula(
  meta('sci-density', 8, 'matter', 'Fluids', 'Density', 'Use mass = density × volume to find any one of the three.'),
  { name: 'mass', symbol: 'm', unit: 'g' },
  { name: 'density', symbol: 'D', unit: 'g/cm³', range: [2, 9] },
  { name: 'volume', symbol: 'V', unit: 'cm³', range: [2, 12] },
  'A solid block.',
);

export const sciWork = formula(
  meta('sci-work', 8, 'energy', 'Systems in action', 'Work', 'Use work = force × distance to find any one of the three.'),
  { name: 'work', symbol: 'W', unit: 'J' },
  { name: 'force', symbol: 'F', unit: 'N', range: [5, 30] },
  { name: 'distance', symbol: 'd', unit: 'm', range: [2, 12] },
  'A crate is pushed across a floor.',
);

/* ---------- Grade 9 ---------- */

export const sciEcologyTerms = match(meta('sci-ecology-terms', 9, 'life', 'Sustainable ecosystems and climate change', 'Ecosystem words', 'Use the key terms of ecology correctly.'), TERM, DESCRIBED, [
  ['biodiversity', 'the variety of living things in an area'],
  ['carrying capacity', 'the largest population an ecosystem can support over time'],
  ['invasive species', 'a species brought to a new area, where it spreads and harms the ecosystem'],
  ['bioaccumulation', 'the build-up of a toxin in the body of one organism over time'],
  ['photosynthesis', 'the process plants use to make sugar from carbon dioxide, water and light'],
  ['cellular respiration', 'the process cells use to release energy from sugar'],
  ['sustainability', 'using resources in a way that can continue without running out'],
]);

export const sciElementSymbols = match(meta('sci-element-symbols', 9, 'matter', 'The nature of matter', 'Element symbols', 'Match elements to symbols that do not follow their English names.'), 'Which element has this symbol?', 'What is the symbol for this element?', [
  ['Na', 'sodium'],
  ['K', 'potassium'],
  ['Fe', 'iron'],
  ['Au', 'gold'],
  ['Ag', 'silver'],
  ['Pb', 'lead'],
  ['Cu', 'copper'],
  ['Hg', 'mercury'],
  ['Sn', 'tin'],
  ['W', 'tungsten'],
]);

export const sciOhmsLaw = formula(
  meta('sci-ohms-law', 9, 'energy', 'Principles and applications of electricity', "Ohm's law", 'Use voltage = current × resistance to find any one of the three.'),
  { name: 'voltage', symbol: 'V', unit: 'V' },
  { name: 'current', symbol: 'I', unit: 'A', range: [1, 6] },
  { name: 'resistance', symbol: 'R', unit: 'Ω', range: [2, 20] },
  'A resistor in a circuit.',
);

/* ---------- Grade 10 ---------- */

export const sciMitosis = match(meta('sci-mitosis', 10, 'life', 'Tissues, organs and systems of living things', 'The cell cycle', 'Say what happens in each stage of the cell cycle.'), 'What happens in this stage of the cell cycle?', 'Which stage of the cell cycle is this?', [
  ['interphase', 'the cell grows and copies its DNA'],
  ['prophase', 'chromosomes condense and become visible'],
  ['metaphase', 'chromosomes line up along the middle of the cell'],
  ['anaphase', 'sister chromatids are pulled to opposite ends of the cell'],
  ['telophase', 'a new nucleus forms around each set of chromosomes'],
  ['cytokinesis', 'the cytoplasm divides, making two cells'],
]);

export const sciReactionTypes = classify(meta('sci-reaction-types', 10, 'matter', 'Chemical reactions', 'Reaction types', 'Classify a chemical equation by its type of reaction.'), 'Which type of reaction is this?', [
  { name: 'synthesis reaction', label: 'Synthesis', about: 'In a synthesis reaction two or more reactants join to make one product.', members: ['N₂ + 3H₂ → 2NH₃', '2Na + Cl₂ → 2NaCl', 'CaO + H₂O → Ca(OH)₂'] },
  { name: 'decomposition reaction', label: 'Decomposition', about: 'In a decomposition reaction one reactant breaks apart into simpler products.', members: ['2H₂O → 2H₂ + O₂', 'CaCO₃ → CaO + CO₂', '2H₂O₂ → 2H₂O + O₂'] },
  { name: 'single displacement reaction', label: 'Single displacement', about: 'In a single displacement reaction one element takes the place of another in a compound.', members: ['Zn + 2HCl → ZnCl₂ + H₂', 'Fe + CuSO₄ → FeSO₄ + Cu', 'Mg + 2HCl → MgCl₂ + H₂'] },
  { name: 'double displacement reaction', label: 'Double displacement', about: 'In a double displacement reaction two compounds swap partners.', members: ['AgNO₃ + NaCl → AgCl + NaNO₃', 'HCl + NaOH → NaCl + H₂O', 'BaCl₂ + Na₂SO₄ → BaSO₄ + 2NaCl'] },
  { name: 'combustion reaction', label: 'Combustion', about: 'When a hydrocarbon burns, it reacts with oxygen to make carbon dioxide and water.', members: ['CH₄ + 2O₂ → CO₂ + 2H₂O', 'C₃H₈ + 5O₂ → 3CO₂ + 4H₂O', '2C₂H₆ + 7O₂ → 4CO₂ + 6H₂O'] },
]);

export const sciOptics = match(meta('sci-optics', 10, 'energy', 'Light and geometric optics', 'Optics words', 'Use the key terms of reflection and refraction correctly.'), TERM, DESCRIBED, [
  ['reflection', 'light bouncing off a surface'],
  ['refraction', 'light bending as it passes from one material into another'],
  ['normal', 'a line drawn at 90° to a surface at the point where a ray meets it'],
  ['angle of incidence', 'the angle between the incoming ray and the normal'],
  ['focal point', 'the point where parallel rays meet after reflecting or refracting'],
  ['virtual image', 'an image that cannot be projected onto a screen'],
  ['concave mirror', 'a mirror that curves inward and can bring light to a focus'],
  ['convex lens', 'a lens that is thicker in the middle and brings light rays together'],
]);

/* ---------- Grade 11 ---------- */

export const sciGeneticsTerms = match(meta('sci-genetics-terms', 11, 'life', 'Biology: genetic processes', 'Genetics words', 'Use the key terms of genetics correctly.'), TERM, DESCRIBED, [
  ['genotype', 'the combination of alleles an organism has for a trait'],
  ['phenotype', 'the trait an organism actually shows'],
  ['allele', 'one of the different versions of a gene'],
  ['homozygous', 'having two identical alleles for a trait'],
  ['heterozygous', 'having two different alleles for a trait'],
  ['dominant allele', 'an allele whose trait shows even when only one copy is present'],
  ['recessive allele', 'an allele whose trait shows only when two copies are present'],
  ['meiosis', 'cell division that makes gametes with half the usual number of chromosomes'],
]);

export const sciMoles = formula(
  meta('sci-moles', 11, 'matter', 'Chemistry: quantities in chemical reactions', 'Moles and mass', 'Use mass = amount × molar mass to find any one of the three.'),
  { name: 'mass', symbol: 'm', unit: 'g' },
  { name: 'amount', symbol: 'n', unit: 'mol', range: [2, 9] },
  { name: 'molar mass', symbol: 'M', unit: 'g/mol', range: [10, 60] },
  'A sample of a pure compound.',
);

export const sciNewton = formula(
  meta('sci-newton', 11, 'energy', 'Physics: forces', "Newton's second law", 'Use net force = mass × acceleration to find any one of the three.'),
  { name: 'net force', symbol: 'F', unit: 'N' },
  { name: 'mass', symbol: 'm', unit: 'kg', range: [2, 20] },
  { name: 'acceleration', symbol: 'a', unit: 'm/s²', range: [2, 9] },
  'A cart on a level track.',
);

export const sciWaves = formula(
  meta('sci-waves', 11, 'energy', 'Physics: waves and sound', 'Wave speed', 'Use wave speed = frequency × wavelength to find any one of the three.'),
  { name: 'speed', symbol: 'v', unit: 'm/s' },
  { name: 'frequency', symbol: 'f', unit: 'Hz', range: [2, 25] },
  { name: 'wavelength', symbol: 'λ', unit: 'm', range: [2, 12] },
  'A wave travels along a rope.',
);

/* ---------- Grade 12 ---------- */

export const sciHormones = match(meta('sci-hormones', 12, 'life', 'Biology: homeostasis', 'Hormones at work', 'Match each hormone to its main job.'), 'What is the main job of this hormone?', 'Which hormone does this?', [
  ['insulin', 'lowers blood glucose by helping cells take it in'],
  ['glucagon', 'raises blood glucose by releasing it from the liver'],
  ['antidiuretic hormone (ADH)', 'makes the kidneys reabsorb more water'],
  ['aldosterone', 'makes the kidneys reabsorb more sodium'],
  ['thyroxine', "sets the body's metabolic rate"],
  ['epinephrine', 'triggers the fast fight-or-flight response'],
  ['cortisol', 'helps the body cope with long-term stress'],
]);

export const sciOrganicFamilies = classify(meta('sci-organic-families', 12, 'matter', 'Chemistry: organic chemistry', 'Organic families', 'Classify an organic compound from its name.'), 'Which family does this compound belong to?', [
  { name: 'alkane', about: 'Alkanes have only single bonds between carbon atoms. Their names end in -ane.', members: ['butane', 'hexane', 'propane'] },
  { name: 'alkene', about: 'Alkenes have a carbon-carbon double bond. Their names end in -ene.', members: ['ethene', 'propene', 'but-2-ene'] },
  { name: 'alkyne', about: 'Alkynes have a carbon-carbon triple bond. Their names end in -yne.', members: ['ethyne', 'propyne', 'but-1-yne'] },
  { name: 'alcohol', about: 'Alcohols contain a hydroxyl group, –OH. Their names end in -ol.', members: ['ethanol', 'methanol', 'propan-2-ol'] },
  { name: 'aldehyde', about: 'Aldehydes have a carbonyl group at the end of the chain. Their names end in -al.', members: ['ethanal', 'propanal', 'methanal'] },
  { name: 'ketone', about: 'Ketones have a carbonyl group in the middle of the chain. Their names end in -one.', members: ['propanone', 'butanone', 'pentan-2-one'] },
  { name: 'carboxylic acid', about: 'Carboxylic acids contain a carboxyl group, –COOH. Their names end in -oic acid.', members: ['ethanoic acid', 'methanoic acid', 'butanoic acid'] },
]);

export const sciMomentum = formula(
  meta('sci-momentum', 12, 'energy', 'Physics: energy and momentum', 'Momentum', 'Use momentum = mass × velocity to find any one of the three.'),
  { name: 'momentum', symbol: 'p', unit: 'kg·m/s' },
  { name: 'mass', symbol: 'm', unit: 'kg', range: [2, 20] },
  { name: 'velocity', symbol: 'v', unit: 'm/s', range: [2, 15] },
  'A cart rolls in a straight line.',
);

export const SCIENCE_SECONDARY = [sciBioticAbiotic, sciSubstances, sciHeatTransfer, sciCells, sciDensity, sciWork, sciEcologyTerms, sciElementSymbols, sciOhmsLaw, sciMitosis, sciReactionTypes, sciOptics, sciGeneticsTerms, sciMoles, sciNewton, sciWaves, sciHormones, sciOrganicFamilies, sciMomentum];
