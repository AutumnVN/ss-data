const { writeFileSync } = require('fs');
const { buildComboData } = require('./comboSource');
const CHARACTER = require('./character.json');

const combo = buildComboData(new Set(Object.keys(CHARACTER)));

writeFileSync('./combo.json', JSON.stringify(combo));
