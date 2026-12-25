// Everything you'd normally want to edit lives in this file.
export const BRAND = {
  email: 'apshabdsupport@gmail.com',
  instagram: 'ap.shabd',
  launched: false,          // flip to true when the drop opens
  sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
};

// price: null shows "WITH THE DROP". Put a number in (e.g. 1499) and the site shows ₹1,499.
// link: a checkout URL. When a tee has both and launched is true, “Buy that shit” goes straight there.
// The last value, true, marks a tee with nothing printed on the back: the shop wall and trailer then keep its front in view. Use 'top' instead when the close-up photo should start at the collar.
const t = (slug, no, name, script, lang, desc, ways, plain = false) => ({
  slug, sku: `AP-SLR-${no}`, name, script, lang, desc, ways, plain,
  word: name.replace(/ (Red|Bone|Cream|White|Black)$/, ''),     // the big word on the home page leaves out the colour
  price: null, link: null,
});

// The first tee opens the home page and closes the trailer. Keep the plain list in index.html in this order.
export const PRODUCTS = [
  t('youre-hot', '003', 'You’re Hot', null, null, 'A pixel chilli gives the compliment. The back takes it back.', ['White']),
  t('martini', '002', 'Martini', 'मार्टिनी', 'hi', 'A mosaic ace of spades on the front. Hot-pink मार्टिनी across the black back.', ['Black']),
  t('happiness-cream', '014', 'Happiness Cream', null, null, 'A blister pack of faces, happy to sad, one pill gone. The back: happiness is the prisoner, drugs is the prison.', ['Cream']),
  t('equality', '013', 'Equality', null, null, 'A woman mid-deadlift. The back: be glad we want equality and not revenge.', ['Cream']),
  t('medusa', '016', 'Medusa', null, null, 'Medusa in marble, glitching. Petrify the patriarchy. Plain back.', ['Black'], true),
  t('wine-glass', '010', 'Wine Glass', null, null, 'A glass of red, balanced on a foot. Some of it spilled. Plain back.', ['White'], true),
  t('making-men-hard-black', '017', 'Making Men Hard Black', null, null, '“Making men hard since 1954”, in pink over a vintage pin-up. Plain back.', ['Black'], 'top'),
  t('happiness-white', '015', 'Happiness White', null, null, 'A blister pack of faces, happy to sad, one pill gone. The back: happiness is the prisoner, drugs is the prison.', ['White']),
  t('cardio', '011', 'Cardio', null, null, 'Rounds, pace, time: a different kind of workout. The back asks the question.', ['Black']),
  t('making-men-hard-white', '018', 'Making Men Hard White', null, null, '“Making men hard since 1954”, in pink over a vintage pin-up. Plain back.', ['White'], 'top'),
  t('politics-red', '007', 'Politics Red', null, null, 'A portrait in pearls and a health warning: politics kills you before smoking. Red lettering, plain back.', ['Black'], true),
  t('aaicha-ashirwad', '008', 'Aaicha Ashirwad', 'आईचा आशीर्वाद', 'hi', 'आईचा आशीर्वाद, “mother’s blessing”, arched over a man in a fur hat. Plain back.', ['White'], true),
  t('tequila', '001', 'Tequila', 'टकीला', 'hi', 'A cocktail-glass ace of spades on cream. टकीला across the back.', ['Cream']),
  t('politics-bone', '012', 'Politics Bone', null, null, 'A portrait in pearls and a health warning: politics kills you before smoking. Bone lettering, plain back.', ['Black'], true),
  t('biryani', '006', 'Biryani', null, null, 'Biryani, lassi, sex. The whole menu, in maroon on cream. Plain back.', ['Cream'], true),
  t('slim-shady', '009', 'Slim Shady', 'स्लिम', 'hi', 'A red monkey cap, a hard stare and स्लिम SHADY underneath. Plain back.', ['Black'], true),
];

export const bySlug = (s) => PRODUCTS.find((p) => p.slug === s);
export const money = (p) => (p.price == null ? 'WITH THE DROP' : `₹${Number(p.price).toLocaleString('en-IN')}`);
export const SCRIPT = { hi: 'Devanagari' };

const NIGHT = '#000F08', CREAM = '#F3E6D0', RED = '#FB3640';
// Playground cards, cut from the tee pictures: tee, side, caption, backdrop, then the crop.
// x and y are the middle of the crop and w is its width, all as a share of the tee picture.
export const PRINTS = [
  ['youre-hot', 'front', 'Front', RED, 0.5, 0.5, 1.12], ['biryani', 'front', 'Menu', CREAM, 0.5, 0.38, 0.46], ['making-men-hard-black', 'front', 'Front', CREAM, 0.5, 0.5, 1.12],
  ['tequila', 'back', 'टकीला', CREAM, 0.5, 0.31, 0.66], ['aaicha-ashirwad', 'front', 'Lettering', CREAM, 0.514, 0.46, 0.44], ['making-men-hard-white', 'front', 'Front', NIGHT, 0.5, 0.5, 1.12],
  ['politics-red', 'front', 'Words', NIGHT, 0.6, 0.636, 0.38], ['cardio', 'back', 'Cardio?', NIGHT, 0.5, 0.29, 0.58], ['medusa', 'front', 'Statue', NIGHT, 0.5, 0.36, 0.42],
  ['happiness-white', 'front', 'Front', RED, 0.5, 0.5, 1.12], ['martini', 'back', 'मार्टिनी', NIGHT, 0.49, 0.3, 0.64], ['politics-bone', 'front', 'Portrait', NIGHT, 0.35, 0.43, 0.38],
  ['equality', 'front', 'Front', RED, 0.5, 0.5, 1.12], ['happiness-cream', 'front', 'Pills', CREAM, 0.5, 0.5, 0.44], ['aaicha-ashirwad', 'front', 'Front', RED, 0.5, 0.5, 1.12],
  ['equality', 'back', 'Words', CREAM, 0.5, 0.38, 0.5], ['slim-shady', 'front', 'Cap', NIGHT, 0.5, 0.36, 0.4], ['youre-hot', 'back', 'Not you', CREAM, 0.5, 0.23, 0.52],
  ['cardio', 'front', 'Front', RED, 0.5, 0.5, 1.12], ['martini', 'front', 'Olives', NIGHT, 0.52, 0.42, 0.4], ['slim-shady', 'front', 'Front', CREAM, 0.5, 0.5, 1.12],
  ['wine-glass', 'front', 'Glass', CREAM, 0.45, 0.36, 0.28], ['medusa', 'front', 'Front', CREAM, 0.5, 0.5, 1.12], ['happiness-white', 'back', 'Words', CREAM, 0.5, 0.32, 0.5],
].map(([slug, side, label, bg, x, y, w]) => ({ slug, side, label, bg, x, y, w, title: `${bySlug(slug).name} / ${label}` }));
