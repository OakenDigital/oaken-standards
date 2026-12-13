export interface Block {
  id: string;
  /** Text between the BEGIN and END marker lines, without the markers. */
  content: string;
  /** Full text from `<!-- BEGIN` through `-->` of the END marker. */
  raw: string;
}

type Segment = { kind: "text"; text: string } | { kind: "block"; block: Block };

const BLOCK_RE = /<!-- BEGIN:oaken:([a-z0-9-]+) -->\n?([\s\S]*?)<!-- END:oaken:\1 -->/g;
const MARKER_RE = /<!-- (BEGIN|END):oaken:([a-z0-9-]+) -->/g;

export class BlockError extends Error {}

function segments(text: string): Segment[] {
  const out: Segment[] = [];
  let last = 0;
  for (const match of text.matchAll(BLOCK_RE)) {
    const start = match.index ?? 0;
    if (start > last) out.push({ kind: "text", text: text.slice(last, start) });
    out.push({ kind: "block", block: { id: match[1]!, content: match[2] ?? "", raw: match[0] } });
    last = start + match[0].length;
  }
  if (last < text.length) out.push({ kind: "text", text: text.slice(last) });
  return out;
}

/** Parses Oaken blocks. Throws on duplicate ids or unbalanced markers. */
export function parseBlocks(text: string): Block[] {
  const blocks = segments(text).flatMap((s) => (s.kind === "block" ? [s.block] : []));
  const ids = new Set<string>();
  for (const block of blocks) {
    if (ids.has(block.id)) throw new BlockError(`block "${block.id}" appears more than once`);
    ids.add(block.id);
  }
  const markerCount = [...text.matchAll(MARKER_RE)].length;
  if (markerCount !== blocks.length * 2) {
    throw new BlockError("unbalanced or nested <!-- BEGIN/END:oaken:... --> markers");
  }
  return blocks;
}

export function hasBlocks(text: string): boolean {
  return /<!-- BEGIN:oaken:[a-z0-9-]+ -->/.test(text);
}

/**
 * Updates `existing` so every block in `rendered` appears with the rendered content.
 * Text outside blocks is kept. Blocks listed in `removeIds` that are not in `rendered`
 * are deleted. A block missing from `existing` is inserted next to its rendered neighbour.
 */
export function mergeBlocks(existing: string, rendered: string, removeIds: string[] = []): string {
  parseBlocks(existing);
  const renderedBlocks = parseBlocks(rendered);
  const renderedById = new Map(renderedBlocks.map((b) => [b.id, b]));
  const remove = new Set(removeIds.filter((id) => !renderedById.has(id)));

  const segs: Segment[] = [];
  for (const seg of segments(existing)) {
    if (seg.kind === "block") {
      if (remove.has(seg.block.id)) {
        const prev = segs[segs.length - 1];
        if (prev?.kind === "text") prev.text = prev.text.replace(/\n+$/, "\n");
        continue;
      }
      const next = renderedById.get(seg.block.id);
      segs.push({ kind: "block", block: next ?? seg.block });
    } else {
      segs.push({ ...seg });
    }
  }

  const present = () => new Set(segs.flatMap((s) => (s.kind === "block" ? [s.block.id] : [])));
  renderedBlocks.forEach((block, index) => {
    if (present().has(block.id)) return;
    const blockSeg: Segment = { kind: "block", block };
    for (let i = index - 1; i >= 0; i--) {
      const anchor = segs.findIndex((s) => s.kind === "block" && s.block.id === renderedBlocks[i]!.id);
      if (anchor >= 0) {
        segs.splice(anchor + 1, 0, { kind: "text", text: "\n\n" }, blockSeg);
        return;
      }
    }
    for (let i = index + 1; i < renderedBlocks.length; i++) {
      const anchor = segs.findIndex((s) => s.kind === "block" && s.block.id === renderedBlocks[i]!.id);
      if (anchor >= 0) {
        segs.splice(anchor, 0, blockSeg, { kind: "text", text: "\n\n" });
        return;
      }
    }
    segs.push({ kind: "text", text: "\n\n" }, blockSeg);
  });

  const joined = segs.map((s) => (s.kind === "text" ? s.text : s.block.raw)).join("");
  return `${joined.replace(/\n{3,}/g, "\n\n").replace(/\s+$/, "")}\n`;
}

/** Removes every listed block. Used when a module that owned blocks is disabled. */
export function removeBlocks(existing: string, ids: string[]): string {
  return mergeBlocks(existing, "", ids);
}
