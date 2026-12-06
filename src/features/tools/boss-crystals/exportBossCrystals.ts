import { BOSSES } from "./bosses";
import { generateXlsx, downloadBlob, colLetter, type Cell, type FormulaCell } from "./xlsx-export";
import { type CharacterEntry, calcCharacterProgress } from "./boss-crystals-types";

export function exportBossCrystals(characters: CharacterEntry[], server: string): void {
  if (characters.length === 0) return;
  const mult = server === "heroic" ? 1 : 5;
  const f = (formula: string, array?: boolean): FormulaCell => ({ formula, array });
  const rows: Cell[][] = [];
  const firstDataRow = 2;
  const lastBossRow = firstDataRow + BOSSES.length - 1;

  rows.push(["Boss", "Mesos", ...characters.map((c, i) => c.name || `Character ${i + 1}`)]);

  for (let bi = 0; bi < BOSSES.length; bi++) {
    const boss = BOSSES[bi];
    const row: Cell[] = [boss.name, Math.floor(boss.meso / mult)];
    for (const col of characters) {
      const br = col.bosses[bi];
      row.push(br.checked ? br.partySize : null);
    }
    rows.push(row);
  }

  rows.push([]);
  const charTotalRowIdx = rows.length;
  const monthlyTotalRowIdx = charTotalRowIdx + 1;
  {
    const ks = "{1,2,3,4,5,6,7,8,9,10,11,12,13,14}";
    // Monthly bosses (Black Mage) are kept last in BOSSES; they are exempt from
    // the 14 crystal cap, so cap the top-14 over the non-monthly rows only and
    // total the monthly rows on their own row.
    const monthlyRowIdxs: number[] = [];
    let lastCappedRow = lastBossRow;
    for (let bi = 0; bi < BOSSES.length; bi++) {
      if (BOSSES[bi].monthly) monthlyRowIdxs.push(firstDataRow + bi);
    }
    if (monthlyRowIdxs.length > 0) lastCappedRow = monthlyRowIdxs[0] - 1;
    const row: Cell[] = ["Weekly Total", null];
    const monthlyRow: Cell[] = ["Monthly Total", null];
    for (let ci = 0; ci < characters.length; ci++) {
      const cc = colLetter(2 + ci);
      const range = `${cc}${firstDataRow}:${cc}${lastCappedRow}`;
      const mesos = `B${firstDataRow}:B${lastCappedRow}`;
      const monthly = monthlyRowIdxs
        .map((r) => `IF(${cc}${r}<>"",B${r}/${cc}${r},0)`)
        .join("+");
      row.push(f(`SUM(LARGE(IF(${range}<>"",${mesos}/${range},0),${ks}))`, true));
      monthlyRow.push(f(monthly || "0"));
    }
    rows.push(row, monthlyRow);
  }

  rows.push([]);
  rows.push(["Weekly Income Summary", null]);
  rows.push([]);
  rows.push(["Bossing", null]);

  for (let ci = 0; ci < characters.length; ci++) {
    const cc = colLetter(2 + ci);
    const charName = characters[ci].name || `Character ${ci + 1}`;
    const { crystals, monthlyCrystals } = calcCharacterProgress(characters[ci].bosses, server);
    const monthlyNote = monthlyCrystals > 0 ? ` +${monthlyCrystals} monthly` : "";
    rows.push([charName, f(`${cc}${charTotalRowIdx + 1}`), `Crystals: ${crystals}${monthlyNote}`]);
  }

  rows.push([]);
  {
    const totalCells = (rowIdx: number) =>
      characters.map((_, ci) => `${colLetter(2 + ci)}${rowIdx + 1}`).join("+");
    let tc = 0;
    for (const col of characters) {
      const p = calcCharacterProgress(col.bosses, server);
      tc += p.crystals + p.monthlyCrystals;
    }
    rows.push(["Total", f(totalCells(charTotalRowIdx)), `Crystals: ${tc} / 180`]);
    rows.push(["Monthly", f(totalCells(monthlyTotalRowIdx))]);
  }

  const colWidths = [34, 22, ...characters.map(() => 22)];
  const xlsx = generateXlsx([{ name: "Boss Crystals", rows, colWidths }]);
  downloadBlob(xlsx, "boss-crystals.xlsx");
}
