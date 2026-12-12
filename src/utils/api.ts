import type { Language } from '../types';

export function formatINR(amount: number): string {
  const rounded = Math.round((Number(amount) || 0) * 100) / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: rounded % 1 === 0 ? 0 : 2,
  }).format(rounded);
}

export function formatDateShort(iso: string, lang: Language = 'en'): string {
  try {
    return new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export function formatDateTime(iso: string, lang: Language = 'en'): string {
  try {
    return new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export async function apiRequest<T>(
  url: string,
  options: {
    method?: string;
    body?: unknown;
    token?: string | null;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const res = await fetch(url, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data && typeof data.error === 'string' && data.error) || `Request failed (${res.status})`);
  }
  return data as T;
}

export function playNotificationSound(sound: 'chime' | 'bell' | 'coin' | 'none') {
  if (sound === 'none') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, start: number, duration: number, type: OscillatorType = 'sine', gainVal = 0.14) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(gainVal, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration);
    };

    if (sound === 'chime') {
      playTone(659.25, now, 0.22);
      playTone(880, now + 0.14, 0.32);
    } else if (sound === 'bell') {
      playTone(1046.5, now, 0.45, 'triangle', 0.16);
    } else if (sound === 'coin') {
      playTone(987.77, now, 0.1, 'sine', 0.14);
      playTone(1318.51, now + 0.08, 0.35, 'sine', 0.16);
    }
  } catch {
    // Ignore audio context restrictions if autoplay blocked
  }
}

export function announcePaymentVoice(
  amount: number,
  voiceLang: Language,
  sound: 'chime' | 'bell' | 'coin' | 'none'
) {
  playNotificationSound(sound);

  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const formatted = Math.round(amount * 100) / 100;
    const text =
      voiceLang === 'hi'
        ? `आपके बिजनेस मित्र में ${formatted} रुपये का पेमेंट प्राप्त हुआ है।`
        : `Payment of ${formatted} rupees received in your Business Mitra.`;

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = voiceLang === 'hi' ? 'hi-IN' : 'en-IN';
    utterance.rate = 0.96;
    utterance.pitch = 1.02;

    const voices = window.speechSynthesis.getVoices();
    const matched = voices.find((v) =>
      voiceLang === 'hi' ? v.lang.toLowerCase().startsWith('hi') : v.lang.toLowerCase().includes('en-in') || v.lang.toLowerCase().startsWith('en')
    );
    if (matched) utterance.voice = matched;

    setTimeout(() => {
      window.speechSynthesis.speak(utterance);
    }, sound === 'none' ? 50 : 320);
  } catch {
    // Graceful fallback if speech synthesis is unavailable
  }
}

export function downloadExcelSpreadsheet(filename: string, sheets: { name: string; headers: string[]; rows: (string | number)[][] }[]) {
  const escapeXml = (val: string | number) =>
    String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const worksheetsXml = sheets
    .map((sheet) => {
      const headerRow = `<Row>${sheet.headers
        .map((h) => `<Cell ss:StyleID="Header"><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`)
        .join('')}</Row>`;
      const dataRows = sheet.rows
        .map(
          (row) =>
            `<Row>${row
              .map((cell) => {
                const isNum = typeof cell === 'number' && Number.isFinite(cell);
                return `<Cell><Data ss:Type="${isNum ? 'Number' : 'String'}">${escapeXml(cell)}</Data></Cell>`;
              })
              .join('')}</Row>`
        )
        .join('');
      return `<Worksheet ss:Name="${escapeXml(sheet.name.slice(0, 31))}"><Table>${headerRow}${dataRows}</Table></Worksheet>`;
    })
    .join('');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles>
    <Style ss:ID="Header">
      <Font ss:Bold="1" ss:Color="#FFFFFF"/>
      <Interior ss:Color="#183153" ss:Pattern="Solid"/>
    </Style>
  </Styles>
  ${worksheetsXml}
</Workbook>`;

  const blob = new Blob([xml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.xls') ? filename : `${filename}.xls`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const escapeCsv = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent =
    '\uFEFF' + [headers.map(escapeCsv).join(','), ...rows.map((r) => r.map(escapeCsv).join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
