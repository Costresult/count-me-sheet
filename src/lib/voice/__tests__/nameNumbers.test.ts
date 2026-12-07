import { describe, expect, it } from "vitest";
import type { ParsedSheet } from "@/lib/countme/types";
import { matchProductWithNameNumber } from "@/lib/voice/matcher";
import { parseUtterance } from "@/lib/voice/parser";
import { buildProductIndex } from "@/lib/voice/productIndex";
import { resolveDestination } from "@/lib/voice/unitResolver";

const ROWS: Array<[string, string, string]> = [
  ["DENIZ URUNLERI", "KARIDES 16 / 20", "KILOGRAM"],
  ["DENIZ URUNLERI", "KARIDES 21 / 25", "KILOGRAM"],
  ["DENIZ URUNLERI", "KARIDES 26 / 30", "KILOGRAM"],
  ["BALIK", "BALIK MEZGIT", "KILOGRAM"],
  ["TAVUK", "TAVUK BUT", "KILOGRAM"],
];

function sheet(): ParsedSheet {
  const col = (n: number, header: string, kind: "identity" | "other" | "count") => ({
    id: `c${n}`, colNumber: n, letter: "ABCD"[n - 1]!, header, kind, hidden: false, defaultWidth: 100,
  });
  return {
    name: "InventoryCounts",
    headerRowNumber: 1,
    mergedCount: 0,
    columns: [col(1, "Alt Grup", "identity"), col(2, "Stok Malı", "identity"), col(3, "Birim", "other"), col(4, "Sayım Miktarı", "count")],
    rows: ROWS.map(([g, n, u], i) => ({
      id: `r${i + 2}`, rowNumber: i + 2, hidden: false,
      cells: { c1: { value: g }, c2: { value: n }, c3: { value: u }, c4: { value: null } },
    })),
  };
}

const index = buildProductIndex(sheet());

function route(spoken: string) {
  const { match, utterance } = matchProductWithNameNumber(index, parseUtterance(spoken));
  const rows = index.filter((r) => r.groupKey === match.best!.row.groupKey);
  const d = resolveDestination(rows, utterance);
  return { name: match.best?.row.name, writes: d.writes.map((w) => w.value) };
}

describe("a name made of two numbers ('karides 16/20')", () => {
  it("reads the name numbers and the amount that follows", () => {
    expect(route("karides 16 20 3 kilo 900 gram")).toEqual({ name: "KARIDES 16 / 20", writes: [3.9] });
  });

  it("splits '20' and '3' that the recognizer glued into 23", () => {
    expect(route("karides 16 23 kilo 900 gram")).toEqual({ name: "KARIDES 16 / 20", writes: [3.9] });
    expect(route("karides 26 33 kilo 500 gram")).toEqual({ name: "KARIDES 26 / 30", writes: [3.5] });
  });

  it("does not touch an amount for a product without such a name", () => {
    expect(route("tavuk but 23 kilo 900 gram")).toEqual({ name: "TAVUK BUT", writes: [23.9] });
  });
});
