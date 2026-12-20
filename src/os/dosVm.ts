export interface VmRegisters {
  AX: number;
  BX: number;
  CX: number;
  DX: number;
  SI: number;
  DI: number;
  SP: number;
  IP: number;
  DS: number;
  CS: number;
  FLAGS: number;
}

export interface DosVmResult {
  output: string;
  exitCode: number;
  steps: number;
  haltedReason: string;
  registers: VmRegisters;
  trace: string[];
}

const REG_NAMES_16 = ['AX', 'CX', 'DX', 'BX', 'SP', 'BP', 'SI', 'DI'] as const;

export function runDos16Vm(binary: Uint8Array, isDosMzStub = false): DosVmResult {
  // 64KB flat memory space
  const mem = new Uint8Array(65536);
  const loadOffset = isDosMzStub ? 0x0000 : 0x0100;
  const startIp = loadOffset;

  if (isDosMzStub) {
    // Copy DOS stub starting at file offset 0x40 (standard PE DOS stub)
    const srcStart = binary.byteLength > 0x40 ? 0x40 : 0;
    const len = Math.min(binary.byteLength - srcStart, 512);
    mem.set(binary.subarray(srcStart, srcStart + len), 0);
  } else {
    const len = Math.min(binary.byteLength, 65280);
    mem.set(binary.subarray(0, len), loadOffset);
  }

  let ax = 0;
  let bx = 0;
  let cx = 0;
  let dx = 0;
  let si = 0;
  let di = 0;
  let sp = 0xfffe;
  let ip = startIp;
  let flags = 0;
  let exitCode = 0;
  let output = '';
  let haltedReason = 'Hoàn tất';
  const trace: string[] = [];

  const getByte = (addr: number) => mem[addr & 0xffff];
  const getWord = (addr: number) => mem[addr & 0xffff] | (mem[(addr + 1) & 0xffff] << 8);
  const setByte = (addr: number, val: number) => {
    mem[addr & 0xffff] = val & 0xff;
  };
  const setWord = (addr: number, val: number) => {
    mem[addr & 0xffff] = val & 0xff;
    mem[(addr + 1) & 0xffff] = (val >> 8) & 0xff;
  };

  const getReg16 = (idx: number) => {
    switch (idx) {
      case 0: return ax;
      case 1: return cx;
      case 2: return dx;
      case 3: return bx;
      case 4: return sp;
      case 6: return si;
      case 7: return di;
      default: return 0;
    }
  };
  const setReg16 = (idx: number, val: number) => {
    const v = val & 0xffff;
    switch (idx) {
      case 0: ax = v; break;
      case 1: cx = v; break;
      case 2: dx = v; break;
      case 3: bx = v; break;
      case 4: sp = v; break;
      case 6: si = v; break;
      case 7: di = v; break;
    }
  };

  const setReg8 = (idx: number, val: number) => {
    const v = val & 0xff;
    switch (idx) {
      case 0: ax = (ax & 0xff00) | v; break; // AL
      case 1: cx = (cx & 0xff00) | v; break; // CL
      case 2: dx = (dx & 0xff00) | v; break; // DL
      case 3: bx = (bx & 0xff00) | v; break; // BL
      case 4: ax = (ax & 0x00ff) | (v << 8); break; // AH
      case 5: cx = (cx & 0x00ff) | (v << 8); break; // CH
      case 6: dx = (dx & 0x00ff) | (v << 8); break; // DH
      case 7: bx = (bx & 0x00ff) | (v << 8); break; // BH
    }
  };

  const pushTrace = (text: string) => {
    if (trace.length < 40) {
      trace.push(`IP=${ip.toString(16).toUpperCase().padStart(4, '0')}  ${text}`);
    }
  };

  let steps = 0;
  const maxSteps = 2000;

  while (steps < maxSteps) {
    steps++;
    const opcode = getByte(ip);

    // NOP
    if (opcode === 0x90) {
      pushTrace('NOP');
      ip = (ip + 1) & 0xffff;
      continue;
    }

    // PUSH CS (0E), POP DS (1F) — classic PE stub prologue
    if (opcode === 0x0e) {
      pushTrace('PUSH CS');
      sp = (sp - 2) & 0xffff;
      setWord(sp, 0);
      ip = (ip + 1) & 0xffff;
      continue;
    }
    if (opcode === 0x1f) {
      pushTrace('POP DS');
      sp = (sp + 2) & 0xffff;
      ip = (ip + 1) & 0xffff;
      continue;
    }

    // MOV r8, imm8 (0xB0..0xB7)
    if (opcode >= 0xb0 && opcode <= 0xb7) {
      const reg = opcode - 0xb0;
      const imm = getByte(ip + 1);
      setReg8(reg, imm);
      pushTrace(`MOV reg8[${reg}], 0x${imm.toString(16).toUpperCase().padStart(2, '0')}`);
      ip = (ip + 2) & 0xffff;
      continue;
    }

    // MOV r16, imm16 (0xB8..0xBF)
    if (opcode >= 0xb8 && opcode <= 0xbf) {
      const reg = opcode - 0xb8;
      const imm = getWord(ip + 1);
      setReg16(reg, imm);
      pushTrace(`MOV ${REG_NAMES_16[reg]}, 0x${imm.toString(16).toUpperCase().padStart(4, '0')}`);
      ip = (ip + 3) & 0xffff;
      continue;
    }

    // INC r16 (0x40..0x47)
    if (opcode >= 0x40 && opcode <= 0x47) {
      const reg = opcode - 0x40;
      const v = (getReg16(reg) + 1) & 0xffff;
      setReg16(reg, v);
      flags = v === 0 ? flags | 0x40 : flags & ~0x40;
      pushTrace(`INC ${REG_NAMES_16[reg]}`);
      ip = (ip + 1) & 0xffff;
      continue;
    }

    // DEC r16 (0x48..0x4F)
    if (opcode >= 0x48 && opcode <= 0x4f) {
      const reg = opcode - 0x48;
      const v = (getReg16(reg) - 1) & 0xffff;
      setReg16(reg, v);
      flags = v === 0 ? flags | 0x40 : flags & ~0x40;
      pushTrace(`DEC ${REG_NAMES_16[reg]}`);
      ip = (ip + 1) & 0xffff;
      continue;
    }

    // PUSH r16 (0x50..0x57)
    if (opcode >= 0x50 && opcode <= 0x57) {
      const reg = opcode - 0x50;
      sp = (sp - 2) & 0xffff;
      setWord(sp, getReg16(reg));
      pushTrace(`PUSH ${REG_NAMES_16[reg]}`);
      ip = (ip + 1) & 0xffff;
      continue;
    }

    // POP r16 (0x58..0x5F)
    if (opcode >= 0x58 && opcode <= 0x5f) {
      const reg = opcode - 0x58;
      setReg16(reg, getWord(sp));
      sp = (sp + 2) & 0xffff;
      pushTrace(`POP ${REG_NAMES_16[reg]}`);
      ip = (ip + 1) & 0xffff;
      continue;
    }

    // ADD AL, imm8 (0x04)
    if (opcode === 0x04) {
      const imm = getByte(ip + 1);
      const al = ((ax & 0xff) + imm) & 0xff;
      ax = (ax & 0xff00) | al;
      pushTrace(`ADD AL, 0x${imm.toString(16).toUpperCase().padStart(2, '0')}`);
      ip = (ip + 2) & 0xffff;
      continue;
    }

    // ADD DX, imm8 (0x83 C2 xx) / ADD DL, imm8 (0x80 C2 xx)
    if (opcode === 0x80 && getByte(ip + 1) === 0xc2) {
      const imm = getByte(ip + 2);
      const dl = ((dx & 0xff) + imm) & 0xff;
      dx = (dx & 0xff00) | dl;
      pushTrace(`ADD DL, 0x${imm.toString(16).toUpperCase().padStart(2, '0')}`);
      ip = (ip + 3) & 0xffff;
      continue;
    }

    // LOOP rel8 (0xE2)
    if (opcode === 0xe2) {
      const rel = (getByte(ip + 1) << 24) >> 24;
      cx = (cx - 1) & 0xffff;
      pushTrace(`LOOP ${rel} (CX=${cx})`);
      if (cx !== 0) {
        ip = (ip + 2 + rel) & 0xffff;
      } else {
        ip = (ip + 2) & 0xffff;
      }
      continue;
    }

    // JMP rel8 (0xEB)
    if (opcode === 0xeb) {
      const rel = (getByte(ip + 1) << 24) >> 24;
      pushTrace(`JMP ${rel}`);
      ip = (ip + 2 + rel) & 0xffff;
      continue;
    }

    // INT imm8 (0xCD)
    if (opcode === 0xcd) {
      const intNum = getByte(ip + 1);
      const ah = (ax >> 8) & 0xff;
      const al = ax & 0xff;
      pushTrace(`INT 0x${intNum.toString(16).toUpperCase()} (AH=0x${ah.toString(16).toUpperCase().padStart(2, '0')})`);

      if (intNum === 0x21) {
        if (ah === 0x09) {
          // Print $-terminated string at DS:DX
          let ptr = dx & 0xffff;
          let count = 0;
          while (count < 512) {
            const ch = getByte(ptr++);
            if (ch === 0x24) break; // '$'
            output += ch === 0x0d ? '' : String.fromCharCode(ch);
            count++;
          }
        } else if (ah === 0x02) {
          const ch = dx & 0xff;
          if (ch !== 0x0d) output += String.fromCharCode(ch);
        } else if (ah === 0x4c || ah === 0x00) {
          exitCode = al;
          haltedReason = `Chương trình thoát qua INT 21h (AH=${ah.toString(16).toUpperCase()}h)`;
          break;
        }
      } else if (intNum === 0x10) {
        if (ah === 0x0e) {
          output += String.fromCharCode(al);
        }
      } else if (intNum === 0x20) {
        exitCode = 0;
        haltedReason = 'Chương trình thoát qua INT 20h';
        break;
      }

      ip = (ip + 2) & 0xffff;
      continue;
    }

    // RET (0xC3) / HLT (0xF4)
    if (opcode === 0xc3) {
      pushTrace('RET');
      haltedReason = 'Kết thúc hàm chính (RET)';
      break;
    }
    if (opcode === 0xf4) {
      pushTrace('HLT');
      haltedReason = 'CPU dừng (HLT)';
      break;
    }

    // Unknown opcode - gracefully stop
    setByte(ip, opcode);
    pushTrace(`STOP (Opcode 0x${opcode.toString(16).toUpperCase().padStart(2, '0')})`);
    haltedReason = `Dừng tại opcode chưa hỗ trợ: 0x${opcode.toString(16).toUpperCase().padStart(2, '0')}`;
    break;
  }

  if (steps >= maxSteps) {
    haltedReason = `Vượt quá giới hạn ${maxSteps} chu kỳ CPU`;
  }

  return {
    output,
    exitCode,
    steps,
    haltedReason,
    registers: { AX: ax, BX: bx, CX: cx, DX: dx, SI: si, DI: di, SP: sp, IP: ip, DS: 0, CS: 0, FLAGS: flags },
    trace,
  };
}

export interface AsmPreset {
  id: string;
  name: string;
  fileName: string;
  description: string;
  code: string;
}

export const ASM_PRESETS: AsmPreset[] = [
  {
    id: 'hello',
    name: 'Hello World (.COM)',
    fileName: 'hello_winweb.com',
    description: 'In dòng chào mừng bằng ngắt DOS INT 21h (AH=09h).',
    code: `; WinWeb 16-bit x86 Mini Assembly
MOV AH, 09h
MOV DX, msg
INT 21h
MOV AX, 4C00h
INT 21h

msg DB "Xin chao tu WinWeb 11 x86 VM!\\nChay file .COM thanh cong.$"`,
  },
  {
    id: 'counter',
    name: 'Vòng lặp đếm số 0-9',
    fileName: 'counter_loop.com',
    description: 'Dùng thanh ghi CX và lệnh LOOP để in dãy số 0123456789.',
    code: `; Dem tu 0 den 9 bang vong lap LOOP
MOV AH, 09h
MOV DX, header
INT 21h
MOV CX, 10
MOV DL, 48
loop_start:
MOV AH, 02h
INT 21h
ADD DL, 1
LOOP loop_start
MOV AH, 09h
MOV DX, footer
INT 21h
MOV AX, 4C00h
INT 21h

header DB "Ket qua vong lap: $"
footer DB "\\nHoan tat!$"`,
  },
  {
    id: 'banner',
    name: 'Khung ASCII Banner',
    fileName: 'ascii_banner.com',
    description: 'Xuất bảng thông tin hệ thống giả lập dạng DOS Console.',
    code: `; Xuat banner DOS ASCII
MOV AH, 09h
MOV DX, banner
INT 21h
MOV AX, 4C00h
INT 21h

banner DB "+----------------------------+\\n|   WINWEB 11 x86 RUNTIME    |\\n|   Che do: 16-bit RealMode  |\\n|   Trang thai: San sang     |\\n+----------------------------+$"`,
  },
];

function parseNumber(raw: string): number {
  const s = raw.trim().toUpperCase();
  if (s.startsWith('0X')) return parseInt(s.slice(2), 16);
  if (s.endsWith('H')) return parseInt(s.slice(0, -1), 16);
  if (/^\d+$/.test(s)) return parseInt(s, 10);
  return NaN;
}

/**
 * Tiny two-pass 16-bit x86 assembler supporting the core instructions executed by runDos16Vm.
 * Emits real executable bytes loaded at CS:0100h.
 */
export function assembleMiniCom(source: string): { bytes: Uint8Array; error?: string } {
  const lines = source
    .split(/\r?\n/)
    .map((l) => l.replace(/;.*$/, '').trim())
    .filter(Boolean);

  type Item =
    | { kind: 'label'; name: string }
    | { kind: 'db'; label?: string; data: number[] }
    | { kind: 'instr'; op: string; args: string[] };

  const items: Item[] = [];
  for (const raw of lines) {
    const dbMatch = raw.match(/^([a-zA-Z_]\w*)\s+DB\s+"([\s\S]*)"$/i);
    if (dbMatch) {
      const label = dbMatch[1];
      const text = dbMatch[2].replace(/\\n/g, '\n').replace(/\\r/g, '\r').replace(/\\t/g, '\t');
      const data: number[] = [];
      for (let i = 0; i < text.length; i++) data.push(text.charCodeAt(i) & 0xff);
      if (data[data.length - 1] !== 0x24) data.push(0x24);
      items.push({ kind: 'db', label, data });
      continue;
    }

    if (raw.endsWith(':')) {
      items.push({ kind: 'label', name: raw.slice(0, -1).trim() });
      continue;
    }

    const parts = raw.split(/\s+/);
    const op = parts[0].toUpperCase();
    const rest = raw.slice(parts[0].length).trim();
    const args = rest ? rest.split(',').map((a) => a.trim()) : [];
    items.push({ kind: 'instr', op, args });
  }

  const reg8Map: Record<string, number> = { AL: 0, CL: 1, DL: 2, BL: 3, AH: 4, CH: 5, DH: 6, BH: 7 };
  const reg16Map: Record<string, number> = { AX: 0, CX: 1, DX: 2, BX: 3, SP: 4, BP: 5, SI: 6, DI: 7 };

  const sizeOf = (it: Item): number => {
    if (it.kind === 'label') return 0;
    if (it.kind === 'db') return it.data.length;
    switch (it.op) {
      case 'NOP':
      case 'RET':
      case 'HLT':
      case 'INC':
      case 'DEC':
      case 'PUSH':
      case 'POP':
        return 1;
      case 'INT':
      case 'JMP':
      case 'LOOP':
        return 2;
      case 'ADD':
        return 3;
      case 'MOV': {
        const dst = (it.args[0] || '').toUpperCase();
        return dst in reg8Map ? 2 : 3;
      }
      default:
        return 0;
    }
  };

  // Pass 1: calculate label addresses starting at 0x0100
  const labels = new Map<string, number>();
  let pc = 0x0100;
  for (const it of items) {
    if (it.kind === 'label') labels.set(it.name, pc);
    if (it.kind === 'db' && it.label) labels.set(it.label, pc);
    pc += sizeOf(it);
  }

  // Pass 2: emit bytes
  const out: number[] = [];
  pc = 0x0100;
  for (const it of items) {
    if (it.kind === 'label') continue;
    if (it.kind === 'db') {
      out.push(...it.data);
      pc += it.data.length;
      continue;
    }
    const a0 = (it.args[0] || '').toUpperCase();
    const a1 = it.args[1] || '';

    if (it.op === 'NOP') { out.push(0x90); pc += 1; continue; }
    if (it.op === 'RET') { out.push(0xc3); pc += 1; continue; }
    if (it.op === 'HLT') { out.push(0xf4); pc += 1; continue; }

    if (it.op === 'INC' && a0 in reg16Map) { out.push(0x40 + reg16Map[a0]); pc += 1; continue; }
    if (it.op === 'DEC' && a0 in reg16Map) { out.push(0x48 + reg16Map[a0]); pc += 1; continue; }
    if (it.op === 'PUSH' && a0 in reg16Map) { out.push(0x50 + reg16Map[a0]); pc += 1; continue; }
    if (it.op === 'POP' && a0 in reg16Map) { out.push(0x58 + reg16Map[a0]); pc += 1; continue; }

    if (it.op === 'INT') {
      const val = parseNumber(a0);
      if (Number.isNaN(val)) return { bytes: new Uint8Array(), error: `Lỗi cú pháp INT: ${a0}` };
      out.push(0xcd, val & 0xff);
      pc += 2;
      continue;
    }

    if (it.op === 'MOV') {
      const val = labels.has(a1) ? labels.get(a1)! : parseNumber(a1);
      if (Number.isNaN(val)) {
        return { bytes: new Uint8Array(), error: `Không tìm thấy nhãn hoặc số hợp lệ: "${a1}"` };
      }
      if (a0 in reg8Map) {
        out.push(0xb0 + reg8Map[a0], val & 0xff);
        pc += 2;
      } else if (a0 in reg16Map) {
        out.push(0xb8 + reg16Map[a0], val & 0xff, (val >> 8) & 0xff);
        pc += 3;
      } else {
        return { bytes: new Uint8Array(), error: `Thanh ghi không hỗ trợ: "${a0}"` };
      }
      continue;
    }

    if (it.op === 'ADD' && a0 === 'DL') {
      const val = parseNumber(a1);
      if (Number.isNaN(val)) return { bytes: new Uint8Array(), error: `Giá trị ADD không hợp lệ: "${a1}"` };
      out.push(0x80, 0xc2, val & 0xff);
      pc += 3;
      continue;
    }

    if (it.op === 'LOOP' || it.op === 'JMP') {
      const target = labels.get(it.args[0] || '');
      if (target === undefined) {
        return { bytes: new Uint8Array(), error: `Không tìm thấy nhãn "${it.args[0]}"` };
      }
      const rel = target - (pc + 2);
      if (rel < -128 || rel > 127) {
        return { bytes: new Uint8Array(), error: `Nhãn "${it.args[0]}" quá xa cho bước nhảy ngắn.` };
      }
      out.push(it.op === 'LOOP' ? 0xe2 : 0xeb, rel & 0xff);
      pc += 2;
      continue;
    }

    return { bytes: new Uint8Array(), error: `Lệnh không được hỗ trợ: "${it.op}"` };
  }

  return { bytes: new Uint8Array(out) };
}
