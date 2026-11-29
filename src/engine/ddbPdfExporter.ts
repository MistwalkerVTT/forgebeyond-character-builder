import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from 'pdf-lib';
import { ABILITIES, SKILLS, type CharacterSheetData } from '../types/character';
import type { CompendiumCatalog } from '../types/compendium';
import { computeCharacter, formatSigned, type ComputedCharacter } from './characterCalculator';

// Generates a crisp multi-page vector PDF matching the exact layout & page structure
// of D&D Beyond's character sheet export (SWITCH540_27463658.pdf):
//   Page 1: Core Stats, Saves, Skills, Senses, Initiative/AC/HP/Hit Dice/Death Saves,
//           Defenses, Inspiration/PB/Save DC/Speed, Proficiencies, Actions, Weapon Attacks & Cantrips
//   Page 2: 3-Column Features & Traits + Equipment (Currency, Weight/Encumbrance, 2-col Items, Attuned)
//   Page 3: Character Details Header, Character Appearance (with Portrait), Allies & Organizations,
//           Personality/Ideals/Bonds/Flaws, Character Backstory, Additional Notes
//   Page 4+: Spellcasting Header + Grouped Spells Table (auto-paginates when > 38 rows)

const PAGE_W = 612; // US Letter 8.5"
const PAGE_H = 792; // US Letter 11"

const INK = rgb(0.1, 0.1, 0.12);
const MUTED = rgb(0.38, 0.4, 0.44);
const BORDER = rgb(0.18, 0.2, 0.24);
const LIGHT_BG = rgb(0.95, 0.95, 0.96);
const HEADER_BG = rgb(0.92, 0.93, 0.95);
const WHITE = rgb(1, 1, 1);
const ACCENT = rgb(0.77, 0.19, 0.19);

// Sanitize text for WinAnsi StandardFonts
function safe(text?: string | number | null): string {
  if (text === null || text === undefined) return '';
  return String(text)
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2022/g, '*')
    .replace(/\u00D7/g, 'x')
    .replace(/[^\x20-\x7E\n\r\t]/g, '');
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const lines: string[] = [];
  const paragraphs = safe(text).split(/\r?\n/);
  for (const para of paragraphs) {
    if (!para.trim()) {
      lines.push('');
      continue;
    }
    const words = para.split(/\s+/);
    let current = '';
    for (const w of words) {
      const test = current ? `${current} ${w}` : w;
      if (font.widthOfTextAtSize(test, size) <= maxWidth) {
        current = test;
      } else {
        if (current) lines.push(current);
        current = w;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function drawBox(
  page: PDFPage,
  x: number,
  y: number,
  w: number,
  h: number,
  label?: string,
  bold?: PDFFont
) {
  page.drawRectangle({
    x,
    y,
    width: w,
    height: h,
    borderColor: BORDER,
    borderWidth: 1.2,
    color: WHITE
  });
  // Inner subtle frame accent
  page.drawRectangle({
    x: x + 2,
    y: y + 2,
    width: w - 4,
    height: h - 4,
    borderColor: rgb(0.82, 0.84, 0.86),
    borderWidth: 0.4
  });
  if (label && bold) {
    const lbl = safe(label).toUpperCase();
    const tw = bold.widthOfTextAtSize(lbl, 6.5);
    page.drawText(lbl, {
      x: x + (w - tw) / 2,
      y: y + 4.5,
      size: 6.5,
      font: bold,
      color: INK
    });
  }
}

function drawStandardHeader(
  page: PDFPage,
  char: CharacterSheetData,
  comp: ComputedCharacter,
  regular: PDFFont,
  bold: PDFFont
) {
  // Brand title above ribbon
  page.drawText('FORGEBEYOND', { x: 112, y: PAGE_H - 32, size: 13, font: bold, color: ACCENT });
  page.drawText('D&D 5e CHARACTER SHEET', { x: 112, y: PAGE_H - 42, size: 6.5, font: bold, color: MUTED });

  // Character Name Ribbon (Left)
  page.drawRectangle({
    x: 28,
    y: PAGE_H - 88,
    width: 222,
    height: 36,
    borderColor: BORDER,
    borderWidth: 1.5,
    color: WHITE
  });
  const nameText = safe(char.name || 'Unnamed Hero').slice(0, 28);
  page.drawText(nameText, { x: 38, y: PAGE_H - 72, size: 15, font: bold, color: INK });
  page.drawText('CHARACTER NAME', { x: 64, y: PAGE_H - 96, size: 6, font: bold, color: MUTED });

  // Right Info Block
  page.drawRectangle({
    x: 258,
    y: PAGE_H - 96,
    width: 326,
    height: 58,
    borderColor: BORDER,
    borderWidth: 1.5,
    color: WHITE
  });
  page.drawLine({
    start: { x: 266, y: PAGE_H - 67 },
    end: { x: 576, y: PAGE_H - 67 },
    thickness: 0.6,
    color: rgb(0.75, 0.77, 0.8)
  });

  // Top row: Class & Level | Player Name
  page.drawText(safe(comp.classSummary).slice(0, 34), { x: 268, y: PAGE_H - 56, size: 9.5, font: regular, color: INK });
  page.drawText('CLASS & LEVEL', { x: 268, y: PAGE_H - 65, size: 6, font: bold, color: MUTED });

  page.drawText(safe(char.ownerName || 'Player').slice(0, 20), { x: 470, y: PAGE_H - 56, size: 9.5, font: regular, color: INK });
  page.drawText('PLAYER NAME', { x: 470, y: PAGE_H - 65, size: 6, font: bold, color: MUTED });

  // Bottom row: Race | Background | Experience Points
  page.drawText(safe(char.speciesName).slice(0, 20), { x: 268, y: PAGE_H - 82, size: 9.5, font: regular, color: INK });
  page.drawText('RACE', { x: 268, y: PAGE_H - 91, size: 6, font: bold, color: MUTED });

  page.drawText(safe(char.backgroundName).slice(0, 18), { x: 382, y: PAGE_H - 82, size: 9.5, font: regular, color: INK });
  page.drawText('BACKGROUND', { x: 382, y: PAGE_H - 91, size: 6, font: bold, color: MUTED });

  page.drawText(safe(char.xp ? char.xp.toLocaleString() : 'Milestone'), { x: 486, y: PAGE_H - 82, size: 9.5, font: regular, color: INK });
  page.drawText('EXPERIENCE POINTS', { x: 486, y: PAGE_H - 91, size: 6, font: bold, color: MUTED });
}

function drawFooter(page: PDFPage, regular: PDFFont, pageNum: number, totalPages: number) {
  const txt = `Generated by ForgeBeyond (5e Character Sheet) — Page ${pageNum} of ${totalPages}`;
  const tw = regular.widthOfTextAtSize(txt, 6.5);
  page.drawText(txt, { x: (PAGE_W - tw) / 2, y: 12, size: 6.5, font: regular, color: MUTED });
}

export async function generateDdbTemplatePdf(
  char: CharacterSheetData,
  catalog: CompendiumCatalog
): Promise<Uint8Array> {
  const comp = computeCharacter(char);
  const pdfDoc = await PDFDocument.create();
  const regular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  // =========================================================================
  // PAGE 1 — CORE STATS, SAVES, SKILLS, SENSES, VITALS, ACTIONS, ATTACKS
  // =========================================================================
  const p1 = pdfDoc.addPage([PAGE_W, PAGE_H]);
  drawStandardHeader(p1, char, comp, regular, bold);

  // 1. Left Column: 6 Ability Score Boxes (x=28, w=58)
  ABILITIES.forEach((ab, idx) => {
    const abComp = comp.abilities[ab.key];
    const boxH = 68;
    const y = PAGE_H - 178 - idx * 77;
    drawBox(p1, 28, y, 58, boxH);
    const lblW = bold.widthOfTextAtSize(ab.label.toUpperCase(), 6);
    p1.drawText(ab.label.toUpperCase(), {
      x: 28 + (58 - lblW) / 2,
      y: y + boxH - 11,
      size: 6,
      font: bold,
      color: INK
    });
    const modStr = formatSigned(abComp.modifier);
    const modW = bold.widthOfTextAtSize(modStr, 17);
    p1.drawText(modStr, {
      x: 28 + (58 - modW) / 2,
      y: y + 29,
      size: 17,
      font: bold,
      color: INK
    });
    // Bottom Score Oval
    p1.drawEllipse({
      x: 57,
      y: y + 12,
      xScale: 16,
      yScale: 9,
      borderColor: BORDER,
      borderWidth: 1.1,
      color: WHITE
    });
    const scStr = String(abComp.total);
    const scW = bold.widthOfTextAtSize(scStr, 9);
    p1.drawText(scStr, { x: 57 - scW / 2, y: y + 8.5, size: 9, font: bold, color: INK });
  });

  // 2. Saving Throws Box (x=94, y=PAGE_H-276, w=116, h=166)
  const svX = 94;
  const svY = PAGE_H - 276;
  drawBox(p1, svX, svY, 116, 166, 'SAVING THROWS', bold);
  ABILITIES.forEach((ab, idx) => {
    const sv = comp.saves[ab.key];
    const rowY = svY + 148 - idx * 15;
    p1.drawCircle({
      x: svX + 12,
      y: rowY + 3,
      size: 3.2,
      borderColor: BORDER,
      borderWidth: 0.9,
      color: sv.proficient ? INK : WHITE
    });
    const valStr = formatSigned(sv.total);
    p1.drawText(valStr, { x: svX + 22, y: rowY, size: 8, font: bold, color: INK });
    p1.drawLine({
      start: { x: svX + 20, y: rowY - 2 },
      end: { x: svX + 38, y: rowY - 2 },
      thickness: 0.5,
      color: MUTED
    });
    p1.drawText(ab.label, { x: svX + 43, y: rowY, size: 7.5, font: regular, color: INK });
  });
  p1.drawText('Saving Throw Modifiers', { x: svX + 18, y: svY + 46, size: 6.5, font: bold, color: MUTED });
  const svNote = char.resistances.length ? `Res: ${char.resistances.join(', ')}` : 'Standard Saves';
  wrapText(svNote, regular, 7, 102)
    .slice(0, 3)
    .forEach((ln, i) => {
      p1.drawText(ln, { x: svX + 8, y: svY + 34 - i * 9, size: 7, font: regular, color: INK });
    });

  // 3. Skills Box (x=94, y=PAGE_H-600, w=116, h=316)
  const skX = 94;
  const skY = PAGE_H - 600;
  drawBox(p1, skX, skY, 116, 316, 'SKILLS', bold);
  SKILLS.forEach((sk, idx) => {
    const c = comp.skills[sk.key];
    const rowY = skY + 298 - idx * 15.2;
    p1.drawCircle({
      x: skX + 11,
      y: rowY + 3,
      size: 3.1,
      borderColor: BORDER,
      borderWidth: 0.9,
      color: c.proficiency === 'proficient' || c.proficiency === 'expertise' ? INK : c.proficiency === 'half' ? rgb(0.65, 0.65, 0.65) : WHITE
    });
    if (c.proficiency === 'expertise') {
      p1.drawCircle({ x: skX + 11, y: rowY + 3, size: 1.4, color: WHITE });
    }
    p1.drawText(formatSigned(c.total), { x: skX + 19, y: rowY, size: 7.5, font: bold, color: INK });
    p1.drawLine({
      start: { x: skX + 18, y: rowY - 2 },
      end: { x: skX + 34, y: rowY - 2 },
      thickness: 0.5,
      color: MUTED
    });
    p1.drawText(`${sk.label} `, { x: skX + 37, y: rowY, size: 6.8, font: regular, color: INK });
    p1.drawText(sk.ability.toUpperCase(), { x: skX + 97, y: rowY, size: 5.5, font: bold, color: MUTED });
  });

  // 4. Senses Box (bottom-left x=28, y=28, w=182, h=154)
  drawBox(p1, 28, 28, 182, 154, 'SENSES', bold);
  [
    ['PASSIVE WISDOM (PERCEPTION)', comp.passives.perception],
    ['PASSIVE WISDOM (INSIGHT)', comp.passives.insight],
    ['PASSIVE INTELLIGENCE (INVESTIGATION)', comp.passives.investigation]
  ].forEach(([lbl, val], i) => {
    const ry = 152 - i * 28;
    p1.drawRectangle({ x: 36, y: ry, width: 28, height: 18, borderColor: BORDER, borderWidth: 1, color: WHITE });
    const vs = String(val);
    p1.drawText(vs, { x: 50 - bold.widthOfTextAtSize(vs, 9) / 2, y: ry + 5.5, size: 9, font: bold, color: INK });
    p1.drawRectangle({ x: 64, y: ry + 2, width: 138, height: 14, borderColor: rgb(0.75, 0.77, 0.8), borderWidth: 0.7, color: LIGHT_BG });
    p1.drawText(String(lbl), { x: 69, y: ry + 6.5, size: 5.6, font: bold, color: INK });
  });
  if (char.speciesDarkvision > 0) {
    p1.drawText(`Darkvision ${char.speciesDarkvision} ft.`, { x: 38, y: 66, size: 8.5, font: regular, color: INK });
  }

  // 5. Middle/Right Combat Block (x=220..584)
  // Row 1: Initiative (x=220, w=66) | Armor Class (x=320, w=64) | Hit Points (x=412, w=172)
  drawBox(p1, 220, PAGE_H - 182, 66, 72, 'INITIATIVE', bold);
  const initStr = formatSigned(comp.initiative.total);
  p1.drawText(initStr, { x: 253 - bold.widthOfTextAtSize(initStr, 16) / 2, y: PAGE_H - 146, size: 16, font: bold, color: INK });

  drawBox(p1, 316, PAGE_H - 182, 68, 72, 'ARMOR CLASS', bold);
  const acStr = String(comp.ac.total);
  p1.drawText(acStr, { x: 350 - bold.widthOfTextAtSize(acStr, 18) / 2, y: PAGE_H - 146, size: 18, font: bold, color: INK });

  drawBox(p1, 412, PAGE_H - 182, 172, 72, 'HIT POINTS', bold);
  p1.drawText('Max HP', { x: 428, y: PAGE_H - 122, size: 6.5, font: bold, color: MUTED });
  p1.drawText(String(comp.maxHp.total), { x: 428, y: PAGE_H - 150, size: 16, font: bold, color: INK });
  p1.drawText('Current HP', { x: 478, y: PAGE_H - 122, size: 6.5, font: bold, color: MUTED });
  p1.drawText(String(char.hpCurrent), { x: 486, y: PAGE_H - 150, size: 16, font: bold, color: INK });
  p1.drawText('Temp HP', { x: 540, y: PAGE_H - 122, size: 6.5, font: bold, color: MUTED });
  p1.drawText(char.hpTemp ? String(char.hpTemp) : '--', { x: 546, y: PAGE_H - 150, size: 14, font: bold, color: MUTED });

  // Row 2: Defenses (x=220, w=164, h=58) | Hit Dice (x=412, w=82, h=58) | Death Saves (x=500, w=84, h=58)
  drawBox(p1, 220, PAGE_H - 248, 164, 58, 'DEFENSES', bold);
  const defText = [
    char.resistances.length ? `Res: ${char.resistances.join(', ')}` : '',
    char.immunities.length ? `Imm: ${char.immunities.join(', ')}` : '',
    char.activeConditions.length ? `Cond: ${char.activeConditions.join(', ')}` : ''
  ].filter(Boolean).join(' | ') || 'None';
  wrapText(defText, regular, 7.5, 150).slice(0, 3).forEach((ln, i) => {
    p1.drawText(ln, { x: 228, y: PAGE_H - 208 - i * 10, size: 7.5, font: regular, color: INK });
  });

  drawBox(p1, 412, PAGE_H - 248, 82, 58, 'HIT DICE', bold);
  const hdStr = comp.hitDice.map((h) => `${h.total}d${h.die}`).join(' + ') || '1d8';
  p1.drawText(`Total: ${hdStr}`, { x: 420, y: PAGE_H - 210, size: 8, font: bold, color: INK });

  drawBox(p1, 500, PAGE_H - 248, 84, 58, 'DEATH SAVES', bold);
  p1.drawText('SUCCESSES', { x: 506, y: PAGE_H - 208, size: 5.5, font: bold, color: MUTED });
  p1.drawText('FAILURES', { x: 506, y: PAGE_H - 224, size: 5.5, font: bold, color: MUTED });
  for (let i = 0; i < 3; i++) {
    p1.drawCircle({ x: 550 + i * 11, y: PAGE_H - 206, size: 3.3, borderColor: BORDER, borderWidth: 0.9, color: i < char.deathSaves.successes ? INK : WHITE });
    p1.drawCircle({ x: 550 + i * 11, y: PAGE_H - 222, size: 3.3, borderColor: BORDER, borderWidth: 0.9, color: i < char.deathSaves.failures ? INK : WHITE });
  }

  // Row 3 Left stack: Inspiration, PB, Ability Save DC, Speed (x=220, w=164)
  drawBox(p1, 220, PAGE_H - 284, 164, 28, 'INSPIRATION', bold);
  if (char.heroicInspiration) {
    p1.drawText('YES', { x: 232, y: PAGE_H - 270, size: 9, font: bold, color: ACCENT });
  }

  drawBox(p1, 220, PAGE_H - 320, 164, 28, 'PROFICIENCY BONUS', bold);
  p1.drawText(`+${comp.proficiencyBonus}`, { x: 230, y: PAGE_H - 306, size: 11, font: bold, color: INK });

  drawBox(p1, 220, PAGE_H - 356, 164, 28, 'ABILITY SAVE DC', bold);
  p1.drawText(String(comp.spellcasting.spellSaveDc), { x: 232, y: PAGE_H - 342, size: 10, font: bold, color: INK });

  drawBox(p1, 220, PAGE_H - 418, 164, 54, 'SPEED', bold);
  p1.drawText(`${comp.speed.total} ft. (Walking)`, { x: 230, y: PAGE_H - 386, size: 10, font: bold, color: INK });

  // Row 3 Right: Proficiencies & Languages (x=394, y=PAGE_H-418, w=190, h=162)
  drawBox(p1, 394, PAGE_H - 418, 190, 162, 'PROFICIENCIES & LANGUAGES', bold);
  const profText = [
    `=== ARMOR ===`,
    char.armorProficiencies.join(', ') || 'None',
    ``,
    `=== WEAPONS ===`,
    char.weaponProficiencies.join(', ') || 'None',
    ``,
    `=== TOOLS ===`,
    char.toolProficiencies.join(', ') || 'None',
    ``,
    `=== LANGUAGES ===`,
    char.languages.join(', ') || 'Common'
  ].join('\n');
  wrapText(profText, regular, 7.2, 174).slice(0, 15).forEach((ln, i) => {
    const isHdr = ln.startsWith('===');
    p1.drawText(ln, { x: 402, y: PAGE_H - 270 - i * 9, size: isHdr ? 7.2 : 7, font: isHdr ? bold : regular, color: INK });
  });

  // Row 4: Actions Box (x=220, y=194, w=364, h=170)
  drawBox(p1, 220, 194, 364, 170, 'ACTIONS', bold);
  const actionsLines: string[] = [
    '=== ACTIONS ===',
    'Standard Actions: Attack, Cast a Spell, Dash, Disengage, Dodge, Help, Hide, Ready, Search, Use an Object, Opportunity Attack, Grapple, Shove, Improvise.',
    ''
  ];
  if (char.resources.length > 0) {
    actionsLines.push('=== SPECIAL / LIMITED USE ===');
    for (const r of char.resources) {
      actionsLines.push(`* ${r.name} (${r.max} / ${r.resetOn === 'short' ? 'Short Rest' : 'Long Rest'}) ${r.description || ''}`);
    }
  }
  wrapText(actionsLines.join('\n'), regular, 7.4, 348).slice(0, 15).forEach((ln, i) => {
    const isHdr = ln.startsWith('===');
    p1.drawText(ln, { x: 228, y: 350 - i * 9.5, size: isHdr ? 7.6 : 7.2, font: isHdr ? bold : regular, color: INK });
  });

  // Row 5: Weapon Attacks & Cantrips Table (x=220, y=28, w=364, h=154)
  drawBox(p1, 220, 28, 364, 154, 'WEAPON ATTACKS & CANTRIPS', bold);
  p1.drawText('NAME', { x: 228, y: 168, size: 6.5, font: bold, color: MUTED });
  p1.drawText('HIT', { x: 350, y: 168, size: 6.5, font: bold, color: MUTED });
  p1.drawText('DAMAGE/TYPE', { x: 392, y: 168, size: 6.5, font: bold, color: MUTED });
  p1.drawText('NOTES', { x: 478, y: 168, size: 6.5, font: bold, color: MUTED });

  comp.attacks.slice(0, 6).forEach((atk, i) => {
    const ry = 148 - i * 19;
    p1.drawRectangle({ x: 226, y: ry - 3, width: 118, height: 15, color: LIGHT_BG });
    p1.drawRectangle({ x: 347, y: ry - 3, width: 38, height: 15, color: LIGHT_BG });
    p1.drawRectangle({ x: 388, y: ry - 3, width: 84, height: 15, color: LIGHT_BG });
    p1.drawRectangle({ x: 475, y: ry - 3, width: 102, height: 15, color: LIGHT_BG });

    p1.drawText(safe(atk.name).slice(0, 22), { x: 230, y: ry + 1, size: 7.8, font: bold, color: INK });
    p1.drawText(formatSigned(atk.toHit), { x: 356, y: ry + 1, size: 7.8, font: bold, color: INK });
    const dmg = `${atk.damageDice}${atk.damageBonus !== 0 ? formatSigned(atk.damageBonus) : ''} ${atk.damageType}`;
    p1.drawText(safe(dmg).slice(0, 17), { x: 391, y: ry + 1, size: 7, font: regular, color: INK });
    p1.drawText(safe(atk.properties.join(', ')).slice(0, 20), { x: 478, y: ry + 1, size: 6.8, font: regular, color: MUTED });
  });

  // =========================================================================
  // PAGE 2 — 3-COLUMN FEATURES & TRAITS + EQUIPMENT (CURRENCY, WEIGHT, ITEMS)
  // =========================================================================
  const p2 = pdfDoc.addPage([PAGE_W, PAGE_H]);
  drawStandardHeader(p2, char, comp, regular, bold);

  // Top: 3-column Features & Traits (x=28, y=312, w=556, h=370)
  drawBox(p2, 28, 312, 556, 370, 'FEATURES & TRAITS', bold);
  const featBlocks: string[] = [];
  for (const c of char.classes) {
    featBlocks.push(`=== ${c.className.toUpperCase()} FEATURES ===`);
    const def = catalog.classes.find((x) => x.id === c.classId || x.name.toLowerCase() === c.className.toLowerCase());
    if (def) {
      for (const f of def.features.filter((ft) => ft.level <= c.level)) {
        featBlocks.push(`* ${f.name} (Lvl ${f.level})`);
        if (f.snippet || f.description) featBlocks.push((f.snippet || f.description).slice(0, 180));
      }
    }
    featBlocks.push('');
  }
  featBlocks.push(`=== ${char.speciesName.toUpperCase()} TRAITS ===`);
  for (const t of char.speciesTraits) {
    featBlocks.push(`* ${t.name}`);
    if (t.snippet || t.description) featBlocks.push((t.snippet || t.description).slice(0, 160));
  }
  if (char.backgroundOriginFeatName || char.backgroundFeature) {
    featBlocks.push('');
    featBlocks.push(`=== BACKGROUND & FEATS ===`);
    if (char.backgroundOriginFeatName) featBlocks.push(`* Origin Feat: ${char.backgroundOriginFeatName}`);
    if (char.backgroundFeature) featBlocks.push(`* ${char.backgroundFeature.name}: ${char.backgroundFeature.description.slice(0, 160)}`);
  }

  const colW = 172;
  const wrappedFeatLines = wrapText(featBlocks.join('\n'), regular, 7, colW);
  const linesPerCol = 37;
  for (let col = 0; col < 3; col++) {
    const slice = wrappedFeatLines.slice(col * linesPerCol, (col + 1) * linesPerCol);
    slice.forEach((ln, i) => {
      const isHdr = ln.startsWith('===') || ln.startsWith('* ');
      p2.drawText(ln, {
        x: 38 + col * 182,
        y: 666 - i * 9.1,
        size: isHdr ? 7.2 : 6.8,
        font: isHdr ? bold : regular,
        color: INK
      });
    });
  }

  // Bottom: Equipment Box (x=28, y=28, w=556, h=274)
  drawBox(p2, 28, 28, 556, 274, 'EQUIPMENT', bold);

  // Left Currency & Weight Sidebar inside Equipment
  (['cp', 'sp', 'ep', 'gp', 'pp'] as const).forEach((coin, i) => {
    const cy = 266 - i * 28;
    p2.drawRectangle({ x: 38, y: cy, width: 58, height: 22, borderColor: BORDER, borderWidth: 1, color: WHITE });
    p2.drawText(coin.toUpperCase(), { x: 41, y: cy + 7.5, size: 6.5, font: bold, color: MUTED });
    const val = String(char.currency[coin] || 0);
    p2.drawText(val, { x: 74 - bold.widthOfTextAtSize(val, 9) / 2, y: cy + 7, size: 9, font: bold, color: INK });
  });

  // Weight Carried / Encumbered / Push-Drag-Lift
  [
    ['WEIGHT CARRIED', `${comp.encumbrance.carriedWeight} lb.`],
    ['CARRY CAPACITY', `${comp.encumbrance.carryingCapacity} lb.`],
    ['PUSH/DRAG/LIFT', `${comp.encumbrance.pushDragLift} lb.`]
  ].forEach(([lbl, val], i) => {
    const wy = 114 - i * 32;
    p2.drawText(lbl, { x: 38, y: wy + 16, size: 5.8, font: bold, color: MUTED });
    p2.drawRectangle({ x: 38, y: wy, width: 64, height: 14, color: LIGHT_BG });
    p2.drawText(val, { x: 44, y: wy + 4, size: 7.5, font: bold, color: INK });
  });

  // 2-Column Inventory List
  for (let col = 0; col < 2; col++) {
    const cx = 116 + col * 232;
    p2.drawText('NAME', { x: cx, y: 286, size: 6, font: bold, color: MUTED });
    p2.drawText('QTY', { x: cx + 150, y: 286, size: 6, font: bold, color: MUTED });
    p2.drawText('WEIGHT', { x: cx + 180, y: 286, size: 6, font: bold, color: MUTED });
  }
  const invSlice = char.inventory.slice(0, 32);
  invSlice.forEach((item, idx) => {
    const col = idx < 16 ? 0 : 1;
    const row = idx % 16;
    const cx = 116 + col * 232;
    const ry = 270 - row * 14;
    p2.drawText(safe(item.name).slice(0, 28), { x: cx, y: ry, size: 7.5, font: item.equipped ? bold : regular, color: INK });
    p2.drawText(String(item.quantity), { x: cx + 154, y: ry, size: 7.5, font: regular, color: INK });
    p2.drawText(item.weight ? `${item.weight * item.quantity} lb.` : '--', { x: cx + 180, y: ry, size: 7.5, font: regular, color: MUTED });
  });

  // =========================================================================
  // PAGE 3 — DETAILS, APPEARANCE (+ PORTRAIT), ALLIES, PERSONALITY, BACKSTORY
  // =========================================================================
  const p3 = pdfDoc.addPage([PAGE_W, PAGE_H]);
  // Page 3 Details Header
  p3.drawText('FORGEBEYOND', { x: 112, y: PAGE_H - 32, size: 13, font: bold, color: ACCENT });
  p3.drawRectangle({ x: 28, y: PAGE_H - 88, width: 222, height: 36, borderColor: BORDER, borderWidth: 1.5, color: WHITE });
  p3.drawText(safe(char.name).slice(0, 28), { x: 38, y: PAGE_H - 72, size: 15, font: bold, color: INK });
  p3.drawText('CHARACTER NAME', { x: 64, y: PAGE_H - 96, size: 6, font: bold, color: MUTED });

  p3.drawRectangle({ x: 258, y: PAGE_H - 96, width: 326, height: 58, borderColor: BORDER, borderWidth: 1.5, color: WHITE });
  const topDetails: [string, string, number][] = [
    ['GENDER', char.description.gender || '--', 266],
    ['AGE', char.description.age || '--', 332],
    ['SIZE', char.speciesSize || 'Medium', 392],
    ['HEIGHT', char.description.height || '--', 456],
    ['WEIGHT', char.description.weight || '--', 520]
  ];
  topDetails.forEach(([lbl, val, x]) => {
    p3.drawText(safe(val).slice(0, 10), { x, y: PAGE_H - 56, size: 8.5, font: regular, color: INK });
    p3.drawText(lbl, { x, y: PAGE_H - 65, size: 5.5, font: bold, color: MUTED });
  });
  const botDetails: [string, string, number][] = [
    ['ALIGNMENT', char.description.alignment || '--', 266],
    ['FAITH', char.description.faith || '--', 332],
    ['SKIN', char.description.skin || '--', 392],
    ['EYES', char.description.eyes || '--', 456],
    ['HAIR', char.description.hair || '--', 520]
  ];
  botDetails.forEach(([lbl, val, x]) => {
    p3.drawText(safe(val).slice(0, 11), { x, y: PAGE_H - 82, size: 8.5, font: regular, color: INK });
    p3.drawText(lbl, { x, y: PAGE_H - 91, size: 5.5, font: bold, color: MUTED });
  });

  // Top Row: Character Appearance (with Portrait!), Allies & Organizations, Personality/Ideals/Bonds/Flaws
  drawBox(p3, 28, 434, 178, 248, 'CHARACTER APPEARANCE', bold);
  if (char.avatarUrl && char.avatarUrl.startsWith('data:image/')) {
    try {
      const isPng = char.avatarUrl.startsWith('data:image/png');
      const isJpg = char.avatarUrl.startsWith('data:image/jpeg') || char.avatarUrl.startsWith('data:image/jpg');
      if (isPng || isJpg) {
        const base64 = char.avatarUrl.split(',')[1];
        const raw = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
        const img = isPng ? await pdfDoc.embedPng(raw) : await pdfDoc.embedJpg(raw);
        p3.drawImage(img, { x: 42, y: 500, width: 150, height: 150 });
      }
    } catch {}
  }
  if (char.description.appearance) {
    wrapText(char.description.appearance, regular, 7.5, 162).slice(0, 6).forEach((ln, i) => {
      p3.drawText(ln, { x: 36, y: 486 - i * 9, size: 7.5, font: regular, color: INK });
    });
  }

  drawBox(p3, 216, 434, 180, 248, 'ALLIES & ORGANIZATIONS', bold);
  const alliesText = [
    char.notes.allies ? `=== Allies ===\n${char.notes.allies}` : '',
    char.notes.organizations ? `\n=== Organizations ===\n${char.notes.organizations}` : '',
    char.notes.enemies ? `\n=== Enemies ===\n${char.notes.enemies}` : ''
  ].filter(Boolean).join('\n');
  wrapText(alliesText, regular, 7.5, 164).slice(0, 22).forEach((ln, i) => {
    const isHdr = ln.startsWith('===');
    p3.drawText(ln, { x: 224, y: 668 - i * 9.5, size: 7.5, font: isHdr ? bold : regular, color: INK });
  });

  // Right stacked Personality / Ideals / Bonds / Flaws
  [
    ['PERSONALITY TRAITS', char.description.personalityTraits, 624],
    ['IDEALS', char.description.ideals, 560],
    ['BONDS', char.description.bonds, 496],
    ['FLAWS', char.description.flaws, 434]
  ].forEach(([lbl, val, y]) => {
    drawBox(p3, 406, y as number, 178, 56, lbl as string, bold);
    wrapText(String(val || ''), regular, 7.5, 162).slice(0, 4).forEach((ln, i) => {
      p3.drawText(ln, { x: 414, y: (y as number) + 42 - i * 9.5, size: 7.5, font: regular, color: INK });
    });
  });

  // Bottom Row: Character Backstory & Additional Notes
  drawBox(p3, 28, 28, 178, 396, 'CHARACTER BACKSTORY', bold);
  wrapText(char.description.backstory || '', regular, 7.5, 162).slice(0, 38).forEach((ln, i) => {
    p3.drawText(ln, { x: 36, y: 410 - i * 9.5, size: 7.5, font: regular, color: INK });
  });

  drawBox(p3, 216, 28, 368, 396, 'ADDITIONAL NOTES', bold);
  wrapText(char.notes.other || '', regular, 7.8, 352).slice(0, 38).forEach((ln, i) => {
    p3.drawText(ln, { x: 224, y: 410 - i * 9.5, size: 7.8, font: regular, color: INK });
  });

  // =========================================================================
  // PAGE 4+ — SPELLCASTING PAGES (Auto-paginated like SWITCH540 Pages 5 & 6)
  // =========================================================================
  if (comp.spellcasting.hasSpellcasting || char.spells.length > 0) {
    type SpellRow =
      | { kind: 'header'; title: string; slotsLabel: string }
      | { kind: 'spell'; spell: CharacterSheetData['spells'][number] };

    const rows: SpellRow[] = [];
    for (let lvl = 0; lvl <= 9; lvl++) {
      const atLevel = char.spells.filter((s) => s.level === lvl).sort((a, b) => a.name.localeCompare(b.name));
      const maxSlots = lvl === 0 ? 0 : comp.spellcasting.spellSlots[lvl] || 0;
      if (atLevel.length === 0 && maxSlots === 0) continue;
      const lvlLabel = lvl === 0 ? '=== CANTRIPS ===' : `=== ${lvl}${lvl === 1 ? 'st' : lvl === 2 ? 'nd' : lvl === 3 ? 'rd' : 'th'} LEVEL ===`;
      const slotsStr = lvl === 0 ? '(At Will)' : maxSlots > 0 ? `${maxSlots} Slots ${'O'.repeat(maxSlots)}` : '';
      rows.push({ kind: 'header', title: lvlLabel, slotsLabel: slotsStr });
      for (const sp of atLevel) rows.push({ kind: 'spell', spell: sp });
    }

    const rowsPerPage = 38;
    const totalSpellPages = Math.max(1, Math.ceil(rows.length / rowsPerPage));

    for (let spIdx = 0; spIdx < totalSpellPages; spIdx++) {
      const ps = pdfDoc.addPage([PAGE_W, PAGE_H]);

      // Spellcasting Header
      ps.drawText('FORGEBEYOND', { x: 112, y: PAGE_H - 32, size: 13, font: bold, color: ACCENT });
      ps.drawRectangle({ x: 28, y: PAGE_H - 88, width: 222, height: 36, borderColor: BORDER, borderWidth: 1.5, color: WHITE });
      const casterClass = comp.spellcasting.perClass.map((c) => c.className).join(' / ') || comp.classSummary;
      ps.drawText(safe(casterClass).slice(0, 26), { x: 38, y: PAGE_H - 72, size: 13, font: bold, color: INK });
      ps.drawText('SPELLCASTING CLASS', { x: 64, y: PAGE_H - 96, size: 6, font: bold, color: MUTED });

      const statBoxes: [string, string, number][] = [
        ['SPELLCASTING ABILITY', (comp.spellcasting.primaryAbility || '--').toUpperCase(), 274],
        ['SPELL SAVE DC', String(comp.spellcasting.spellSaveDc), 382],
        ['SPELL ATTACK BONUS', formatSigned(comp.spellcasting.spellAttackBonus), 490]
      ];
      statBoxes.forEach(([lbl, val, x]) => {
        drawBox(ps, x, PAGE_H - 94, 94, 52, lbl, bold);
        ps.drawText(val, { x: x + (94 - bold.widthOfTextAtSize(val, 14)) / 2, y: PAGE_H - 68, size: 14, font: bold, color: INK });
      });

      // Spells Table Container
      drawBox(ps, 28, 28, 556, 654, 'SPELLS', bold);
      ps.drawRectangle({ x: 32, y: 662, width: 548, height: 15, color: HEADER_BG });
      ps.drawText('PREP', { x: 35, y: 667, size: 5.8, font: bold, color: MUTED });
      ps.drawText('SPELL NAME', { x: 56, y: 667, size: 5.8, font: bold, color: MUTED });
      ps.drawText('SAVE/ATK', { x: 210, y: 667, size: 5.8, font: bold, color: MUTED });
      ps.drawText('TIME', { x: 264, y: 667, size: 5.8, font: bold, color: MUTED });
      ps.drawText('RANGE', { x: 306, y: 667, size: 5.8, font: bold, color: MUTED });
      ps.drawText('COMP', { x: 368, y: 667, size: 5.8, font: bold, color: MUTED });
      ps.drawText('DURATION', { x: 406, y: 667, size: 5.8, font: bold, color: MUTED });
      ps.drawText('NOTES', { x: 488, y: 667, size: 5.8, font: bold, color: MUTED });

      const pageRows = rows.slice(spIdx * rowsPerPage, (spIdx + 1) * rowsPerPage);
      pageRows.forEach((row, idx) => {
        const ry = 646 - idx * 16;
        if (row.kind === 'header') {
          ps.drawText(row.title, { x: 56, y: ry, size: 7.5, font: bold, color: INK });
          ps.drawText(row.slotsLabel, { x: 185, y: ry, size: 7.5, font: bold, color: MUTED });
        } else {
          const sp = row.spell;
          ps.drawText(sp.alwaysPrepared ? 'P' : sp.prepared ? 'O' : '-', { x: 40, y: ry, size: 7.5, font: bold, color: INK });
          const spTitle = `${sp.name}${sp.concentration ? ' <C>' : ''}${sp.ritual ? ' [R]' : ''}`;
          ps.drawText(safe(spTitle).slice(0, 30), { x: 56, y: ry, size: 7.5, font: regular, color: INK });
          const saveAtk = sp.isAttack
            ? formatSigned(comp.spellcasting.spellAttackBonus)
            : sp.saveAbility
              ? `${sp.saveAbility.toUpperCase()} ${comp.spellcasting.spellSaveDc}`
              : '--';
          ps.drawText(saveAtk, { x: 210, y: ry, size: 7.2, font: bold, color: INK });
          ps.drawText(safe(sp.castingTime).replace('1 Bonus Action', '1BA').replace('1 Action', '1A').replace('1 Reaction', '1R').slice(0, 8), { x: 264, y: ry, size: 7, font: regular, color: INK });
          ps.drawText(safe(sp.range).slice(0, 12), { x: 306, y: ry, size: 7, font: regular, color: INK });
          ps.drawText(safe(sp.components).slice(0, 7), { x: 368, y: ry, size: 7, font: regular, color: INK });
          ps.drawText(safe(sp.duration).replace('Concentration, up to ', 'C: ').slice(0, 16), { x: 406, y: ry, size: 6.8, font: regular, color: INK });
          const noteStr = sp.damageDice ? `${sp.damageDice} ${sp.damageType || ''}`.trim() : sp.school;
          ps.drawText(safe(noteStr).slice(0, 18), { x: 488, y: ry, size: 6.8, font: regular, color: MUTED });
        }
      });
    }
  }

  // Add page numbers to all pages
  const pages = pdfDoc.getPages();
  pages.forEach((pg, i) => drawFooter(pg, regular, i + 1, pages.length));

  return pdfDoc.save();
}

export async function downloadCharacterPdf(char: CharacterSheetData, catalog: CompendiumCatalog) {
  const bytes = await generateDdbTemplatePdf(char, catalog);
  const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${(char.name || 'character').toLowerCase().replace(/\W+/g, '_')}_sheet.pdf`;
  a.click();
  URL.revokeObjectURL(url);
}
