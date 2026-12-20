export interface PESection {
  name: string;
  virtualSize: number;
  virtualAddress: number;
  rawSize: number;
  rawPointer: number;
  characteristics: number;
  flags: string[];
  entropy: number;
}

export interface PEAnalysis {
  format: 'PE32' | 'PE32+' | 'DOS-MZ' | 'COM-16' | 'WEXE' | 'UNKNOWN';
  fileName: string;
  fileSize: number;
  isValidMz: boolean;
  isValidPe: boolean;
  eLfanew: number | null;
  machineHex: string | null;
  architecture: string;
  numberOfSections: number;
  timestampIso: string | null;
  characteristicsHex: string | null;
  characteristicFlags: string[];
  isDll: boolean;
  entryPointRva: number | null;
  imageBaseHex: string | null;
  sizeOfImage: number | null;
  subsystem: string;
  osVersion: string | null;
  checksumHex: string | null;
  dosStubText: string | null;
  sections: PESection[];
  detectedDlls: string[];
  strings: string[];
  warnings: string[];
}

function getMachineName(machine: number): string {
  switch (machine) {
    case 0x014c: return 'x86 (32-bit, Intel 386)';
    case 0x8664: return 'x64 (64-bit, AMD64)';
    case 0xaa64: return 'ARM64 (AArch64)';
    case 0x01c0: return 'ARM (32-bit)';
    case 0x01c4: return 'ARM Thumb-2';
    case 0x0200: return 'Intel Itanium (IA-64)';
    default: return `Không xác định (0x${machine.toString(16).toUpperCase()})`;
  }
}

function getSubsystemName(sub: number): string {
  switch (sub) {
    case 1: return 'Native (Driver / Kernel)';
    case 2: return 'Windows GUI (Cửa sổ đồ họa)';
    case 3: return 'Windows CUI (Console / Dòng lệnh)';
    case 7: return 'POSIX CUI';
    case 9: return 'Windows CE GUI';
    case 10: return 'EFI Application';
    default: return `Subsystem #${sub}`;
  }
}

function decodeCharacteristics(flags: number): string[] {
  const out: string[] = [];
  if (flags & 0x0001) out.push('RELOCS_STRIPPED');
  if (flags & 0x0002) out.push('EXECUTABLE_IMAGE');
  if (flags & 0x0020) out.push('LARGE_ADDRESS_AWARE');
  if (flags & 0x0100) out.push('32BIT_MACHINE');
  if (flags & 0x0200) out.push('DEBUG_STRIPPED');
  if (flags & 0x1000) out.push('SYSTEM');
  if (flags & 0x2000) out.push('DLL');
  return out;
}

function decodeSectionFlags(c: number): string[] {
  const out: string[] = [];
  if (c & 0x00000020) out.push('CODE');
  if (c & 0x00000040) out.push('INIT_DATA');
  if (c & 0x00000080) out.push('UNINIT_DATA');
  if (c & 0x20000000) out.push('X');
  if (c & 0x40000000) out.push('R');
  if (c & 0x80000000) out.push('W');
  return out;
}

function calcEntropy(bytes: Uint8Array): number {
  if (bytes.length === 0) return 0;
  const counts = new Uint32Array(256);
  const limit = Math.min(bytes.length, 65536);
  for (let i = 0; i < limit; i++) {
    counts[bytes[i]]++;
  }
  let entropy = 0;
  for (let i = 0; i < 256; i++) {
    if (counts[i] === 0) continue;
    const p = counts[i] / limit;
    entropy -= p * Math.log2(p);
  }
  return Math.round(entropy * 100) / 100;
}

function extractAsciiStrings(bytes: Uint8Array, minLen = 5, maxCount = 160): string[] {
  const results: string[] = [];
  const seen = new Set<string>();
  const scanLimit = Math.min(bytes.length, 262144); // scan up to first 256KB
  let start = -1;

  for (let i = 0; i < scanLimit; i++) {
    const b = bytes[i];
    const isPrintable = b >= 0x20 && b <= 0x7e;
    if (isPrintable) {
      if (start === -1) start = i;
    } else if (start !== -1) {
      const len = i - start;
      if (len >= minLen && len <= 120) {
        let s = '';
        for (let j = start; j < i; j++) s += String.fromCharCode(bytes[j]);
        const trimmed = s.trim();
        if (trimmed.length >= minLen && !seen.has(trimmed)) {
          seen.add(trimmed);
          results.push(trimmed);
          if (results.length >= maxCount) return results;
        }
      }
      start = -1;
    }
  }
  if (start !== -1 && scanLimit - start >= minLen) {
    let s = '';
    for (let j = start; j < Math.min(scanLimit, start + 120); j++) s += String.fromCharCode(bytes[j]);
    const trimmed = s.trim();
    if (trimmed.length >= minLen && !seen.has(trimmed)) results.push(trimmed);
  }
  return results;
}

function extractDetectedDlls(strings: string[]): string[] {
  const dllSet = new Set<string>();
  const dllRegex = /[a-zA-Z0-9_.-]+\.(?:dll|DLL)/g;
  for (const str of strings) {
    const matches = str.match(dllRegex);
    if (matches) {
      for (const m of matches) {
        if (m.length >= 5 && m.length <= 48) {
          dllSet.add(m.toUpperCase());
        }
      }
    }
  }
  return Array.from(dllSet).sort().slice(0, 40);
}

function readCString(bytes: Uint8Array, offset: number, maxLen: number): string {
  let out = '';
  for (let i = offset; i < Math.min(bytes.length, offset + maxLen); i++) {
    const c = bytes[i];
    if (c === 0) break;
    if (c >= 0x20 && c <= 0x7e) out += String.fromCharCode(c);
  }
  return out;
}

export function parseExecutableBinary(bytes: Uint8Array, fileName: string): PEAnalysis {
  const lower = fileName.toLowerCase();
  const strings = extractAsciiStrings(bytes, 4, 180);
  const detectedDlls = extractDetectedDlls(strings);
  const warnings: string[] = [];

  if (lower.endsWith('.wexe')) {
    return {
      format: 'WEXE',
      fileName,
      fileSize: bytes.byteLength,
      isValidMz: false,
      isValidPe: false,
      eLfanew: null,
      machineHex: null,
      architecture: 'WinWeb Runtime Script (WEXE)',
      numberOfSections: 1,
      timestampIso: null,
      characteristicsHex: null,
      characteristicFlags: ['SCRIPT_EXECUTABLE'],
      isDll: false,
      entryPointRva: 0,
      imageBaseHex: null,
      sizeOfImage: bytes.byteLength,
      subsystem: 'WinWeb Sandbox GUI/Console',
      osVersion: '11.0',
      checksumHex: null,
      dosStubText: null,
      sections: [
        {
          name: '.script',
          virtualSize: bytes.byteLength,
          virtualAddress: 0,
          rawSize: bytes.byteLength,
          rawPointer: 0,
          characteristics: 0x60000020,
          flags: ['CODE', 'R', 'X'],
          entropy: calcEntropy(bytes),
        },
      ],
      detectedDlls: ['WINWEB_SANDBOX.DLL'],
      strings,
      warnings: [],
    };
  }

  if (lower.endsWith('.com') && bytes.byteLength <= 65280) {
    return {
      format: 'COM-16',
      fileName,
      fileSize: bytes.byteLength,
      isValidMz: false,
      isValidPe: false,
      eLfanew: null,
      machineHex: '0x0086',
      architecture: 'x86 16-bit Real Mode (.COM)',
      numberOfSections: 1,
      timestampIso: null,
      characteristicsHex: null,
      characteristicFlags: ['FLAT_16BIT_BINARY'],
      isDll: false,
      entryPointRva: 0x0100,
      imageBaseHex: '0x00000100',
      sizeOfImage: bytes.byteLength,
      subsystem: 'DOS 16-bit Console',
      osVersion: 'DOS 5.0',
      checksumHex: null,
      dosStubText: null,
      sections: [
        {
          name: 'CS:0100',
          virtualSize: bytes.byteLength,
          virtualAddress: 0x0100,
          rawSize: bytes.byteLength,
          rawPointer: 0,
          characteristics: 0xe0000020,
          flags: ['CODE', 'R', 'W', 'X'],
          entropy: calcEntropy(bytes),
        },
      ],
      detectedDlls: ['INT21H.DOS', 'INT10H.BIOS'],
      strings,
      warnings: [],
    };
  }

  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const isValidMz = bytes.byteLength >= 2 && dv.getUint16(0, true) === 0x5a4d; // 'MZ'

  if (!isValidMz) {
    warnings.push('Không tìm thấy chữ ký DOS "MZ" (0x4D 0x5A) ở đầu tệp.');
    return {
      format: 'UNKNOWN',
      fileName,
      fileSize: bytes.byteLength,
      isValidMz: false,
      isValidPe: false,
      eLfanew: null,
      machineHex: null,
      architecture: 'Không xác định',
      numberOfSections: 0,
      timestampIso: null,
      characteristicsHex: null,
      characteristicFlags: [],
      isDll: false,
      entryPointRva: null,
      imageBaseHex: null,
      sizeOfImage: null,
      subsystem: 'Không xác định',
      osVersion: null,
      checksumHex: null,
      dosStubText: null,
      sections: [],
      detectedDlls,
      strings,
      warnings,
    };
  }

  const eLfanew = bytes.byteLength >= 0x40 ? dv.getUint32(0x3c, true) : null;
  let dosStubText: string | null = null;
  const stubEnd = eLfanew && eLfanew > 0x40 && eLfanew < bytes.byteLength ? Math.min(eLfanew, 0x180) : Math.min(bytes.byteLength, 0x120);
  const stubStrings = extractAsciiStrings(bytes.subarray(0x40, stubEnd), 10, 5);
  if (stubStrings.length > 0) {
    dosStubText = stubStrings.join(' ');
  }

  const hasPeSig =
    eLfanew !== null &&
    eLfanew + 24 <= bytes.byteLength &&
    dv.getUint32(eLfanew, true) === 0x00004550; // "PE\0\0"

  if (!hasPeSig || eLfanew === null) {
    return {
      format: 'DOS-MZ',
      fileName,
      fileSize: bytes.byteLength,
      isValidMz: true,
      isValidPe: false,
      eLfanew,
      machineHex: '0x0086',
      architecture: 'DOS 16-bit Real Mode (MZ)',
      numberOfSections: 1,
      timestampIso: null,
      characteristicsHex: null,
      characteristicFlags: ['DOS_EXECUTABLE'],
      isDll: false,
      entryPointRva: 0,
      imageBaseHex: null,
      sizeOfImage: bytes.byteLength,
      subsystem: 'MS-DOS Console',
      osVersion: 'MS-DOS',
      checksumHex: null,
      dosStubText,
      sections: [],
      detectedDlls: ['INT21H.DOS'],
      strings,
      warnings: ['Tệp là chương trình DOS 16-bit MZ cũ (không có PE Header).'],
    };
  }

  const coffOffset = eLfanew + 4;
  const machine = dv.getUint16(coffOffset, true);
  const numberOfSections = dv.getUint16(coffOffset + 2, true);
  const timestampSec = dv.getUint32(coffOffset + 4, true);
  const sizeOfOptionalHeader = dv.getUint16(coffOffset + 16, true);
  const characteristics = dv.getUint16(coffOffset + 18, true);

  const optOffset = coffOffset + 20;
  let format: PEAnalysis['format'] = 'PE32';
  let entryPointRva: number | null = null;
  let imageBaseHex: string | null = null;
  let sizeOfImage: number | null = null;
  let subsystem = 'Không xác định';
  let osVersion: string | null = null;
  let checksumHex: string | null = null;

  if (sizeOfOptionalHeader >= 28 && optOffset + 28 <= bytes.byteLength) {
    const magic = dv.getUint16(optOffset, true);
    const isPe64 = magic === 0x020b;
    format = isPe64 ? 'PE32+' : 'PE32';
    entryPointRva = dv.getUint32(optOffset + 16, true);

    if (isPe64 && optOffset + 32 <= bytes.byteLength) {
      const low = dv.getUint32(optOffset + 24, true);
      const high = dv.getUint32(optOffset + 28, true);
      const base = (BigInt(high) << 32n) | BigInt(low);
      imageBaseHex = `0x${base.toString(16).toUpperCase()}`;
    } else if (!isPe64 && optOffset + 32 <= bytes.byteLength) {
      imageBaseHex = `0x${dv.getUint32(optOffset + 28, true).toString(16).toUpperCase().padStart(8, '0')}`;
    }

    if (optOffset + 44 <= bytes.byteLength) {
      osVersion = `${dv.getUint16(optOffset + 40, true)}.${dv.getUint16(optOffset + 42, true)}`;
    }
    if (optOffset + 60 <= bytes.byteLength) {
      sizeOfImage = dv.getUint32(optOffset + 56, true);
    }
    if (optOffset + 68 <= bytes.byteLength) {
      checksumHex = `0x${dv.getUint32(optOffset + 64, true).toString(16).toUpperCase().padStart(8, '0')}`;
    }
    if (optOffset + 70 <= bytes.byteLength) {
      subsystem = getSubsystemName(dv.getUint16(optOffset + 68, true));
    }
  }

  const sections: PESection[] = [];
  const sectionTableOffset = optOffset + sizeOfOptionalHeader;
  const maxSections = Math.min(numberOfSections, 32);

  for (let i = 0; i < maxSections; i++) {
    const sOff = sectionTableOffset + i * 40;
    if (sOff + 40 > bytes.byteLength) break;
    const name = readCString(bytes, sOff, 8) || `sec_${i}`;
    const virtualSize = dv.getUint32(sOff + 8, true);
    const virtualAddress = dv.getUint32(sOff + 12, true);
    const rawSize = dv.getUint32(sOff + 16, true);
    const rawPointer = dv.getUint32(sOff + 20, true);
    const secChar = dv.getUint32(sOff + 36, true);
    const sliceEnd = Math.min(bytes.byteLength, rawPointer + rawSize);
    const entropy = rawPointer < bytes.byteLength && rawSize > 0 ? calcEntropy(bytes.subarray(rawPointer, sliceEnd)) : 0;

    sections.push({
      name,
      virtualSize,
      virtualAddress,
      rawSize,
      rawPointer,
      characteristics: secChar,
      flags: decodeSectionFlags(secChar),
      entropy,
    });

    if (entropy > 7.2) {
      warnings.push(`Phân vùng "${name}" có entropy cao (${entropy}/8.0) — có thể đã nén hoặc đóng gói (UPX/packer).`);
    }
  }

  const timestampIso =
    timestampSec > 0 && timestampSec < 4102444800
      ? new Date(timestampSec * 1000).toISOString().replace('T', ' ').slice(0, 19) + ' UTC'
      : null;

  return {
    format,
    fileName,
    fileSize: bytes.byteLength,
    isValidMz: true,
    isValidPe: true,
    eLfanew,
    machineHex: `0x${machine.toString(16).toUpperCase().padStart(4, '0')}`,
    architecture: getMachineName(machine),
    numberOfSections,
    timestampIso,
    characteristicsHex: `0x${characteristics.toString(16).toUpperCase().padStart(4, '0')}`,
    characteristicFlags: decodeCharacteristics(characteristics),
    isDll: Boolean(characteristics & 0x2000),
    entryPointRva,
    imageBaseHex,
    sizeOfImage,
    subsystem,
    osVersion,
    checksumHex,
    dosStubText,
    sections,
    detectedDlls,
    strings,
    warnings,
  };
}

/** Builds a genuine minimal valid PE32 binary with real MZ header, DOS stub, PE header, Optional header, and sections */
export function buildSamplePeBinary(options: {
  subsystem: 'gui' | 'console';
  dosMessage: string;
  embeddedStrings: string[];
  dlls?: string[];
  is64Bit?: boolean;
}): Uint8Array {
  const buf = new Uint8Array(1024);
  const dv = new DataView(buf.buffer);

  // DOS Header (MZ)
  dv.setUint16(0x00, 0x5a4d, true); // 'MZ'
  dv.setUint16(0x02, 0x0090, true);
  dv.setUint16(0x04, 0x0003, true);
  dv.setUint16(0x08, 0x0004, true);
  dv.setUint16(0x18, 0x0040, true);
  dv.setUint32(0x3c, 0x0080, true); // e_lfanew -> PE header at 0x80

  // Classic 16-bit DOS stub at 0x40:
  // 0E (PUSH CS), 1F (POP DS), BA 0E 00 (MOV DX, 0x0E), B4 09 (MOV AH, 09), CD 21 (INT 21), B8 01 4C (MOV AX, 4C01), CD 21 (INT 21)
  const stubCode = [0x0e, 0x1f, 0xba, 0x0e, 0x00, 0xb4, 0x09, 0xcd, 0x21, 0xb8, 0x01, 0x4c, 0xcd, 0x21];
  for (let i = 0; i < stubCode.length; i++) buf[0x40 + i] = stubCode[i];
  const msg = `${options.dosMessage}\r\n$`;
  for (let i = 0; i < Math.min(msg.length, 48); i++) {
    buf[0x4e + i] = msg.charCodeAt(i) & 0x7f;
  }

  // PE Signature at 0x80
  buf[0x80] = 0x50; // P
  buf[0x81] = 0x45; // E
  buf[0x82] = 0x00;
  buf[0x83] = 0x00;

  const is64 = Boolean(options.is64Bit);
  const optSize = is64 ? 0xf0 : 0xe0;

  // COFF File Header at 0x84
  dv.setUint16(0x84, is64 ? 0x8664 : 0x014c, true); // Machine
  dv.setUint16(0x86, 2, true); // NumberOfSections
  dv.setUint32(0x88, Math.floor(Date.now() / 1000), true); // TimeDateStamp
  dv.setUint16(0x94, optSize, true); // SizeOfOptionalHeader
  dv.setUint16(0x96, is64 ? 0x0022 : 0x0102, true); // Characteristics

  // Optional Header at 0x98
  const opt = 0x98;
  dv.setUint16(opt, is64 ? 0x020b : 0x010b, true); // Magic PE32 / PE32+
  buf[opt + 2] = 14; // Linker Major
  dv.setUint32(opt + 16, 0x1000, true); // AddressOfEntryPoint
  if (is64) {
    dv.setUint32(opt + 24, 0x40000000, true);
    dv.setUint32(opt + 28, 0x00000001, true);
  } else {
    dv.setUint32(opt + 28, 0x00400000, true); // ImageBase
  }
  dv.setUint16(opt + 40, 10, true); // MajorOSVersion
  dv.setUint16(opt + 42, 0, true);
  dv.setUint32(opt + 56, 0x4000, true); // SizeOfImage
  dv.setUint32(opt + 60, 0x200, true); // SizeOfHeaders
  dv.setUint32(opt + 64, 0x001a4b2c, true); // CheckSum
  dv.setUint16(opt + 68, options.subsystem === 'gui' ? 2 : 3, true);

  // Section table right after Optional Header
  const sec = opt + optSize;
  const writeSec = (idx: number, name: string, va: number, vs: number, rp: number, rs: number, ch: number) => {
    const o = sec + idx * 40;
    for (let i = 0; i < Math.min(name.length, 8); i++) buf[o + i] = name.charCodeAt(i);
    dv.setUint32(o + 8, vs, true);
    dv.setUint32(o + 12, va, true);
    dv.setUint32(o + 16, rs, true);
    dv.setUint32(o + 20, rp, true);
    dv.setUint32(o + 36, ch, true);
  };
  writeSec(0, '.text', 0x1000, 0x0200, 0x0200, 0x0100, 0x60000020);
  writeSec(1, '.rdata', 0x2000, 0x0200, 0x0300, 0x0100, 0x40000040);

  // Put readable x86 stub opcode in .text
  buf[0x200] = 0x55; // push ebp
  buf[0x201] = 0x89;
  buf[0x202] = 0xe5; // mov ebp, esp
  buf[0x203] = 0xb8;
  buf[0x204] = 0x00;
  buf[0x205] = 0x00;
  buf[0x206] = 0x00;
  buf[0x207] = 0x00; // mov eax, 0
  buf[0x208] = 0x5d; // pop ebp
  buf[0x209] = 0xc3; // ret

  // Put DLL names & strings in .rdata
  const allStrings = [...(options.dlls || ['KERNEL32.dll', 'USER32.dll']), ...options.embeddedStrings];
  let cursor = 0x300;
  for (const s of allStrings) {
    if (cursor + s.length + 1 >= buf.length) break;
    for (let i = 0; i < s.length; i++) {
      buf[cursor++] = s.charCodeAt(i) & 0x7f;
    }
    buf[cursor++] = 0;
  }

  return buf;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}
