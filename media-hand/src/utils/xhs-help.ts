import { Page } from 'playwright';
import * as crypto from 'crypto';

const BASE64_CHARS = 'ZmserbBoHQtNP+wOcza/LpngG8yJq42KWYj0DSfdikx3VT16IlUAFM97hECvuRX5'.split('');

const CRC32_TABLE = [
  0, 1996959894, 3993919788, 2567524794, 124634137, 1886057615, 3915621685,
  2657392035, 249268274, 2044508324, 3772115230, 2547177864, 162941995,
  2125561021, 3887607047, 2428444049, 498536548, 1789927666, 4089016648,
  2227061214, 450548861, 1843258603, 4107580753, 2211677639, 325883990,
  1684777152, 4251122042, 2321926636, 335633487, 1661365465, 4195302755,
  2366115317, 997073096, 1281953886, 3579855332, 2724688242, 1006888145,
  1258607687, 3524101629, 2768942443, 901097722, 1119000684, 3686517206,
  2898065728, 853044451, 1172266101, 3705015759, 2882616665, 651767980,
  1373503546, 3369554304, 3218104598, 565507253, 1454621731, 3485111705,
  3099436303, 671266974, 1594198024, 3322730930, 2970347812, 795835527,
  1483230225, 3244367275, 3060149565, 1994146192, 31158534, 2563907772,
  4023717930, 1907459465, 112637215, 2680153253, 3904427059, 2013776290,
  251722036, 2517215374, 3775830040, 2137656763, 141376813, 2439277719,
  3865271297, 1802195444, 476864866, 2238001368, 4066508878, 1812370925,
  453092731, 2181625025, 4111451223, 1706088902, 314042704, 2344532202,
  4240017532, 1658658271, 366619977, 2362670323, 4224994405, 1303535960,
  984961486, 2747007092, 3569037538, 1256170817, 1037604311, 2765210733,
  3554079995, 1131014506, 879679996, 2909243462, 3663771856, 1141124467,
  855842277, 2852801631, 3708648649, 1342533948, 654459306, 3188396048,
  3373015174, 1466479909, 544179635, 3110523913, 3462522015, 1591671054,
  702138776, 2966460450, 3352799412, 1504918807, 783551873, 3082640443,
  3233442989, 3988292384, 2596254646, 62317068, 1957810842, 3939845945,
  2647816111, 81470997, 1943803523, 3814918930, 2489596804, 225274430,
  2053790376, 3826175755, 2466906013, 167816743, 2097651377, 4027552580,
  2265490386, 503444072, 1762050814, 4150417245, 2154129355, 426522225,
  1852507879, 4275313526, 2312317920, 282753626, 1742555852, 4189708143,
  2394877945, 397917763, 1622183637, 3604390888, 2714866558, 953729732,
  1340076626, 3518719985, 2797360999, 1068828381, 1219638859, 3624741850,
  2936675148, 906185462, 1090812512, 3747672003, 2825379669, 829329135,
  1181335161, 3412177804, 3160834842, 628085408, 1382605366, 3423369109,
  3138078467, 570562233, 1426400815, 3317316542, 2998733608, 733239954,
  1555261956, 3268935591, 3050360625, 752459403, 1541320221, 2607071920,
  3965973030, 1969922972, 40735498, 2617837225, 3943577151, 1913087877,
  83908371, 2512341634, 3803740692, 2075208622, 213261112, 2463272603,
  3855990285, 2094854071, 198958881, 2262029012, 4057260610, 1759359992,
  534414190, 2176718541, 4139329115, 1873836001, 414664567, 2282248934,
  4279200368, 1711684554, 285281116, 2405801727, 4167216745, 1634467795,
  376229701, 2685067896, 3608007406, 1308918612, 956543938, 2808555105,
  3495958263, 1231636301, 1047427035, 2932959818, 3654703836, 1088359270,
  936918000, 2847714899, 3736837829, 1202900863, 817233897, 3183342108,
  3401237130, 1404277552, 615818150, 3134207493, 3453421203, 1423857449,
  601450431, 3009837614, 3294710456, 1567103746, 711928724, 3020668471,
  3272380065, 1510334235, 755167117,
];

function rightShiftUnsigned(num: number, bit: number): number {
  const val = (num >>> 0) >> bit;
  const MAX32INT = 4294967295;
  return ((val + (MAX32INT + 1)) % (2 * (MAX32INT + 1))) - MAX32INT - 1;
}

function mrc(e: string): number {
  let o = -1;
  for (let n = 0; n < Math.min(57, e.length); n++) {
    o = CRC32_TABLE[(o & 255) ^ e.charCodeAt(n)] ^ rightShiftUnsigned(o, 8);
  }
  return (o ^ -1 ^ 3988292384) >>> 0;
}

function tripletToBase64(e: number): string {
  return BASE64_CHARS[(e >> 18) & 63] + BASE64_CHARS[(e >> 12) & 63] + BASE64_CHARS[(e >> 6) & 63] + BASE64_CHARS[e & 63];
}

function encodeChunk(data: number[], start: number, end: number): string {
  const result: string[] = [];
  for (let i = start; i < end; i += 3) {
    const c = ((data[i] << 16) & 0xff0000) + ((data[i + 1] << 8) & 0xff00) + (data[i + 2] & 0xff);
    result.push(tripletToBase64(c));
  }
  return result.join('');
}

function encodeUtf8(s: string): number[] {
  const encoded = encodeURIComponent(s).replace(/[!'()*~.]/g, c => '%' + c.charCodeAt(0).toString(16).padStart(2, '0'));
  const result: number[] = [];
  let i = 0;
  while (i < encoded.length) {
    if (encoded[i] === '%') {
      result.push(parseInt(encoded.substring(i + 1, i + 3), 16));
      i += 3;
    } else {
      result.push(encoded.charCodeAt(i));
      i++;
    }
  }
  return result;
}

function b64Encode(data: number[]): string {
  const len = data.length;
  const remainder = len % 3;
  const chunks: string[] = [];
  const mainLen = len - remainder;
  for (let i = 0; i < mainLen; i += 16383) {
    chunks.push(encodeChunk(data, i, Math.min(i + 16383, mainLen)));
  }
  if (remainder === 1) {
    const a = data[len - 1];
    chunks.push(BASE64_CHARS[a >> 2] + BASE64_CHARS[(a << 4) & 63] + '==');
  } else if (remainder === 2) {
    const a = (data[len - 2] << 8) + data[len - 1];
    chunks.push(BASE64_CHARS[a >> 10] + BASE64_CHARS[(a >> 4) & 63] + BASE64_CHARS[(a << 2) & 63] + '=');
  }
  return chunks.join('');
}

function getTraceId(): string {
  const chars = 'abcdef0123456789';
  let result = '';
  for (let i = 0; i < 16; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

function getSearchId(): string {
  const e = BigInt(Date.now()) << 64n;
  const t = BigInt(Math.floor(Math.random() * 2147483646));
  const combined = e + t;
  return base36Encode(combined);
}

function base36Encode(num: bigint): string {
  const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  if (num === 0n) return '0';
  let result = '';
  let n = num;
  while (n > 0n) {
    result = alphabet[Number(n % 36n)] + result;
    n = n / 36n;
  }
  return result;
}

function buildSignString(uri: string, data: Record<string, unknown> | null, method: string): string {
  if (method.toUpperCase() === 'POST') {
    let c = uri;
    if (data !== null && data !== undefined) {
      c += JSON.stringify(data);
    }
    return c;
  } else {
    if (!data || Object.keys(data).length === 0) return uri;
    const params: string[] = [];
    for (const [key, value] of Object.entries(data)) {
      let valStr = '';
      if (Array.isArray(value)) valStr = value.join(',');
      else if (value !== null && value !== undefined) valStr = String(value);
      params.push(`${key}=${encodeURIComponent(valStr)}`);
    }
    return `${uri}?${params.join('&')}`;
  }
}

function md5Hex(s: string): string {
  return crypto.createHash('md5').update(s, 'utf-8').digest('hex');
}

function buildXsPayload(x3Value: string, dataType: string): string {
  const s = { x0: '4.2.1', x1: 'xhs-pc-web', x2: 'Mac OS', x3: x3Value, x4: dataType };
  return 'XYS_' + b64Encode(encodeUtf8(JSON.stringify(s)));
}

function buildXsCommon(a1: string, b1: string, xS: string, xT: string): string {
  const payload = {
    s0: 3, s1: '', x0: '1', x1: '4.2.2', x2: 'Mac OS', x3: 'xhs-pc-web',
    x4: '4.74.0', x5: a1, x6: xT, x7: xS, x8: b1,
    x9: String(mrc(xT + xS + b1)), x10: 154, x11: 'normal',
  };
  return b64Encode(encodeUtf8(JSON.stringify(payload)));
}

async function callMnsv2(page: Page, signStr: string, md5Str: string): Promise<string> {
  const escaped = signStr.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n');
  const escapedMd5 = md5Str.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  try {
    const hasMnsv2 = await page.evaluate(() => typeof (window as any).mnsv2 === 'function');
    if (!hasMnsv2) {
      console.warn('[Sign] window.mnsv2 not found, skipping mnsv2 signing');
      return '';
    }
    const result = await page.evaluate(
      `window.mnsv2('${escaped}', '${escapedMd5}')`
    );
    return result ? String(result) : '';
  } catch (e) {
    console.warn(`[Sign] mnsv2 error: ${e}`);
    return '';
  }
}

async function getB1FromLocalStorage(page: Page): Promise<string> {
  try {
    const ls = await page.evaluate(() => {
      const m: Record<string, string> = {};
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k) m[k] = window.localStorage.getItem(k) || '';
      }
      return m;
    });
    return ls?.b1 || '';
  } catch { return ''; }
}

export async function signWithPlaywright(
  page: Page,
  uri: string,
  data: Record<string, unknown> | null,
  a1: string,
  method: string,
): Promise<Record<string, string>> {
  const b1 = await getB1FromLocalStorage(page);
  const signStr = buildSignString(uri, data, method);
  const md5Str = md5Hex(signStr);
  const x3Value = await callMnsv2(page, signStr, md5Str);
  const dataType = (data && typeof data === 'object') ? 'object' : 'string';
  const xS = buildXsPayload(x3Value, dataType);
  const xT = String(Date.now());
  return {
    'X-S': xS,
    'X-T': xT,
    'x-S-Common': buildXsCommon(a1, b1, xS, xT),
    'X-B3-Traceid': getTraceId(),
  };
}

export function parseNoteUrl(url: string): { noteId: string; xsecToken: string; xsecSource: string } {
  if (/^[0-9a-f]{24}$/.test(url)) {
    return { noteId: url, xsecToken: '', xsecSource: '' };
  }
  const parts = url.split('/').pop()?.split('?') || [];
  const noteId = parts[0] || '';
  let xsecToken = '';
  let xsecSource = '';
  try {
    const params = new URL(url).searchParams;
    xsecToken = params.get('xsec_token') || '';
    xsecSource = params.get('xsec_source') || '';
  } catch {}
  return { noteId, xsecToken, xsecSource };
}

export function parseCreatorUrl(url: string): { userId: string; xsecToken: string; xsecSource: string } {
  if (url.length === 24 && /^[0-9a-f]+$/.test(url)) {
    return { userId: url, xsecToken: '', xsecSource: '' };
  }
  const m = url.match(/\/user\/profile\/([^/?]+)/);
  if (m) {
    const params = new URL(url).searchParams;
    return { userId: m[1], xsecToken: params.get('xsec_token') || '', xsecSource: params.get('xsec_source') || '' };
  }
  throw new Error(`Cannot parse creator info from: ${url}`);
}

export { getSearchId, getTraceId };
