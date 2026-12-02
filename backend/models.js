const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

// Match names rather than database IDs: the project dump and older databases
// use different IDs for the same places. The cafe shares the Kalachnaya asset.
const definitions = [
  ['kolomenskaya-pastila', 'Музей «Коломенская пастила»', ['Музей «Коломенская пастила»']],
  ['pastila-factory', 'Музейная фабрика пастилы', ['Музейная фабрика «Коломенская пастила»', 'Музейная фабрика пастилы']],
  ['marinkina-tower', 'Маринкина башня и стена кремля', ['Коломенский кремль', 'Стены Коломенского кремля', 'Маринкина (Коломенская) башня', 'Маринкина башня']],
  ['kalachnaya', 'Музей «Калачная»', ['Музей «Калачная»', 'Кофейня при музее «Калачная»']],
  ['kuznechnaya-sloboda', 'Музей «Кузнечная слобода»', ['Музей «Кузнечная слобода»']],
  ['staro-golutvin', 'Старо-Голутвин монастырь', ['Старо-Голутвин монастырь', 'Богоявленский Старо-Голутвин монастырь']],
  ['toy-museum', 'Музей любимой игрушки', ['Музей любимой игрушки']],
  ['flood-scale', 'Шкала уровней паводковых вод', ['Шкала уровней паводковых вод']],
  ['dom-samovara', 'Музей «Дом самовара»', ['Музей «Дом самовара»']],
  ['artkommunalka', 'Музей-резиденция «Арткоммуналка»', ['Музей-резиденция «Арткоммуналка»']],
  ['organic-culture', 'Музей органической культуры', ['Музей органической культуры']],
  ['kolomensky-patefon', 'Музей «Коломенский патефон»', ['Музей «Коломенский патефон»']],
  ['lazhechnikov-estate', 'Усадьба купцов Лажечниковых', ['Усадьба купцов Лажечниковых']],
  ['dushistye-radosti', 'Музей мыла «Душистыя радости»', ['Музей мыла «Душистыя радости»', 'Музей «Душистыя радости»']],
  ['rulki-vverh', 'Бистро «Рульки вверх»', ['Бистро «Рульки вверх»', 'Ресторан-пивное бистро «Рульки вверх»']],
  ['kolomna-hotel', 'Гостиница «Коломна»', ['Гостиница «Коломна»']]
];

function normalizeName(name) {
  return String(name || '').normalize('NFKC').toLocaleLowerCase('ru').replace(/ё/g, 'е')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

const root = path.join(__dirname, '../artifacts/3d');
const modelSeasons = ['regular', 'winter'];

function modelVariant(slug, season) {
  const file = path.join(root, season, `${slug}.glb`);
  const model = fs.readFileSync(file);
  const version = createHash('sha256').update(model).digest('hex').slice(0, 12);
  const prefix = season === 'regular' ? '' : `${season}/`;
  return {
    file,
    bytes: model.length,
    src: `/media/models/${prefix}${slug}.glb?v=${version}`,
    poster: `/media/model-posters/${prefix}${slug}.webp?v=${version}`
  };
}

const assets = definitions.map(([slug, label, names]) => {
  const variants = Object.fromEntries(modelSeasons.map(season => [season, modelVariant(slug, season)]));
  return { slug, label, names, variants };
});
const bySlug = new Map(assets.map(asset => [asset.slug, asset]));
const byName = new Map(assets.flatMap(asset => asset.names.map(name => [normalizeName(name), asset])));

function withModel(place) {
  const asset = byName.get(normalizeName(place.name));
  const regular = asset?.variants.regular;
  const winter = asset?.variants.winter;
  return {
    ...place,
    model_3d: regular?.src || null,
    model_poster: regular?.poster || null,
    model_label: asset?.label || null,
    model_bytes: regular?.bytes || null,
    model_winter: winter ? { src: winter.src, poster: winter.poster, bytes: winter.bytes } : null
  };
}

module.exports = { assets, bySlug, withModel };
