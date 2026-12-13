import { describe, expect, it } from "vitest";
import { BlockError, mergeBlocks, parseBlocks, removeBlocks } from "../src/blocks.js";

const block = (id: string, body: string) => `<!-- BEGIN:oaken:${id} -->\n${body}\n<!-- END:oaken:${id} -->`;

describe("parseBlocks", () => {
  it("finds blocks and their content", () => {
    const blocks = parseBlocks(`# T\n\n${block("a", "one")}\n\ntext\n\n${block("b", "two")}\n`);
    expect(blocks.map((b) => [b.id, b.content.trim()])).toEqual([
      ["a", "one"],
      ["b", "two"],
    ]);
  });

  it("rejects duplicate ids", () => {
    expect(() => parseBlocks(`${block("a", "1")}\n${block("a", "2")}`)).toThrow(BlockError);
  });

  it("rejects unbalanced markers", () => {
    expect(() => parseBlocks("<!-- BEGIN:oaken:a -->\nno end\n")).toThrow(BlockError);
    expect(() => parseBlocks(`${block("a", "x")}\n<!-- END:oaken:b -->`)).toThrow(BlockError);
  });

  it("ignores marker-like text without an id", () => {
    expect(parseBlocks("Edit outside `<!-- BEGIN:oaken -->` blocks")).toEqual([]);
  });
});

describe("mergeBlocks", () => {
  it("replaces block content and keeps project text", () => {
    const existing = `# Guide\n\nMy product notes.\n\n${block("a", "old")}\n\n## Mine\n\nKeep me.\n`;
    const rendered = `# Guide\n\nTODO\n\n${block("a", "new")}\n`;
    const merged = mergeBlocks(existing, rendered);
    expect(merged).toContain("My product notes.");
    expect(merged).toContain("Keep me.");
    expect(merged).toContain("new");
    expect(merged).not.toContain("old");
    expect(merged).not.toContain("TODO");
  });

  it("inserts a new block after its rendered predecessor", () => {
    const existing = `${block("a", "first")}\n\nproject\n\n${block("c", "third")}\n`;
    const rendered = `${block("a", "first")}\n${block("b", "second")}\n${block("c", "third")}\n`;
    const merged = mergeBlocks(existing, rendered);
    expect(merged.indexOf("second")).toBeGreaterThan(merged.indexOf("first"));
    expect(merged.indexOf("second")).toBeLessThan(merged.indexOf("project"));
    expect(parseBlocks(merged).map((b) => b.id)).toEqual(["a", "b", "c"]);
  });

  it("inserts before the next block when no predecessor exists", () => {
    const existing = `intro\n\n${block("b", "B")}\n`;
    const merged = mergeBlocks(existing, `${block("a", "A")}\n${block("b", "B")}\n`);
    expect(parseBlocks(merged).map((b) => b.id)).toEqual(["a", "b"]);
    expect(merged.startsWith("intro")).toBe(true);
  });

  it("appends when no neighbour exists", () => {
    const merged = mergeBlocks("project only\n", `${block("a", "A")}\n`);
    expect(merged).toBe(`project only\n\n${block("a", "A")}\n`);
  });

  it("removes listed blocks that are no longer rendered", () => {
    const existing = `${block("a", "A")}\n\nmine\n\n${block("gone", "G")}\n`;
    const merged = mergeBlocks(existing, `${block("a", "A")}\n`, ["gone"]);
    expect(merged).not.toContain("BEGIN:oaken:gone");
    expect(merged).toContain("mine");
  });

  it("keeps unknown blocks that are not listed for removal", () => {
    const existing = `${block("a", "A")}\n\n${block("custom", "C")}\n`;
    expect(mergeBlocks(existing, `${block("a", "A2")}\n`)).toContain("BEGIN:oaken:custom");
  });

  it("is idempotent", () => {
    const rendered = `# T\n\n${block("a", "A")}\n\n${block("b", "B")}\n`;
    const once = mergeBlocks(`# T\n\nmine\n\n${block("a", "x")}\n`, rendered);
    expect(mergeBlocks(once, rendered)).toBe(once);
  });
});

describe("removeBlocks", () => {
  it("drops the given blocks and keeps the rest", () => {
    const out = removeBlocks(`${block("a", "A")}\n\nmine\n\n${block("b", "B")}\n`, ["b"]);
    expect(parseBlocks(out).map((b) => b.id)).toEqual(["a"]);
    expect(out).toContain("mine");
  });
});
