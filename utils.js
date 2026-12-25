const CHARACTER = require('./EN/bin/Character.json');
const HITDAMAGE = require('./EN/bin/HitDamage.json');
const EFFECT = require('./EN/bin/Effect.json');
const EFFECTVALUE = require('./EN/bin/EffectValue.json');
const BUFF = require('./EN/bin/Buff.json');
const BUFFVALUE = require('./EN/bin/BuffValue.json');
const ONCEADDITTIONALATTRIBUTEVALUE = require('./EN/bin/OnceAdditionalAttributeValue.json');
const POTENTIAL = require('./EN/bin/Potential.json');
const SCRIPTPARAMETERVALUE = require('./EN/bin/ScriptParameterValue.json');
const SHIELDVALUE = require('./EN/bin/ShieldValue.json');
const SKILL = require('./EN/bin/Skill.json');
const SCOREBOSSABILITY = require('./EN/bin/ScoreBossAbility.json');
const SCOREBOSSGETCONTROL = require('./EN/bin/ScoreBossGetControl.json');
const TRAVELERDUELCHALLENGEAFFIX = require('./EN/bin/TravelerDuelChallengeAffix.json');
const ITEM = require('./EN/bin/Item.json');
const { getHiddenHitDamageIds, getHitDamageNote: getHotfixHitDamageNote, getHitDamageSummonInfo, getHitDamageAreaEffectDetail, getHitDamageAreaEffectEntry, getHitDamageBullet, getHitDamageTags, getBuffDetail, potentialLabel } = require('./hotfix');
const { getComboHitSources } = require('./comboSource');
const LANG_CHARACTER = require('./EN/language/en_US/Character.json');
const LANG_SKILL = require('./EN/language/en_US/Skill.json');
const LANG_UITEXT = require('./EN/language/en_US/UIText.json');
const LANG_ITEM = require('./EN/language/en_US/Item.json');

function wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function fetchWithRetry(url, options = {}, { attempts = 10, delayMs = 500 } = {}) {
    let lastError;

    for (let attempt = 1; attempt <= attempts; attempt++) {
        try {
            const response = await fetch(url, options);
            if (response.ok) return response;
            lastError = new Error(`HTTP ${response.status} ${response.statusText} for ${url}`);
        } catch (error) {
            lastError = error;
        }

        if (attempt < attempts) {
            await wait(delayMs);
        }
    }

    throw new Error(`Failed to fetch ${url} after ${attempts} attempts: ${lastError?.message || lastError}`);
}

const ATTR_TYPE = {
    1: 'ATK',
    2: 'DEF',
    3: 'HP',
    4: 'Accuracy',
    5: 'Evasion',
    6: 'Crit Rate',
    7: 'Crit RES',
    8: 'Crit DMG',
    9: 'DEF PEN',
    10: 'Ignore DEF',
    11: 'Aqua RES',
    12: 'Ignis RES',
    13: 'Terra RES',
    14: 'Ventus RES',
    15: 'Lux RES',
    16: 'Umbra RES',
    17: 'Aqua DMG',
    18: 'Ignis DMG',
    19: 'Terra DMG',
    20: 'Ventus DMG',
    21: 'Lux DMG',
    22: 'Umbra DMG',
    23: 'Aqua PEN',
    24: 'Ignis PEN',
    25: 'Terra PEN',
    26: 'Ventus PEN',
    27: 'Lux PEN',
    28: 'Umbra PEN',
    29: 'Ignore Aqua RES',
    30: 'Ignore Ignis RES',
    31: 'Ignore Terra RES',
    32: 'Ignore Ventus RES',
    33: 'Ignore Lux RES',
    34: 'Ignore Umbra RES',
    35: 'Aqua DMG Taken',
    36: 'Ignis DMG Taken',
    37: 'Terra DMG Taken',
    38: 'Ventus DMG Taken',
    39: 'Lux DMG Taken',
    40: 'Umbra DMG Taken',
    41: 'Weight',
    42: 'Resilience',
    43: 'Resilience Break Efficiency',
    44: 'Max Shield',
    45: 'Shield PEN',
    46: 'Movement Speed',
    47: 'Attack Speed',
    48: 'Intensity',
    49: 'DMG Dealt',
    50: 'DMG',
    51: 'Final DMG',
    52: 'Final DMG+',
    53: 'Final DMG Taken',
    54: 'Final DMG Taken+',
    55: 'VUL Exploit',
    56: 'Auto Attack DMG',
    57: 'Skill DMG',
    58: 'Ultimate DMG',
    59: 'Other DMG',
    60: 'Auto Attack DMG Taken',
    61: 'Skill DMG Taken',
    62: 'Ultimate DMG Taken',
    63: 'Other DMG Taken',
    64: 'Mark DMG',
    65: 'Mark DMG Taken',
    66: 'Minion DMG',
    67: 'Minion DMG Taken',
    68: 'Derivative DMG',
    69: 'Derivative DMG Taken',
    70: 'Auto Attack Crit Rate',
    71: 'Skill Crit Rate',
    72: 'Ultimate Crit Rate',
    73: 'Mark Crit Rate',
    74: 'Minion Crit Rate',
    75: 'Derivative Crit Rate',
    76: 'Other Crit',
    77: 'Normal Attack Crit DMG',
    78: 'Skill Crit DMG',
    79: 'Ultimate Crit DMG',
    80: 'Mark Crit DMG',
    81: 'Minion Crit DMG',
    82: 'Derivative Crit DMG',
    83: 'Other Crit DMG',
    84: 'Max Energy',
    85: 'DMG multiplier',
    86: 'TOUGHNESS_BROKEN_DMG',
    87: 'ADD_SHIELD_STRENGTHEN',
    88: 'Shield Reception Efficiency',
    89: 'Auto Attack VUL Exploit',
    90: 'Skill VUL Exploit',
    91: 'Ultimate VUL Exploit',
    92: 'Mark VUL Exploit',
    93: 'Minion VUL Exploit',
    94: 'Derivative VUL Exploit',
    95: 'Other VUL Exploit',
    96: 'Environment Adjustment',
};

const SPECIAL_ATTR_TYPE = {
    1: 'HP',
    2: 'TOUGHNESS_V',
    3: 'SHIELD_V',
    4: 'ENERGY',
};

const PLAYER_ATTR_TYPE = {
    0: 'Charge Efficiency (Support)',
    1: 'Charge Efficiency (Main)',
    2: 'ADSORPTION_CHANGE',
};

const PARAM_TYPE = {
    1: 'base',
    2: '%',
    3: 'abs',
};

const DAMAGE_TYPE = {
    1: 'Auto Attack',
    2: 'Skill',
    3: 'Ultimate',
    4: 'Other',
    5: 'Mark',
    6: 'Projectile',
    7: 'Minion'
};

const EFFECT_TYPE = {
    1: 'STATE_CHANGE',
    2: 'CURRENTCD',
    3: 'CD',
    6: 'ADDBUFF',
    7: 'ADD_SKILL_LV',
    8: 'SET_SKILL_LV',
    9: 'IMM_BUFF',
    10: 'ADDSKILLAMOUNT',
    11: 'RESUMSKILLAMOUNT',
    12: 'ATTR_FIX',
    13: 'REMOVE_BUFF',
    14: 'EFFECT_CD_FIX',
    15: 'EFFECT_MAX_CD_FIX',
    16: 'AMEND_NO_COST',
    17: 'DAMAGE_IMM_ACC',
    18: 'EFFECT_MUL',
    19: 'EFFECT_HP_RECOVERY',
    21: 'KILL_IMMEDIATELY',
    22: 'ADD_BUFF_DURATION_EXISTING',
    23: 'HIT_ELEMENT_TYPE_EXTEND',
    24: 'CHANGE_EFFECT_RATE',
    25: 'ADD_TAG',
    27: 'EFFECT_HP_REVERTTO',
    28: 'EFFECT_HP_ABSORB',
    29: 'CHANGE_BUFF_LAMINATEDNUM',
    30: 'CHANGE_BUFF_TIME',
    31: 'EFFECT_REVIVE',
    32: 'EFFECT_POSTREVIVE',
    34: 'SPECIAL_ATTR_FIX',
    35: 'AMMO_FIX',
    36: 'MONSTER_ATTR_FIX',
    37: 'PLAYER_ATTR_FIX',
    38: 'IMMUNE_DEAD',
    39: 'ENTER_TRANSPARENT',
    40: 'UNABLE_RECOVER_ENERGY',
    41: 'CLEAR_MONSTER_AI_BRANCH_CD',
    42: 'ADD_SHIELD',
    43: 'REDUCE_HP_BY_CURRENTHP',
    44: 'REDUCE_HP_BY_MAXHP',
    45: 'HITTED_ADDITIONAL_ATTR_FIX',
    46: 'ATTR_ASSIGNMENT',
    47: 'CAST_AREAEFFECT',
    48: 'PASSIVE_SKILL',
    49: 'IMM_CERTAIN_HITDAMAGEID',
    50: 'STATE_AMOUNT',
    51: 'DROP_ITEM_PICKUP_RANGE_FIX',
    52: 'ELEMENTTYPE_ATTR_FIX',
    53: 'DAMAGETYPE_ATTR_FIX',
    54: 'HITTED_ADDITIONAL_ELEMENTTYPE_ATTR_FIX',
    55: 'HITTED_ADDITIONAL_DAMAGETYPE_ATTR_FIX',
    56: 'ELEMENTTYPE_ATTR_PERCENT_FIX',
    57: 'DAMAGETYPE_ATTR_PERCENT_FIX',
    58: 'HITTED_ADDITIONAL_ELEMENTTYPE_ATTR_PERCENT_FIX',
    59: 'HITTED_ADDITIONAL_DAMAGETYPE_ATTR_PERCENT_FIX',
    60: 'ELEMENTTYPE_ATTR_ASSIGNMENT',
    61: 'DAMAGETYPE_ATTR_ASSIGNMENT',
    62: 'ELEMENTTYPE_ATTR_PERCENT_ASSIGNMENT',
    63: 'DAMAGETYPE_ATTR_PERCENT_ASSIGNMENT'
};

const CORNER_TYPE = {
    1: 'Diamond',
    2: 'Triangle',
    3: 'Round',
};

const ITEM_STYPE = {
    1: 'Res',
    2: 'Item',
    3: 'Char',
    4: 'Energy',
    5: 'WorldRankExp',
    6: 'CharShard',
    8: 'Disc',
    9: 'TalentStrengthen',
    12: 'DiscStrengthen',
    13: 'DiscPromote',
    17: 'TreasureBox',
    18: 'GearTreasureBox',
    19: 'SubNoteSkill',
    24: 'SkillStrengthen',
    25: 'CharacterLimitBreak',
    30: 'MonthlyCard',
    31: 'EnergyItem',
    32: 'ComCYO',
    33: 'OutfitCYO',
    34: 'RandomPackage',
    35: 'Equipment',
    37: 'FateCard',
    38: 'EquipmentExp',
    40: 'DiscLimitBreak',
    41: 'Potential',
    42: 'SpecificPotential',
    43: 'Honor',
    44: 'CharacterYO',
    45: 'PlayHead',
    46: 'CharacterSkin',
    47: 'SouvenirEnergyItem',
    48: 'Build',
    49: 'Chess',
    50: 'DormHonor',
    51: 'DormFurniture',
    52: 'DormKit',
    53: 'DormScene',
    54: 'DormSkin',
    55: 'DormRoom',
    56: 'DormLayout',
    57: 'TokenItem'
};

const ITEM_RARITY = {
    1: 'SSR',
    2: 'SR',
    3: 'R',
    4: 'M',
    5: 'N'
};

const TRIGGER_TYPE = {
    1: 'NOTHING',
    2: 'HITTING',
    3: 'BEHIT',
    4: 'KILLENEMY',
    5: 'CRIT',
    6: 'CASTSKILL',
    7: 'GETBUFF',
    8: 'REMOVEBUFF',
    9: 'ENTERBATTLE',
    10: 'LEAVEBATTLE',
    11: 'BECRIT',
    12: 'BEGIN_RELOAD',
    13: 'FINISH_RELOAD',
    18: 'EFFECT_EXECUTE',
    19: 'CERTAIN_TIME_INTERVAL',
    20: 'CASTSKILLEND',
    21: 'HP_CHANGE',
    22: 'ON_IMMUNE_DEAD',
    23: 'DAMAGE_CAUSE_DEAD',
    24: 'PERFECT_DODGE',
    25: 'BATTLE_WIN',
    26: 'SWICH_PLAYER',
    27: 'TO_BREAK_ALLSHIELD',
    28: 'BE_BREAK_ALLSHIELD',
    29: 'BE_BREAK_CERTAINSHIELD',
    30: 'BE_FINISH_CERTAINSHIELD',
    31: 'BREAK_TOUGHNESS',
    32: 'TRIGGER_MARK',
    33: 'ULTIMATE_ENERGY_CHANGE',
    34: 'ATTACKING',
    35: 'BEATTACK',
    36: 'SUMMONED_DIED',
    37: 'SUMMON',
    38: 'ADD_SHIELD',
    39: 'GET_SHIELD',
    40: 'IN_BATTLE_STATE',
    41: 'ANY_ACTOR_TRIGGER_MARK'
};

const TARGET_TYPE = {
    1: 'SELF',
    2: 'ENEMY',
    3: 'FULL_TEAM',
    4: 'TEAMMATE',
    5: 'FULL_ENEMY',
    6: 'MAINCONTROL_PLAYER',
    7: 'ASSISTANT_PLAYER',
    8: 'TEAM_SUMMONED',
    9: 'FULL_TEAM_AND_SUMMONED',
    10: 'SELF_AND_SUMMONED',
    11: 'FRIEND_FACTION',
    12: 'FRIEND_AND_ENEMY_FACTION',
    13: 'FROM_ACTOR_SUMMONED',
    14: 'TEAMMATE_SUMMONED',
    15: 'ENEMY_SUMMONED',
    16: 'FRIEND_AND_ENEMY_SUMMONED',
    17: 'TEAMMATE_AND_SUMMONED'
};

const CONDITION_TYPE = {
    1: 'DEFAULT',
    2: 'HEALTHUP',
    3: 'HEALTHDOWN',
    4: 'CARRYBUFFID',
    5: 'CARRYBUFFGROUP',
    6: 'CARRYBUFFIDENTIFYING',
    7: 'SKILLSLOTTYPE',
    8: 'HITELEMENTTYPE',
    9: 'DISTANCETYPE',
    10: 'ACTORELEMENTTYPE',
    11: 'CERTAINBUFFID',
    12: 'CERTAINBUFFGROUPID',
    13: 'CERTAINBUFFTAG',
    14: 'CERTAINSHIELDID',
    15: 'NEARBY_ACTOR_LARGE_OR_EQUAL',
    16: 'NEARBY_ACTOR_LESS_OR_EQUAL',
    17: 'CERTAIN_SKILL_ID',
    18: 'HAVE_SHIELD',
    19: 'NO_SHIELD',
    20: 'LEAVE_STAGE',
    21: 'HIT_TARGET_MOREOREQUAL_THAN',
    22: 'HIT_TARGET_LESSOREQUAL_THAN',
    23: 'BUFF_NUM',
    24: 'PROBOBILITY_UP',
    25: 'CERTAIN_LEVEL_TYPE',
    26: 'CERTAIN_EFFECT_ID',
    27: 'CERTAIN_EFFECT_TAG',
    28: 'CERTAIN_MONSTER_EPICTYPE',
    29: 'TIME_INTERVAL',
    30: 'CHARACTER_JOBCLASS',
    31: 'ROGUELIKE_LEVELSTYLE',
    32: 'CERTAIN_MONSTER_TAG',
    33: 'TARGET_CONTAIN_TAG',
    34: 'DAMAGE_CONTAIN_TAG',
    35: 'DISTANCE_LESSOREQUAL_THAN',
    36: 'DISTANCE_MOREOREQUAL_THAN',
    37: 'CERTAIN_FACTION_TYPE',
    38: 'IN_FORWARDAREA',
    39: 'CERTAIN_HITDAMAGEID',
    40: 'HAVE_FRIENDLY_SUMMONS',
    41: 'SELF_BE_MAINCONTROL',
    42: 'SELF_BE_ASSISTANT',
    43: 'CERTAIN_TYPE_ASSISTANT_IN_BATTLE',
    44: 'CERTAIN_MARK_ELEMENT_TYPE',
    45: 'ULTIMATE_ENERGY_MOREOREQUAL_THAN',
    46: 'SELF_HP_PERCENT_MOREOREQUAL_THAN',
    47: 'ULTIMATE_ENERGY_LESSOREQUAL_THAN',
    48: 'IS_TOUGHNESS_BROKEN',
    49: 'DAMAGE_NOT_NORMAL',
    50: 'WEAKELEMENTTYPE',
    51: 'CERTAIN_MARK_TYPE',
    52: 'BE_MAINCONTROL',
    53: 'BE_ASSISTANT',
    54: 'CERTAIN_DAMAGETYPE',
    55: 'ASSISTANT_IN_BATTLE'
};

const LOGIC_TYPE = {
    1: 'AND',
    2: 'OR',
};

const SKILL_SLOT_TYPE = {
    1: 'A',
    2: 'Skill',
    3: 'C',
    4: 'Ultimate',
    5: 'Normal attack',
}

const MONSTER_EPIC_TYPE = {
    1: 'ALL',
    2: 'Overlord',
    3: 'Sentinel',
    4: 'Elite',
    5: 'Normal',
    6: 'Trap',
    7: 'Blitz',
    8: 'Raid'
};

const STATE_TYPE = {
    0: 'NONE',
    1: 'CHAOS',
    2: 'CHAOS_WEAKENED',
    3: 'SUPERARMOR',
    4: 'FROZEN',
    5: 'FROZEN_WEAKENED',
    6: 'STUN',
    7: 'STUN_WEAKENED',
    8: 'DAMAGE_IMM',
    9: 'BONDAGE',
    10: 'BONDAGE_WEAKENED',
    11: 'SEARCHED_IMMUNITY',
    12: 'HIDE_MODEL',
    13: 'CLOSE_MOVE_BLOCK',
    14: 'SNEAK',
    15: 'INVINCIBLE',
    16: 'IMMUNE_KILL',
    17: 'CURE_IMM',
    18: 'BLINDNESS',
    19: 'BLINDNESS_WEAKENED',
    20: 'SLEEP',
    21: 'SLEEP_WEAKENED',
    22: 'CHARM',
    23: 'CHARM_WEAKENED',
    24: 'TERROR',
    25: 'TERROR_WEAKENED',
    26: 'TAUNT',
    27: 'TAUNT_WEAKENED',
    28: 'SILENCE',
    29: 'SILENCE_WEAKENED',
    30: 'REDUCE_FOV',
    31: 'IMMUNE_CONTROL',
    32: 'HIDE_OUT',
    33: 'BATTLE_OUT',
    34: 'DYINGSUPERARMOR',
    35: 'DODGE_CROSS_OBSTACLE',
    36: 'PENETRATE',
    37: 'FORBIDDEN_RUSH',
    38: 'UNPARALLELED',
    39: 'INDEFENSE',
    40: 'DODGE',
    41: 'TOUGHNESS_BROKEN'
};

const CHARACTER_ATTACK_TYPE = {
    1: 'Melee',
    2: 'Ranged',
};

const BULLET_TYPE = {
    1: 'Pistol',
    2: 'Rifle',
    3: 'Shotgun',
    4: 'FireShotgun',
    5: 'EnergyGun',
};

const CHARGE_RATE_TYPE = {
    1: 'Super High',
    2: 'High',
    3: 'Medium',
    4: 'Low',
};

function collectParamsFrom(obj) {
    if (!obj) return [];

    const paramKeys = Object.keys(obj).filter(k => k.match(/^param\d+$/i));

    if (paramKeys.length === 0) return [];

    const indices = paramKeys.map(k => {
        const m = k.match(/^param(\d+)$/i);
        return m ? Number(m[1]) : 0;
    }).filter(n => n > 0);

    if (indices.length === 0) return [];

    const max = Math.max(...indices);
    const params = new Array(max).fill('');

    for (const k of paramKeys) {
        const m = k.match(/^param(\d+)$/i);
        if (!m) continue;
        const idx = Number(m[1]);
        params[idx - 1] = obj[k];
    }

    return params;
}

function collectUnusedParamsFrom(obj, lang) {
    if (!obj) return '';

    const desc = lang[obj.Desc] || '';

    const paramKeys = Object.keys(obj).filter(k => {
        if (!k.match(/^param\d+$/i)) return false;
        if (!obj[k]) return false;
        if (desc.includes(`&${k}&`)) return false;
        if (Object.values(obj).filter(v => v === obj[k]).length !== 1) return false;
        const resolved = resolveParam([obj[k]])[0];
        if (!resolved || resolved === '0%') return false;
        if (obj[k] === resolved) return false;
        return true;
    });

    if (paramKeys.length === 0) return '';

    return paramKeys.map(k => `\u000b${k}: &${k}& (${obj[k].split(',')[0]}${obj[k].split(',')[3] ? `,${obj[k].split(',')[3]}` : ''}${obj[k].split(',')[0] === 'HitDamage' ? `,${DAMAGE_TYPE[HITDAMAGE[obj[k].split(',')[2]].DamageType]}` : ''})`).join(' ');
}

function getHiddenAddAttrParamsFrom(obj) {
    if (!obj) return [];

    const params = collectParamsFrom(obj).filter(p => p && p.startsWith('OnceAdditionalAttribute'));

    const refs = params.map(param => {
        const p = param.split(',');
        let addAttrId = +p[2];
        if (!ONCEADDITTIONALATTRIBUTEVALUE[addAttrId]) addAttrId += 10;
        if (!ONCEADDITTIONALATTRIBUTEVALUE[addAttrId]) return;
        return { addAttrId, field: p[3], scale: p[4] };
    }).filter(Boolean);

    const hidden = [];
    const seen = new Set();

    for (const addAttrId of [...new Set(refs.map(r => r.addAttrId))]) {
        const value = ONCEADDITTIONALATTRIBUTEVALUE[addAttrId];
        const sameAddAttr = refs.filter(r => r.addAttrId === addAttrId);
        const scale = sameAddAttr.find(r => (r.field === 'Value1' || r.field === 'Value2') && r.scale)?.scale;

        for (const effect of [
            { field: 'Value1', type: value.AttributeType1, element: value.ElementType1 },
            { field: 'Value2', type: value.AttributeType2, element: value.ElementType2 },
        ]) {
            if (!effect.type || !value[effect.field]) continue;
            if (sameAddAttr.some(r => r.field === effect.field)) continue;

            const key = `${addAttrId}:${effect.field}`;
            if (seen.has(key)) continue;
            seen.add(key);

            hidden.push({ addAttrId, scale, ...effect });
        }
    }

    return hidden;
}

function formatHiddenParams(hiddenHitDamageIds, hiddenAddAttrs) {
    const desc = [
        ...hiddenHitDamageIds.map((id, index) => `\u000bHiddenParam${index + 1}: &HiddenParam${index + 1}& (HitDamage,${DAMAGE_TYPE[HITDAMAGE[id].DamageType]},${id})`),
        ...hiddenAddAttrs.map((hidden, index) => {
            index += hiddenHitDamageIds.length + 1;
            const element = hidden.element ? `${LANG_UITEXT[`UIText.T_Element_Attr_${hidden.element}.1`]} ` : '';
            return `\u000bHiddenParam${index}: &HiddenParam${index}& (OnceAdditionalAttribute,${element}${ATTR_TYPE[hidden.type]},${hidden.addAttrId})`;
        })
    ].join(' ');

    const params = [
        ...hiddenHitDamageIds.map(id => `HitDamage,DamageNum,${id}`),
        ...hiddenAddAttrs.map(hidden => `OnceAdditionalAttribute,LevelUp,${hidden.addAttrId},${hidden.field}${hidden.scale ? `,${hidden.scale}` : ''}`)
    ];

    return { desc, params };
}

let areaEffectAliasIds;

function getAreaEffectAliasIds(alias) {
    if (!areaEffectAliasIds) {
        areaEffectAliasIds = new Map();

        for (const hitDamageId of Object.keys(HITDAMAGE)) {
            for (const variant of getHitDamageAreaEffectEntry(hitDamageId)?.variants || []) {
                const name = (variant.alias || '').split('/').pop();
                if (!name) continue;

                const ids = areaEffectAliasIds.get(name) || [];
                if (!ids.includes(hitDamageId)) ids.push(hitDamageId);
                areaEffectAliasIds.set(name, ids);
            }
        }
    }

    return areaEffectAliasIds.get(alias) || [];
}

function getHiddenAreaEffectVariantIds(obj) {
    const ids = [];

    for (const param of collectParamsFrom(obj)) {
        const p = param.split(',');
        if (p[0] !== 'HitDamage') continue;

        for (const variant of getHitDamageAreaEffectEntry(p[2])?.variants || []) {
            const alias = (variant.alias || '').split('/').pop();
            if (!alias.endsWith('_Big')) continue;

            for (const id of getAreaEffectAliasIds(alias.replace(/_Big$/, '_Small'))) {
                if (!ids.includes(id)) ids.push(id);
            }
        }
    }

    return ids;
}

function collectPotentialHiddenParamsFrom(obj) {
    if (!obj) return { desc: '', params: [] };

    const stringifiedSkill = JSON.stringify(SKILL);
    const stringifiedPotential = JSON.stringify(POTENTIAL);
    const params = collectParamsFrom(obj);
    const hiddenAddAttrs = getHiddenAddAttrParamsFrom(obj);

    const accepted = id => {
        if (stringifiedSkill.includes(`DamageNum,${id}`)) return false;
        if (stringifiedPotential.includes(`DamageNum,${id}`)) return false;
        if (params.some(param => param.includes(id))) return false;
        return true;
    };

    const hiddenHitDamageIds = [...new Set([
        ...getHiddenHitDamageIds(obj.Id),
        ...getHiddenAreaEffectVariantIds(obj),
    ])].filter(accepted);

    return formatHiddenParams(hiddenHitDamageIds, hiddenAddAttrs);
}

function collectUnusedDiscParamsFrom(obj, lang) {
    if (!obj) return '';

    const desc = lang[obj.Desc] || '';

    const paramKeys = Object.keys(obj).filter(k =>
        k.match(/^param\d+$/i)
        && obj[k]
        && !desc.includes(`{${k.match(/\d+$/)[0]}}`)
        && Object.values(obj).filter(v => v === obj[k]).length === 1
        && obj[k] !== resolveParam([obj[k]])[0]
    );

    if (paramKeys.length === 0) return '';

    return paramKeys.map(k => {
        const index = k.match(/\d+$/)[0];
        if (desc.includes(`{${index}}`)) return '';
        return `\u000b${k}: {${index}}`;
    }).filter(Boolean).join(' ');
}

function iHateFloatingPointNumber(a, op, b) {
    const smallest = String(a < b ? a : b);
    const factor = smallest.length - smallest.indexOf('.');

    for (let i = 0; i < factor; i++) {
        a *= 10;
        b *= 10;
    }

    a = Math.round(a);
    b = Math.round(b);
    switch (op) {
        case '+': return (a + b) / (10 ** factor);
        case '-': return (a - b) / (10 ** factor);
        case '*': return (a * b) / (10 ** (factor * 2));
        case '/': return a / b;
    }
}

function clearFloat(a) {
    if (!isFinite(a)) return a;
    return parseFloat((+a).toFixed(10));
}

function resolveParam(params) {
    return params.map(param => {
        const p = param.split(',');

        if (p[0] === 'HitDamage') {
            if (!HITDAMAGE[p[2]] || !HITDAMAGE[p[2]].SkillPercentAmend) return param;
            return HITDAMAGE[p[2]].SkillPercentAmend.filter(v => v !== 0).map(v => v / 10000 + '%').join('/');
        }

        if (p[0] === 'Character') {
            if (!CHARACTER[p[2]]) return param;
            return LANG_CHARACTER[CHARACTER[p[2]][p[3]]];
        }

        if (p[1] === 'NoLevel' || (p[0] === 'Buff' && BUFFVALUE[p[2]])) {
            let value;

            switch (p[0]) {
                case 'Effect':
                case 'EffectValue':
                    if (!EFFECTVALUE[p[2]] && !EFFECT[p[2]]) return param;
                    value = EFFECTVALUE[p[2]]?.[p[3]] || EFFECT[p[2]]?.[p[3]];
                    break;

                case 'Buff':
                case 'BuffValue':
                    if (!BUFFVALUE[p[2]] && !BUFF[p[2]]) return param;
                    value = BUFFVALUE[p[2]]?.[p[3]] || BUFF[p[2]]?.[p[3]];
                    break;

                case 'OnceAdditionalAttribute':
                case 'OnceAdditionalAttributeValue':
                    if (!ONCEADDITTIONALATTRIBUTEVALUE[p[2]]) return param;
                    value = ONCEADDITTIONALATTRIBUTEVALUE[p[2]][p[3]];
                    break;

                case 'ScriptParameter':
                case 'ScriptParameterValue':
                    if (!SCRIPTPARAMETERVALUE[p[2]]) return param;
                    value = SCRIPTPARAMETERVALUE[p[2]][p[3]];
                    break;

                case 'Shield':
                case 'ShieldValue':
                    if (!SHIELDVALUE[p[2]]) return param;
                    value = SHIELDVALUE[p[2]][p[3]];
                    break;

                case 'Skill':
                    if (!SKILL[p[2]]) return param;
                    value = LANG_SKILL[SKILL[p[2]][p[3]]];
                    break;

                case 'ScoreBossAbility':
                    if (!SCOREBOSSABILITY[p[2]]) return param;
                    value = SCOREBOSSABILITY[p[2]][p[3]];
                    break;

                case 'ScoreBossGetControl':
                    if (!SCOREBOSSGETCONTROL[p[2]]) return param;
                    value = SCOREBOSSGETCONTROL[p[2]][p[3]];
                    break;

                case 'TravelerDuelChallengeAffix':
                    if (!TRAVELERDUELCHALLENGEAFFIX[p[2]]) return param;
                    value = TRAVELERDUELCHALLENGEAFFIX[p[2]][p[3]];
                    break;

                default:
                    break;
            }

            if (value === undefined || value === null) return param;

            value = clearFloat(value);

            switch (p[4]) {
                case 'HdPct':
                    return iHateFloatingPointNumber(value, '*', 100) + '%';
                case 'Fixed':
                    return value;
                case '10K':
                    return iHateFloatingPointNumber(value, '/', 10000);
                case '10KPct':
                    return iHateFloatingPointNumber(value, '/', 10000) + '%';
                case '10KHdPct':
                    return iHateFloatingPointNumber(value, '/', 100) + '%';
                case 'Enum':
                    if (p[0].includes('Effect') && EFFECTVALUE[p[2]]?.EffectType) {
                        if (EFFECT_TYPE[EFFECTVALUE[p[2]]?.EffectType] === 'PLAYER_ATTR_FIX') return PLAYER_ATTR_TYPE[value];
                        if (EFFECT_TYPE[EFFECTVALUE[p[2]]?.EffectType] === 'SPECIAL_ATTR_FIX') return SPECIAL_ATTR_TYPE[value];
                        if (EFFECT_TYPE[EFFECTVALUE[p[2]]?.EffectType] === 'STATE_CHANGE') return STATE_TYPE[value];
                    }
                    return ATTR_TYPE[value];
                case 'Pct':
                    return value + '%';
                default:
                    return value;
            }
        }

        if (p[1] === 'LevelUp') {
            const results = [];
            let currentId = Number(p[2]);

            let source;
            switch (p[0]) {
                case 'Effect':
                case 'EffectValue':
                    source = EFFECTVALUE;
                    break;

                case 'Buff':
                case 'BuffValue':
                    source = BUFFVALUE;
                    break;

                case 'OnceAdditionalAttribute':
                case 'OnceAdditionalAttributeValue':
                    source = ONCEADDITTIONALATTRIBUTEVALUE;
                    break;

                case 'ScriptParameter':
                case 'ScriptParameterValue':
                    source = SCRIPTPARAMETERVALUE;
                    break;

                case 'Shield':
                case 'ShieldValue':
                    source = SHIELDVALUE;
                    break;

                default:
                    break;
            }

            if (!source[currentId]) currentId += 10;

            for (; ; currentId += 10) {
                if (!source || !source[currentId]) break;

                let value = source[currentId][p[3]];

                if (value === undefined || value === null) break;

                value = clearFloat(value);

                switch (p[4]) {
                    case 'HdPct':
                        results.push(iHateFloatingPointNumber(value, '*', 100) + '%');
                        break;
                    case 'Fixed':
                        results.push(value);
                        break;
                    case '10K':
                        results.push(iHateFloatingPointNumber(value, '/', 10000));
                        break;
                    case '10KPct':
                        results.push(iHateFloatingPointNumber(value, '/', 10000) + '%');
                        break;
                    case '10KHdPct':
                        results.push(iHateFloatingPointNumber(value, '/', 100) + '%');
                        break;
                    case 'Enum':
                        if (p[0].includes('Effect') && EFFECTVALUE[currentId]?.EffectType) {
                            if (EFFECT_TYPE[EFFECTVALUE[currentId]?.EffectType] === 'PLAYER_ATTR_FIX') {
                                results.push(PLAYER_ATTR_TYPE[value]);
                                break;
                            }
                            if (EFFECT_TYPE[EFFECTVALUE[currentId]?.EffectType] === 'SPECIAL_ATTR_FIX') {
                                results.push(SPECIAL_ATTR_TYPE[value]);
                                break;
                            }
                            if (EFFECT_TYPE[EFFECTVALUE[currentId]?.EffectType] === 'STATE_CHANGE') {
                                results.push(STATE_TYPE[value]);
                                break;
                            }
                        }

                        results.push(ATTR_TYPE[value]);
                        break;
                    case 'Pct':
                        results.push(value + '%');
                        break;
                    default:
                        results.push(value);
                        break;
                }
            }

            if (results.length === 0) return param;
            if (results.every(r => r === results[0])) return results[0];
            return results.join('/');
        }

        return param;
    });
}

function getHitDamageNote(hitDamageId) {
    const notes = [];
    const perkId = HITDAMAGE[hitDamageId]?.PerkId;

    if (POTENTIAL[perkId]) notes.push(`Requires ${potentialLabel(perkId)}`);

    for (const note of getHotfixHitDamageNote(hitDamageId)) {
        if (!notes.includes(note)) notes.push(note);
    }

    return notes;
}

const CONDITIONAL_NOTE = 'Conditional hit damage: ';

function formatHitDamageNotes(notes) {
    let seen = false;

    return notes.map(note => {
        if (!note.startsWith(CONDITIONAL_NOTE)) return note;
        if (!seen) {
            seen = true;
            return note;
        }

        return note.slice(CONDITIONAL_NOTE.length);
    }).join('; ');
}

function resolveParamsTooltips(params) {
    return params.map(param => {
        const hitDamageId = getHitDamageIdFromParam(param);
        const summonInfo = hitDamageId && getHitDamageSummonInfo(hitDamageId);
        const areaEffectDetail = hitDamageId && getHitDamageAreaEffectDetail(hitDamageId);
        const bullets = hitDamageId && getHitDamageBullet(hitDamageId);
        const damageTags = hitDamageId && getHitDamageTags(hitDamageId);
        const buffId = getBuffIdFromParam(param);
        const buffDetail = buffId && getBuffDetail(buffId);
        const comboHitSources = hitDamageId && getComboHitSources(hitDamageId);
        const hitSources = [
            formatAreaEffectSource(areaEffectDetail),
            ...(bullets || []).map(formatBulletSource),
            ...(comboHitSources || []),
        ].filter(Boolean);
        return {
            damageType: getDamageTypeFromParam(param),
            hitDamageId,
            hitDamageNote: hitDamageId && formatHitDamageNotes(getHitDamageNote(hitDamageId)) || undefined,
            summonAttrType: summonInfo?.summonAttrType,
            summonAttrPercent: summonInfo?.summonAttrPercent,
            hitSources: hitSources.length ? hitSources : undefined,
            areaEffectVariants: areaEffectDetail?.areaEffectVariants,
            damageTag: damageTags && damageTags.length ? damageTags : undefined,
            effectType: getEffectTypeFromParam(param),
            effectId: getEffectIdFromParam(param),
            addAttrType: getAddAttrTypeFromParam(param),
            addAttrId: getAddAttrIdFromParam(param),
            buffIcon: getBuffIconFromParam(param),
            buffId,
            buffDuration: buffDetail?.duration,
            buffStacks: buffDetail?.stacks
        };
    });
}

function formatSourceLabel(source) {
    return `${source.class}${source.snapshot ? '(Snapshot)' : ''}`;
}

const LOGIC_FRAME_SCALE = 4294967296;
const LOGIC_FRAME_STEP = Math.trunc(LOGIC_FRAME_SCALE / 30);

function logicFrames(seconds) {
    const units = Math.trunc(Math.fround(seconds) * LOGIC_FRAME_SCALE);

    return units <= 0 ? 0 : Math.floor((units + LOGIC_FRAME_STEP - 1) / LOGIC_FRAME_STEP);
}

function formatLogicSeconds(seconds) {
    const authored = +seconds.toFixed(4);
    const real = Math.round(logicFrames(seconds) / 30 * 1e4) / 1e4;

    return real === authored ? `${authored}s` : `${authored}s (${real}s)`;
}

function formatShape(source) {
    if (!source?.shape) return;

    if (source.shape === 'rectangle') {
        return source.width === undefined || source.length === undefined
            ? 'Rectangle'
            : `Rectangle (${source.width} × ${source.length})`;
    }

    if (source.shape === 'fan') {
        if (source.radius === undefined || source.angle === undefined) return 'Fan';

        const inner = source.innerRadius ? `, inner ${source.innerRadius}` : '';
        return `Fan (radius ${source.radius}${inner}, ${source.angle}°)`;
    }

    return source.radius === undefined ? 'Circle' : `Circle (radius ${source.radius})`;
}

function formatAreaEffectSource(detail) {
    if (!detail?.class) return;

    const parts = [];

    if (detail.duration !== undefined) parts.push(`duration ${formatLogicSeconds(detail.duration)}`);
    if (detail.hitDelay !== undefined) parts.push(`hit delay ${formatLogicSeconds(detail.hitDelay)}`);
    if (detail.hitInterval !== undefined) parts.push(`hit interval ${formatLogicSeconds(detail.hitInterval)}`);
    if (detail.hits !== undefined) parts.push(`${detail.hits} hits`);

    const shape = formatShape(detail);
    if (shape) parts.push(shape);

    return parts.length ? `${formatSourceLabel(detail)}: ${parts.join(', ')}` : formatSourceLabel(detail);
}

function formatBulletSource(source) {
    if (!source?.class) return;

    const parts = [];

    if (source.speed !== undefined) parts.push(`${source.speed} speed`);
    if (source.lifetime !== undefined) parts.push(`${source.lifetime}s lifetime`);
    if (source.acceleration !== undefined) parts.push(`${source.acceleration} acceleration`);
    if (source.duration !== undefined) parts.push(`${source.duration}s duration`);
    if (source.hitDelay !== undefined) parts.push(`hit delay ${source.hitDelay}s`);
    if (source.hitInterval !== undefined) parts.push(`${source.hitInterval}s interval`);
    if (source.hits !== undefined) parts.push(`${source.hits} hits`);
    if (source.rotateSpeed !== undefined) parts.push(`${source.rotateSpeed}°/s rotate speed`);
    if (source.searchRadius !== undefined) parts.push(`search radius ${source.searchRadius}`);
    if (source.triggerRadius !== undefined) parts.push(`trigger radius ${source.triggerRadius}`);
    if (source.catchRadius !== undefined) parts.push(`catch radius ${source.catchRadius}`);
    if (source.reboundCount !== undefined) parts.push(`${source.reboundCount} rebounds`);

    if (source.homing) {
        const homing = [
            source.homing.range === undefined ? null : `${source.homing.range} range`,
            source.homing.rotateSpeed === undefined ? null : `${source.homing.rotateSpeed}°/s`,
        ].filter(Boolean).join(', ');

        if (homing) parts.push(`homing (${homing})`);
    }

    if (source.pierce) parts.push('pierce');
    if (source.splitCount !== undefined) parts.push(`splits into ${source.splitCount}`);

    const shape = formatShape(source);
    if (shape) parts.push(shape);
    else if (source.length !== undefined) parts.push(`length ${source.length}`);

    return parts.length ? `${formatSourceLabel(source)}: ${parts.join(', ')}` : formatSourceLabel(source);
}

function getHitDamageIdFromParam(param) {
    if (!param.startsWith('HitDamage')) return;

    const p = param.split(',');
    if (!HITDAMAGE[p[2]]) return;

    return p[2];
}

function getEffectIdFromParam(param) {
    if (!param.startsWith('Effect')) return;

    const p = param.split(',');
    let effectId = +p[2];
    if (!EFFECTVALUE[effectId]) effectId += 10;
    if (!EFFECTVALUE[effectId]) return;

    return effectId;
}

function getAddAttrIdFromParam(param) {
    if (!param.startsWith('OnceAdditionalAttribute')) return;

    let addAttrId = +param.split(',')[2];
    if (!ONCEADDITTIONALATTRIBUTEVALUE[addAttrId]) addAttrId += 10;
    if (!ONCEADDITTIONALATTRIBUTEVALUE[addAttrId]) return;

    return addAttrId;
}

function getDamageTypeFromParam(param) {
    if (!param.startsWith('HitDamage')) return;

    const p = param.split(',');
    if (!HITDAMAGE[p[2]]) return;

    const type = HITDAMAGE[p[2]].DamageType;
    const energyCharge = HITDAMAGE[p[2]].EnergyCharge;
    const skillSlotType = HITDAMAGE[p[2]].SkillSlotType;
    const levelData = HITDAMAGE[p[2]].LevelData;
    const levelTypeData = HITDAMAGE[p[2]].levelTypeData;
    const from = skillSlotType && `from ${SKILL_SLOT_TYPE[skillSlotType]}`;
    const energy = energyCharge && `${iHateFloatingPointNumber(energyCharge, '/', 10000)}e`
    const scaleWith = [5, 2, 4].includes(levelData) ? `scale with ${SKILL_SLOT_TYPE[levelData]}` : levelTypeData === 4 ? 'scale with Upgrade' : undefined;
    const combined = [energy, from, scaleWith].filter(v => v).join(', ');

    return `${DAMAGE_TYPE[type]}${combined ? ` (${combined})` : ''}`;
}

function getEffectTypeFromParam(param) {
    if (!param.startsWith('Effect')) return;

    const p = param.split(',');
    let effectId = +p[2];
    if (!EFFECTVALUE[effectId]) effectId += 10;
    if (!EFFECTVALUE[effectId]) return;

    let type = EFFECTVALUE[effectId].EffectTypeFirstSubtype;
    if (!type) type = EFFECTVALUE[EFFECTVALUE[effectId].EffectTypeParam1]?.EffectTypeFirstSubtype;
    const paramType = EFFECTVALUE[effectId].EffectTypeSecondSubtype;

    return formatEffectType(effectId, type, paramType);
}

function getAddAttrTypeFromParam(param) {
    if (!param.startsWith('OnceAdditionalAttribute')) return;

    let addAttrId = +param.split(',')[2];
    if (!ONCEADDITTIONALATTRIBUTEVALUE[addAttrId]) addAttrId += 10;
    if (!ONCEADDITTIONALATTRIBUTEVALUE[addAttrId]) return;

    const element = ONCEADDITTIONALATTRIBUTEVALUE[addAttrId].ElementType1;
    const type = ONCEADDITTIONALATTRIBUTEVALUE[addAttrId].AttributeType1;
    const paramType = ONCEADDITTIONALATTRIBUTEVALUE[addAttrId].ParameterType1;
    const element2 = ONCEADDITTIONALATTRIBUTEVALUE[addAttrId].ElementType2;
    const type2 = ONCEADDITTIONALATTRIBUTEVALUE[addAttrId].AttributeType2;
    const paramType2 = ONCEADDITTIONALATTRIBUTEVALUE[addAttrId].ParameterType2;

    let result = formatAddAttrType(type, paramType, element);
    if (type2 && paramType2) result += `, ${formatAddAttrType(type2, paramType2, element2)}`;

    return result;
}

function getBuffIconFromParam(param) {
    if (!(param.startsWith('Buff') || param.startsWith('Effect') || param.startsWith('OnceAdditionalAttribute'))) return;

    const p = param.split(',');

    let buffId = +p[2];
    if (!BUFF[buffId]) buffId += 10;
    if (!BUFF[buffId]) return;

    const icon = BUFF[buffId].Icon ? BUFF[buffId].Icon.split('/').pop() : 'No Icon'

    return icon;
}

function getBuffIdFromParam(param) {
    if (!(param.startsWith('Buff') || param.startsWith('Effect') || param.startsWith('OnceAdditionalAttribute'))) return;

    let buffId = +param.split(',')[2];
    if (!BUFF[buffId]) buffId += 10;
    if (!BUFF[buffId]) return;

    return buffId;
}

function formatEffectType(id, type, paramType) {
    let result = '';
    const effectRate = EFFECTVALUE[id].EffectRate;
    const effectTypeStr = EFFECT_TYPE[EFFECTVALUE[id].EffectType];
    const attrTypeStr = ATTR_TYPE[type];
    const paramTypeStr = effectTypeStr !== 'ELEMENTTYPE_ATTR_FIX' ? ` (${PARAM_TYPE[paramType]})` : '';
    const elementStr = effectTypeStr === 'ELEMENTTYPE_ATTR_FIX' ? `(${LANG_UITEXT[`UIText.T_Element_Attr_${paramType}.1`]}) ` : '';

    result += effectTypeStr.replace('ATTR_FIX', '');

    if (attrTypeStr) {
        if (effectTypeStr !== 'ATTR_FIX') {
            result += ':';
        }

        result += elementStr;

        if (effectTypeStr === 'SPECIAL_ATTR_FIX') {
            result += `${SPECIAL_ATTR_TYPE[type]}`;
        } else if (effectTypeStr === 'PLAYER_ATTR_FIX') {
            result += `${PLAYER_ATTR_TYPE[type]}`;
        } else if (effectTypeStr === 'STATE_CHANGE') {
            result += `${STATE_TYPE[type]}`;
        } else if (effectTypeStr.includes('ATTR_FIX') || effectTypeStr === 'ADDBUFF' || effectTypeStr === 'ATTR_ASSIGNMENT') {
            result += `${attrTypeStr}`;
        } else {
            result += `${type}`;
        }

        if (effectTypeStr.includes('ATTR_FIX')) {
            result += paramTypeStr;
        }
    }

    if (effectRate && effectRate !== 100) {
        result += ` @ ${effectRate}%`;
    }

    return result;
}

function formatAddAttrType(type, paramType, element) {
    const attrTypeStr = ATTR_TYPE[type];
    const paramTypeStr = PARAM_TYPE[paramType];
    const elementStr = element ? `(${LANG_UITEXT[`UIText.T_Element_Attr_${element}.1`]}) ` : '';

    let result = `${elementStr}${attrTypeStr} (${paramTypeStr})`;

    return result;
}

function badScaleAfterLevel(params) {
    const levelParams = params
        .filter(param => typeof param === 'string' && param.includes('/') && param.split('/').length === 9)
        .map(param => param.split('/').map(p => parseFloat(p)));

    if (!levelParams.length) return undefined;

    const diffsByParam = levelParams.map(levels => levels.slice(1).map((value, index) => value - levels[index]));

    const average = values => values.reduce((sum, value) => sum + value, 0) / values.length;
    const median = values => {
        const sorted = [...values].sort((a, b) => a - b);
        const middle = Math.floor(sorted.length / 2);
        return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle];
    };

    for (let i = 2; i < 9; i++) {
        for (const diffs of diffsByParam) {
            if (diffs.some(diff => !Number.isFinite(diff) || diff < 0)) continue;

            const firstZeroDiffIndex = diffs.findIndex(diff => diff === 0);
            if (firstZeroDiffIndex !== -1 && firstZeroDiffIndex < diffs.length - 1) continue;

            const headDiffs = diffs.slice(0, i - 1);
            const tailDiffs = diffs.slice(i - 1);
            const headMedian = median(headDiffs);
            const tailAverage = average(tailDiffs);

            if (tailDiffs[0] <= headMedian * 0.5 && tailAverage <= headMedian * 0.5) {
                return i;
            }
        }
    }

    return undefined;
}

module.exports = {
    fetchWithRetry,
    collectParamsFrom,
    collectUnusedParamsFrom,
    collectPotentialHiddenParamsFrom,
    collectUnusedDiscParamsFrom,
    iHateFloatingPointNumber,
    resolveParam,
    resolveParamsTooltips,
    getDamageTypeFromParam,
    getHitDamageIdFromParam,
    getEffectIdFromParam,
    getAddAttrIdFromParam,
    getBuffIdFromParam,
    formatEffectType,
    formatAddAttrType,
    badScaleAfterLevel,
    ATTR_TYPE,
    SPECIAL_ATTR_TYPE,
    PARAM_TYPE,
    DAMAGE_TYPE,
    EFFECT_TYPE,
    CORNER_TYPE,
    ITEM_STYPE,
    ITEM_RARITY,
    TRIGGER_TYPE,
    TARGET_TYPE,
    CONDITION_TYPE,
    LOGIC_TYPE,
    SKILL_SLOT_TYPE,
    MONSTER_EPIC_TYPE,
    CHARACTER_ATTACK_TYPE,
    BULLET_TYPE,
    CHARGE_RATE_TYPE,
};
