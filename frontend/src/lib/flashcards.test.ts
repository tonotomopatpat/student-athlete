import { cardsProblem, parseImport, shuffle } from "./flashcards";

describe("parseImport", () => {
  it("reads one card per line, splitting at the first separator", () => {
    expect(parseImport("Femur\tThigh bone\r\n\nTibia\tShin bone\nbroken", "tab", "line")).toEqual({
      cards: [
        { term: "Femur", definition: "Thigh bone" },
        { term: "Tibia", definition: "Shin bone" },
      ],
      skipped: 1,
    });
    expect(parseImport("ATP, energy, short term", "comma", "line").cards[0].definition).toBe("energy, short term");
  });

  it("supports semicolons between cards and a spaced dash, keeping hyphenated words", () => {
    expect(parseImport("warm-up - gentle start; cool-down - easy finish", "dash", "semicolon").cards).toEqual([
      { term: "warm-up", definition: "gentle start" },
      { term: "cool-down", definition: "easy finish" },
    ]);
  });
});

describe("cardsProblem", () => {
  const card = (term: string, definition: string) => ({ term, definition });

  it("ignores empty rows but not half-filled ones", () => {
    expect(cardsProblem([card("a", "1"), card("", ""), card("b", "2")])).toBeNull();
    expect(cardsProblem([card("a", "1"), card("b", " ")])).toBe("Card 2 needs both a term and a definition.");
    expect(cardsProblem([card("a", "1"), card("", "")])).toBe("Add at least 2 cards.");
  });
});

describe("shuffle", () => {
  it("keeps every item and leaves the original alone", () => {
    const original = [1, 2, 3, 4];
    const mixed = shuffle(original, () => 0);
    expect(mixed).not.toEqual(original);
    expect([...mixed].sort()).toEqual(original);
    expect(original).toEqual([1, 2, 3, 4]);
  });
});
