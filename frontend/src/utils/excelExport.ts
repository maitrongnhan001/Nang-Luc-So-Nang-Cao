export type ExcelCellValue = string | number | boolean | null | undefined;

export interface ExcelSheetData {
  sheetName: string;
  headers: string[];
  rows: ExcelCellValue[][];
}

const textEncoder = new TextEncoder();

const INVALID_XML_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;

function stripInvalidXmlChars(text: string): string {
  return text.replace(INVALID_XML_CHARS_RE, '');
}

function escapeXml(text: string): string {
  return stripInvalidXmlChars(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function stripMarkdownFormatting(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*([^*\n]+)\*/g, '$1')
    .replace(/\\\|/g, '|')
    .replace(/\s+/g, ' ')
    .trim();
}

export function sanitizeSheetName(name: string, usedNames: Set<string>): string {
  let cleaned = stripInvalidXmlChars(stripMarkdownFormatting(name || ''))
    .replace(/[:\\/?*\[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^'+|'+$/g, '');

  if (!cleaned) {
    cleaned = 'Sheet';
  }

  let base = cleaned.slice(0, 31).replace(/'+$/g, '').trim() || 'Sheet';
  let candidate = base;
  let counter = 2;

  while (usedNames.has(candidate.toLowerCase())) {
    const suffix = ` (${counter})`;
    const maxBaseLen = Math.max(1, 31 - suffix.length);
    candidate = `${base.slice(0, maxBaseLen).trim()}${suffix}`;
    counter++;
  }

  usedNames.add(candidate.toLowerCase());
  return candidate;
}

export function sanitizeFileName(baseName: string): string {
  const ascii = stripMarkdownFormatting(baseName || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);

  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const slug = ascii || 'ctu-agent-export';
  return `${slug}_${yyyy}-${mm}-${dd}.xlsx`;
}

export function parseCellValue(raw: ExcelCellValue): string | number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : '';
  }
  if (typeof raw === 'boolean') {
    return raw ? 'TRUE' : 'FALSE';
  }
  if (raw === null || raw === undefined) {
    return '';
  }

  const trimmed = String(raw).trim();
  if (!trimmed) {
    return '';
  }

  if (/^[+-]?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(trimmed)) {
    const digitCount = trimmed.replace(/^[+-]/, '').replace('.', '').length;
    if (digitCount <= 15) {
      const parsed = Number(trimmed);
      if (Number.isFinite(parsed)) {
        return parsed;
      }
    }
  }

  return trimmed;
}

function columnLetters(colIndex: number): string {
  let n = colIndex + 1;
  let result = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    result = String.fromCharCode(65 + rem) + result;
    n = Math.floor((n - 1) / 26);
  }
  return result;
}

function buildWorksheetXml(sheet: ExcelSheetData): string {
  const rawHeaders = sheet.headers.length > 0 ? sheet.headers : ['Dữ liệu'];
  const colCount = Math.max(
    rawHeaders.length,
    sheet.rows.reduce((max, r) => Math.max(max, r.length), 0),
    1
  );

  const headers = Array.from({ length: colCount }, (_, idx) =>
    stripInvalidXmlChars(String(rawHeaders[idx] ?? `Cột ${idx + 1}`))
  );

  const normalizedRows = sheet.rows.map((row) =>
    Array.from({ length: colCount }, (_, idx) => parseCellValue(row[idx]))
  );

  const colWidths = headers.map((h, colIdx) => {
    let maxLen = h.length;
    for (const row of normalizedRows) {
      const val = row[colIdx];
      const len = String(val ?? '').length;
      if (len > maxLen) {
        maxLen = len;
      }
    }
    return Math.min(45, Math.max(12, maxLen + 3));
  });

  const colsXml = colWidths
    .map((w, idx) => `<col min="${idx + 1}" max="${idx + 1}" width="${w}" customWidth="1"/>`)
    .join('');

  const lastCol = columnLetters(colCount - 1);
  const lastRow = Math.max(1, normalizedRows.length + 1);
  const fullRef = `A1:${lastCol}${lastRow}`;

  const renderCell = (colIdx: number, rowNum: number, value: string | number, styleIdx: number): string => {
    const ref = `${columnLetters(colIdx)}${rowNum}`;
    if (typeof value === 'number') {
      return `<c r="${ref}" s="${styleIdx}" t="n"><v>${value}</v></c>`;
    }
    const text = stripInvalidXmlChars(String(value));
    if (!text) {
      return `<c r="${ref}" s="${styleIdx}"/>`;
    }
    return `<c r="${ref}" s="${styleIdx}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(text)}</t></is></c>`;
  };

  const headerCellsXml = headers
    .map((h, colIdx) => renderCell(colIdx, 1, h, 1))
    .join('');
  const headerRowXml = `<row r="1" ht="22" customHeight="1">${headerCellsXml}</row>`;

  const dataRowsXml = normalizedRows
    .map((row, rowIdx) => {
      const excelRowNum = rowIdx + 2;
      const styleIdx = rowIdx % 2 === 1 ? 2 : 0;
      const cellsXml = row
        .map((val, colIdx) => renderCell(colIdx, excelRowNum, val, styleIdx))
        .join('');
      return `<row r="${excelRowNum}">${cellsXml}</row>`;
    })
    .join('');

  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<dimension ref="${fullRef}"/>` +
    `<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
    `<sheetFormatPr defaultRowHeight="18"/>` +
    `<cols>${colsXml}</cols>` +
    `<sheetData>${headerRowXml}${dataRowsXml}</sheetData>` +
    `<autoFilter ref="${fullRef}"/>` +
    `</worksheet>`
  );
}

function buildStylesXml(): string {
  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<fonts count="2">` +
    `<font><sz val="11"/><color rgb="FF0F172A"/><name val="Calibri"/></font>` +
    `<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>` +
    `</fonts>` +
    `<fills count="4">` +
    `<fill><patternFill patternType="none"/></fill>` +
    `<fill><patternFill patternType="gray125"/></fill>` +
    `<fill><patternFill patternType="solid"><fgColor rgb="FF2563EB"/></patternFill></fill>` +
    `<fill><patternFill patternType="solid"><fgColor rgb="FFF8FAFC"/></patternFill></fill>` +
    `</fills>` +
    `<borders count="2">` +
    `<border><left/><right/><top/><bottom/><diagonal/></border>` +
    `<border>` +
    `<left style="thin"><color rgb="FFE2E8F0"/></left>` +
    `<right style="thin"><color rgb="FFE2E8F0"/></right>` +
    `<top style="thin"><color rgb="FFE2E8F0"/></top>` +
    `<bottom style="thin"><color rgb="FFE2E8F0"/></bottom>` +
    `<diagonal/>` +
    `</border>` +
    `</borders>` +
    `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
    `<cellXfs count="3">` +
    `<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>` +
    `<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="left"/></xf>` +
    `<xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>` +
    `</cellXfs>` +
    `</styleSheet>`
  );
}

function buildContentTypesXml(sheetCount: number): string {
  const sheetOverrides = Array.from(
    { length: sheetCount },
    (_, i) =>
      `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
  ).join('');

  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    `<Default Extension="xml" ContentType="application/xml"/>` +
    `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
    `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
    sheetOverrides +
    `</Types>`
  );
}

function buildRootRelsXml(): string {
  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
    `</Relationships>`
  );
}

function buildWorkbookXml(sheetNames: string[]): string {
  const sheetsXml = sheetNames
    .map(
      (name, idx) =>
        `<sheet name="${escapeXml(name)}" sheetId="${idx + 1}" r:id="rId${idx + 1}"/>`
    )
    .join('');

  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ` +
    `xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    `<sheets>${sheetsXml}</sheets>` +
    `</workbook>`
  );
}

function buildWorkbookRelsXml(sheetCount: number): string {
  const sheetRels = Array.from(
    { length: sheetCount },
    (_, i) =>
      `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
  ).join('');
  const stylesRel = `<Relationship Id="rId${sheetCount + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`;

  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    sheetRels +
    stylesRel +
    `</Relationships>`
  );
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

interface ZipEntryInput {
  name: string;
  data: Uint8Array;
}

function getDosDateTime(date: Date): { dosTime: number; dosDate: number } {
  const year = Math.max(1980, date.getFullYear());
  const dosTime =
    ((date.getHours() & 0x1f) << 11) |
    ((date.getMinutes() & 0x3f) << 5) |
    ((date.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((year - 1980) & 0x7f) << 9) |
    (((date.getMonth() + 1) & 0x0f) << 5) |
    (date.getDate() & 0x1f);
  return { dosTime, dosDate };
}

function buildZipArchive(entries: ZipEntryInput[]): Uint8Array {
  const { dosTime, dosDate } = getDosDateTime(new Date());
  const localChunks: Uint8Array[] = [];
  const centralChunks: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = textEncoder.encode(entry.name);
    const dataBytes = entry.data;
    const checksum = crc32(dataBytes);

    const localHeader = new Uint8Array(30 + nameBytes.byteLength);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true); // Local file header signature
    lv.setUint16(4, 20, true); // Version needed to extract (2.0)
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // Compression method 0 (STORE)
    lv.setUint16(10, dosTime, true);
    lv.setUint16(12, dosDate, true);
    lv.setUint32(14, checksum, true);
    lv.setUint32(18, dataBytes.byteLength, true);
    lv.setUint32(22, dataBytes.byteLength, true);
    lv.setUint16(26, nameBytes.byteLength, true);
    lv.setUint16(28, 0, true); // Extra field length
    localHeader.set(nameBytes, 30);

    localChunks.push(localHeader, dataBytes);

    const centralHeader = new Uint8Array(46 + nameBytes.byteLength);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true); // Central directory file header signature
    cv.setUint16(4, 20, true); // Version made by
    cv.setUint16(6, 20, true); // Version needed
    cv.setUint16(8, 0x0800, true); // UTF-8 filename flag
    cv.setUint16(10, 0, true); // Compression method 0 (STORE)
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, checksum, true);
    cv.setUint32(20, dataBytes.byteLength, true);
    cv.setUint32(24, dataBytes.byteLength, true);
    cv.setUint16(28, nameBytes.byteLength, true);
    cv.setUint16(30, 0, true); // Extra length
    cv.setUint16(32, 0, true); // Comment length
    cv.setUint16(34, 0, true); // Disk number
    cv.setUint16(36, 0, true); // Internal attrs
    cv.setUint32(38, 0, true); // External attrs
    cv.setUint32(42, offset, true); // Relative offset of local header
    centralHeader.set(nameBytes, 46);

    centralChunks.push(centralHeader);
    offset += localHeader.byteLength + dataBytes.byteLength;
  }

  let centralSize = 0;
  for (const c of centralChunks) {
    centralSize += c.byteLength;
  }

  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true); // End of central directory signature
  ev.setUint16(4, 0, true); // Disk number
  ev.setUint16(6, 0, true); // Central dir start disk
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true); // Comment length

  const totalBytes = offset + centralSize + eocd.byteLength;
  const archive = new Uint8Array(totalBytes);
  let cursor = 0;
  for (const chunk of localChunks) {
    archive.set(chunk, cursor);
    cursor += chunk.byteLength;
  }
  for (const chunk of centralChunks) {
    archive.set(chunk, cursor);
    cursor += chunk.byteLength;
  }
  archive.set(eocd, cursor);
  return archive;
}

export function buildXlsxBytes(sheets: ExcelSheetData[]): Uint8Array {
  const safeSheets: ExcelSheetData[] =
    sheets.length > 0
      ? sheets
      : [{ sheetName: 'Data', headers: ['Dữ liệu'], rows: [] }];

  const usedNames = new Set<string>();
  const sheetNames = safeSheets.map((s) => sanitizeSheetName(s.sheetName, usedNames));

  const zipEntries: ZipEntryInput[] = [
    {
      name: '[Content_Types].xml',
      data: textEncoder.encode(buildContentTypesXml(safeSheets.length)),
    },
    {
      name: '_rels/.rels',
      data: textEncoder.encode(buildRootRelsXml()),
    },
    {
      name: 'xl/workbook.xml',
      data: textEncoder.encode(buildWorkbookXml(sheetNames)),
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      data: textEncoder.encode(buildWorkbookRelsXml(safeSheets.length)),
    },
    {
      name: 'xl/styles.xml',
      data: textEncoder.encode(buildStylesXml()),
    },
    ...safeSheets.map((sheet, idx) => ({
      name: `xl/worksheets/sheet${idx + 1}.xml`,
      data: textEncoder.encode(buildWorksheetXml(sheet)),
    })),
  ];

  return buildZipArchive(zipEntries);
}

export function downloadExcelWorkbook(sheets: ExcelSheetData[], fileBaseName: string): void {
  const xlsxBytes = buildXlsxBytes(sheets);
  const buffer = xlsxBytes.buffer.slice(
    xlsxBytes.byteOffset,
    xlsxBytes.byteOffset + xlsxBytes.byteLength
  ) as ArrayBuffer;
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = sanitizeFileName(fileBaseName);
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
