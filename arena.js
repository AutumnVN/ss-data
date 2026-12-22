const { writeFileSync } = require('fs');
const { MONSTER_EPIC_TYPE } = require('./utils');
const INFINITYTOWER = require('./EN/bin/InfinityTower.json');
const INFINITYTOWERDIFFICULTY = require('./EN/bin/InfinityTowerDifficulty.json');
const INFINITYTOWERFLOOR = require('./EN/bin/InfinityTowerFloor.json');
const INFINITYTOWERAFFIX = require('./EN/bin/InfinityTowerAffix.json');
const INFINITYTOWERSEASONCONTROL = require('./EN/bin/InfinityTowerSeasonControl.json');
const INFINITYTOWERSEASONSTAGE = require('./EN/bin/InfinityTowerSeasonStage.json');
const INFINITYTOWERSEASONFLOOR = require('./EN/bin/InfinityTowerSeasonFloor.json');
const INFINITYTOWERSEASONSCOREPHASE = require('./EN/bin/InfinityTowerSeasonScorePhase.json');
const INFINITYTOWERSEASONSCORESWITCH = require('./EN/bin/infinityTowerSeasonScoreSwitch.json');
const PREVIEWMONSTERGROUP = require('./EN/bin/PreviewMonsterGroup.json');
const MONSTER = require('./EN/bin/Monster.json');
const MONSTERMANUAL = require('./EN/bin/MonsterManual.json');
const MONSTERSKIN = require('./EN/bin/MonsterSkin.json');
const MONSTERVALUETEMPLETE = require('./EN/bin/MonsterValueTemplete.json');
const MONSTERVALUETEMPLETEADJUST = require('./EN/bin/MonsterValueTempleteAdjust.json');
const UITEXT = require('./EN/bin/UIText.json');
const LANG_INFINITYTOWER = require('./EN/language/en_US/InfinityTower.json');
const LANG_INFINITYTOWERDIFFICULTY = require('./EN/language/en_US/InfinityTowerDifficulty.json');
const LANG_INFINITYTOWERAFFIX = require('./EN/language/en_US/InfinityTowerAffix.json');
const LANG_INFINITYTOWERSEASONCONTROL = require('./EN/language/en_US/InfinityTowerSeasonControl.json');
const LANG_INFINITYTOWERSEASONSTAGE = require('./EN/language/en_US/InfinityTowerSeasonStage.json');
const LANG_UITEXT = require('./EN/language/en_US/UIText.json');
const LANG_MONSTERMANUAL = require('./EN/language/en_US/MonsterManual.json');

const arena = {};

for (const arenaGroupId in INFINITYTOWER) {
    const arenaDiff = getArenaDiff(arenaGroupId);
    arena[arenaGroupId] = {
        name: LANG_INFINITYTOWER[INFINITYTOWER[arenaGroupId].Name],
        icon: INFINITYTOWER[arenaGroupId].Bg.split('/').pop(),
        weakTo: LANG_UITEXT[`UIText.T_Element_Attr_${INFINITYTOWER[arenaGroupId].ElementType}.1`],
        openDayDesc: LANG_UITEXT[UITEXT[INFINITYTOWER[arenaGroupId].OpenDayDesc].Text],
        openDay: INFINITYTOWER[arenaGroupId].OpenDay.map(day => ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][day]),
        diff: arenaDiff,
    };

    if (!arenaDiff.length) {
        const seasonControlIds = Object.keys(INFINITYTOWERSEASONCONTROL);
        arena[arenaGroupId].seasons = seasonControlIds.map(controlId => getArenaSeason(controlId));
    }
}

writeFileSync('./arena.json', JSON.stringify(arena));

function getArenaDiff(arenaGroupId) {
    const arenaDiffIds = Object.keys(INFINITYTOWERDIFFICULTY).filter(key => INFINITYTOWERDIFFICULTY[key].TowerId === +arenaGroupId);

    return arenaDiffIds.map(arenaDiffKey => ({
        name: LANG_INFINITYTOWERDIFFICULTY[INFINITYTOWERDIFFICULTY[arenaDiffKey].Name],
        floor: getArenaFloor(arenaDiffKey),
    }));
}

function getArenaFloor(arenaDiffKey) {
    const arenaFloorIds = Object.keys(INFINITYTOWERFLOOR).filter(key => arenaDiffKey * 10 + 1 <= +key && +key <= arenaDiffKey * 10 + 10);

    return arenaFloorIds.map((arenaFloorId, index) => ({
        name: `Floor ${index + 1}`,
        mechanic: INFINITYTOWERFLOOR[arenaFloorId].AffixId.map(affixId => getArenaAffix(affixId)),
        monster: getArenaMonster(INFINITYTOWERFLOOR[arenaFloorId].PreviewMonsterGroupId, INFINITYTOWERFLOOR[arenaFloorId].MonsterLv, INFINITYTOWERFLOOR[arenaFloorId].Stage),
    }));
}

function getArenaAffix(affixId) {
    let desc = LANG_INFINITYTOWERAFFIX[INFINITYTOWERAFFIX[affixId].Desc];

    for (let i = 1; i < 10; i++) {
        desc = desc.replaceAll(`{${i}}`, INFINITYTOWERAFFIX[affixId][`Param${i}`]);
    }

    return {
        name: LANG_INFINITYTOWERAFFIX[INFINITYTOWERAFFIX[affixId].Name],
        desc,
    }
}

function getArenaMonster(previewMonsterGroupId, monsterLv, stage, scoreSwitch) {
    const monsterIds = PREVIEWMONSTERGROUP[previewMonsterGroupId].MonsterIds;

    monsterIds.sort((a, b) => {
        const epicDiff = MONSTER[a].EpicLv - MONSTER[b].EpicLv;
        return epicDiff !== 0 ? epicDiff : a - b;
    });

    return monsterIds.map(monsterId => {
        const monster = MONSTER[monsterId];
        const skin = MONSTERSKIN[monster.FAId];
        const manualId = skin.MonsterManual ?? getModelManualId(skin);
        const monsterManual = MONSTERMANUAL[manualId];
        const monsterValueTemplateAdjust = MONSTERVALUETEMPLETEADJUST[monster.Templete];
        const monsterValueTemplate = MONSTERVALUETEMPLETE[Object.keys(MONSTERVALUETEMPLETE).filter(key => key === `${monsterValueTemplateAdjust.TemplateId * 1000 + monsterLv * 10 + stage}`)[0]];

        return {
            name: LANG_MONSTERMANUAL[monsterManual.Name],
            icon: monsterManual.Icon.split('/').pop(),
            type: MONSTER_EPIC_TYPE[monster.EpicLv],
            weakTo: monsterValueTemplateAdjust.WeakEET?.map(type => LANG_UITEXT[`UIText.T_Element_Attr_${type}.1`]) || ['None'],
            resistTo: LANG_UITEXT[`UIText.T_Element_Attr_${monsterValueTemplateAdjust.EET}.1`],
            ...(scoreSwitch ? { scoreSwitchRate: scoreSwitch[monsterId] } : {}),
            stat: {
                'HP': Math.floor(monsterValueTemplate.Hp * (1 + (monsterValueTemplateAdjust.HpRatio / 10000 || 0)) + (monsterValueTemplateAdjust.HpFix || 0)),
                'ATK': Math.floor(monsterValueTemplate.Atk * (1 + (monsterValueTemplateAdjust.AtkRatio / 10000 || 0)) + (monsterValueTemplateAdjust.AtkFix || 0)),
                'DEF': monsterValueTemplate.Def,
                'Hit Rate': monsterValueTemplate.HitRate / 100 + '%',
                'Attack Speed': monsterValueTemplate.AtkSpd / 100 + '%',
                'Aqua DMG': monsterValueTemplate.WEE / 100 + '%',
                'Ignis DMG': monsterValueTemplate.FEE / 100 + '%',
                'Terra DMG': monsterValueTemplate.SEE / 100 + '%',
                'Ventus DMG': monsterValueTemplate.AEE / 100 + '%',
                'Lux DMG': monsterValueTemplate.LEE / 100 + '%',
                'Umbra DMG': monsterValueTemplate.DEE / 100 + '%',
                'Mark DMG Taken': monsterValueTemplate.RCDMARKDMG / 100 + '%',
                'Resilience': Math.floor(monsterValueTemplate.Toughness * (1 + (monsterValueTemplateAdjust.ToughnessRatio / 10000 || 0)) + (monsterValueTemplateAdjust.ToughnessFix || 0)) || undefined,
                'Aqua RES': monsterValueTemplateAdjust.WERFix,
                'Ignis RES': monsterValueTemplateAdjust.FERFix,
                'Terra RES': monsterValueTemplateAdjust.SERFix,
                'Ventus RES': monsterValueTemplateAdjust.AERFix,
                'Lux RES': monsterValueTemplateAdjust.LERFix,
                'Umbra RES': monsterValueTemplateAdjust.DERFix,
            },
        };
    });
}

function getModelManualId(skin) {
    const manualIds = new Set(Object.values(MONSTERSKIN)
        .filter(other => other.MonsterManual && other.Model === skin.Model)
        .map(other => other.MonsterManual));

    if (manualIds.size !== 1) {
        throw new Error(`Ambiguous MonsterManual for skin ${skin.Id} (${skin.Model}): ${[...manualIds].join(', ')}`);
    }

    return [...manualIds][0];
}

function getArenaSeason(controlId) {
    const control = INFINITYTOWERSEASONCONTROL[controlId];

    return {
        id: control.Id,
        name: LANG_INFINITYTOWERSEASONCONTROL[control.Name],
        scoreRules: getArenaSeasonScoreRules(controlId),
        scorePhases: getArenaSeasonScorePhases(controlId),
        diff: getArenaSeasonStages(controlId),
    };
}

function getArenaSeasonScoreRules(controlId) {
    const control = INFINITYTOWERSEASONCONTROL[controlId];
    const floor = Object.values(INFINITYTOWERSEASONFLOOR).find(floor => INFINITYTOWERSEASONSTAGE[floor.GroupId].GroupId === control.StageGroupId);
    const battle = INFINITYTOWERFLOOR[floor.FloorId];

    return {
        normalScore: floor.NormalScore,
        eliteScore: floor.EliteScore,
        bossScore: floor.BossScore ?? 0,
        limitTime: battle.LimitTime,
    };
}

function getArenaSeasonStages(controlId) {
    const stageGroupId = INFINITYTOWERSEASONCONTROL[controlId].StageGroupId;

    return Object.values(INFINITYTOWERSEASONSTAGE)
        .filter(stage => stage.GroupId === stageGroupId)
        .sort((a, b) => a.StageOrder - b.StageOrder)
        .map(stage => ({
            id: stage.Id,
            name: LANG_INFINITYTOWERSEASONSTAGE[stage.Name].replace(/\{(\d+)\}/g, '$1'),
            floor: getArenaSeasonFloors(stage.Id),
        }));
}

function getArenaSeasonFloors(stageId) {
    return Object.values(INFINITYTOWERSEASONFLOOR)
        .filter(floor => floor.GroupId === stageId)
        .sort((a, b) => a.FloorOrder - b.FloorOrder)
        .map(floor => {
            const battle = INFINITYTOWERFLOOR[floor.FloorId];
            const scoreSwitch = Object.fromEntries(
                Object.values(INFINITYTOWERSEASONSCORESWITCH)
                    .filter(scoreSwitch => scoreSwitch.GroupId === floor.ScoreGetSwitchGroup)
                    .map(scoreSwitch => [scoreSwitch.MonsterID, scoreSwitch.SwitchRate]),
            );

            return {
                id: floor.Id,
                name: `Floor ${floor.FloorOrder}`,
                mechanic: battle.AffixId.map(affixId => getArenaAffix(affixId)),
                monster: getArenaMonster(battle.PreviewMonsterGroupId, battle.MonsterLv, battle.Stage, scoreSwitch),
            };
        });
}

function getArenaSeasonScorePhases(controlId) {
    const control = INFINITYTOWERSEASONCONTROL[controlId];
    const phaseGroupIds = new Set(
        Object.values(INFINITYTOWERSEASONFLOOR)
            .filter(floor => INFINITYTOWERSEASONSTAGE[floor.GroupId].GroupId === control.StageGroupId)
            .map(floor => floor.ScorePhaseGroupId),
    );

    return [...phaseGroupIds].flatMap(phaseGroupId =>
        Object.values(INFINITYTOWERSEASONSCOREPHASE)
            .filter(phase => phase.GroupId === phaseGroupId)
            .sort((a, b) => a.PhaseOrder - b.PhaseOrder)
            .map(phase => ({
                timeStart: phase.TimeStart,
                scoreMultiplier: phase.ScoreMultiplier,
                timeScoreMultiplier: phase.TimeScoreMultiplier,
            })),
    );
}
