const { writeFileSync } = require('fs');
const GACHA = require('./EN/bin/Gacha.json');
const GACHAPKG = require('./EN/bin/GachaPkg.json');
const CHARACTER = require('./EN/bin/Character.json');
const DISC = require('./EN/bin/Disc.json');
const ITEM = require('./EN/bin/Item.json');
const LANG_GACHA = require('./EN/language/en_US/Gacha.json');
const LANG_CHARACTER = require('./EN/language/en_US/Character.json');
const LANG_ITEM = require('./EN/language/en_US/Item.json');
const LANG_UITEXT = require('./EN/language/en_US/UIText.json');

const GACHA_TYPE = {
    1: 'limited',
    2: 'standard',
    3: 'limited',
    4: 'standard',
    5: 'departure',
    6: 'standard',
    7: 'standard',
    8: 'exclusive',
    9: 'exclusive',
    10: 'anniversary',
};

const gacha = {};

for (const id in GACHA) {
    if (+id < 10000) continue;

    const historyRateUp5Star = GACHA[id].AHistoryUpTypePKg
        ? getGachaPkg(GACHA[id].AHistoryUpTypePKg).map((item) => ({ ...item, history: true }))
        : [];

    gacha[id] = {
        id: +id,
        type: GACHA[id].StorageId === 1 ? 'character' : 'disc',
        category: GACHA_TYPE[GACHA[id].GachaType],
        name: LANG_GACHA[GACHA[id].Name],
        icon: GACHA[id].Icon.split('/').pop(),
        rateUp5Star: [...getGachaPkg(GACHA[id].ATypeUpPkg), ...historyRateUp5Star],
        rateUp4Star: getGachaPkg(GACHA[id].BTypeUpPkg),
        startTime: GACHA[id].StartTime,
        endTime: GACHA[id].EndTime,
    };
}

const seen5Star = { character: new Set(), disc: new Set() };
const sortedIds = Object.keys(gacha).sort((a, b) => new Date(gacha[a].startTime) - new Date(gacha[b].startTime));

for (const id of sortedIds) {
    const banner = gacha[id];
    const featured5Star = banner.rateUp5Star.filter((item) => !item.history);

    banner.rerun = featured5Star.some((item) => seen5Star[banner.type].has(item.id));
    for (const item of featured5Star) seen5Star[banner.type].add(item.id);
}

writeFileSync('./gacha.json', JSON.stringify(gacha));

function getGachaPkg(pkgId) {
    return Object.keys(GACHAPKG)
        .filter(key => GACHAPKG[key].PkgId === pkgId)
        .map(key => {
            const id = GACHAPKG[key].GoodsId;
            return {
                id,
                name: LANG_CHARACTER[CHARACTER[id]?.Name] || LANG_ITEM[ITEM[id]?.Title],
                element: LANG_UITEXT[`UIText.T_Element_Attr_${CHARACTER[id]?.EET}.1`] || LANG_UITEXT[`UIText.T_Element_Attr_${DISC[id]?.EET}.1`]
            };
        });
}

