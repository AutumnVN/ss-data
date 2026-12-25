const { readFileSync } = require('fs');
const { tmpdir } = require('os');

const COMBO_SOURCE_FILE = `${tmpdir()}/comboSource.json`;
const HIT_SOURCE_FILE = `${tmpdir()}/hitSource.json`;
const HOTFIX_FILE = `${__dirname}/hotfix/out/Hotfix.decompiled.cs`;
const IGNORED_GROUP_IDS = new Set([997, 998, 999]);
const SPECIAL_GROUP_OWNERS = {
    ComboGroup_Char_PenguinDoll: '156',
    ComboGroup_Crystal: '159',
    ComboGroup_DevilSpeaker: '147',
    ComboGroup_IronMaiden: '149',
    ComboGroup_Monster_BigHeadGhost: '135',
    ComboGroup_Monster_BoomGhost: '135',
    ComboGroup_Monster_PeaShooter: '116',
    ComboGroup_Monster_UAV: '137',
    ComboGroup_Summon_119: '119',
    ComboGroup_Summon_11903: '119',
    ComboGroup_Summon_12301_Pet: '123',
    ComboGroup_Summon_13001_Pet: '130',
    ComboGroup_Summon_14101_Pet_Snake: '141',
    ComboGroup_Summon_14101_Pet_Tiger: '141',
    ComboGroup_Summon_15501_Pet_Black: '155',
    ComboGroup_Summon_15501_Pet_White: '155',
    ComboGroup_Summon_15801_Pet_Cannon: '158',
    ComboGroup_Summon_15801_Pet_Hero: '158',
    ComboGroup_Summon_15801_Pet_Queen: '158',
    ComboGroup_Summon_15801_Pet_Soldier: '158',
};
const SKIPPED_EVENT_TYPES = new Set(['Custom']);
const SKIPPED_TRIGGER_FIELDS = new Set(['type', 'start', 'end', 'triggerFateCardTheme']);
const SKIPPED_EVENT_FIELDS = new Set(['type', 'start', 'end', 'preconditionClip', 'triggerFateCardTheme']);

let comboSource = null;
let comboHitSources = null;
let hotfixFields = null;
let hotfixCustomAreas = null;
let hitSource = null;

const POOL_FIELDS = new Set([
    '156:comboTagList_NormalAttack',
    '157:comboTagList_NormalAttack',
    '140:comboTagList_NormalAttack_Tank_P4',
    '150:comboTagList_Skill_Laser_P3',
    '150:comboTagList_Skill_Laser_P3_P4',
    '121:comboTagListNormalAttackP23',
]);

const POOL_ACTION_POTENTIALS = {
    '140:comboTagList_NormalAttack_Tank_P4': {
        '140_Attack_Tank': [],
        '140_Attack_Tank_P04_2': [4],
        '140_Attack_Tank_P04_3': [4],
    },
    '150:comboTagList_Skill_Laser_P3': {
        '150_Main_Skill_B1': [],
        '150_Main_Skill_B2': [3],
        '150_Main_Skill_B3': [3],
    },
    '150:comboTagList_Skill_Laser_P3_P4': {
        '150_Main_Skill_2_C1': [4],
        '150_Main_Skill_2_C2': [3, 4],
        '150_Main_Skill_2_C3': [3, 4],
    },
};

const EXPLICIT_CHAINS = [
    { id: '139', tags: ['139_Skill_Main_1', '139_Skill_Main_2', '139_Skill_Main_3'], potentials: [] },
    { id: '144', tags: ['144_B2_Start', '144_B2_Attack', '144_B2_Connect'], potentials: [] },
    { id: '117', group: 'ComboGroup_Char_117', clips: ['ComboClip_Char_11701_Attack_1', 'ComboClip_Char_11701_Attack_2', 'ComboClip_Char_11701_Attack_3'], potentials: [] },
    { id: '119', group: 'ComboGroup_Summon_119', clips: ['ComboClip_Summon_11901_Attack_1', 'ComboClip_Summon_11901_Attack_2', 'ComboClip_Summon_11901_Attack_3'], potentials: [] },
    { id: '119', group: 'ComboGroup_Summon_11903', clips: ['ComboClip_Summon_11901_Attack_1', 'ComboClip_Summon_11901_Attack_2', 'ComboClip_Summon_11901_Attack_3'], potentials: [] },
];

const SKIPPED_COMBO_TAGS = {
    ComboGroup_Char_108: new Set(['Aim', 'Ultra_H6_TL_Loop', 'Ultra_H6_NoTL_Loop']),
    ComboGroup_Char_110_FenShen: new Set(['Idle_1', 'Idle_2', 'Idle_3', 'Idle_4', 'ceshi']),
    ComboGroup_Char_113: new Set(['Support_P21&23']),
    ComboGroup_Char_115: new Set(['Ultra_NoTL_P42']),
    ComboGroup_Char_117: new Set(['Skill_B1_Perk01']),
    ComboGroup_Char_132: new Set(['132_Attack_5_Special', '132_Main_Skill_S2_P04', '132_Main_Skill_S2_P02P04', '132_Ultra_TL_H6', '132_Ultra_NoTL_H6']),
    ComboGroup_Char_135: new Set(['135_Ultra_TL', '135_Ultra_NoTL']),
    ComboGroup_Char_139: new Set(['139_Ultra_Second']),
    ComboGroup_Char_143: new Set(['Ultra_TimelineOn_P41', 'Ultra_TimelineOff_P41', 'Atk_Qiang_1_P10', 'Atk_Qiang_2_P10', 'Atk_Qiang_3_P10', 'Atk_Qiang_4_P10']),
    ComboGroup_Char_150: new Set(['Attack_5_Strengthen']),
    ComboGroup_Char_156: new Set(['Atk_Shot2']),
    ComboGroup_Char_158: new Set(['Attack_Ultra_P41']),
    ComboGroup_Summon_14101_Pet_Snake: new Set(['P22_BuffSkill']),
    ComboGroup_Summon_15501_Pet_Black: new Set(['15501_Black_Aim', 'FadeIn', 'FadeOut']),
    ComboGroup_Summon_15501_Pet_White: new Set(['15501_White_Aim', '15501_Black_Out', 'FadeIn', 'FadeOut']),
};

const SKIPPED_COMBO_CLIPS = {
    ComboGroup_Char_103: new Set(['ComboClip_Char_103_Aim']),
};

function loadHotfixFields() {
    if (hotfixFields) return hotfixFields;

    const source = readFileSync(HOTFIX_FILE, 'utf8');
    const fields = [];
    let namespace = null;

    for (const line of source.split(/\r?\n/)) {
        const namespaceMatch = /^namespace ([\w.]+)/.exec(line);
        if (namespaceMatch) namespace = namespaceMatch[1];

        const ownerMatch = /^AIScript\.Character\._(\d{3})01$/.exec(namespace || '');
        if (!ownerMatch) continue;

        const fieldMatch = /^\s*public static readonly List<string> (comboTagList\w*) = new List<string> \{([^}]*)\};/.exec(line);
        if (!fieldMatch) continue;

        const tags = [...fieldMatch[2].matchAll(/"([^"]*)"/g)].map(match => match[1]);
        fields.push({ id: ownerMatch[1], name: fieldMatch[1], tags });
    }

    hotfixFields = fields;
    return fields;
}

function loadHotfixCustomAreas() {
    if (hotfixCustomAreas) return hotfixCustomAreas;

    const source = readFileSync(HOTFIX_FILE, 'utf8');
    const lines = source.split(/\r?\n/);
    const areas = new Map();
    let namespace = null;

    for (let index = 0; index < lines.length; index++) {
        const namespaceMatch = /^namespace ([\w.]+)/.exec(lines[index]);
        if (namespaceMatch) {
            namespace = namespaceMatch[1];
            continue;
        }

        const ownerMatch = /^AIScript\.Character\._(\d{3})01$/.exec(namespace || '');
        if (!ownerMatch) continue;

        if (!/^\s*(?:private|public|protected|internal)\s+(?:override\s+)?void OnCustomEvent\(string evt\)/.test(lines[index])) continue;

        const id = ownerMatch[1];
        let depth = 0;
        let started = false;
        let eventName = null;

        for (let cursor = index; cursor < lines.length; cursor++) {
            const line = lines[cursor];

            for (const char of line) {
                if (char === '{') {
                    depth++;
                    started = true;
                } else if (char === '}') {
                    depth--;
                }
            }

            if (cursor > index) {
                if (/\b(?:if|else\s+if)\s*\(/.test(line)) {
                    const eventMatch = /evt\.Equals\("([^"]+)"\)/.exec(line);
                    eventName = eventMatch ? eventMatch[1] : null;
                }

                if (eventName) {
                    const areaMatch = /PlayNormalArea\("([^"]+)"\)|ILRuntimeAPI\.PlayAreaEffect\([^,]+,\s*"([^"]+)"/.exec(line);
                    if (areaMatch) {
                        const key = `${id}:${eventName}`;
                        if (!areas.has(key)) areas.set(key, new Set());
                        areas.get(key).add(areaMatch[1] || areaMatch[2]);
                    }
                }
            }

            if (started && depth === 0) {
                index = cursor;
                break;
            }
        }
    }

    hotfixCustomAreas = areas;
    return areas;
}

function parseFieldPotentials(name) {
    const match = /P(\d+(?:_P\d+)*)$/.exec(name);
    if (!match) return [];
    return match[1].split('_P').map(Number);
}

function resolveClipChain(actions, clips) {
    return clips.map((clipName) => {
        const index = actions.findIndex(action => action.clips.some(clip => clip.name === clipName));
        if (index < 0) throw new Error(`Missing chain clip ${clipName}`);
        return index;
    });
}

function resolve111Chains(actions) {
    const find = (predicate, label) => {
        const index = actions.findIndex(predicate);
        if (index < 0) throw new Error(`Missing 111 chain action ${label}`);
        return index;
    };
    const clipName = action => action.clips[0].name;
    const bulletPrefab = action => {
        for (const clip of action.clips) {
            for (const event of clip.events || []) {
                if (event.bulletPrefab) return event.bulletPrefab;
            }
        }
        return null;
    };

    const atk1 = find(action => clipName(action) === 'ComboClip_Char_111_Attack_1' && bulletPrefab(action) === 'Bullet_11101_Attack_1', 'Attack_1');
    const atk2 = find(action => clipName(action) === 'ComboClip_Char_111_Attack_2' && bulletPrefab(action) === 'Bullet_11101_Attack_2', 'Attack_2');
    const atk3 = find(action => clipName(action) === 'ComboClip_Char_111_Attack_3' && !action.tag, 'Attack_3');
    const atk3P6 = find(action => clipName(action) === 'ComboClip_Char_111_Attack_3' && action.tag === 'A', 'Attack_3_P06');
    const atk1P5 = find(action => clipName(action) === 'ComboClip_Char_111_Attack_1' && bulletPrefab(action) === 'Bullet_11101_Attack_1_P05', 'Attack_1_P05');
    const atk2P5 = find(action => clipName(action) === 'ComboClip_Char_111_Attack_2' && bulletPrefab(action) === 'Bullet_11101_Attack_2_P05', 'Attack_2_P05');

    return [
        { actions: [atk1, atk2, atk3], potentials: [] },
        { actions: [atk1P5, atk2P5, atk3], potentials: [5] },
        { actions: [atk1, atk2, atk3P6], potentials: [6] },
        { actions: [atk1P5, atk2P5, atk3P6], potentials: [5, 6] },
    ];
}

function buildGroupChains(groupKey, id, actions) {
    const tagIndexes = new Map();
    actions.forEach((action, index) => {
        if (action.tag) tagIndexes.set(action.tag, index);
    });

    const chains = [];
    const pools = [];
    const seenChains = new Set();
    const seenPools = new Set();

    for (const field of loadHotfixFields()) {
        if (field.id !== id) continue;
        if (field.tags.some(tag => !tagIndexes.has(tag))) continue;

        const indices = field.tags.map(tag => tagIndexes.get(tag));
        const potentials = parseFieldPotentials(field.name);

        if (POOL_FIELDS.has(`${id}:${field.name}`)) {
            const unique = [...new Set(indices)];
            const signature = JSON.stringify([unique, potentials]);
            if (seenPools.has(signature)) continue;
            seenPools.add(signature);
            const explicit = POOL_ACTION_POTENTIALS[`${id}:${field.name}`];
            const actionPotentials = {};
            for (const index of unique) {
                const actionPotentialsForTag = explicit?.[actions[index].tag];
                actionPotentials[index] = actionPotentialsForTag || potentials;
            }
            pools.push({ actions: unique, tags: field.tags, potentials, actionPotentials });
        } else {
            const signature = JSON.stringify([indices, potentials]);
            if (seenChains.has(signature)) continue;
            seenChains.add(signature);
            chains.push({ actions: indices, tags: field.tags, potentials });
        }
    }

    for (const spec of EXPLICIT_CHAINS) {
        if (spec.id !== id) continue;
        if (spec.group && spec.group !== groupKey) continue;

        let indices;
        if (spec.tags) {
            if (spec.tags.some(tag => !tagIndexes.has(tag))) continue;
            indices = spec.tags.map(tag => tagIndexes.get(tag));
        } else if (spec.clips) {
            indices = resolveClipChain(actions, spec.clips);
        }

        const signature = JSON.stringify([indices, spec.potentials]);
        if (seenChains.has(signature)) continue;
        seenChains.add(signature);
        chains.push({
            actions: indices,
            tags: indices.map(index => actions[index].tag || ''),
            potentials: spec.potentials,
        });
    }

    if (groupKey === 'ComboGroup_Char_111') {
        for (const spec of resolve111Chains(actions)) {
            const signature = JSON.stringify([spec.actions, spec.potentials]);
            if (seenChains.has(signature)) continue;
            seenChains.add(signature);
            chains.push({
                actions: spec.actions,
                tags: spec.actions.map(index => actions[index].tag || ''),
                potentials: spec.potentials,
            });
        }
    }

    return { chains, pools };
}

function loadComboSource() {
    if (comboSource) return comboSource;

    try {
        comboSource = JSON.parse(readFileSync(COMBO_SOURCE_FILE, 'utf8'));
    } catch {
        comboSource = {};
    }

    return comboSource;
}

function parseGroupKey(key) {
    if (SPECIAL_GROUP_OWNERS[key]) return { id: SPECIAL_GROUP_OWNERS[key], suffix: null };

    const match = /^ComboGroup_Char_(\d{3})(?:_(.+))?$/.exec(key);
    if (!match) return null;

    const id = match[1];
    if (IGNORED_GROUP_IDS.has(+id)) return null;

    return { id, suffix: match[2] };
}

function pickSkinEvents(skins, id) {
    if (!skins) return [];

    const keys = Object.keys(skins);
    if (!keys.length) return [];

    if (skins[`${id}01`]) return skins[`${id}01`];
    if (skins['0']) return skins['0'];
    if (keys.length === 1) return skins[keys[0]];

    return [];
}

function pickEventGroup(clip, tagString) {
    const match = /^(\d+):(.*)$/.exec(tagString);
    if (!match) return null;

    const index = +match[1];
    if (index === 0) return null;

    const tag = match[2];
    const groups = clip.eventGroups || [];

    return groups.find(group => group.tag === tag) || groups[index - 1] || null;
}

function getClipEvents(clip, link, id) {
    const tagString = link.eventGroupTag;
    if (tagString && !/^0:/.test(tagString)) {
        const eventGroup = pickEventGroup(clip, tagString);
        return eventGroup ? pickSkinEvents(eventGroup.skins, id) : [];
    }

    return pickSkinEvents(clip.skins, id);
}

function isGameplayAction(combo) {
    return !(combo.actionTag || '').startsWith('Prologue_');
}

function isSkippedCombo(groupKey, combo) {
    if (SKIPPED_COMBO_TAGS[groupKey]?.has(combo.actionTag)) return true;
    const skippedClips = SKIPPED_COMBO_CLIPS[groupKey];
    if (!skippedClips) return false;
    return (combo.clips || []).some(link => skippedClips.has(link.name));
}

function roundSeconds(value) {
    return +value.toFixed(4);
}

function formatSeconds(value) {
    return `${roundSeconds(value)}s`;
}

function formatComboShape(event) {
    if (!event.shape) return null;

    if (event.shape === 'rectangle') {
        if (event.width === undefined || event.length === undefined) return 'Rectangle';
        return `Rectangle (${event.width} x ${event.length})`;
    }

    if (event.shape === 'fan') {
        if (event.radius === undefined || event.angle === undefined) return 'Fan';
        const inner = event.innerRadius ? `, inner ${event.innerRadius}` : '';
        return `Fan (radius ${event.radius}${inner}, ${event.angle}°)`;
    }

    return event.radius === undefined ? 'Circle' : `Circle (radius ${event.radius})`;
}

function isSkippedEvent(event) {
    if (SKIPPED_EVENT_TYPES.has(event.type)) return true;

    if (event.type === 'TriggerCharGamePlayLogicCommonEvent') {
        return Object.keys(event).every(key => SKIPPED_TRIGGER_FIELDS.has(key));
    }

    return false;
}

function loadHitSource() {
    if (hitSource) return hitSource;

    const data = JSON.parse(readFileSync(HIT_SOURCE_FILE, 'utf8'));
    const byRef = new Map();
    const byName = new Map();

    for (const [id, entry] of Object.entries(data)) {
        for (const source of entry.sources || []) {
            if (source.ref) {
                if (!byRef.has(source.ref)) byRef.set(source.ref, new Set());
                byRef.get(source.ref).add(id);
            }
            if (source.name) {
                if (!byName.has(source.name)) byName.set(source.name, new Set());
                byName.get(source.name).add(id);
            }
        }
    }

    hitSource = { byRef, byName };
    return hitSource;
}

function getShootHitDamageId(event) {
    const { byRef, byName } = loadHitSource();
    const ref = event.bulletPrefabRef || event.bulletPrefabUnresolved;
    const refIds = ref && byRef.get(ref);
    if (refIds?.size === 1) return +[...refIds][0];

    const nameIds = event.bulletPrefab && byName.get(event.bulletPrefab);
    if (nameIds?.size === 1) return +[...nameIds][0];

    return undefined;
}

function getAreaEffectHitDamageId(prefab) {
    const { byName } = loadHitSource();
    const ids = byName.get(prefab);
    if (ids?.size === 1) return +[...ids][0];
    return undefined;
}

function resolveCustomEvent(event, id) {
    if (event.type !== 'Custom') return event;

    const name = event.name || event.tag;
    if (!name) return null;

    const prefabs = loadHotfixCustomAreas().get(`${id}:${name}`);
    if (prefabs?.size !== 1) return null;

    const prefab = [...prefabs][0];
    const resolved = { type: 'AreaEffect', areaEffectPrefab: prefab };
    if (event.start !== undefined) resolved.start = event.start;
    if (event.end !== undefined) resolved.end = event.end;

    const hitDamageId = getAreaEffectHitDamageId(prefab);
    if (hitDamageId !== undefined) resolved.hitDamageId = hitDamageId;

    return resolved;
}

function compactEvent(event, seconds) {
    const compact = { type: event.type };

    if (event.start !== undefined) {
        compact.start = roundSeconds(event.start * seconds);

        if (event.end !== undefined) {
            const end = roundSeconds(event.end * seconds);
            if (end !== compact.start) compact.end = end;
        }
    }

    for (const [key, value] of Object.entries(event)) {
        if (SKIPPED_EVENT_FIELDS.has(key) || key.endsWith('Ref') || key.endsWith('Unresolved')) continue;
        compact[key] = value;
    }

    if (event.type === 'Shoot') {
        const hitDamageId = getShootHitDamageId(event);
        if (hitDamageId !== undefined) compact.hitDamageId = hitDamageId;
    }

    return compact;
}

function buildClip(group, link, id) {
    const clip = group.clips[link.name];
    if (!clip) return null;

    const seconds = clip.animationLength / clip.playSpeed;
    const built = {
        name: link.name,
        duration: roundSeconds(seconds),
    };

    if (clip.sendSkillAllowOtherSkillExecute) built.otherSkill = roundSeconds(clip.allowOtherSkillNormalizedTime * seconds);

    const events = [];

    for (const rawEvent of getClipEvents(clip, link, id)) {
        const event = resolveCustomEvent(rawEvent, id);
        if (!event || isSkippedEvent(event)) continue;
        events.push(compactEvent(event, seconds));
    }

    events.sort((a, b) => (a.start ?? 0) - (b.start ?? 0));
    if (events.length) built.events = events;

    return built;
}

function buildComboData(characterIds) {
    const source = loadComboSource();
    const data = {};

    for (const groupKey of Object.keys(source).sort()) {
        const parsed = parseGroupKey(groupKey);
        if (!parsed || !characterIds.has(parsed.id)) continue;

        const group = source[groupKey];
        const actions = [];
        const seen = new Set();

        for (const combo of group.combos || []) {
            if (!isGameplayAction(combo) || isSkippedCombo(groupKey, combo)) continue;

            const clips = [];

            for (const link of combo.clips || []) {
                const clip = buildClip(group, link, parsed.id);
                if (clip) clips.push(clip);
            }

            if (!clips.length) continue;

            const action = {};
            if (combo.actionTag) action.tag = combo.actionTag;
            if (combo.loop) action.loop = true;
            action.clips = clips;

            const signature = JSON.stringify(action);
            if (seen.has(signature)) continue;
            seen.add(signature);
            actions.push(action);
        }

        if (!actions.length) continue;

        const { chains, pools } = buildGroupChains(groupKey, parsed.id, actions);
        (data[parsed.id] || (data[parsed.id] = { groups: [] })).groups.push({
            name: groupKey,
            actions,
            chains,
            pools,
        });
    }

    return data;
}

function formatComboHitSource(entry, duration) {
    const parts = [];
    const shape = formatComboShape(entry.event);
    if (shape) parts.push(shape);

    const flags = entry.event.hitFlags || [];
    if (flags.length) parts.push(flags.join(', '));

    const count = entry.starts.length;
    const start = Math.min(...entry.starts);
    const end = Math.max(...entry.ends);
    const label = count === 1 ? 'hit' : `${count} hits`;
    const timing = end > start
        ? `${label} ${formatSeconds(start)}–${formatSeconds(end)}`
        : `${label} at ${formatSeconds(start)}`;
    parts.push(`${timing} (clip ${formatSeconds(duration)})`);

    return `Combo: ${parts.join(', ')}`;
}

function buildComboHitSources() {
    const source = loadComboSource();
    const map = new Map();

    for (const groupKey of Object.keys(source).sort()) {
        const parsed = parseGroupKey(groupKey);
        if (!parsed) continue;

        const group = source[groupKey];

        for (const combo of group.combos || []) {
            if (!isGameplayAction(combo) || isSkippedCombo(groupKey, combo)) continue;

            for (const link of combo.clips || []) {
                const clip = group.clips[link.name];
                if (!clip) continue;

                const seconds = clip.animationLength / clip.playSpeed;
                const duration = roundSeconds(seconds);
                const tagKey = link.eventGroupTag || '';
                const grouped = new Map();

                for (const event of getClipEvents(clip, link, parsed.id)) {
                    if (event.hitDamageId === undefined || event.start === undefined) continue;

                    const id = String(event.hitDamageId);
                    const flags = (event.hitFlags || []).join(',');
                    const shapeKey = [event.shape, event.radius, event.innerRadius, event.angle, event.width, event.length, flags].join('|');
                    const key = `${groupKey}|${link.name}|${tagKey}|${id}|${shapeKey}`;

                    let entry = grouped.get(key);
                    if (!entry) {
                        entry = { id, event, starts: [], ends: [] };
                        grouped.set(key, entry);
                    }

                    entry.starts.push(roundSeconds(event.start * seconds));
                    entry.ends.push(roundSeconds((event.end ?? event.start) * seconds));
                }

                for (const entry of grouped.values()) {
                    const line = formatComboHitSource(entry, duration);
                    const lines = map.get(entry.id) || [];
                    if (!lines.includes(line)) lines.push(line);
                    map.set(entry.id, lines);
                }
            }
        }
    }

    return map;
}

function getComboHitSources(hitDamageId) {
    if (!comboHitSources) comboHitSources = buildComboHitSources();
    return comboHitSources.get(String(hitDamageId)) || [];
}

module.exports = { buildComboData, getComboHitSources };
