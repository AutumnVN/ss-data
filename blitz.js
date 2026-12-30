const { existsSync, readFileSync, writeFileSync } = require('fs');
const SCOREBOSSLEVEL = require('./EN/bin/ScoreBossLevel.json');
const SCOREBOSSCONTROL = require('./EN/bin/ScoreBossControl.json');
const SCOREBOSSGETCONTROL = require('./EN/bin/ScoreBossGetControl.json');
const SCOREBOSSABILITY = require('./EN/bin/ScoreBossAbility.json');
const SCOREGETSWITCH = require('./EN/bin/ScoreGetSwitch.json');
const MONSTER = require('./EN/bin/Monster.json');
const MONSTERMANUAL = require('./EN/bin/MonsterManual.json');
const MONSTERSKIN = require('./EN/bin/MonsterSkin.json');
const MONSTERVALUETEMPLETE = require('./EN/bin/MonsterValueTemplete.json');
const MONSTERVALUETEMPLETEADJUST = require('./EN/bin/MonsterValueTempleteAdjust.json');
const MONSTERATTRIBUTECONTACT = require('./EN/bin/MonsterAttributeContact.json');
const MONSTERVALUETEMPLETEMODIFY = require('./EN/bin/MonsterValueTempleteModify.json');
const EFFECTVALUE = require('./EN/bin/EffectValue.json');
const BUFF = require('./EN/bin/Buff.json');
const LANG_SCOREBOSSGETCONTROL = require('./EN/language/en_US/ScoreBossGetControl.json');
const LANG_SCOREBOSSABILITY = require('./EN/language/en_US/ScoreBossAbility.json');
const LANG_UITEXT = require('./EN/language/en_US/UIText.json');
const LANG_MONSTERMANUAL = require('./EN/language/en_US/MonsterManual.json');
const CN_SCOREBOSSGETCONTROL = require('./CN/language/zh_CN/ScoreBossGetControl.json');
const CN_SCOREBOSSABILITY = require('./CN/language/zh_CN/ScoreBossAbility.json');;
const JP_SCOREBOSSGETCONTROL = require('./JP/language/ja_JP/ScoreBossGetControl.json');
const JP_SCOREBOSSABILITY = require('./JP/language/ja_JP/ScoreBossAbility.json');
const KR_SCOREBOSSGETCONTROL = require('./KR/language/ko_KR/ScoreBossGetControl.json');
const KR_SCOREBOSSABILITY = require('./KR/language/ko_KR/ScoreBossAbility.json');
const { MONSTER_EPIC_TYPE, formatEffectType, collectParamsFrom, resolveParam } = require('./utils');
const { getHotfixScoreBossBuffs } = require('./hotfix');

const blitz = {};
const previousBlitz = existsSync('./blitz.json') ? JSON.parse(readFileSync('./blitz.json', 'utf8')) : {};
const latestSeason = Math.max(...Object.values(SCOREBOSSCONTROL).map(season => season.Id));

for (const id in SCOREBOSSLEVEL) {
    const scoreBossLevel = SCOREBOSSLEVEL[id];
    if (!scoreBossLevel.SummonLevelUp || ["998", "999"].includes(id)) continue;

    const scoreSwitchRate = SCOREGETSWITCH[`${scoreBossLevel.ScoreGetSwitchGroup}001`]?.SwitchRate;
    const monster = MONSTER[scoreBossLevel.MonsterId];
    const monsterManual = MONSTERMANUAL[MONSTERSKIN[monster?.FAId]?.MonsterManual];
    const monsterValueTemplateAdjust = MONSTERVALUETEMPLETEADJUST[(monster?.Templete || scoreBossLevel.MonsterId)];
    const monsterValueTemplate = Object.values(MONSTERVALUETEMPLETE).filter(templete => templete.TemplateId === monsterValueTemplateAdjust?.TemplateId)?.[0];
    const monsterAttributeContact = MONSTERATTRIBUTECONTACT[scoreBossLevel.MonsterId];
    const monsterValueTemplateModify = Object.values(MONSTERVALUETEMPLETEMODIFY).filter(modify => modify.GroupId === monsterAttributeContact?.GroupId);
    const season = Object.values(SCOREBOSSCONTROL).find(season => season.LevelGroup.includes(+id))?.Id;

    if (previousBlitz[id] && season !== latestSeason) {
        blitz[id] = previousBlitz[id];
        continue;
    }

    blitz[id] = {
        id: scoreBossLevel.MonsterId,
        name: LANG_MONSTERMANUAL[monsterManual?.Name] || `${scoreBossLevel.MonsterId}`,
        season,
        icon: scoreBossLevel.Image.split('/').pop(),
        type: MONSTER_EPIC_TYPE[monster?.EpicLv],
        mechanic: [
            {
                name: LANG_SCOREBOSSGETCONTROL[SCOREBOSSGETCONTROL[scoreBossLevel.NonDamageScoreGet]?.Name],
                desc: getScoreBossGetControlDesc(scoreBossLevel.NonDamageScoreGet),
                descCN: getScoreBossGetControlDesc(scoreBossLevel.NonDamageScoreGet, 'CN'),
                descJP: getScoreBossGetControlDesc(scoreBossLevel.NonDamageScoreGet, 'JP'),
                descKR: getScoreBossGetControlDesc(scoreBossLevel.NonDamageScoreGet, 'KR'),
                icon: SCOREBOSSGETCONTROL[scoreBossLevel.NonDamageScoreGet]?.IconSource?.split('/')?.pop(),
            },
            {
                name: LANG_SCOREBOSSABILITY[SCOREBOSSABILITY[scoreBossLevel.ScoreBossAbility]?.Name],
                desc: getScoreBossAbilityDesc(scoreBossLevel.ScoreBossAbility),
                descCN: getScoreBossAbilityDesc(scoreBossLevel.ScoreBossAbility, 'CN'),
                descJP: getScoreBossAbilityDesc(scoreBossLevel.ScoreBossAbility, 'JP'),
                descKR: getScoreBossAbilityDesc(scoreBossLevel.ScoreBossAbility, 'KR'),
                icon: SCOREBOSSABILITY[scoreBossLevel.ScoreBossAbility]?.IconSource?.split('/')?.pop(),
                effectType: getBlitzEffectType(scoreBossLevel),
                buffIcon: getBlitzBuffIcon(scoreBossLevel),
            }
        ],
        weakTo: monsterValueTemplateAdjust?.WeakEET?.map(type => LANG_UITEXT[`UIText.T_Element_Attr_${type}.1`]) || ['None'],
        resistTo: LANG_UITEXT[`UIText.T_Element_Attr_${monsterValueTemplateAdjust?.EET}.1`] || 'None',
        damagePerScore: scoreSwitchRate,
        stat: monsterValueTemplate && monsterValueTemplateAdjust && monsterValueTemplateModify.map((modify, index) => {
            const cumulativeHpFix = monsterValueTemplateModify.slice(0, index + 1).reduce((sum, curr) => sum + (+curr.HpFix || 0), 0);
            const cumulativeAtkFix = monsterValueTemplateModify.slice(0, index + 1).reduce((sum, curr) => sum + (+curr.AtkFix || 0), 0);
            const cumulativeDefFix = monsterValueTemplateModify.slice(0, index + 1).reduce((sum, curr) => sum + (+curr.DefFix || 0), 0);
            const cumulativeToughnessFix = monsterValueTemplateModify.slice(0, index + 1).reduce((sum, curr) => sum + (+curr.ToughnessFix || 0), 0);
            const cumulativeEnvAmendFix = monsterValueTemplateModify.slice(0, index + 1).reduce((sum, curr) => sum + parseFloat((+curr.ENVAMENDFix || 0).toFixed(6)), 0);

            function cumulativeHp(index) {
                let index2 = 0;
                let totalHp = 0;
                while (index2 <= index) {
                    const cumulativeHpFixOfThisIndex = monsterValueTemplateModify.slice(0, index2 + 1).reduce((sum, curr) => sum + (+curr.HpFix || 0), 0);
                    totalHp += Math.floor((monsterValueTemplate.Hp * (1 + (monsterValueTemplateAdjust.HpRatio / 10000 || 0)) + (cumulativeHpFixOfThisIndex || 0) + (monsterValueTemplateAdjust.HpFix || 0)));
                    index2++;
                }
                return totalHp;
            }

            return {
                'Level': modify.Lv,
                'HP': Math.floor((monsterValueTemplate.Hp * (1 + (monsterValueTemplateAdjust.HpRatio / 10000 || 0)) + (cumulativeHpFix || 0) + (monsterValueTemplateAdjust.HpFix || 0))),
                'Cumulative HP': cumulativeHp(index),
                'Estimated Score Damage': scoreSwitchRate ? [Math.floor(cumulativeHp(index - 1) / scoreSwitchRate), Math.floor(cumulativeHp(index) / scoreSwitchRate)].map(value => value.toLocaleString()).join(' - ') : undefined,
                'ATK': Math.floor(monsterValueTemplate.Atk * (1 + (monsterValueTemplateAdjust.AtkRatio / 10000 || 0)) + (cumulativeAtkFix || 0) + (monsterValueTemplateAdjust.AtkFix || 0)),
                'DEF': Math.floor(monsterValueTemplate.Def * (1 + (monsterValueTemplateAdjust.DefRatio || 0)) + (cumulativeDefFix || 0) + (monsterValueTemplateAdjust.DefFix || 0)),
                'Environment Adjustment': `${parseFloat(((1 + (cumulativeEnvAmendFix || 0)) * 100).toFixed(4))}%`,
                'Hit Rate': monsterValueTemplate.HitRate / 100 + '%',
                'Attack Speed': monsterValueTemplate.AtkSpd / 100 + '%',
                'Aqua DMG': monsterValueTemplate.WEE / 100 + '%',
                'Ignis DMG': monsterValueTemplate.FEE / 100 + '%',
                'Terra DMG': monsterValueTemplate.SEE / 100 + '%',
                'Ventus DMG': monsterValueTemplate.AEE / 100 + '%',
                'Lux DMG': monsterValueTemplate.LEE / 100 + '%',
                'Umbra DMG': monsterValueTemplate.DEE / 100 + '%',
                'Mark DMG Taken': monsterValueTemplate.RCDMARKDMG / 100 + '%',
                'Resilience': Math.floor(monsterValueTemplate.Toughness * (1 + (monsterValueTemplateAdjust.ToughnessRatio / 10000 || 0)) + (cumulativeToughnessFix || 0) + (monsterValueTemplateAdjust.ToughnessFix || 0)) || undefined,
                'Aqua RES': monsterValueTemplateAdjust.WERFix,
                'Ignis RES': monsterValueTemplateAdjust.FERFix,
                'Terra RES': monsterValueTemplateAdjust.SERFix,
                'Ventus RES': monsterValueTemplateAdjust.AERFix,
                'Lux RES': monsterValueTemplateAdjust.LERFix,
                'Umbra RES': monsterValueTemplateAdjust.DERFix,
            }
        })
    }
}

writeFileSync('./blitz.json', JSON.stringify(blitz));

function getScoreBossGetControlDesc(id, lang = 'EN') {
    let result = LANG_SCOREBOSSGETCONTROL[SCOREBOSSGETCONTROL[id]?.Desc];

    switch (lang) {
        case 'CN':
            result = CN_SCOREBOSSGETCONTROL[SCOREBOSSGETCONTROL[id]?.Desc];
            break;
        case 'JP':
            result = JP_SCOREBOSSGETCONTROL[SCOREBOSSGETCONTROL[id]?.Desc];
            break;
        case 'KR':
            result = KR_SCOREBOSSGETCONTROL[SCOREBOSSGETCONTROL[id]?.Desc];
            break;
        default:
            result = LANG_SCOREBOSSGETCONTROL[SCOREBOSSGETCONTROL[id]?.Desc];
            break;
    }

    const params = collectParamsFrom(SCOREBOSSGETCONTROL[id]);
    const resolvedParams = resolveParam(params);

    resolvedParams.forEach((paramSet, index) => {
        const splitted = paramSet.toString().split('/');
        const paramValue = splitted[0];
        result = result.replaceAll(`&Param${index + 1}&`, paramValue);
    });

    return result;
}

function getScoreBossAbilityDesc(id, lang = 'EN') {
    let result = LANG_SCOREBOSSABILITY[SCOREBOSSABILITY[id]?.Desc];
    switch (lang) {
        case 'CN':
            result = CN_SCOREBOSSABILITY[SCOREBOSSABILITY[id]?.Desc];
            break;
        case 'JP':
            result = JP_SCOREBOSSABILITY[SCOREBOSSABILITY[id]?.Desc];
            break;
        case 'KR':
            result = KR_SCOREBOSSABILITY[SCOREBOSSABILITY[id]?.Desc];
            break;
        default:
            result = LANG_SCOREBOSSABILITY[SCOREBOSSABILITY[id]?.Desc];
            break;
    }
    const params = collectParamsFrom(SCOREBOSSABILITY[id]);
    const resolvedParams = resolveParam(params);

    resolvedParams.forEach((paramSet, index) => {
        const splitted = paramSet.toString().split('/');
        const paramValue = splitted[0];
        result = result.replaceAll(`&Param${index + 1}&`, paramValue);
    });

    return result;
}

function getBlitzBuffIds(scoreBossLevel) {
    const ability = SCOREBOSSABILITY[scoreBossLevel.ScoreBossAbility] || {};
    const effectIds = new Set();
    const buffIds = new Set();

    for (const value of Object.values(ability)) {
        if (typeof value !== 'string') continue;

        for (const param of value.split(';')) {
            const [type, , id] = param.split(',');
            if (!id) continue;

            if (type === 'EffectValue' || type === 'Effect') effectIds.add(+id);
            if (type === 'BuffValue' || type === 'Buff') buffIds.add(+id);
        }
    }

    for (const id of getHotfixScoreBossBuffs()[scoreBossLevel.ScoreBossAbility] || []) buffIds.add(id);

    const hasEffectParams = effectIds.size > 0;

    for (const id of buffIds) {
        if (EFFECTVALUE[id]) effectIds.add(id);
    }

    if (!hasEffectParams) {
        for (const id of buffIds) {
            const prefix = String(id).slice(0, 7);
            for (const effectId of Object.keys(EFFECTVALUE)) {
                if (effectId.startsWith(prefix)) effectIds.add(+effectId);
            }
        }
    }

    return { effectIds, buffIds };
}

function getBlitzEffectType(scoreBossLevel) {
    const { effectIds } = getBlitzBuffIds(scoreBossLevel);
    const ids = Object.keys(EFFECTVALUE).filter(effectId => effectIds.has(+effectId));
    const effectTypes = [];

    for (const effectId of ids) {
        let type = EFFECTVALUE[effectId].EffectTypeFirstSubtype;
        if (!type) type = EFFECTVALUE[EFFECTVALUE[effectId].EffectTypeParam1]?.EffectTypeFirstSubtype;
        const paramType = EFFECTVALUE[effectId].EffectTypeSecondSubtype;

        effectTypes.push(formatEffectType(effectId, type, paramType));
    }

    return [...new Set(effectTypes)];
}

function getBlitzBuffIcon(scoreBossLevel) {
    const { buffIds } = getBlitzBuffIds(scoreBossLevel);
    const ids = Object.keys(BUFF).filter(buffId => buffIds.has(+buffId));
    const buffIcons = [];

    for (const buffId of ids) {
        const icon = BUFF[buffId].Icon ? BUFF[buffId].Icon.split('/').pop() : 'No Icon'

        buffIcons.push(icon);
    }

    return [...new Set(buffIcons)];
}
