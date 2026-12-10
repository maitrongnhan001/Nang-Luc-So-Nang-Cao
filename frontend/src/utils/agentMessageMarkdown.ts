export type TableAlignment = 'left' | 'center' | 'right';

export type AgentMessageBlock =
  | { type: 'heading'; level: number; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'ul'; items: string[] }
  | { type: 'ol'; items: string[] }
  | { type: 'hr' }
  | { type: 'table'; headers: string[]; alignments: TableAlignment[]; rows: string[][] };

function findUnescapedPipeIndicesOutsideCode(trimmedLine: string): number[] {
  const indices: number[] = [];
  let inCode = false;

  for (let i = 0; i < trimmedLine.length; i++) {
    const ch = trimmedLine[i];
    if (ch === '\\' && !inCode && i + 1 < trimmedLine.length) {
      i++;
      continue;
    }
    if (ch === '`') {
      inCode = !inCode;
      continue;
    }
    if (ch === '|' && !inCode) {
      indices.push(i);
    }
  }

  return indices;
}

export function hasUnescapedPipeOutsideCode(line: string): boolean {
  return findUnescapedPipeIndicesOutsideCode(line.trim()).length > 0;
}

export function splitPipeRow(line: string): string[] {
  const trimmed = line.trim();
  if (!trimmed) return [];

  const pipeIndices = findUnescapedPipeIndicesOutsideCode(trimmed);
  if (pipeIndices.length === 0) {
    return [trimmed.replace(/\\\|/g, '|')];
  }

  const rawCells: string[] = [];
  let start = 0;
  for (const idx of pipeIndices) {
    rawCells.push(trimmed.slice(start, idx));
    start = idx + 1;
  }
  rawCells.push(trimmed.slice(start));

  if (pipeIndices[0] === 0) {
    rawCells.shift();
  }
  if (pipeIndices.length > 0 && pipeIndices[pipeIndices.length - 1] === trimmed.length - 1) {
    rawCells.pop();
  }

  return rawCells.map((cell) => cell.replace(/\\\|/g, '|').trim());
}

export function isTableSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed || !trimmed.includes('-')) return false;
  if (!/^[|\-:\s]+$/.test(trimmed)) return false;

  const pipeCount = findUnescapedPipeIndicesOutsideCode(trimmed).length;
  const cells = splitPipeRow(trimmed);
  if (cells.length < 2) return false;

  const allValidCells = cells.every((cell) => /^:?-{1,}:?$/.test(cell));
  if (!allValidCells) return false;

  const hasMultiDashCell = cells.some((cell) => /-{2,}/.test(cell));
  return hasMultiDashCell || pipeCount >= 2;
}

export function parseTableAlignments(line: string, colCount: number): TableAlignment[] {
  const cells = splitPipeRow(line);
  const alignments: TableAlignment[] = [];

  for (let i = 0; i < colCount; i++) {
    const cell = (cells[i] ?? '').trim();
    if (cell.startsWith(':') && cell.endsWith(':') && cell.length >= 3) {
      alignments.push('center');
    } else if (cell.endsWith(':')) {
      alignments.push('right');
    } else {
      alignments.push('left');
    }
  }

  return alignments;
}

function isListMarkerLine(trimmed: string): boolean {
  return (
    trimmed.startsWith('- ') ||
    trimmed.startsWith('* ') ||
    trimmed.startsWith('• ') ||
    /^\d+\.\s+/.test(trimmed)
  );
}

function normalizeTable(
  rawHeaders: string[],
  rawAlignments: TableAlignment[],
  rawRows: string[][]
): { headers: string[]; alignments: TableAlignment[]; rows: string[][] } {
  let maxCols = rawHeaders.length;
  for (const row of rawRows) {
    let lastNonEmptyIdx = -1;
    for (let i = row.length - 1; i >= 0; i--) {
      if (row[i].length > 0) {
        lastNonEmptyIdx = i;
        break;
      }
    }
    if (lastNonEmptyIdx + 1 > maxCols) {
      maxCols = lastNonEmptyIdx + 1;
    }
  }

  const headers = [...rawHeaders];
  while (headers.length < maxCols) {
    headers.push('');
  }

  const alignments = [...rawAlignments];
  while (alignments.length < maxCols) {
    alignments.push('left');
  }

  const rows = rawRows.map((row) => {
    const normalized = row.slice(0, maxCols);
    while (normalized.length < maxCols) {
      normalized.push('');
    }
    return normalized;
  });

  return { headers, alignments, rows };
}

export function parseAgentMessageBlocks(content: string): AgentMessageBlock[] {
  const lines = content.split(/\r?\n/);
  const blocks: AgentMessageBlock[] = [];
  let ulItems: string[] = [];
  let olItems: string[] = [];

  const flushUl = () => {
    if (ulItems.length > 0) {
      blocks.push({ type: 'ul', items: ulItems });
      ulItems = [];
    }
  };

  const flushOl = () => {
    if (olItems.length > 0) {
      blocks.push({ type: 'ol', items: olItems });
      olItems = [];
    }
  };

  const flushLists = () => {
    flushUl();
    flushOl();
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed.length === 0) {
      flushLists();
      i++;
      continue;
    }

    // 1. Standard GFM Markdown table
    if (i + 1 < lines.length && hasUnescapedPipeOutsideCode(trimmed)) {
      const headerCells = splitPipeRow(trimmed);
      const nextTrimmed = lines[i + 1].trim();
      if (headerCells.length >= 2 && isTableSeparatorLine(nextTrimmed)) {
        flushLists();
        const rawRows: string[][] = [];
        let j = i + 2;
        while (j < lines.length) {
          const rowTrimmed = lines[j].trim();
          if (rowTrimmed.length === 0 || !hasUnescapedPipeOutsideCode(rowTrimmed)) {
            break;
          }
          if (isTableSeparatorLine(rowTrimmed)) {
            j++;
            continue;
          }
          rawRows.push(splitPipeRow(rowTrimmed));
          j++;
        }

        const alignments = parseTableAlignments(nextTrimmed, headerCells.length);
        const normalized = normalizeTable(headerCells, alignments, rawRows);
        blocks.push({
          type: 'table',
          headers: normalized.headers,
          alignments: normalized.alignments,
          rows: normalized.rows,
        });
        i = j;
        continue;
      }
    }

    // 2. Fallback headerless/separator-less pipe table
    if (
      i + 1 < lines.length &&
      !isListMarkerLine(trimmed) &&
      hasUnescapedPipeOutsideCode(trimmed)
    ) {
      const nextTrimmed = lines[i + 1].trim();
      if (
        nextTrimmed.length > 0 &&
        !isListMarkerLine(nextTrimmed) &&
        hasUnescapedPipeOutsideCode(nextTrimmed)
      ) {
        const firstCells = splitPipeRow(trimmed);
        const secondCells = splitPipeRow(nextTrimmed);
        const firstPipeCount = findUnescapedPipeIndicesOutsideCode(trimmed).length;
        const secondPipeCount = findUnescapedPipeIndicesOutsideCode(nextTrimmed).length;
        const hasOuterOrMultiPipe =
          trimmed.startsWith('|') ||
          trimmed.endsWith('|') ||
          nextTrimmed.startsWith('|') ||
          nextTrimmed.endsWith('|') ||
          firstPipeCount >= 2 ||
          secondPipeCount >= 2;

        if (
          firstCells.length >= 2 &&
          firstCells.length === secondCells.length &&
          hasOuterOrMultiPipe
        ) {
          flushLists();
          const colCount = firstCells.length;
          const rawRows: string[][] = [secondCells];
          let j = i + 2;
          while (j < lines.length) {
            const rowTrimmed = lines[j].trim();
            if (
              rowTrimmed.length === 0 ||
              isListMarkerLine(rowTrimmed) ||
              !hasUnescapedPipeOutsideCode(rowTrimmed)
            ) {
              break;
            }
            const rowCells = splitPipeRow(rowTrimmed);
            if (rowCells.length !== colCount) {
              break;
            }
            rawRows.push(rowCells);
            j++;
          }

          const alignments: TableAlignment[] = Array.from({ length: colCount }, () => 'left');
          const normalized = normalizeTable(firstCells, alignments, rawRows);
          blocks.push({
            type: 'table',
            headers: normalized.headers,
            alignments: normalized.alignments,
            rows: normalized.rows,
          });
          i = j;
          continue;
        }
      }
    }

    // 3. Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      flushLists();
      blocks.push({ type: 'hr' });
      i++;
      continue;
    }

    // 4. Heading
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      flushLists();
      blocks.push({
        type: 'heading',
        level: headingMatch[1].length,
        text: headingMatch[2].trim(),
      });
      i++;
      continue;
    }

    // 5. Unordered list
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ') || trimmed.startsWith('• ')) {
      flushOl();
      ulItems.push(trimmed.slice(2).trim());
      i++;
      continue;
    }

    // 6. Ordered list
    const olMatch = trimmed.match(/^\d+\.\s+(.+)$/);
    if (olMatch) {
      flushUl();
      olItems.push(olMatch[1].trim());
      i++;
      continue;
    }

    // 7. Paragraph
    flushLists();
    blocks.push({ type: 'paragraph', text: trimmed });
    i++;
  }

  flushLists();
  return blocks;
}

export function hasMarkdownTable(content: string): boolean {
  return parseAgentMessageBlocks(content).some((block) => block.type === 'table');
}
