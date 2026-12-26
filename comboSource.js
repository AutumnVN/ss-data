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
const SKIPPED_TRIGGER_FIELDS = new Set(['type', 'start', 'end', 'triggerFateCardTheme']);
const SKIPPED_EVENT_FIELDS = new Set(['type', 'start', 'end', 'preconditionClip', 'triggerFateCardTheme']);

let comboSource = null;
let comboHitSources = null;
let hotfixFields = null;
let hotfixCustomEvents = null;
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

function hotfixBlockEnd(lines, startLine, limit) {
    let depth = 0;
    let started = false;
    let end = startLine;
    for (let index = startLine; index <= limit; index++) {
        for (const char of lines[index]) {
            if (char === '{') {
                depth++;
                started = true;
            } else if (char === '}') {
                depth--;
            }
        }
        if (started && depth === 0) {
            end = index;
            break;
        }
    }
    return end;
}

function parseHotfixStringLiterals(text) {
    return [...text.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map(match => match[1].replace(/\\"/g, '"'));
}

function parseHotfixNamespaces(lines) {
    const namespaces = [];
    let current = null;
    for (let index = 0; index < lines.length; index++) {
        const match = /^namespace ([\w.]+)/.exec(lines[index]);
        if (!match) continue;
        current = { name: match[1], start: index };
        namespaces.push(current);
    }
    for (let index = 0; index < namespaces.length; index++) {
        namespaces[index].end = index + 1 < namespaces.length ? namespaces[index + 1].start : lines.length;
    }
    return namespaces;
}

function parseHotfixClasses(lines, start, end) {
    const classes = [];
    for (let index = start; index < end; index++) {
        const match = /^\t(?:public|private|protected|internal)?\s*(?:static\s+|abstract\s+|sealed\s+|partial\s+)*class\s+(\w+)(?:<[^>]*>)?(?:\s*:\s*([\w.]+))?/.exec(lines[index]);
        if (!match) continue;
        const classEnd = hotfixBlockEnd(lines, index, end);
        classes.push({ name: match[1], baseName: match[2] || null, start: index, end: classEnd });
        index = classEnd;
    }
    return classes;
}

function parseHotfixNumberLiteral(expr) {
    let text = expr.trim();
    for (let depth = 0; depth < 4; depth++) {
        const wrapped = /^(?:FP|FDP)\.op_Implicit\s*\((.*)\)$/.exec(text);
        if (!wrapped) break;
        text = wrapped[1].trim();
    }
    const match = /^(-?\d+(?:\.\d+)?)[fFdD]?$/.exec(text);
    return match ? +match[1] : null;
}

function parseHotfixFields(lines, cls) {
    const fields = {
        strings: new Map(), lists: new Map(), dicts: new Map(), intDicts: new Map(), ints: new Map(), numbers: new Map(), vectors: new Map(),
        hitConfigs: new Map(), intListDicts: new Map(), numberExprs: new Map(), intExprs: new Map(), hitConfigExprs: new Map(),
        declared: { strings: new Set(), ints: new Set(), numbers: new Set(), hitConfigs: new Set() },
    };
    for (let index = cls.start; index <= cls.end; index++) {
        const line = lines[index];
        const stringMatch = /^\s*(?:private|public|protected|internal)?\s*(?:static\s+|readonly\s+|const\s+)*string\s+(\w+)\s*=\s*(.+);\s*$/.exec(line);
        if (stringMatch && /^"/.test(stringMatch[2].trim())) {
            fields.declared.strings.add(stringMatch[1]);
            if (!fields.strings.has(stringMatch[1])) fields.strings.set(stringMatch[1], new Set());
            for (const value of parseHotfixStringLiterals(stringMatch[2])) fields.strings.get(stringMatch[1]).add(value);
            continue;
        }
        const intMatch = /^\s*(?:private|public|protected|internal)?\s*(?:static\s+|readonly\s+|const\s+)*int\s+(\w+)\s*=\s*(-?\d+)\s*;/.exec(line);
        if (intMatch) {
            fields.declared.ints.add(intMatch[1]);
            if (!fields.ints.has(intMatch[1])) fields.ints.set(intMatch[1], new Set());
            fields.ints.get(intMatch[1]).add(+intMatch[2]);
            continue;
        }
        const numberMatch = /^\s*(?:private|public|protected|internal)?\s*(?:static\s+|readonly\s+|const\s+)*(?:FP|float|double)\s+(\w+)\s*=\s*(.+);\s*$/.exec(line);
        if (numberMatch) {
            fields.declared.numbers.add(numberMatch[1]);
            const value = parseHotfixNumberLiteral(numberMatch[2]);
            if (value !== null) {
                if (!fields.numbers.has(numberMatch[1])) fields.numbers.set(numberMatch[1], new Set());
                fields.numbers.get(numberMatch[1]).add(value);
            }
            continue;
        }
        const stringDecl = /^\t\t(?:private|public|protected|internal)\s+(?:static\s+|readonly\s+|const\s+)*string\s+(\w+)\s*;\s*$/.exec(line);
        if (stringDecl) {
            fields.declared.strings.add(stringDecl[1]);
            continue;
        }
        const intDecl = /^\t\t(?:private|public|protected|internal)\s+(?:static\s+|readonly\s+|const\s+)*(?:int|long|short|byte)\s+(\w+)\s*;\s*$/.exec(line);
        if (intDecl) {
            fields.declared.ints.add(intDecl[1]);
            continue;
        }
        const numberDecl = /^\t\t(?:private|public|protected|internal)\s+(?:static\s+|readonly\s+|const\s+)*(?:FP|float|double)\s+(\w+)\s*;\s*$/.exec(line);
        if (numberDecl) {
            fields.declared.numbers.add(numberDecl[1]);
            continue;
        }
        const hitConfigDecl = /^\t\t(?:private|public|protected|internal)\s+(?:static\s+|readonly\s+)*[\w.<>]*(?:AreaHitConfig|HitConfig)\s+(\w+)\s*;\s*$/.exec(line);
        if (hitConfigDecl) {
            fields.declared.hitConfigs.add(hitConfigDecl[1]);
            continue;
        }
        const vectorMatch = /^\s*(?:private|public|protected|internal)?\s*(?:static\s+|readonly\s+)*TSVector\s+(\w+)\s*=\s*new TSVector\s*\(([^)]+)\)\s*;/.exec(line);
        if (vectorMatch) {
            const parts = splitHotfixArgs(vectorMatch[2]).map(parseHotfixNumberLiteral);
            if (parts.length === 3 && parts.every(value => value !== null)) fields.vectors.set(vectorMatch[1], { x: parts[0], y: parts[1], z: parts[2] });
            continue;
        }
        const listMatch = /^\s*(?:private|public|protected|internal)?\s*(?:static\s+|readonly\s+)*List<string>\s+(\w+)\s*=\s*new List<string>\s*(?:\{|\(\);)/.exec(line);
        if (listMatch) {
            const blockEnd = /\{\s*$/.test(line) ? hotfixBlockEnd(lines, index, cls.end) : index;
            const body = lines.slice(index, blockEnd + 1).join('\n');
            if (!fields.lists.has(listMatch[1])) fields.lists.set(listMatch[1], new Set());
            for (const value of parseHotfixStringLiterals(body)) fields.lists.get(listMatch[1]).add(value);
            continue;
        }
        const arrayMatch = /^\s*(?:private|public|protected|internal)?\s*(?:static\s+|readonly\s+|const\s+)*string\[\]\s+(\w+)\s*=\s*/.exec(line);
        if (arrayMatch) {
            let blockEnd = index;
            let search = index;
            while (search <= cls.end && !/\{/.test(lines[search]) && !/;\s*$/.test(lines[search])) search++;
            if (search <= cls.end && /\{/.test(lines[search])) blockEnd = hotfixBlockEnd(lines, search, cls.end);
            const body = lines.slice(index, blockEnd + 1).join('\n');
            if (!fields.lists.has(arrayMatch[1])) fields.lists.set(arrayMatch[1], new Set());
            for (const value of parseHotfixStringLiterals(body)) fields.lists.get(arrayMatch[1]).add(value);
            if (blockEnd > index) index = blockEnd;
            continue;
        }
        const listDictMatch = /^\s*(?:private|public|protected|internal)?\s*(?:static\s+|readonly\s+|const\s+)*Dictionary<\s*int\s*,\s*List<string>\s*>\s+(\w+)\s*=\s*new Dictionary<\s*int\s*,\s*List<string>\s*>/.exec(line);
        if (listDictMatch) {
            const dictName = listDictMatch[1];
            let blockEnd = index;
            let braceLine = index;
            while (braceLine <= cls.end && !/\{/.test(lines[braceLine]) && !/;\s*$/.test(lines[braceLine])) braceLine++;
            if (braceLine <= cls.end && /\{/.test(lines[braceLine])) blockEnd = hotfixBlockEnd(lines, braceLine, cls.end);
            const body = lines.slice(index, blockEnd + 1).join('\n');
            const map = new Map();
            for (const match of body.matchAll(/\[\s*(-?\d+)\s*\]\s*=\s*new List<string>\s*\{([^}]*)\}/g)) {
                map.set(+match[1], parseHotfixStringLiterals(match[2]));
            }
            for (const match of body.matchAll(/\{\s*(-?\d+)\s*,\s*new List<string>\s*\{([^}]*)\}\s*\}/g)) {
                map.set(+match[1], parseHotfixStringLiterals(match[2]));
            }
            fields.intListDicts.set(dictName, map);
            continue;
        }
        const dictMatch = /^\s*(?:private|public|protected|internal)?\s*(?:static\s+|readonly\s+|const\s+)*Dictionary<\s*(int|string)\s*,\s*string\s*>\s+(\w+)\s*=\s*new Dictionary<\s*(?:int|string)\s*,\s*string\s*>/.exec(line);
        if (dictMatch) {
            const keyType = dictMatch[1];
            const dictName = dictMatch[2];
            let blockEnd = index;
            const trimmedLine = line.trim();
            if (/\{\s*$/.test(line) || (/^[^;]*new Dictionary<[^>]+>(?:\(\s*\))?\s*$/.test(trimmedLine))) {
                let braceLine = index;
                if (!/\{/.test(line)) {
                    while (braceLine <= cls.end && !/\{/.test(lines[braceLine])) braceLine++;
                }
                if (braceLine <= cls.end) blockEnd = hotfixBlockEnd(lines, braceLine, cls.end);
            }
            const body = lines.slice(index, blockEnd + 1).join('\n');
            const map = new Map();
            if (keyType === 'int') {
                for (const match of body.matchAll(/\[\s*(-?\d+)\s*\]\s*=\s*"([^"]*)"/g)) map.set(+match[1], match[2]);
                for (const match of body.matchAll(/\{\s*(-?\d+)\s*,\s*"([^"]*)"\s*\}/g)) map.set(+match[1], match[2]);
                for (const match of body.matchAll(/\{\s*\n\s*(-?\d+)\s*,\s*\n\s*"([^"]*)"\s*\n\s*\}/g)) map.set(+match[1], match[2]);
                fields.intDicts.set(dictName, map);
            } else {
                for (const match of body.matchAll(/\["([^"]+)"\]\s*=\s*"([^"]+)"/g)) map.set(match[1], match[2]);
                for (const match of body.matchAll(/\{\s*"([^"]+)"\s*,\s*"([^"]+)"\s*\}/g)) map.set(match[1], match[2]);
                for (const match of body.matchAll(/\{\s*\n\s*"([^"]+)"\s*,\s*\n\s*"([^"]+)"\s*\n\s*\}/g)) map.set(match[1], match[2]);
                fields.dicts.set(dictName, map);
            }
        }
    }
    const addExpr = (map, name, expr, conditional) => {
        if (!map.has(name)) map.set(name, []);
        const entries = map.get(name);
        const existing = entries.find(item => item.expr === expr && item.conditional === conditional);
        if (existing) existing.lines.push(indexOfLine);
        else entries.push({ expr, conditional, lines: [indexOfLine] });
    };
    let indexOfLine = 0;
    const conditionalLines = analyzeHotfixConditionalLines(lines.slice(cls.start, cls.end + 1), null, cls, null, null);
    for (let index = cls.start; index <= cls.end; index++) {
        indexOfLine = index;
        const trimmed = lines[index].replace(/\/\/.*$/, '').trim();
        if (!trimmed) continue;
        const conditional = Boolean(conditionalLines[index - cls.start]);
        const assign = /^(?:this\.)?(\w+)\s*=\s*(.+);$/.exec(trimmed);
        if (assign) {
            const name = assign[1];
            const expr = assign[2].trim();
            if (fields.declared.strings.has(name)) {
                if (/^"(?:[^"\\]|\\.)*"$/.test(expr) && !fields.strings.has(name)) {
                    fields.strings.set(name, new Set());
                    for (const value of parseHotfixStringLiterals(expr)) fields.strings.get(name).add(value);
                }
            } else if (fields.declared.numbers.has(name)) {
                if (!fields.numbers.has(name)) addExpr(fields.numberExprs, name, expr, conditional);
            } else if (fields.declared.ints.has(name)) {
                if (!fields.ints.has(name)) addExpr(fields.intExprs, name, expr, conditional);
            }
        }
        const prop = /^(\w+)\.hitDamageId\s*=\s*(.+);$/.exec(trimmed);
        if (prop && fields.declared.hitConfigs.has(prop[1])) addExpr(fields.hitConfigExprs, prop[1], prop[2], conditional);
    }
    return fields;
}

function parseHotfixMethods(lines, cls) {
    const methods = [];
    for (let index = cls.start; index <= cls.end; index++) {
        const signature = /^\s*(?:(?:public|private|protected|internal|static|virtual|override|sealed|async|new)\s+)*([\w<>\[\],.?]+)\s+(\w+)\s*\(([^;]*)\)\s*$/.exec(lines[index]);
        if (!signature || /^\s*(?:if|for|while|foreach|switch|return|new|using|lock|else|catch)\b/.test(lines[index])) continue;
        let braceLine = index + 1;
        while (braceLine <= cls.end && /^\s*\/\//.test(lines[braceLine])) braceLine++;
        if (braceLine > cls.end || !/^\s*\{/.test(lines[braceLine])) continue;
        const end = hotfixBlockEnd(lines, braceLine, cls.end);
        methods.push({ name: signature[2], params: signature[3], bodyStart: braceLine, end });
        index = end;
    }
    return methods;
}

function splitHotfixArgs(text) {
    const parts = [];
    let depth = 0;
    let last = 0;
    let inString = false;
    for (let index = 0; index < text.length; index++) {
        const char = text[index];
        if (char === '"' && text[index - 1] !== '\\') inString = !inString;
        if (inString) continue;
        if (char === '(' || char === '[' || char === '{') depth++;
        else if (char === ')' || char === ']' || char === '}') depth--;
        else if (char === ',' && depth === 0) {
            parts.push(text.slice(last, index).trim());
            last = index + 1;
        }
    }
    parts.push(text.slice(last).trim());
    return parts;
}

function extractHotfixCalls(textBlock) {
    const calls = [];
    const callPattern = /(ILRuntimeAPI\.)?(ShootByDirection|Shoot|FanMultipleShoot|PlayAreaEffect|PlayNormalArea|AddBuff|FanAreaHit|RectangleAreaHit|CircleAreaHit|HitActor|HitActors)\s*\(/g;
    let match;
    while ((match = callPattern.exec(textBlock))) {
        const api = !!match[1];
        const name = match[2];
        const before = textBlock.slice(Math.max(0, match.index - 40), match.index);
        if ((name === 'Shoot' || name === 'ShootByDirection' || name === 'FanMultipleShoot' || name === 'PlayAreaEffect' || name === 'FanAreaHit' || name === 'RectangleAreaHit' || name === 'CircleAreaHit' || name === 'HitActor' || name === 'HitActors') && !api) continue;
        if (name === 'AddBuff' && !/\.\s*$/.test(before)) continue;
        let cursor = match.index + match[0].length;
        let depth = 1;
        for (; cursor < textBlock.length; cursor++) {
            if (textBlock[cursor] === '(') depth++;
            else if (textBlock[cursor] === ')') {
                depth--;
                if (depth === 0) break;
            }
        }
        const lineOffset = (textBlock.slice(0, match.index).match(/\n/g) || []).length;
        calls.push({ name, args: splitHotfixArgs(textBlock.slice(match.index + match[0].length, cursor)), lineOffset });
    }
    return calls;
}

function resolveHotfixMethod(clsCtx, name, charCtx) {
    let current = clsCtx;
    const seen = new Set();
    while (current && !seen.has(current)) {
        seen.add(current);
        const method = current.methods.find(item => item.name === name);
        if (method) return { method, clsCtx: current };
        current = current.baseName ? charCtx.classesByName.get(current.baseName) : null;
    }
    return null;
}

function resolveSimpleHotfixMethod(clsCtx, name, lines, charCtx, depth = 0) {
    if (depth > 6) return [];
    const resolved = resolveHotfixMethod(clsCtx, name, charCtx);
    if (!resolved) return [];
    const method = resolved.method;
    const body = lines.slice(method.bodyStart, method.end + 1).map(line => line.replace(/\/\/.*$/, ''));
    const returns = [];
    let braceDepth = 0;
    for (const line of body) {
        const trimmed = line.trim();
        if (/^return\b/.test(trimmed)) {
            returns.push({ expr: trimmed.replace(/^return\b/, '').replace(/;\s*$/, '').trim(), direct: braceDepth === 1 });
        }
        for (const char of line) {
            if (char === '{') braceDepth++;
            else if (char === '}') braceDepth--;
        }
    }
    const direct = returns.filter(item => item.direct);
    const directLiterals = direct.flatMap(item => parseHotfixStringLiterals(item.expr));
    if (directLiterals.length) return [...new Set(directLiterals)];
    const exprs = returns.map(item => item.expr);
    const out = new Set();
    const env = createHotfixEnv();
    for (const expr of exprs) {
        for (const value of resolveHotfixString(expr, env, resolved.clsCtx, null, charCtx, lines, depth + 1)) out.add(value);
    }
    if (!out.size) {
        for (const value of parseHotfixStringLiterals(body.join('\n'))) out.add(value);
    }
    return [...out];
}

function isHotfixListExpr(expr, env, clsCtx, charCtx) {
    const trimmed = expr.trim();
    const variables = env.vars.get(trimmed);
    if (variables) return variables.some(value => isHotfixListExpr(value, env, clsCtx, charCtx));
    if (env.intListDictVars.has(trimmed)) return true;
    if (env.listVars.has(trimmed)) return true;
    const indexMatch = /^([\w.]+)\s*\[/.exec(trimmed);
    if (indexMatch && env.intListDictVars.has(indexMatch[1])) return true;
    if (indexMatch && env.listVars.has(indexMatch[1])) return true;
    if (indexMatch && (clsCtx.fields.lists.has(indexMatch[1]) || charCtx.lists.has(indexMatch[1]))) return true;
    return clsCtx.fields.lists.has(trimmed) || charCtx.lists.has(trimmed);
}

function resolveHotfixString(expr, env, clsCtx, eventKey, charCtx, lines, depth = 0) {
    const out = new Set();
    const trimmed = stripHotfixOuterParens(expr);
    if (!trimmed || depth > 8) return out;
    const ternary = splitHotfixTernary(trimmed);
    if (ternary) {
        const cond = evalHotfixKnownBoolean(ternary.cond, env, clsCtx);
        if (cond === true) return resolveHotfixString(ternary.whenTrue, env, clsCtx, eventKey, charCtx, lines, depth + 1);
        if (cond === false) return resolveHotfixString(ternary.whenFalse, env, clsCtx, eventKey, charCtx, lines, depth + 1);
        for (const value of resolveHotfixString(ternary.whenTrue, env, clsCtx, eventKey, charCtx, lines, depth + 1)) out.add(value);
        for (const value of resolveHotfixString(ternary.whenFalse, env, clsCtx, eventKey, charCtx, lines, depth + 1)) out.add(value);
        return out;
    }
    for (const value of parseHotfixStringLiterals(trimmed)) out.add(value);
    if (out.size) return out;
    const dictValues = env.dictVarMap?.get(trimmed);
    if (dictValues) {
        if (eventKey && dictValues.has(eventKey)) out.add(dictValues.get(eventKey));
        return out;
    }
    const boundValues = env.stringValues?.get(trimmed);
    if (boundValues?.size) {
        for (const value of boundValues) out.add(value);
        return out;
    }
    if (env.vars.has(trimmed)) {
        for (const value of env.vars.get(trimmed)) {
            if (value.trim() === trimmed) continue;
            for (const resolved of resolveHotfixString(value, env, clsCtx, eventKey, charCtx, lines, depth + 1)) out.add(resolved);
        }
        if (out.size) return out;
    }
    const intListDict = env.intListDictVars.get(trimmed);
    if (intListDict) {
        for (const values of intListDict.values()) for (const value of values) out.add(value);
        return out;
    }
    const listEntries = env.listVars.get(trimmed);
    if (listEntries) {
        for (const entry of selectHotfixVarEntries(listEntries)) {
            for (const value of resolveHotfixString(entry.expr, env, clsCtx, eventKey, charCtx, lines, depth + 1)) out.add(value);
        }
        return out;
    }
    const indexMatch = /^([\w.]+)\s*\[(.*)\]\s*$/.exec(trimmed);
    if (indexMatch) {
        const base = indexMatch[1];
        const listVarEntries = env.listVars.get(base);
        if (listVarEntries) {
            for (const entry of selectHotfixVarEntries(listVarEntries)) {
                for (const value of resolveHotfixString(entry.expr, env, clsCtx, eventKey, charCtx, lines, depth + 1)) out.add(value);
            }
            return out;
        }
        const intListValues = env.intListDictVars.get(base);
        if (intListValues) {
            const key = resolveHotfixIntValue(indexMatch[2], env, clsCtx, charCtx);
            if (key !== null && intListValues.has(key)) {
                for (const value of intListValues.get(key)) out.add(value);
            } else {
                for (const values of intListValues.values()) for (const value of values) out.add(value);
            }
            return out;
        }
        const intDict = clsCtx.fields.intDicts.get(base) || charCtx.intDicts.get(base);
        if (intDict) {
            const key = resolveHotfixIntValue(indexMatch[2], env, clsCtx, charCtx);
            if (key !== null) {
                const value = intDict.get(key);
                if (value !== undefined) out.add(value);
            }
            return out;
        }
        const list = clsCtx.fields.lists.get(base) || charCtx.lists.get(base);
        if (list) {
            for (const value of list) out.add(value);
            return out;
        }
    }
    const clsStrings = clsCtx.fields.strings.get(trimmed);
    if (clsStrings) {
        for (const value of clsStrings) out.add(value);
        return out;
    }
    const clsLists = clsCtx.fields.lists.get(trimmed);
    if (clsLists) {
        for (const value of clsLists) out.add(value);
        return out;
    }
    const ctxStrings = charCtx.strings.get(trimmed);
    if (ctxStrings) {
        for (const value of ctxStrings) out.add(value);
        return out;
    }
    const ctxLists = charCtx.lists.get(trimmed);
    if (ctxLists) {
        for (const value of ctxLists) out.add(value);
        return out;
    }
    const callMatch = /^(\w+)\s*\([^)]*\)$/.exec(trimmed);
    if (callMatch) {
        for (const value of resolveSimpleHotfixMethod(clsCtx, callMatch[1], lines, charCtx, depth + 1)) out.add(value);
    }
    return out;
}

function splitHotfixTopLevel(text, operator) {
    const parts = [];
    let depth = 0;
    let inString = false;
    let last = 0;
    for (let index = 0; index < text.length; index++) {
        const char = text[index];
        if (char === '"' && text[index - 1] !== '\\') {
            inString = !inString;
            continue;
        }
        if (inString) continue;
        if (char === '(' || char === '[' || char === '{') depth++;
        else if (char === ')' || char === ']' || char === '}') depth--;
        else if (depth === 0 && text.startsWith(operator, index)) {
            parts.push(text.slice(last, index).trim());
            last = index + operator.length;
            index = last - 1;
        }
    }
    parts.push(text.slice(last).trim());
    return parts;
}

function stripHotfixOuterParens(expr) {
    let text = expr.trim();
    while (text.startsWith('(') && text.endsWith(')')) {
        let depth = 0;
        let inString = false;
        let wraps = true;
        for (let index = 0; index < text.length; index++) {
            const char = text[index];
            if (char === '"' && text[index - 1] !== '\\') {
                inString = !inString;
                continue;
            }
            if (inString) continue;
            if (char === '(') depth++;
            else if (char === ')') {
                depth--;
                if (depth === 0 && index < text.length - 1) {
                    wraps = false;
                    break;
                }
            }
        }
        if (!wraps || depth !== 0) break;
        text = text.slice(1, -1).trim();
    }
    return text;
}

function splitHotfixTernary(text) {
    let depth = 0;
    let inString = false;
    let question = -1;
    let ternaryDepth = 0;
    let colon = -1;
    for (let index = 0; index < text.length; index++) {
        const char = text[index];
        if (char === '"' && text[index - 1] !== '\\') {
            inString = !inString;
            continue;
        }
        if (inString) continue;
        if (char === '(' || char === '[' || char === '{') depth++;
        else if (char === ')' || char === ']' || char === '}') depth--;
        else if (depth === 0 && char === '?') {
            if (question < 0) question = index;
            ternaryDepth++;
        } else if (depth === 0 && char === ':' && question >= 0) {
            ternaryDepth--;
            if (ternaryDepth === 0) {
                colon = index;
                break;
            }
        }
    }
    if (question < 0 || colon < 0) return null;
    return {
        cond: text.slice(0, question).trim(),
        whenTrue: text.slice(question + 1, colon).trim(),
        whenFalse: text.slice(colon + 1).trim(),
    };
}

function evalHotfixBaseBoolean(expr) {
    const text = stripHotfixOuterParens(expr);
    if (!text) return null;
    if (/^true$/i.test(text)) return true;
    if (/^false$/i.test(text)) return false;
    if (text.startsWith('!')) {
        const value = evalHotfixBaseBoolean(text.slice(1));
        return value === null ? null : !value;
    }
    const orParts = splitHotfixTopLevel(text, '||');
    if (orParts.length > 1) {
        let unknown = false;
        for (const part of orParts) {
            const value = evalHotfixBaseBoolean(part);
            if (value === true) return true;
            if (value === null) unknown = true;
        }
        return unknown ? null : false;
    }
    const andParts = splitHotfixTopLevel(text, '&&');
    if (andParts.length > 1) {
        let unknown = false;
        for (const part of andParts) {
            const value = evalHotfixBaseBoolean(part);
            if (value === false) return false;
            if (value === null) unknown = true;
        }
        return unknown ? null : true;
    }
    const perkCall = /^(?:[\w.]+(?:<[^>]*>)?\.)*(?:GetPerkLv|GetPerk|HavePersonalPerk|GetPersonalPerkLevel)\s*\(/.exec(text);
    if (perkCall) {
        let depth = 0;
        let inString = false;
        for (let index = perkCall[0].length - 1; index < text.length; index++) {
            const char = text[index];
            if (char === '"' && text[index - 1] !== '\\') {
                inString = !inString;
                continue;
            }
            if (inString) continue;
            if (char === '(') depth++;
            else if (char === ')') {
                depth--;
                if (depth === 0) return index === text.length - 1 ? false : null;
            }
        }
    }
    return null;
}

function evaluateHotfixIntArithmetic(text, resolveIdentifier) {
    const tokens = [];
    let index = 0;
    while (index < text.length) {
        const char = text[index];
        if (/\s/.test(char)) {
            index++;
            continue;
        }
        const digits = /^\d+[uUlL]*/.exec(text.slice(index));
        if (digits) {
            tokens.push({ type: 'number', value: +digits[0].replace(/[uUlL]+$/, '') });
            index += digits[0].length;
            continue;
        }
        const ident = /^[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*/.exec(text.slice(index));
        if (ident) {
            const value = resolveIdentifier(ident[0]);
            if (value === null) return null;
            tokens.push({ type: 'number', value });
            index += ident[0].length;
            continue;
        }
        const twoChar = text.slice(index, index + 2);
        if (twoChar === '<<' || twoChar === '>>') {
            tokens.push({ type: 'op', value: twoChar });
            index += 2;
            continue;
        }
        if ('|&^+-*/%~()'.includes(char)) {
            tokens.push({ type: 'op', value: char });
            index++;
            continue;
        }
        return null;
    }
    let pos = 0;
    const peek = (value) => tokens[pos]?.type === 'op' && tokens[pos].value === value;
    const take = (value) => {
        if (!peek(value)) return false;
        pos++;
        return true;
    };
    const parseOr = () => {
        let value = parseXor();
        if (value === null) return null;
        while (take('|')) {
            const right = parseXor();
            if (right === null) return null;
            value |= right;
        }
        return value;
    };
    const parseXor = () => {
        let value = parseAnd();
        if (value === null) return null;
        while (take('^')) {
            const right = parseAnd();
            if (right === null) return null;
            value ^= right;
        }
        return value;
    };
    const parseAnd = () => {
        let value = parseShift();
        if (value === null) return null;
        while (take('&')) {
            const right = parseShift();
            if (right === null) return null;
            value &= right;
        }
        return value;
    };
    const parseShift = () => {
        let value = parseAdd();
        if (value === null) return null;
        while (peek('<<') || peek('>>')) {
            const op = tokens[pos].value;
            pos++;
            const right = parseAdd();
            if (right === null) return null;
            value = op === '<<' ? value << right : value >> right;
        }
        return value;
    };
    const parseAdd = () => {
        let value = parseMul();
        if (value === null) return null;
        while (peek('+') || peek('-')) {
            const op = tokens[pos].value;
            pos++;
            const right = parseMul();
            if (right === null) return null;
            value = op === '+' ? value + right : value - right;
        }
        return value;
    };
    const parseMul = () => {
        let value = parseUnary();
        if (value === null) return null;
        while (peek('*') || peek('/') || peek('%')) {
            const op = tokens[pos].value;
            pos++;
            const right = parseUnary();
            if (right === null) return null;
            if (op === '*') value *= right;
            else if (op === '/') value = right === 0 ? null : Math.trunc(value / right);
            else value = right === 0 ? null : value % right;
            if (value === null) return null;
        }
        return value;
    };
    const parseUnary = () => {
        if (take('-')) {
            const value = parseUnary();
            return value === null ? null : -value;
        }
        if (take('+')) return parseUnary();
        if (take('~')) {
            const value = parseUnary();
            return value === null ? null : ~value;
        }
        return parsePrimary();
    };
    const parsePrimary = () => {
        if (take('(')) {
            const value = parseOr();
            if (value === null || !take(')')) return null;
            return value;
        }
        const token = tokens[pos];
        if (!token || token.type !== 'number') return null;
        pos++;
        return token.value;
    };
    const result = parseOr();
    return result !== null && pos === tokens.length ? result : null;
}

function findHotfixFieldContext(name, clsCtx, charCtx) {
    const dot = name.lastIndexOf('.');
    if (dot > 0) {
        const target = charCtx?.classesByName.get(name.slice(0, dot));
        if (!target) return null;
        return { clsCtx: target, name: name.slice(dot + 1) };
    }
    if (!clsCtx) return null;
    return { clsCtx, name };
}

function selectHotfixFieldExprEntries(entries) {
    if (!entries?.length) return [];
    const unconditional = entries.filter(entry => !entry.conditional);
    return unconditional.length ? unconditional : entries;
}

function resolveHotfixFieldIntValue(name, env, clsCtx, charCtx, depth) {
    const field = findHotfixFieldContext(name, clsCtx, charCtx);
    if (!field) return null;
    const values = field.clsCtx.fields.ints.get(field.name);
    if (values?.size === 1) return [...values][0];
    if (values?.size > 1) return null;
    const entries = selectHotfixFieldExprEntries(field.clsCtx.fields.intExprs.get(field.name));
    let resolved = null;
    for (const entry of entries) {
        const value = resolveHotfixIntValue(entry.expr, env, field.clsCtx, charCtx, depth + 1);
        if (value === null) return null;
        if (resolved === null) resolved = value;
        else if (resolved !== value) return null;
    }
    return resolved;
}

function resolveHotfixIntValue(expr, env, clsCtx, charCtx, depth = 0) {
    if (depth > 8) return null;
    const text = stripHotfixOuterParens(expr);
    if (!text) return null;
    const ternary = splitHotfixTernary(text);
    if (ternary) {
        const cond = evalHotfixBaseBoolean(ternary.cond);
        if (cond === null) return null;
        return resolveHotfixIntValue(cond ? ternary.whenTrue : ternary.whenFalse, env, clsCtx, charCtx, depth + 1);
    }
    return evaluateHotfixIntArithmetic(text, (name) => {
        if (env.intVars.has(name)) return env.intVars.get(name);
        return resolveHotfixFieldIntValue(name, env, clsCtx, charCtx, depth);
    });
}

function resolveHotfixInt(expr, clsCtx, env, charCtx) {
    const out = new Set();
    const value = resolveHotfixIntValue(expr, env, clsCtx, charCtx);
    if (value !== null) out.add(value);
    return out;
}

function resolveHotfixFieldNumber(name, env, clsCtx, charCtx, depth) {
    const field = findHotfixFieldContext(name, clsCtx, charCtx);
    if (!field) return null;
    const numbers = field.clsCtx.fields.numbers.get(field.name);
    if (numbers?.size === 1) return [...numbers][0];
    if (numbers?.size > 1) return null;
    const ints = field.clsCtx.fields.ints.get(field.name);
    if (ints?.size === 1) return [...ints][0];
    const entries = selectHotfixFieldExprEntries(field.clsCtx.fields.numberExprs.get(field.name));
    let resolved = null;
    for (const entry of entries) {
        const value = resolveHotfixNumber(entry.expr, env, field.clsCtx, charCtx, depth + 1);
        if (value === null) return null;
        if (resolved === null) resolved = value;
        else if (resolved !== value) return null;
    }
    return resolved;
}

function resolveHotfixNumber(expr, env, clsCtx, charCtx, depth = 0) {
    if (depth > 8) return null;
    const text = stripHotfixOuterParens(expr);
    if (!text) return null;
    const ternary = splitHotfixTernary(text);
    if (ternary) {
        const cond = evalHotfixBaseBoolean(ternary.cond);
        if (cond === null) return null;
        return resolveHotfixNumber(cond ? ternary.whenTrue : ternary.whenFalse, env, clsCtx, charCtx, depth + 1);
    }
    const literal = parseHotfixNumberLiteral(text);
    if (literal !== null) return literal;
    const wrapped = /^(?:FP|FDP)\.op_Implicit\s*\((.*)\)$/.exec(text);
    if (wrapped) return resolveHotfixNumber(wrapped[1], env, clsCtx, charCtx, depth + 1);
    if (env.numVars.has(text)) return env.numVars.get(text);
    if (env.intVars.has(text)) return env.intVars.get(text);
    const numbers = clsCtx.fields.numbers.get(text) || charCtx.numbers.get(text);
    if (numbers?.size === 1) return [...numbers][0];
    const ints = clsCtx.fields.ints.get(text) || charCtx.ints.get(text);
    if (ints?.size === 1) return [...ints][0];
    return resolveHotfixFieldNumber(text, env, clsCtx, charCtx, depth);
}

function evalHotfixKnownBoolean(expr, env, clsCtx) {
    const text = stripHotfixOuterParens(expr);
    if (!text) return null;
    if (/^true$/i.test(text)) return true;
    if (/^false$/i.test(text)) return false;
    if (text.startsWith('!')) {
        const value = evalHotfixKnownBoolean(text.slice(1), env, clsCtx);
        return value === null ? null : !value;
    }
    const orParts = splitHotfixTopLevel(text, '||');
    if (orParts.length > 1) {
        let unknown = false;
        for (const part of orParts) {
            const value = evalHotfixKnownBoolean(part, env, clsCtx);
            if (value === true) return true;
            if (value === null) unknown = true;
        }
        return unknown ? null : false;
    }
    const andParts = splitHotfixTopLevel(text, '&&');
    if (andParts.length > 1) {
        let unknown = false;
        for (const part of andParts) {
            const value = evalHotfixKnownBoolean(part, env, clsCtx);
            if (value === false) return false;
            if (value === null) unknown = true;
        }
        return unknown ? null : true;
    }
    const comparison = /^(.+?)\s*==\s*(true|false)$/i.exec(text);
    if (comparison) {
        const left = evalHotfixKnownBoolean(comparison[1], env, clsCtx);
        if (left === null) return null;
        return left === /^true$/i.test(comparison[2]);
    }
    const emptyCheck = /^(?:string\.)?(IsNullOrEmpty|IsNullOrWhiteSpace)\s*\((.+)\)$/.exec(text);
    if (emptyCheck) {
        const arg = emptyCheck[2].trim();
        const whitespace = emptyCheck[1] === 'IsNullOrWhiteSpace';
        let known = [];
        const literal = /^"((?:[^"\\]|\\.)*)"$/.exec(arg);
        if (literal) known = [literal[1].replace(/\\"/g, '"')];
        else if (env?.stringValues.has(arg)) known = [...env.stringValues.get(arg)];
        else if (env?.vars.has(arg)) {
            for (const expr of env.vars.get(arg)) {
                const stripped = expr.replace(/"(?:[^"\\]|\\.)*"/g, '').trim();
                const values = parseHotfixStringLiterals(expr);
                if (!values.length || /[A-Za-z_]/.test(stripped)) {
                    known = [];
                    break;
                }
                known.push(...values);
            }
        }
        if (!known.length) return null;
        const isEmpty = known.every(value => whitespace ? !value.trim() : !value);
        const isNonEmpty = known.every(value => whitespace ? !!value.trim() : !!value);
        if (isEmpty) return true;
        if (isNonEmpty) return false;
        return null;
    }
    if (/^[A-Za-z_]\w*$/.test(text) && env?.bools.has(text)) return env.bools.get(text);
    return null;
}

function extractHotfixEventNames(cond, param, clsCtx, charCtx) {
    const names = [];
    const escaped = param.replace(/[$]/g, '\\$&');
    const literalPatterns = [
        new RegExp(`\\b${escaped}\\s*\\.\\s*Equals\\s*\\(\\s*"([^"]+)"\\s*\\)`, 'g'),
        new RegExp(`"([^"]+)"\\s*\\.\\s*Equals\\s*\\(\\s*${escaped}\\s*\\)`, 'g'),
        new RegExp(`string\\.Equals\\s*\\(\\s*${escaped}\\s*,\\s*"([^"]+)"\\s*\\)`, 'g'),
        new RegExp(`string\\.Equals\\s*\\(\\s*"([^"]+)"\\s*,\\s*${escaped}\\s*\\)`, 'g'),
        new RegExp(`\\b${escaped}\\s*[!=]=\\s*"([^"]+)"`, 'g'),
        new RegExp(`"([^"]+)"\\s*[!=]=\\s*${escaped}\\b`, 'g'),
    ];
    for (const pattern of literalPatterns) {
        for (const match of cond.matchAll(pattern)) names.push(match[1]);
    }
    const identPatterns = [
        new RegExp(`\\b${escaped}\\s*\\.\\s*Equals\\s*\\(\\s*([\\w.]+)\\s*\\)`, 'g'),
        new RegExp(`string\\.Equals\\s*\\(\\s*${escaped}\\s*,\\s*([\\w.]+)\\s*\\)`, 'g'),
        new RegExp(`string\\.Equals\\s*\\(\\s*([\\w.]+)\\s*,\\s*${escaped}\\s*\\)`, 'g'),
        new RegExp(`\\b${escaped}\\s*==\\s*([\\w.]+)`, 'g'),
        new RegExp(`\\b([\\w.]+)\\s*==\\s*${escaped}\\b`, 'g'),
    ];
    const addIdentValues = (ident) => {
        if (ident === 'null' || /"/.test(ident)) return;
        const clsValues = clsCtx.fields.strings.get(ident);
        if (clsValues) names.push(...clsValues);
        const ctxValues = charCtx?.strings.get(ident);
        if (ctxValues) names.push(...ctxValues);
    };
    for (const pattern of identPatterns) {
        for (const match of cond.matchAll(pattern)) addIdentValues(match[1]);
    }
    return [...new Set(names)];
}

function isNegatedHotfixCond(cond, param) {
    const escaped = param.replace(/[$]/g, '\\$&');
    if (/!\s*(?:string\.Equals|[\w.]+\.Equals)\s*\(/.test(cond)) return true;
    if (new RegExp(`\\b${escaped}\\s*!=\\s*`).test(cond)) return true;
    if (new RegExp(`"[^"]*"\\s*!=\\s*${escaped}\\b`).test(cond)) return true;
    const eventEquality = new RegExp(`(?:\\b${escaped}\\s*(?:==|\\.\\s*Equals\\s*\\()|string\\.Equals\\s*\\([^)]*\\b${escaped}\\b|"[^"]*"\\s*==\\s*${escaped}\\b)`);
    return /^\s*!/.test(cond) && eventEquality.test(cond);
}

function isHotfixEventCondition(cond, param, clsCtx, charCtx) {
    if (extractHotfixEventNames(cond, param, clsCtx, charCtx).length) return true;
    return new RegExp(`\\b${param}\\b`).test(cond) && /\bTryGetValue\s*\(/.test(cond);
}

function createHotfixEnv() {
    return { vars: new Map(), stringValues: new Map(), intVars: new Map(), numVars: new Map(), bools: new Map(), listVars: new Map(), props: new Map(), dictVarMap: null, dictKey: null, intListDictVars: new Map() };
}

function computeHotfixConditionalDepths(code) {
    const depths = new Array(code.length).fill(0);
    const frames = [];
    let pending = null;
    for (let index = 0; index < code.length; index++) {
        const line = code[index];
        const trimmed = line.trim();
        depths[index] = frames.reduce((count, frame) => count + (frame.conditional ? 1 : 0), 0);
        if (!trimmed) continue;
        if (pending && !trimmed.startsWith('{')) pending = null;
        const inlineBrace = trimmed.endsWith('{');
        const header = inlineBrace ? trimmed.slice(0, -1).trim() : trimmed;
        if (/^(?:else\s+)?if\s*\(.*\)$/.test(header) || header === 'else') {
            pending = { conditional: true };
        } else if (/^(?:for|foreach|while|switch|using|lock|catch|fixed)\s*\(.*\)$/.test(header) || /^(?:try|finally|do)$/.test(header) || /\bdelegate\s*\([^)]*\)$/.test(header)) {
            pending = { conditional: false };
        }
        let inString = false;
        for (let charIndex = 0; charIndex < line.length; charIndex++) {
            const char = line[charIndex];
            if (char === '"' && line[charIndex - 1] !== '\\') {
                inString = !inString;
                continue;
            }
            if (inString) continue;
            if (char === '{') {
                if (pending) {
                    frames.push(pending);
                    pending = null;
                } else {
                    frames.push({ conditional: false });
                }
            } else if (char === '}' && frames.length) {
                frames.pop();
            }
        }
    }
    return depths;
}

function selectHotfixVarEntries(entries) {
    if (!entries?.length) return [];
    const minDepth = Math.min(...entries.map(entry => entry.depth));
    return entries.filter(entry => entry.depth === minDepth);
}

function scanHotfixEnv(code, env, clsCtx, charCtx, lines) {
    const props = [];
    const conditionalDepths = computeHotfixConditionalDepths(code);
    for (let index = 0; index < code.length; index++) {
        const trimmed = code[index].trim();
        if (!trimmed) continue;
        const propMatch = /^([\w.]+)\.hitDamageId\s*=\s*(.+);$/.exec(trimmed);
        if (propMatch) {
            props.push({ line: index, target: propMatch[1].replace(/^this\./, ''), expr: propMatch[2] });
            continue;
        }
        const listDecl = /^(?:List<string>|IList<string>)\s+(\w+)\s*=\s*(.+);$/.exec(trimmed);
        if (listDecl) {
            if (!env.listVars.has(listDecl[1])) env.listVars.set(listDecl[1], []);
            env.listVars.get(listDecl[1]).push({ expr: listDecl[2], depth: conditionalDepths[index] });
            continue;
        }
        const stringDecl = /^(?:string|var)\s+(\w+)\s*=\s*(.+);$/.exec(trimmed);
        if (stringDecl) {
            env.vars.set(stringDecl[1], [stringDecl[2]]);
            continue;
        }
        const stringBare = /^string\s+(\w+)\s*;$/.exec(trimmed);
        if (stringBare) {
            if (!env.vars.has(stringBare[1])) env.vars.set(stringBare[1], []);
            continue;
        }
        const intDecl = /^(?:int|long|short|byte)\s+(\w+)\s*=\s*(.+);$/.exec(trimmed);
        if (intDecl) {
            const value = resolveHotfixIntValue(intDecl[2], env, clsCtx, charCtx);
            if (value !== null) env.intVars.set(intDecl[1], value);
            continue;
        }
        const numberDecl = /^(?:FP|float|double)\s+(\w+)\s*=\s*(.+);$/.exec(trimmed);
        if (numberDecl) {
            const value = resolveHotfixNumber(numberDecl[2], env, clsCtx, charCtx);
            if (value !== null) env.numVars.set(numberDecl[1], value);
            continue;
        }
        const boolDecl = /^bool\s+(\w+)\s*=\s*(.+);$/.exec(trimmed);
        if (boolDecl) {
            const value = evalHotfixKnownBoolean(boolDecl[2], env, clsCtx);
            if (value !== null) env.bools.set(boolDecl[1], value);
            continue;
        }
        const tryGet = /([\w.]+)\.TryGetValue\s*\([^,]+,\s*out\s+(?:var\s+)?(\w+)\s*\)/.exec(trimmed);
        if (tryGet) {
            const field = findHotfixFieldContext(tryGet[1], clsCtx, charCtx);
            const map = field?.clsCtx.fields.intListDicts.get(field.name) || charCtx?.intListDicts.get(tryGet[1]);
            if (map) env.intListDictVars.set(tryGet[2], map);
        }
        const assign = /^(\w+)\s*=\s*(.+);$/.exec(trimmed);
        if (!assign) continue;
        const name = assign[1];
        const expr = assign[2];
        if (env.vars.has(name)) {
            const values = env.vars.get(name);
            if (!values.includes(expr)) values.push(expr);
        } else if (env.listVars.has(name)) {
            env.listVars.get(name).push({ expr, depth: conditionalDepths[index] });
        } else if (env.intVars.has(name)) {
            const value = resolveHotfixIntValue(expr, env, clsCtx, charCtx);
            if (value !== null) env.intVars.set(name, value);
        } else if (env.numVars.has(name)) {
            const value = resolveHotfixNumber(expr, env, clsCtx, charCtx);
            if (value !== null) env.numVars.set(name, value);
        } else if (env.bools.has(name)) {
            const value = evalHotfixKnownBoolean(expr, env, clsCtx);
            if (value !== null) env.bools.set(name, value);
        }
    }
    for (const prop of props) {
        const values = resolveHotfixInt(prop.expr, clsCtx, env, charCtx);
        if (!values.size) continue;
        if (!env.props.has(prop.target)) env.props.set(prop.target, new Map());
        const propMap = env.props.get(prop.target);
        if (!propMap.has('hitDamageId')) propMap.set('hitDamageId', new Set());
        for (const value of values) propMap.get('hitDamageId').add(value);
    }
    return props;
}

function pruneHotfixDeadBranches(code, env, clsCtx) {
    const out = code.slice();
    const blank = (start, end) => {
        for (let index = Math.max(0, start); index <= Math.min(out.length - 1, end); index++) out[index] = '';
    };
    const walk = (start, end) => {
        let index = start;
        while (index <= end) {
            const trimmed = out[index].trim();
            const inline = /\{\s*$/.test(trimmed);
            const header = inline ? trimmed.replace(/\{\s*$/, '').trim() : trimmed;
            const ifMatch = /^if\s*\((.*)\)$/.exec(header);
            if (!ifMatch) {
                index++;
                continue;
            }
            let braceLine = -1;
            if (inline) {
                braceLine = index;
            } else {
                let next = index + 1;
                while (next <= end && !out[next].trim()) next++;
                if (next <= end && out[next].trim() === '{') braceLine = next;
            }
            if (braceLine < 0) {
                index++;
                continue;
            }
            const thenEnd = hotfixBlockEnd(out, braceLine, end);
            if (thenEnd <= braceLine) {
                index++;
                continue;
            }
            let after = thenEnd + 1;
            while (after <= end && !out[after].trim()) after++;
            let elseHeaderLine = -1;
            let elseBraceLine = -1;
            let elseEnd = -1;
            let elseHeader = '';
            let elseInline = false;
            if (after <= end) {
                const afterTrimmed = out[after].trim();
                if (afterTrimmed === 'else') {
                    elseHeaderLine = after;
                    elseHeader = 'else';
                    let next = after + 1;
                    while (next <= end && !out[next].trim()) next++;
                    if (next <= end && out[next].trim() === '{') {
                        elseBraceLine = next;
                        elseEnd = hotfixBlockEnd(out, next, end);
                    }
                } else if (/^else\s+if\s*\(.*\)/.test(afterTrimmed)) {
                    elseHeaderLine = after;
                    elseInline = /\{\s*$/.test(afterTrimmed);
                    elseHeader = (elseInline ? afterTrimmed.replace(/\{\s*$/, '') : afterTrimmed).trim();
                    if (elseInline) {
                        elseBraceLine = after;
                    } else {
                        let next = after + 1;
                        while (next <= end && !out[next].trim()) next++;
                        if (next <= end && out[next].trim() === '{') elseBraceLine = next;
                    }
                    if (elseBraceLine >= 0) elseEnd = hotfixBlockEnd(out, elseBraceLine, end);
                }
            }
            const condValue = evalHotfixKnownBoolean(ifMatch[1], env, clsCtx);
            if (condValue === true) {
                if (elseEnd >= 0) blank(elseHeaderLine, elseEnd);
                walk(braceLine + 1, thenEnd - 1);
                index = elseEnd >= 0 ? elseEnd + 1 : thenEnd + 1;
                continue;
            }
            if (condValue === false) {
                blank(index, thenEnd);
                if (elseHeader === 'else' && elseEnd >= 0) {
                    walk(elseBraceLine + 1, elseEnd - 1);
                    index = elseEnd + 1;
                    continue;
                }
                if (elseHeaderLine >= 0 && elseEnd >= 0) {
                    out[elseHeaderLine] = out[elseHeaderLine].replace(/^(\s*)else\s+if/, '$1if');
                    walk(elseHeaderLine, elseEnd);
                    index = elseEnd + 1;
                    continue;
                }
                index = after <= end ? after : thenEnd + 1;
                continue;
            }
            walk(braceLine + 1, thenEnd - 1);
            if (elseEnd >= 0) walk(elseBraceLine + 1, elseEnd - 1);
            index = elseEnd >= 0 ? elseEnd + 1 : thenEnd + 1;
        }
    };
    walk(0, out.length - 1);
    return out;
}

function analyzeHotfixConditionalLines(code, param, clsCtx, env, charCtx) {
    const conditional = new Array(code.length).fill(false);
    const frames = [];
    let pending = null;
    let lastClosed = null;
    for (let index = 0; index < code.length; index++) {
        const line = code[index];
        const trimmed = line.trim();
        conditional[index] = frames.some(frame => frame.conditional);
        if (!trimmed) continue;

        if (pending && !trimmed.startsWith('{')) pending = null;

        const inlineBrace = trimmed.endsWith('{');
        const header = inlineBrace ? trimmed.slice(0, -1).trim() : trimmed;
        const ifMatch = /^(?:else\s+)?if\s*\((.*)\)$/.exec(header);
        if (ifMatch) {
            const known = env ? evalHotfixKnownBoolean(ifMatch[1], env, clsCtx) : null;
            const eventCondition = param ? isHotfixEventCondition(ifMatch[1], param, clsCtx, charCtx) : false;
            pending = { kind: 'if', conditional: known === null ? !eventCondition : false };
        } else if (/^else$/.test(header)) {
            pending = { kind: 'else', conditional: lastClosed ? lastClosed.conditional : true };
        } else if (/^(?:for|foreach|while|switch|using|lock|catch|fixed)\s*\(.*\)$/.test(header)) {
            pending = { kind: 'other', conditional: false };
        } else if (/^(?:try|finally|do)$/.test(header)) {
            pending = { kind: 'other', conditional: false };
        } else if (/\bdelegate\s*\([^)]*\)$/.test(header)) {
            pending = { kind: 'delegate', conditional: false };
        }

        let inString = false;
        for (let charIndex = 0; charIndex < line.length; charIndex++) {
            const char = line[charIndex];
            if (char === '"' && line[charIndex - 1] !== '\\') {
                inString = !inString;
                continue;
            }
            if (inString) continue;
            if (char === '{') {
                if (pending) {
                    frames.push(pending);
                    pending = null;
                } else {
                    frames.push({ kind: 'other', conditional: false });
                }
            } else if (char === '}' && frames.length) {
                lastClosed = frames.pop();
            }
        }
    }
    return conditional;
}

const HOTFIX_CALL_KEYWORDS = new Set([
    'if', 'for', 'foreach', 'while', 'switch', 'using', 'lock', 'catch', 'fixed', 'return', 'new',
    'typeof', 'sizeof', 'nameof', 'default', 'delegate', 'checked', 'unchecked', 'base', 'this',
    'else', 'do', 'try', 'finally', 'get', 'set', 'add', 'remove', 'yield', 'await', 'throw',
    'case', 'is', 'as', 'in', 'when',
]);

function findHotfixHelperCalls(textBlock, clsCtx, charCtx) {
    const calls = [];
    const pattern = /(^|[^\w.])([A-Za-z_]\w*)(?:\.([A-Za-z_]\w*))?\s*(?:<[^>]*>)?\s*\(/g;
    let match;
    while ((match = pattern.exec(textBlock))) {
        const prefix = match[1];
        const first = match[2];
        const second = match[3];
        const nameStart = match.index + prefix.length;
        if (/\bnew\s+$/.test(textBlock.slice(Math.max(0, nameStart - 8), nameStart))) continue;
        let resolved = null;
        if (second) {
            let targetClass = null;
            if (first === 'this') targetClass = clsCtx;
            else if (first === 'base') targetClass = clsCtx.baseName ? charCtx.classesByName.get(clsCtx.baseName) : null;
            else targetClass = charCtx.classesByName.get(first);
            if (!targetClass) continue;
            resolved = resolveHotfixMethod(targetClass, second, charCtx);
        } else {
            if (HOTFIX_CALL_KEYWORDS.has(first)) continue;
            resolved = resolveHotfixMethod(clsCtx, first, charCtx);
        }
        if (!resolved) continue;
        const open = textBlock.indexOf('(', match.index + match[0].length - 1);
        if (open < 0) continue;
        let cursor = open + 1;
        let depth = 1;
        let inString = false;
        for (; cursor < textBlock.length; cursor++) {
            const char = textBlock[cursor];
            if (char === '"' && textBlock[cursor - 1] !== '\\') {
                inString = !inString;
                continue;
            }
            if (inString) continue;
            if (char === '(') depth++;
            else if (char === ')') {
                depth--;
                if (depth === 0) break;
            }
        }
        const rawArgs = textBlock.slice(open + 1, cursor).trim();
        const args = rawArgs ? splitHotfixArgs(rawArgs) : [];
        const lineOffset = (textBlock.slice(0, nameStart).match(/\n/g) || []).length;
        calls.push({ method: resolved.method, clsCtx: resolved.clsCtx, args, lineOffset });
    }
    return calls;
}

function methodMayHaveEffects(method, clsCtx, charCtx, visiting) {
    const key = `${clsCtx.name}.${method.name}`;
    if (charCtx.effectMethodCache.has(key)) return charCtx.effectMethodCache.get(key);
    if (visiting.has(key)) return false;
    visiting.add(key);
    const body = charCtx.lines.slice(method.bodyStart, method.end + 1).join('\n');
    let result = /\bILRuntimeAPI\.(?:ShootByDirection|Shoot|FanMultipleShoot|PlayAreaEffect|FanAreaHit|RectangleAreaHit|CircleAreaHit|HitActor|HitActors)\s*\(|\.AddBuff\s*\(|\bPlayNormalArea\s*\(/.test(body);
    if (!result) {
        for (const call of findHotfixHelperCalls(body, clsCtx, charCtx)) {
            if (methodMayHaveEffects(call.method, call.clsCtx, charCtx, visiting)) {
                result = true;
                break;
            }
        }
    }
    charCtx.effectMethodCache.set(key, result);
    return result;
}

function parseHotfixParamSpecs(paramsText) {
    return splitHotfixArgs(paramsText).filter(Boolean).map(spec => {
        const match = /^(.+?)\s+(\w+)(?:\s*=\s*(.+))?$/.exec(spec.trim());
        if (!match) return null;
        const type = match[1].trim().replace(/^(?:ref|out|params|this)\s+/, '');
        return { type, name: match[2], defaultExpr: match[3] };
    }).filter(Boolean);
}

function splitHotfixCallArgs(args) {
    const positional = [];
    const named = new Map();
    for (const arg of args) {
        const match = /^(\w+)\s*:\s*(.+)$/.exec(arg.trim());
        if (match) named.set(match[1], match[2]);
        else positional.push(arg);
    }
    return { positional, named };
}

function bindHotfixHelperEnv(method, callerState, rawArgs, charCtx) {
    const env = createHotfixEnv();
    const specs = parseHotfixParamSpecs(method.params);
    const { positional, named } = splitHotfixCallArgs(rawArgs);
    let positionalIndex = 0;
    for (const spec of specs) {
        let argExpr = null;
        if (named.has(spec.name)) argExpr = named.get(spec.name);
        else if (positionalIndex < positional.length) argExpr = positional[positionalIndex++];
        else if (spec.defaultExpr !== undefined) argExpr = spec.defaultExpr;
        if (argExpr === null || argExpr === undefined) continue;
        const type = spec.type;
        if (/^string$/.test(type)) {
            const values = resolveHotfixString(argExpr, callerState.env, callerState.clsCtx, null, charCtx, callerState.lines);
            if (values.size) env.stringValues.set(spec.name, values);
            else env.vars.set(spec.name, [argExpr]);
        } else if (/^(?:int|long|short|byte)$/.test(type)) {
            const value = resolveHotfixIntValue(argExpr, callerState.env, callerState.clsCtx, charCtx);
            if (value !== null) env.intVars.set(spec.name, value);
        } else if (/^(?:FP|float|double)$/.test(type)) {
            const value = resolveHotfixNumber(argExpr, callerState.env, callerState.clsCtx, charCtx);
            if (value !== null) env.numVars.set(spec.name, value);
        } else if (/^bool$/.test(type)) {
            const value = evalHotfixKnownBoolean(argExpr, callerState.env, callerState.clsCtx);
            if (value !== null) env.bools.set(spec.name, value);
        }
        const ident = /^(?:this\.)?(\w+)$/.exec(argExpr.trim());
        if (ident) {
            const sourceProps = callerState.env.props.get(ident[1]);
            if (sourceProps) {
                env.props.set(spec.name, new Map([...sourceProps].map(([key, values]) => [key, new Set(values)])));
            }
        }
    }
    return env;
}

function resolveHotfixConfigHitIds(configExpr, callLine, state) {
    const out = new Set();
    const match = /^(?:this\.)?(\w+)/.exec(configExpr.trim());
    if (!match) return out;
    const base = match[1];
    let nearest = null;
    for (const prop of state.props || []) {
        if (prop.target !== base) continue;
        if (prop.line > callLine) continue;
        if (!nearest || prop.line >= nearest.line) nearest = prop;
    }
    if (nearest) {
        for (const value of resolveHotfixInt(nearest.expr, state.clsCtx, state.env, state.charCtx)) out.add(value);
    }
    if (!out.size) {
        const values = state.env.props.get(base)?.get('hitDamageId');
        if (values) for (const value of values) out.add(value);
    }
    if (!out.size) {
        const entries = selectHotfixFieldExprEntries(state.clsCtx.fields.hitConfigExprs.get(base));
        for (const entry of entries) {
            for (const value of resolveHotfixInt(entry.expr, state.clsCtx, state.env, state.charCtx)) out.add(value);
        }
    }
    return out;
}

function resolveHotfixHitGeometry(call, state) {
    const num = expr => resolveHotfixNumber(expr, state.env, state.clsCtx, state.charCtx);
    if (call.name === 'FanAreaHit') {
        const angle = num(call.args[2]);
        const radius = num(call.args[3]);
        if (angle === null || radius === null) return null;
        const geometry = { shape: 'fan', radius, angle };
        const inner = num(call.args[4]);
        if (inner !== null && inner > 0) geometry.innerRadius = inner;
        return geometry;
    }
    if (call.name === 'RectangleAreaHit') {
        const width = num(call.args[2]);
        const length = num(call.args[3]);
        if (width === null || length === null) return null;
        return { shape: 'rectangle', width, length };
    }
    if (call.name === 'CircleAreaHit') {
        const radius = num(call.args[2]);
        if (radius === null) return null;
        const geometry = { shape: 'circle', radius };
        const inner = num(call.args[3]);
        if (inner !== null && inner > 0) geometry.innerRadius = inner;
        return geometry;
    }
    return null;
}

function getHotfixCallArg(call, index, namedNames = []) {
    const { positional, named } = splitHotfixCallArgs(call.args);
    for (const name of namedNames) {
        if (named.has(name)) return named.get(name);
    }
    return positional[index];
}

function resolveHotfixCallEffects(call, state) {
    const effects = [];
    const { env, clsCtx, charCtx, lines, eventName } = state;
    if (call.name === 'Shoot' || call.name === 'ShootByDirection' || call.name === 'FanMultipleShoot') {
        const expr = call.name === 'FanMultipleShoot'
            ? getHotfixCallArg(call, 1, ['bulletAlias'])
            : getHotfixCallArg(call, 0, ['bulletAlias']);
        if (!expr) return effects;
        let values;
        if (state.dictMap && expr.includes(env.dictKey)) {
            values = new Set([state.dictMap.get(eventName)].filter(Boolean));
        } else {
            values = resolveHotfixString(expr, env, clsCtx, eventName, charCtx, lines);
        }
        const list = isHotfixListExpr(expr, env, clsCtx, charCtx);
        for (const value of values) if (value) effects.push({ kind: 'Shoot', value, list });
    } else if (call.name === 'PlayAreaEffect') {
        const expr = getHotfixCallArg(call, 1, ['fxAlias']);
        if (!expr) return effects;
        let values = resolveHotfixString(expr, env, clsCtx, eventName, charCtx, lines);
        if (!values.size && state.dictMap && expr.includes(env.dictKey)) {
            values = new Set([state.dictMap.get(eventName)].filter(Boolean));
        }
        const list = isHotfixListExpr(expr, env, clsCtx, charCtx);
        for (const value of values) if (value) effects.push({ kind: 'AreaEffect', value, list });
    } else if (call.name === 'PlayNormalArea') {
        const expr = getHotfixCallArg(call, 0, ['areaFxKey']);
        if (!expr) return effects;
        const list = isHotfixListExpr(expr, env, clsCtx, charCtx);
        for (const value of resolveHotfixString(expr, env, clsCtx, eventName, charCtx, lines)) {
            if (value) effects.push({ kind: 'AreaEffect', value, list });
        }
    } else if (call.name === 'AddBuff') {
        const expr = getHotfixCallArg(call, 0, ['buffId']);
        if (!expr) return effects;
        for (const value of resolveHotfixInt(expr, clsCtx, env, charCtx)) effects.push({ kind: 'AddBuff', value, list: false });
    } else if (call.name === 'HitActor') {
        const expr = getHotfixCallArg(call, 2, ['damageId', 'hitDamageId']);
        if (!expr) return effects;
        for (const value of resolveHotfixInt(expr, clsCtx, env, charCtx)) effects.push({ kind: 'Hit', value, geometry: null });
    } else if (call.name === 'HitActors') {
        const expr = getHotfixCallArg(call, 2, ['hitConfig', 'areaHitConfig']);
        if (!expr) return effects;
        for (const value of resolveHotfixConfigHitIds(expr, state.callLine, state)) effects.push({ kind: 'Hit', value, geometry: null });
    } else if (call.name === 'FanAreaHit' || call.name === 'RectangleAreaHit' || call.name === 'CircleAreaHit') {
        const geometry = resolveHotfixHitGeometry(call, state);
        const configExpr = getHotfixCallArg(call, 1, ['hitConfig', 'areaHitConfig']);
        if (!configExpr) return effects;
        for (const value of resolveHotfixConfigHitIds(configExpr, state.callLine, state)) effects.push({ kind: 'Hit', value, geometry });
    }
    return effects;
}

function collectHotfixCodeEffects(code, start, end, state) {
    if (start > end) return [];
    const results = [];
    const regionText = code.slice(start, end + 1).join('\n');
    const isConditional = (lineOffset, inherited) => {
        const line = start + lineOffset;
        return inherited || state.ancestorConditional || Boolean(state.conditionalLines?.[line]);
    };
    for (const call of extractHotfixCalls(regionText)) {
        const callLine = start + call.lineOffset;
        for (const effect of resolveHotfixCallEffects(call, { ...state, callLine })) {
            results.push({ effect, conditional: isConditional(call.lineOffset, false) });
        }
    }
    for (const call of findHotfixHelperCalls(regionText, state.clsCtx, state.charCtx)) {
        if (!methodMayHaveEffects(call.method, call.clsCtx, state.charCtx, new Set())) continue;
        const key = `${call.clsCtx.name}.${call.method.name}`;
        if (state.callStack.has(key)) continue;
        const childEnv = bindHotfixHelperEnv(call.method, state, call.args, state.charCtx);
        let childCode = state.lines.slice(call.method.bodyStart, call.method.end + 1).map(line => line.replace(/\/\/.*$/, ''));
        childCode = pruneHotfixDeadBranches(childCode, childEnv, call.clsCtx);
        const childProps = scanHotfixEnv(childCode, childEnv, call.clsCtx, state.charCtx, state.lines);
        const childConditional = analyzeHotfixConditionalLines(childCode, null, call.clsCtx, childEnv, state.charCtx);
        const nextStack = new Set(state.callStack);
        nextStack.add(key);
        const childEffects = collectHotfixCodeEffects(childCode, 0, childCode.length - 1, {
            clsCtx: call.clsCtx,
            charCtx: state.charCtx,
            lines: state.lines,
            env: childEnv,
            eventName: state.eventName,
            conditionalLines: childConditional,
            props: childProps,
            callStack: nextStack,
            ancestorConditional: false,
        });
        const callConditional = isConditional(call.lineOffset, false);
        for (const item of childEffects) {
            results.push({ effect: item.effect, conditional: callConditional || item.conditional });
        }
    }
    return results;
}

function findHotfixEventRegions(code, param, clsCtx, charCtx) {
    const regions = [];
    const scopeStack = [];
    let depth = 0;
    for (let index = 0; index < code.length; index++) {
        const line = code[index];
        const trimmed = line.trim();
        const inline = /\{\s*$/.test(trimmed);
        const header = inline ? trimmed.replace(/\{\s*$/, '').trim() : trimmed;
        const ifMatch = /^(?:else\s+)?if\s*\((.*)\)$/.exec(header);
        if (ifMatch) {
            const cond = ifMatch[1];
            const names = extractHotfixEventNames(cond, param, clsCtx, charCtx);
            if (names.length) {
                let closeLine;
                let bodyStart;
                let hasBlock;
                if (inline) {
                    closeLine = hotfixBlockEnd(code, index, code.length - 1);
                    bodyStart = index + 1;
                    hasBlock = true;
                } else {
                    let bodyLine = index + 1;
                    while (bodyLine < code.length && !code[bodyLine].trim()) bodyLine++;
                    if (bodyLine < code.length && /^\s*\{/.test(code[bodyLine])) {
                        closeLine = hotfixBlockEnd(code, bodyLine, code.length - 1);
                        bodyStart = bodyLine + 1;
                        hasBlock = true;
                    } else {
                        closeLine = bodyLine;
                        bodyStart = bodyLine;
                        hasBlock = false;
                    }
                }
                const bodyEnd = hasBlock ? closeLine - 1 : closeLine;
                const bodyText = code.slice(bodyStart, bodyEnd + 1).join('\n');
                if (isNegatedHotfixCond(cond, param) && /\breturn\b/.test(bodyText)) {
                    const enclosing = scopeStack.length ? scopeStack[scopeStack.length - 1] : null;
                    const scopeEnd = enclosing !== null ? hotfixBlockEnd(code, enclosing, code.length - 1) - 1 : code.length - 1;
                    regions.push({ names, start: closeLine + 1, end: scopeEnd });
                } else {
                    regions.push({ names, start: bodyStart, end: bodyEnd });
                }
            }
        }
        const caseMatch = /^case\s+(?:"([^"]+)"|([\w.]+))\s*:/.exec(trimmed);
        if (caseMatch) {
            let names = [];
            if (caseMatch[1]) names = [caseMatch[1]];
            else {
                const values = clsCtx.fields.strings.get(caseMatch[2]) || charCtx.strings.get(caseMatch[2]);
                if (values) names = [...values];
            }
            if (names.length) {
                let cursor = index + 1;
                let caseDepth = depth;
                for (; cursor < code.length; cursor++) {
                    const text = code[cursor].trim();
                    const opens = (code[cursor].match(/\{/g) || []).length;
                    const closes = (code[cursor].match(/\}/g) || []).length;
                    caseDepth += opens - closes;
                    if (/^(?:case\b|default\s*:)/.test(text) && caseDepth === depth) break;
                    if (caseDepth < depth) break;
                }
                regions.push({ names, start: index + 1, end: cursor - 1 });
            }
        }
        let inString = false;
        for (let charIndex = 0; charIndex < line.length; charIndex++) {
            const char = line[charIndex];
            if (char === '"' && line[charIndex - 1] !== '\\') {
                inString = !inString;
                continue;
            }
            if (inString) continue;
            if (char === '{') scopeStack.push(index);
            else if (char === '}' && scopeStack.length) scopeStack.pop();
        }
        depth += (line.match(/\{/g) || []).length - (line.match(/\}/g) || []).length;
    }
    return regions;
}

function analyzeHotfixCustomMethod(method, clsCtx, charCtx, lines) {
    if (!/string\s+\w+/.test(method.params)) return [];
    const paramMatch = /string\s+(\w+)/.exec(method.params);
    const param = paramMatch[1];
    let code = lines.slice(method.bodyStart, method.end + 1).map(line => line.replace(/\/\/.*$/, ''));
    const env = createHotfixEnv();
    code = pruneHotfixDeadBranches(code, env, clsCtx);
    const props = scanHotfixEnv(code, env, clsCtx, charCtx, lines);
    const conditionalLines = analyzeHotfixConditionalLines(code, param, clsCtx, env, charCtx);
    let dictEvents = null;

    for (let index = 0; index < code.length; index++) {
        const line = code[index];
        const dictMatch = /(\w+)\.TryGetValue\(\s*(\w+)\s*,\s*out\s+(?:var\s+)?(\w+)\s*\)/.exec(line);
        if (dictMatch && dictMatch[2] === param) {
            const dictName = dictMatch[1];
            const map = clsCtx.fields.dicts.get(dictName) || charCtx.dicts.get(dictName);
            if (map) {
                env.dictVarMap = new Map([[dictMatch[3], map]]);
                env.dictKey = dictMatch[3];
                dictEvents = map;
            }
        }
    }

    const regions = findHotfixEventRegions(code, param, clsCtx, charCtx);
    if (dictEvents) regions.push({ names: [...dictEvents.keys()], start: 0, end: code.length - 1, dictMap: dictEvents });

    const callStack = new Set([`${clsCtx.name}.${method.name}`]);
    const results = [];
    for (const region of regions) {
        for (const eventName of region.names) {
            const effects = collectHotfixCodeEffects(code, region.start, region.end, {
                clsCtx,
                charCtx,
                lines,
                env,
                eventName,
                conditionalLines,
                props,
                callStack,
                ancestorConditional: false,
                dictMap: region.dictMap,
            });
            const unconditional = new Map();
            const conditional = new Map();
            for (const item of effects) {
                const key = `${item.effect.kind}:${item.effect.value}`;
                const target = item.conditional ? conditional : unconditional;
                if (!target.has(key) || (item.effect.geometry && !target.get(key).geometry)) target.set(key, item.effect);
            }
            const chosen = unconditional.size ? unconditional : conditional;
            if (chosen.size) results.push({ event: eventName, effects: [...chosen.values()] });
        }
    }
    return results;
}

function addHotfixFieldValues(map, key, values) {
    if (!map.has(key)) map.set(key, new Set());
    for (const value of values) map.get(key).add(value);
}

function isHotfixEventMethod(method, lines) {
    const paramMatch = /\bstring\s+(\w+)/.exec(method.params);
    if (!paramMatch) return false;
    if (/cust/i.test(method.name)) return true;
    const param = paramMatch[1].replace(/[$]/g, '\\$&');
    const body = lines.slice(method.bodyStart, method.end + 1).join('\n');
    if (new RegExp(`\\b${param}\\s*\\.\\s*Equals\\s*\\(`).test(body)) return true;
    if (new RegExp(`\\bstring\\.Equals\\s*\\([^)]*\\b${param}\\b`).test(body)) return true;
    if (new RegExp(`\\b${param}\\s*[!=]=\\s*"`).test(body)) return true;
    if (new RegExp(`"[^"]*"\\s*\\.\\s*Equals\\s*\\(\\s*${param}\\b`).test(body)) return true;
    return new RegExp(`TryGetValue\\s*\\(\\s*${param}\\b`).test(body);
}

function loadHotfixCustomEvents() {
    if (hotfixCustomEvents) return hotfixCustomEvents;

    const lines = readFileSync(HOTFIX_FILE, 'utf8').split(/\r?\n/);
    const charContexts = new Map();

    for (const namespace of parseHotfixNamespaces(lines)) {
        const ownerMatch = /^AIScript\.Character\._(\d{3})01/.exec(namespace.name);
        if (!ownerMatch) continue;
        const id = ownerMatch[1];
        const context = charContexts.get(id) || {
            classes: [],
            classesByName: new Map(),
            strings: new Map(),
            lists: new Map(),
            ints: new Map(),
            numbers: new Map(),
            dicts: new Map(),
            intDicts: new Map(),
            intListDicts: new Map(),
            lines,
            effectMethodCache: new Map(),
        };
        for (const cls of parseHotfixClasses(lines, namespace.start, namespace.end)) {
            const fields = parseHotfixFields(lines, cls);
            const methods = parseHotfixMethods(lines, cls);
            for (const [name, values] of fields.strings) addHotfixFieldValues(context.strings, `${cls.name}.${name}`, values);
            for (const [name, values] of fields.lists) addHotfixFieldValues(context.lists, `${cls.name}.${name}`, values);
            for (const [name, values] of fields.ints) addHotfixFieldValues(context.ints, `${cls.name}.${name}`, values);
            for (const [name, values] of fields.numbers) addHotfixFieldValues(context.numbers, `${cls.name}.${name}`, values);
            for (const [name, values] of fields.dicts) {
                const key = `${cls.name}.${name}`;
                if (!context.dicts.has(key)) context.dicts.set(key, new Map());
                for (const [dictKey, dictValue] of values) context.dicts.get(key).set(dictKey, dictValue);
            }
            for (const [name, values] of fields.intDicts) {
                const key = `${cls.name}.${name}`;
                if (!context.intDicts.has(key)) context.intDicts.set(key, new Map());
                for (const [dictKey, dictValue] of values) context.intDicts.get(key).set(dictKey, dictValue);
            }
            for (const [name, values] of fields.intListDicts) context.intListDicts.set(`${cls.name}.${name}`, values);
            const clsCtx = { name: cls.name, baseName: cls.baseName, fields, methods };
            context.classes.push(clsCtx);
            context.classesByName.set(cls.name, clsCtx);
            for (const method of methods) method.clsCtx = clsCtx;
        }
        charContexts.set(id, context);
    }

    const resolved = new Map();
    for (const [id, context] of charContexts) {
        for (const clsCtx of context.classes) {
            for (const method of clsCtx.methods) {
                if (!isHotfixEventMethod(method, lines)) continue;
                for (const result of analyzeHotfixCustomMethod(method, clsCtx, context, lines)) {
                    const key = `${id}:${result.event}`;
                    if (!resolved.has(key)) resolved.set(key, new Map());
                    const effects = resolved.get(key);
                    for (const effect of result.effects) {
                        const effectKey = `${effect.kind}:${effect.value}`;
                        if (effects.has(effectKey)) {
                            const existing = effects.get(effectKey);
                            if (effect.list) existing.list = true;
                            if (effect.geometry && !existing.geometry) existing.geometry = effect.geometry;
                        } else {
                            effects.set(effectKey, { ...effect });
                        }
                    }
                }
            }
        }
    }

    hotfixCustomEvents = resolved;
    return resolved;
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

function comboLinkSignature(combo) {
    return JSON.stringify((combo.clips || []).map(link => [link.name, link.eventGroupTag || '']));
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
    if (event.type === 'Custom' && !event.name && !event.tag) return true;

    if (event.type === 'TriggerCharGamePlayLogicCommonEvent') {
        return Object.keys(event).every(key => SKIPPED_TRIGGER_FIELDS.has(key));
    }

    return false;
}

function getHitSourceGeometry(source) {
    if (source.shape === 'circle') {
        if (source.radius === undefined) return null;
        const geometry = { shape: 'circle', radius: source.radius };
        if (source.innerRadius !== undefined) geometry.innerRadius = source.innerRadius;
        return geometry;
    }
    if (source.shape === 'fan') {
        if (source.radius === undefined || source.angle === undefined) return null;
        const geometry = { shape: 'fan', radius: source.radius, angle: source.angle };
        if (source.innerRadius !== undefined) geometry.innerRadius = source.innerRadius;
        return geometry;
    }
    if (source.shape === 'rectangle') {
        if (source.width === undefined || source.length === undefined) return null;
        return { shape: 'rectangle', width: source.width, length: source.length };
    }
    return null;
}

function loadHitSource() {
    if (hitSource) return hitSource;

    const data = JSON.parse(readFileSync(HIT_SOURCE_FILE, 'utf8'));
    const byRef = new Map();
    const byName = new Map();
    const geometries = new Map();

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
            const geometry = getHitSourceGeometry(source);
            const geometryKey = JSON.stringify(geometry);
            for (const key of [source.name, source.alias]) {
                if (!key) continue;
                if (!geometries.has(key)) geometries.set(key, new Map());
                geometries.get(key).set(geometryKey, geometry);
            }
        }
    }

    hitSource = { byRef, byName, geometries };
    return hitSource;
}

function getHitSourcePrefabGeometry(prefab) {
    if (!prefab) return null;
    const { geometries } = loadHitSource();
    const keys = [prefab];
    const shortName = prefab.split('/').pop();
    if (shortName !== prefab) keys.push(shortName);
    const matches = new Map();
    for (const key of keys) {
        const entries = geometries.get(key);
        if (!entries) continue;
        for (const [geometryKey, geometry] of entries) matches.set(geometryKey, geometry);
    }
    if (matches.size !== 1) return null;
    return [...matches.values()][0];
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

function createCustomEffectEvent(event, effect) {
    let resolved;
    if (effect.kind === 'Shoot') {
        resolved = { type: 'Shoot', bulletPrefab: effect.value };
        const geometry = getHitSourcePrefabGeometry(effect.value);
        if (geometry) Object.assign(resolved, geometry);
        const hitDamageId = getShootHitDamageId(resolved);
        if (hitDamageId !== undefined) resolved.hitDamageId = hitDamageId;
    } else if (effect.kind === 'AreaEffect') {
        resolved = { type: 'AreaEffect', areaEffectPrefab: effect.value };
        const geometry = getHitSourcePrefabGeometry(effect.value);
        if (geometry) Object.assign(resolved, geometry);
        const hitDamageId = getAreaEffectHitDamageId(effect.value);
        if (hitDamageId !== undefined) resolved.hitDamageId = hitDamageId;
    } else if (effect.kind === 'AddBuff') {
        resolved = { type: 'AddBuff', buffIds: [effect.value] };
    } else if (effect.kind === 'Hit') {
        resolved = { type: 'Hit', hitDamageId: effect.value };
        if (effect.geometry) Object.assign(resolved, effect.geometry);
    }
    if (!resolved) return null;
    if (event.start !== undefined) resolved.start = event.start;
    if (event.end !== undefined) resolved.end = event.end;
    return resolved;
}

function resolveCustomEvents(event, id) {
    if (event.type !== 'Custom') return [event];

    const name = event.name || event.tag;
    if (!name) return [];

    const effects = loadHotfixCustomEvents().get(`${id}:${name}`);
    if (!effects?.size) return [];

    return [...effects.values()].map(effect => createCustomEffectEvent(event, effect)).filter(Boolean);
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
        for (const event of resolveCustomEvents(rawEvent, id)) {
            if (isSkippedEvent(event)) continue;
            events.push(compactEvent(event, seconds));
        }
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
        const taggedLinks = new Set();

        for (const combo of group.combos || []) {
            if (!combo.actionTag || !isGameplayAction(combo) || isSkippedCombo(groupKey, combo)) continue;
            taggedLinks.add(comboLinkSignature(combo));
        }

        for (const combo of group.combos || []) {
            if (!isGameplayAction(combo) || isSkippedCombo(groupKey, combo)) continue;
            if (!combo.actionTag && taggedLinks.has(comboLinkSignature(combo))) continue;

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
