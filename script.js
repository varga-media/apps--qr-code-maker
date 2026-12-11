// DOM Elements
const qrText = document.getElementById('qrText');
const plainText = document.getElementById('plainText');
const downloadBtn = document.getElementById('downloadBtn');
const shareBtn = document.getElementById('shareBtn');
const qrcodeDiv = document.getElementById('qrcode');
const resetBtn = document.getElementById('resetBtn');
const undoToast = document.getElementById('undoToast');
const undoResetBtn = document.getElementById('undoResetBtn');
const historyToggle = document.getElementById('historyToggle');
const historyDrawer = document.getElementById('historyDrawer');
const historyList = document.getElementById('historyList');
const clearHistoryBtn = document.getElementById('clearHistoryBtn');
const moreTypesBtn = document.getElementById('moreTypesBtn');
const moreTypesMenu = document.getElementById('moreTypesMenu');
const moreTypesLabel = document.getElementById('moreTypesLabel');
const typeSuggestion = document.getElementById('typeSuggestion');
const typeSuggestionText = document.getElementById('typeSuggestionText');
const typeSuggestionBtn = document.getElementById('typeSuggestionBtn');
const stylePresetsDiv = document.getElementById('stylePresets');
const colorSwatchesDiv = document.getElementById('colorSwatches');
const gradientField = document.getElementById('gradientField');
const bgField = document.getElementById('bgField');
const wifiSsid = document.getElementById('wifiSsid');
const wifiPassword = document.getElementById('wifiPassword');
const wifiSecurity = document.getElementById('wifiSecurity');
const wifiHidden = document.getElementById('wifiHidden');
const emailTo = document.getElementById('emailTo');
const emailSubject = document.getElementById('emailSubject');
const emailBody = document.getElementById('emailBody');
const phoneNumber = document.getElementById('phoneNumber');
const smsPhone = document.getElementById('smsPhone');
const smsMessage = document.getElementById('smsMessage');
const vcardFirst = document.getElementById('vcardFirst');
const vcardLast = document.getElementById('vcardLast');
const vcardOrg = document.getElementById('vcardOrg');
const vcardPhone = document.getElementById('vcardPhone');
const vcardEmail = document.getElementById('vcardEmail');
const vcardUrl = document.getElementById('vcardUrl');
const paypalHandle = document.getElementById('paypalHandle');
const paypalAmount = document.getElementById('paypalAmount');
const customPayload = document.getElementById('customPayload');
const eccLevel = document.getElementById('eccLevel');
const eccNote = document.getElementById('eccNote');
const pixelSize = document.getElementById('pixelSize');
const quietZone = document.getElementById('quietZone');
const moduleScale = document.getElementById('moduleScale');
const moduleScaleVal = document.getElementById('moduleScaleVal');
const errorMessage = document.getElementById('errorMessage');
const charCount = document.getElementById('charCount');
const statusCard = document.getElementById('statusCard');
const statusText = document.getElementById('statusText');
const statusSubtext = document.getElementById('statusSubtext');
const formatHint = document.getElementById('formatHint');

// Design Controls
const fgColor = document.getElementById('fgColor');
const bgColor = document.getElementById('bgColor');
const gradientColor = document.getElementById('gradientColor');
const gradientType = document.getElementById('gradientType');
const qrStyle = document.getElementById('qrStyle');
const finderStyle = document.getElementById('finderStyle');
const logoEnabled = document.getElementById('logoEnabled');
const logoOptions = document.getElementById('logoOptions');
const logoInput = document.getElementById('logoInput');
const logoSize = document.getElementById('logoSize');
const logoSizeVal = document.getElementById('logoSizeVal');
const logoName = document.getElementById('logoName');
const useBadge = document.getElementById('useBadge');
const badgeText = document.getElementById('badgeText');
const brandingSummary = document.getElementById('brandingSummary');

// Constants
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MiB
const MAX_IMAGE_DIMENSION = 4096; // px
const MAX_IMAGE_PIXELS = 8_000_000;
const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];
const HISTORY_KEY = 'qr-maker-export-history';
const SETTINGS_KEY = 'qr-maker-settings-v2';
const GHOST_PAYLOAD = 'https://example.com';

const STYLE_PRESETS = {
    klassik: { label: 'Klassik', qrStyle: 'square', finderStyle: 'square', colorMode: 'solid', fg: '#111827', bg: '#ffffff', gradient: '#111827' },
    soft: { label: 'Soft', qrStyle: 'rounded', finderStyle: 'rounded', colorMode: 'solid', fg: '#1f2937', bg: '#ffffff', gradient: '#1f2937' },
    dots: { label: 'Dots', qrStyle: 'dots', finderStyle: 'circle', colorMode: 'solid', fg: '#111827', bg: '#ffffff', gradient: '#111827' },
    orchid: { label: 'Orchid', qrStyle: 'rounded', finderStyle: 'rounded', colorMode: 'gradient', fg: '#6c5ce7', bg: '#ffffff', gradient: '#9a8cff' },
    mono: { label: 'Mono', qrStyle: 'classy', finderStyle: 'rounded', colorMode: 'solid', fg: '#6c5ce7', bg: '#ffffff', gradient: '#6c5ce7' }
};

const COLOR_SWATCHES = {
    black: { fg: '#111827', bg: '#ffffff', gradient: '#111827', mode: 'solid' },
    orchid: { fg: '#6c5ce7', bg: '#ffffff', gradient: '#9a8cff', mode: 'gradient' },
    ocean: { fg: '#102235', bg: '#f7fbff', gradient: '#00a7c8', mode: 'gradient' },
    forest: { fg: '#18352a', bg: '#fbfff8', gradient: '#75a843', mode: 'gradient' },
    sunset: { fg: '#7c2d12', bg: '#fff7ed', gradient: '#f97316', mode: 'gradient' },
    slate: { fg: '#0f172a', bg: '#e2e8f0', gradient: '#0f172a', mode: 'solid' }
};

const FORMAT_HINTS = {
    png: 'PNG ist ideal fuer digitale Anwendungen.',
    svg: 'SVG ist ideal fuer skalierbare Web- und Drucklayouts.',
    pdf: 'PDF ist ideal fuer Weitergabe und Dokumente.',
    eps: 'EPS ist ideal fuer Vektor-Workflows.'
};

const TYPE_LABELS = {
    link: 'Link',
    wifi: 'WLAN',
    text: 'Text',
    email: 'E-Mail',
    phone: 'Telefon',
    sms: 'SMS',
    vcard: 'vCard',
    paypal: 'PayPal',
    more: 'Custom'
};

const MENU_TYPE_LABELS = {
    email: 'E-Mail',
    phone: 'Telefon',
    sms: 'SMS',
    vcard: 'vCard',
    paypal: 'PayPal',
    more: 'Eigener Inhalt'
};

const PRIMARY_TYPES = ['link', 'wifi', 'text'];

const ECC_CAPACITY = { L: 7, M: 15, Q: 25, H: 30 };

let currentTab = 'link';
let currentPreset = 'orchid';
let colorMode = 'gradient';
let uploadedLogo = null;
let logoLoad = null;
let selectedFormat = 'png';
let exportPreview = null;
let sharePending = false;
let renderTimer = null;
let undoSnapshot = null;
let undoTimer = null;
let suppressPersist = false;

// --- Error and Status Display ---

function showError(message) {
    if (!errorMessage) return;
    errorMessage.textContent = message;
    errorMessage.hidden = false;
    if (typeof errorMessage.scrollIntoView === 'function') {
        errorMessage.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
}

function clearError() {
    if (!errorMessage) return;
    errorMessage.textContent = '';
    errorMessage.hidden = true;
}

function setStatus(state, title, detail) {
    if (statusCard && statusCard.dataset) statusCard.dataset.state = state;
    if (statusText) statusText.textContent = title;
    if (statusSubtext) statusSubtext.textContent = detail;
}

// --- Input Sanitization ---

function wellFormedText(value) {
    if (typeof value !== 'string') return '';
    // Unicode mode matches lone surrogates while preserving complete code points.
    return value.replace(/[\uD800-\uDFFF]/gu, '\uFFFD');
}

function encodeUriField(value) {
    return encodeURIComponent(wellFormedText(value));
}

const HEX_COLOR_RE = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
const WIFI_SECURITY_MODES = new Set(['WPA', 'WEP', 'nopass']);
const WPA_PASSPHRASE_MIN_BYTES = 8;
const WPA_PASSPHRASE_BYTE_LIMIT = 63;
const CONTROL_CHAR_RE = /[\x00-\x1f\x7f-\x9f\u2028\u2029]/;
const EMAIL_ADDRESS_RE = /^[^\s@,;?#<>.]+(?:\.[^\s@,;?#<>.]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;

function isValidIpv6Literal(host) {
    if (typeof host !== 'string' || !host || host.includes(':::')) return false;
    let normalizedHost = host;
    if (host.includes('.')) {
        const lastColon = host.lastIndexOf(':');
        if (lastColon < 0) return false;
        const octets = host.slice(lastColon + 1).split('.');
        if (octets.length !== 4 || !octets.every(octet => /^(?:0|[1-9]\d{0,2})$/.test(octet) && Number(octet) <= 255)) {
            return false;
        }
        const value = octets.reduce((result, octet) => (result << 8) | Number(octet), 0);
        normalizedHost = `${host.slice(0, lastColon + 1)}${(value >>> 16).toString(16)}:${(value & 0xffff).toString(16)}`;
    }
    const doubleColon = normalizedHost.split('::');
    if (doubleColon.length > 2) return false;
    const parts = doubleColon.flatMap(section => (section ? section.split(':') : []));
    const hasCompression = doubleColon.length === 2;
    if (hasCompression ? parts.length >= 8 : parts.length !== 8) return false;
    return parts.every(group => /^[0-9a-f]{1,4}$/i.test(group));
}

function isValidHttpUrl(value) {
    if (typeof value !== 'string' || value.length > 2048 || CONTROL_CHAR_RE.test(value)) {
        return false;
    }
    if (/%(?![0-9a-f]{2})/i.test(value)) return false;
    const match = /^https?:\/\/(\[[^\]]+\]|[^\s\\/?#@:[\]]+)(?::(\d+))?(?:[/?#][^\s\\]*)?$/i.exec(value);
    if (!match) return false;
    let host = match[1];
    if (host.startsWith('[')) {
        if (!host.endsWith(']') || !isValidIpv6Literal(host.slice(1, -1))) return false;
    } else {
        if (/[^\x00-\x7f]/.test(host)) {
            try {
                host = new URL(`http://${host}`).hostname;
            } catch {
                return false;
            }
        }
        const dnsName = host.endsWith('.') ? host.slice(0, -1) : host;
        if (dnsName.length > 253 || dnsName.startsWith('.') || dnsName.includes('..')) return false;
        const labels = dnsName.split('.');
        if (!labels.every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label))) {
            return false;
        }
        if (labels.every(label => /^\d+$/.test(label))
            && (labels.length !== 4 || !labels.every(octet => /^(?:0|[1-9]\d{0,2})$/.test(octet) && Number(octet) <= 255))) {
            return false;
        }
        const finalLabel = labels[labels.length - 1];
        if (/^(?:0x[0-9a-f]*|[0-9]+)$/i.test(finalLabel)
            && !(labels.length === 4 && labels.every(label => /^(?:0|[1-9]\d{0,2})$/.test(label)))) {
            try {
                // Browsers normalize legacy hexadecimal/octal/shorthand IPv4 hosts.
                if (new URL(`http://${host}`).hostname.toLowerCase() !== host.toLowerCase()) return false;
            } catch {
                return false;
            }
        }
    }
    if (match[2] !== undefined) {
        if (!/^\d+$/.test(match[2])) return false;
        const port = Number(match[2]);
        if (!Number.isInteger(port) || port < 1 || port > 65535) return false;
    }
    return true;
}

function hasValidLogoDimensions(logo) {
    return Boolean(logo)
        && Number.isFinite(logo.naturalWidth) && logo.naturalWidth > 0
        && Number.isFinite(logo.naturalHeight) && logo.naturalHeight > 0;
}

function normalizeHexColor(value, fallback = '#000000') {
    if (typeof value !== 'string') return fallback;
    const trimmed = value.trim();
    if (!HEX_COLOR_RE.test(trimmed)) return fallback;
    const raw = trimmed.slice(1).toLowerCase();
    return `#${raw.length === 3 ? raw.split('').map(c => c + c).join('') : raw}`;
}

function readNumber(value) {
    if (typeof value === 'string' && value.trim()) return Number(value);
    return typeof value === 'number' ? value : NaN;
}

function clampFiniteNumber(value, min, max, fallback) {
    const num = readNumber(value);
    if (!Number.isFinite(num)) return fallback;
    return Math.min(max, Math.max(min, num));
}

function escapeWifiField(value) {
    if (typeof value !== 'string') return '';
    return value.replace(/[\\;,:"]/g, '\\$&');
}

function escapeVCardField(value) {
    if (typeof value !== 'string') return '';
    return wellFormedText(value)
        .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]/g, '')
        .trim()
        .replace(/\\/g, '\\\\')
        .replace(/\r\n|[\r\n\u2028\u2029]/g, '\\n')
        .replace(/;/g, '\\;')
        .replace(/,/g, '\\,');
}

function normalizePaypalHandle(value) {
    if (typeof value !== 'string') return '';
    const handle = value.trim()
        .replace(/^@/, '')
        .replace(/^(?:https?:\/\/)?(?:www\.)?paypal\.me\//i, '')
        .split(/[/?#]/, 1)[0];
    return handle.length <= 64 && !handle.includes('..') && /^[a-z0-9][a-z0-9._-]*$/i.test(handle)
        ? handle
        : '';
}

function escapeXml(value) {
    if (typeof value !== 'string') return '';
    return value
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uD800-\uDFFF\uFFFE\uFFFF]/gu, '\uFFFD')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}

// --- File Upload Validation ---

function formatByteCount(bytes) {
    return new Intl.NumberFormat('de-AT', { maximumFractionDigits: 0 }).format(bytes);
}

function validateImageFile(file) {
    if (!file) {
        return { valid: false, error: 'Keine Datei ausgewaehlt.' };
    }
    if (typeof file.size !== 'number' || !Number.isFinite(file.size) || file.size <= 0) {
        return { valid: false, error: 'Ungueltige oder leere Datei.' };
    }
    if (file.size > MAX_FILE_SIZE) {
        return { valid: false, error: `Datei zu gross (${formatByteCount(file.size)} Bytes). Maximum: 5 MiB.` };
    }
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        return { valid: false, error: `Ungueltiger Dateityp: ${file.type}. Erlaubt: PNG, JPG, GIF, WebP.` };
    }
    return { valid: true, error: null };
}

function validateImageDimensions(width, height) {
    if (!Number.isInteger(width) || !Number.isInteger(height)
        || width < 1 || height < 1 || width > MAX_IMAGE_DIMENSION || height > MAX_IMAGE_DIMENSION
        || width * height > MAX_IMAGE_PIXELS) {
        throw new Error('Logo zu gross oder ungueltig: maximal 4096 Pixel je Kante und 8 Millionen Pixel insgesamt.');
    }
}

function logoDimensions(buffer, mime) {
    const MAX_LOGO_FRAMES = 256;
    const HEADER_ERR = 'Dateityp und Bildkopf sind ungueltig oder passen nicht zusammen.';
    let bytes;
    let view;
    if (ArrayBuffer.isView(buffer)) {
        bytes = new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
        view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
    } else if (buffer && Object.prototype.toString.call(buffer) === '[object ArrayBuffer]') {
        bytes = new Uint8Array(buffer);
        view = new DataView(buffer);
    } else {
        throw new Error(HEADER_ERR);
    }
    const text = (offset, length) => String.fromCharCode(...bytes.subarray(offset, offset + length));
    if (mime === 'image/png' && bytes.length >= 33 &&
        view.getUint32(0) === 0x89504e47 && view.getUint32(4) === 0x0d0a1a0a &&
        view.getUint32(8) === 13 && text(12, 4) === 'IHDR') {
        const width = view.getUint32(16), height = view.getUint32(20);
        validateImageDimensions(width, height);
        let pos = 33, fctlFrames = 0;
        while (pos < bytes.length) {
            if (pos + 12 > bytes.length) throw new Error(HEADER_ERR);
            const chunkLen = view.getUint32(pos);
            const chunkType = text(pos + 4, 4);
            const payloadStart = pos + 8;
            if (payloadStart + chunkLen + 4 > bytes.length) throw new Error(HEADER_ERR);
            if (chunkType === 'acTL') {
                if (chunkLen !== 8) throw new Error(HEADER_ERR);
                const numFrames = view.getUint32(payloadStart);
                if (numFrames < 1) throw new Error(HEADER_ERR);
                if (numFrames > MAX_LOGO_FRAMES) {
                    throw new Error(`Logo enthaelt zu viele Animationsframes (maximal ${MAX_LOGO_FRAMES}).`);
                }
            } else if (chunkType === 'fcTL') {
                if (chunkLen !== 26) throw new Error(HEADER_ERR);
                fctlFrames++;
                if (fctlFrames > MAX_LOGO_FRAMES) {
                    throw new Error(`Logo enthaelt zu viele Animationsframes (maximal ${MAX_LOGO_FRAMES}).`);
                }
                const fw = view.getUint32(payloadStart + 4), fh = view.getUint32(payloadStart + 8);
                const fx = view.getUint32(payloadStart + 12), fy = view.getUint32(payloadStart + 16);
                validateImageDimensions(fw, fh);
                if (fx + fw > width || fy + fh > height) throw new Error(HEADER_ERR);
            }
            pos = payloadStart + chunkLen + 4;
        }
        return [width, height];
    }
    if (mime === 'image/gif' && bytes.length >= 13 && ['GIF87a', 'GIF89a'].includes(text(0, 6))) {
        const width = view.getUint16(6, true), height = view.getUint16(8, true);
        validateImageDimensions(width, height);
        // GIF frames have their own dimensions. Check them before the browser decodes pixels.
        const tableBytes = packed => packed & 128 ? 3 * (2 << (packed & 7)) : 0;
        let offset = 13 + tableBytes(bytes[10]), frames = 0;
        while (offset < bytes.length) {
            const block = bytes[offset++];
            if (block === 0x3b && frames) return [width, height];
            if (block === 0x2c && offset + 10 <= bytes.length) {
                const w = view.getUint16(offset + 4, true), h = view.getUint16(offset + 6, true);
                if (w + view.getUint16(offset, true) > width || h + view.getUint16(offset + 2, true) > height) break;
                validateImageDimensions(w, h);
                offset += 10 + tableBytes(bytes[offset + 8]);
                frames++;
                if (frames > MAX_LOGO_FRAMES) {
                    throw new Error(`Logo enthaelt zu viele Animationsframes (maximal ${MAX_LOGO_FRAMES}).`);
                }
            } else if (block === 0x21) {
                offset++;
            } else {
                break;
            }
            while (offset < bytes.length && bytes[offset]) offset += 1 + bytes[offset];
            offset++;
        }
    }
    if (mime === 'image/jpeg' && bytes.length >= 4 && bytes[0] === 255 && bytes[1] === 216) {
        let offset = 2, dims = null;
        while (offset + 1 < bytes.length && bytes[offset++] === 255) {
            while (offset < bytes.length && bytes[offset] === 255) offset++;
            if (offset >= bytes.length) break;
            const marker = bytes[offset++];
            if (marker === 0xda || marker === 0xd9) {
                if (dims) return dims;
                break;
            }
            if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
            if (offset + 2 > bytes.length) break;
            const size = view.getUint16(offset);
            if (size < 2 || offset + size > bytes.length) break;
            if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf, 0xde].includes(marker) && size >= 8) {
                if (dims) throw new Error(HEADER_ERR);
                const width = view.getUint16(offset + 5), height = view.getUint16(offset + 3);
                validateImageDimensions(width, height);
                dims = [width, height];
            }
            offset += size;
        }
    }
    if (mime === 'image/webp' && bytes.length >= 25 && text(0, 4) === 'RIFF' &&
        text(8, 4) === 'WEBP' && view.getUint32(4, true) + 8 === bytes.length) {
        const kind = text(12, 4), size = view.getUint32(16, true);
        const u24 = offset => bytes[offset] + bytes[offset + 1] * 256 + bytes[offset + 2] * 65536;
        if (size + 20 <= bytes.length) {
            if (kind === 'VP8X' && size === 10) {
                const width = u24(24) + 1, height = u24(27) + 1;
                validateImageDimensions(width, height);
                let pos = 30, anmfFrames = 0;
                while (pos < bytes.length) {
                    if (pos + 8 > bytes.length) throw new Error(HEADER_ERR);
                    const chunkId = text(pos, 4);
                    const chunkSize = view.getUint32(pos + 4, true);
                    const payloadStart = pos + 8;
                    const nextPos = payloadStart + chunkSize + (chunkSize & 1);
                    if (nextPos > bytes.length) throw new Error(HEADER_ERR);
                    if (chunkId === 'ANMF') {
                        if (chunkSize < 16) throw new Error(HEADER_ERR);
                        anmfFrames++;
                        if (anmfFrames > MAX_LOGO_FRAMES) {
                            throw new Error(`Logo enthaelt zu viele Animationsframes (maximal ${MAX_LOGO_FRAMES}).`);
                        }
                        const fx = u24(payloadStart) * 2, fy = u24(payloadStart + 3) * 2;
                        const fw = u24(payloadStart + 6) + 1, fh = u24(payloadStart + 9) + 1;
                        validateImageDimensions(fw, fh);
                        if (fx + fw > width || fy + fh > height) throw new Error(HEADER_ERR);
                    } else if (chunkId === 'VP8 ') {
                        if (chunkSize < 10 || (bytes[payloadStart] & 1) !== 0 || text(payloadStart + 3, 3) !== '\x9d\x01*') {
                            throw new Error(HEADER_ERR);
                        }
                        const fw = view.getUint16(payloadStart + 6, true) & 16383;
                        const fh = view.getUint16(payloadStart + 8, true) & 16383;
                        validateImageDimensions(fw, fh);
                        if (fw > width || fh > height) throw new Error(HEADER_ERR);
                    } else if (chunkId === 'VP8L') {
                        if (chunkSize < 5 || bytes[payloadStart] !== 47) throw new Error(HEADER_ERR);
                        const packed = view.getUint32(payloadStart + 1, true);
                        const fw = (packed & 16383) + 1, fh = ((packed >>> 14) & 16383) + 1;
                        validateImageDimensions(fw, fh);
                        if (fw > width || fh > height) throw new Error(HEADER_ERR);
                    }
                    pos = nextPos;
                }
                return [width, height];
            }
            if (kind === 'VP8 ' && size >= 10 && (bytes[20] & 1) === 0 && text(23, 3) === '\x9d\x01*') {
                const width = view.getUint16(26, true) & 16383, height = view.getUint16(28, true) & 16383;
                validateImageDimensions(width, height);
                return [width, height];
            }
            if (kind === 'VP8L' && size >= 5 && bytes[20] === 47) {
                const packed = view.getUint32(21, true);
                const width = (packed & 16383) + 1, height = ((packed >>> 14) & 16383) + 1;
                validateImageDimensions(width, height);
                return [width, height];
            }
        }
    }
    throw new Error(HEADER_ERR);
}

function stopLogoLoad() {
    logoLoad?.abort();
    logoLoad = null;
}

function readLogoFile(file, method, signal) {
    signal?.throwIfAborted?.();
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        if (typeof method !== 'string' || typeof reader[method] !== 'function') {
            reject(new Error('Fehler beim Lesen der Datei.'));
            return;
        }
        const abort = () => reader.abort();
        signal?.addEventListener?.('abort', abort, { once: true });
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('Fehler beim Lesen der Datei.'));
        reader.onabort = () => reject(signal?.reason);
        reader.onloadend = () => signal?.removeEventListener?.('abort', abort);
        try {
            reader[method](file);
        } catch {
            signal?.removeEventListener?.('abort', abort);
            reject(new Error('Fehler beim Lesen der Datei.'));
        }
    });
}

function canonicalizeLogoSource(image) {
    if (!image || typeof image !== 'object') {
        throw new Error('Logo zu gross oder ungueltig: maximal 4096 Pixel je Kante und 8 Millionen Pixel insgesamt.');
    }
    validateImageDimensions(image.naturalWidth, image.naturalHeight);
    if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
        return image.src;
    }
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
        throw new Error('Canvas-Kontext fuer Logo-Verarbeitung nicht verfuegbar.');
    }
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/png');
    if (typeof dataUrl !== 'string' || !/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(dataUrl)) {
        throw new Error('Logo konnte nicht sicher als Rasterbild konvertiert werden.');
    }
    return dataUrl;
}

async function changeLogo(file) {
    stopLogoLoad();
    const load = file ? new AbortController() : null;
    logoLoad = load;
    uploadedLogo = null;
    logoName.textContent = 'Kein Logo ausgewaehlt';
    updateLogoState();
    scheduleRender();
    if (!load) return;
    const { signal } = load;
    try {
        const validation = validateImageFile(file);
        if (!validation.valid) throw new Error(validation.error);
        const buffer = await readLogoFile(file, 'readAsArrayBuffer', signal);
        if (!buffer || typeof buffer.byteLength !== 'number' || buffer.byteLength <= 0) {
            throw new Error('Ungueltige oder leere Datei.');
        }
        if (buffer.byteLength > MAX_FILE_SIZE) {
            throw new Error(`Datei zu gross (${formatByteCount(buffer.byteLength)} Bytes). Maximum: 5 MiB.`);
        }
        const [headerWidth, headerHeight] = logoDimensions(buffer, file.type);
        validateImageDimensions(headerWidth, headerHeight);
        const source = await readLogoFile(file, 'readAsDataURL', signal);
        signal.throwIfAborted();
        if (typeof source !== 'string' || !source) {
            throw new Error('Ungueltige oder leere Datei.');
        }
        if (source.length > Math.ceil(MAX_FILE_SIZE * 4 / 3) + 64) {
            throw new Error('Datei zu gross. Maximum: 5 MiB.');
        }
        if (source.includes(':') && !/^data:image\/(?:png|jpeg|gif|webp);base64,/i.test(source)) {
            throw new Error('Ungueltiges Bildformat. Erlaubt sind PNG, JPG, GIF und WebP.');
        }
        const image = new Image();
        const abort = () => image.removeAttribute('src');
        signal.addEventListener('abort', abort, { once: true });
        try {
            image.src = source;
            await image.decode();
        } finally {
            signal.removeEventListener('abort', abort);
        }
        signal.throwIfAborted();
        validateImageDimensions(image.naturalWidth, image.naturalHeight);
        if (image.naturalWidth !== headerWidth || image.naturalHeight !== headerHeight) {
            throw new Error('Dateityp und Bildkopf sind ungueltig oder passen nicht zusammen.');
        }
        image.svgSrc = canonicalizeLogoSource(image);
        uploadedLogo = image;
        const safeLogoName = typeof file.name === 'string'
            ? file.name.replace(/[\x00-\x1f\x7f-\x9f\u2028\u2029]/g, '').trim().slice(0, 128)
            : '';
        logoName.textContent = safeLogoName || 'Logo';
        clearError();
    } catch (error) {
        if (signal.aborted) return;
        logoInput.value = '';
        showError(error instanceof Error && error.name === 'Error' ? error.message :
            'Fehler beim Laden des Bildes. Datei ist moeglicherweise beschaedigt.');
    } finally {
        if (logoLoad === load) {
            logoLoad = null;
            updateLogoState();
            scheduleRender({ preserveError: true });
        }
    }
}

// --- Content Type Selection (chips + more menu) ---

function closeMoreMenu() {
    if (moreTypesMenu) moreTypesMenu.hidden = true;
    if (moreTypesBtn) moreTypesBtn.setAttribute('aria-expanded', 'false');
}

function updateMoreChip() {
    const secondary = !PRIMARY_TYPES.includes(currentTab);
    moreTypesLabel.textContent = secondary ? MENU_TYPE_LABELS[currentTab] : 'Mehr';
    moreTypesBtn.classList.toggle('active', secondary);
}

function activateTab(tab) {
    if (!tab || !tab.dataset || !Object.prototype.hasOwnProperty.call(TYPE_LABELS, tab.dataset.tab)) {
        return;
    }
    const targetTab = tab.dataset.tab;
    const targetPanel = document.getElementById(`${targetTab}Tab`);
    if (!targetPanel) return;

    const tabs = document.querySelectorAll('.tab');
    const tabContents = document.querySelectorAll('.tab-content');

    tabs.forEach(t => {
        t.classList.remove('active');
        t.setAttribute('aria-selected', 'false');
        t.setAttribute('tabindex', '-1');
    });
    tabContents.forEach(c => c.classList.remove('active'));

    tab.classList.add('active');
    tab.setAttribute('aria-selected', 'true');
    tab.setAttribute('tabindex', '0');
    currentTab = targetTab;
    targetPanel.classList.add('active');
    badgeText.value = TYPE_LABELS[currentTab].slice(0, 6).toUpperCase();
    updateBrandingSummary();
    updateMoreChip();
    closeMoreMenu();
    clearError();
    scheduleRender();
}

function initTabs() {
    const tabs = document.querySelectorAll('.tab');
    const tabList = document.querySelector('[role="tablist"]');

    tabs.forEach(tab => {
        tab.addEventListener('click', () => activateTab(tab));
    });

    moreTypesBtn.addEventListener('click', () => {
        const open = moreTypesMenu.hidden;
        moreTypesMenu.hidden = !open;
        moreTypesBtn.setAttribute('aria-expanded', String(open));
    });

    document.addEventListener('click', (e) => {
        if (!moreTypesMenu.hidden && !(e.target && typeof e.target.closest === 'function' && e.target.closest('.more-wrap'))) {
            closeMoreMenu();
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeMoreMenu();
    });

    if (tabList) {
        tabList.addEventListener('keydown', (e) => {
            const tabsArray = Array.from(tabs);
            if (!tabsArray.length) return;
            const currentIndex = tabsArray.findIndex(t => t.getAttribute('aria-selected') === 'true');

            let newIndex = -1;
            if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
                e.preventDefault();
                newIndex = (currentIndex + 1) % tabsArray.length;
            } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
                e.preventDefault();
                newIndex = (currentIndex - 1 + tabsArray.length) % tabsArray.length;
            } else if (e.key === 'Home') {
                e.preventDefault();
                newIndex = 0;
            } else if (e.key === 'End') {
                e.preventDefault();
                newIndex = tabsArray.length - 1;
            }

            if (newIndex >= 0) {
                const target = tabsArray[newIndex];
                activateTab(target);
                if (PRIMARY_TYPES.includes(target.dataset.tab)) {
                    target.focus();
                } else {
                    moreTypesBtn.focus();
                }
            }
        });
    }
}

// --- QR Code Input Extraction ---
// Builders return { payload, hint } - hint describes missing input (live mode, no error banner).

function getPlainInput(payload, hint) {
    if (typeof payload !== 'string' || !payload) {
        return { payload: null, hint };
    }
    if (payload.includes('\u0000')) {
        return { payload: null, hint: 'Der Inhalt darf keine Null-Bytes enthalten.' };
    }
    return { payload: wellFormedText(payload) };
}

function getWifiInput() {
    const ssid = wellFormedText(typeof wifiSsid.value === 'string' ? wifiSsid.value : '');
    if (!ssid) return { payload: null, hint: 'Gib einen Netzwerknamen (SSID) ein.' };
    if (CONTROL_CHAR_RE.test(ssid)) {
        return { payload: null, hint: 'Der Netzwerkname (SSID) darf keine Zeilenumbrueche oder Steuerzeichen enthalten.' };
    }
    if (qrTextEncoder.encode(ssid).length > 32) {
        return { payload: null, hint: 'Der Netzwerkname (SSID) darf maximal 32 UTF-8-Bytes lang sein.' };
    }
    const escapedSsid = escapeWifiField(ssid);
    const security = WIFI_SECURITY_MODES.has(wifiSecurity.value) ? wifiSecurity.value : 'WPA';
    const rawPassword = wellFormedText(typeof wifiPassword.value === 'string' ? wifiPassword.value : '');
    if (security !== 'nopass') {
        if (!rawPassword) {
            return { payload: null, hint: 'Gib ein WLAN-Passwort ein oder waehle "Kein Passwort".' };
        }
        if (CONTROL_CHAR_RE.test(rawPassword)) {
            return { payload: null, hint: 'Das WLAN-Passwort darf keine Zeilenumbrueche oder Steuerzeichen enthalten.' };
        }
    }
    if (security === 'WPA' && qrTextEncoder.encode(rawPassword).length < WPA_PASSPHRASE_MIN_BYTES) {
        return { payload: null, hint: `Das WPA/WPA2-Passwort muss mindestens ${WPA_PASSPHRASE_MIN_BYTES} UTF-8-Bytes lang sein.` };
    }
    if (security === 'WPA' && !/^[0-9a-f]{64}$/i.test(rawPassword) &&
        (rawPassword.length > WPA_PASSPHRASE_BYTE_LIMIT ||
        qrTextEncoder.encode(rawPassword).length > WPA_PASSPHRASE_BYTE_LIMIT)) {
        return { payload: null, hint: `Das WPA/WPA2-Passwort darf maximal ${WPA_PASSPHRASE_BYTE_LIMIT} UTF-8-Bytes lang sein.` };
    }
    if (security === 'WEP' && qrTextEncoder.encode(rawPassword).length > 64) {
        return { payload: null, hint: 'Der WEP-Schluessel darf maximal 64 UTF-8-Bytes lang sein.' };
    }
    if (security === 'WEP' && !(/^[\x20-\x7e]{5}(?:[\x20-\x7e]{8})?$/.test(rawPassword)
        || /^(?:[0-9a-f]{10}|[0-9a-f]{26})$/i.test(rawPassword))) {
        return { payload: null, hint: 'Der WEP-Schluessel muss 5 oder 13 ASCII-Zeichen oder 10 bzw. 26 Hex-Zeichen enthalten.' };
    }
    const password = security === 'nopass' ? '' : `P:${escapeWifiField(rawPassword)};`;
    const hidden = wifiHidden.checked ? 'true' : 'false';
    return { payload: `WIFI:T:${security};S:${escapedSsid};${password}H:${hidden};;` };
}

function getEmailInput() {
    const to = typeof emailTo.value === 'string' ? emailTo.value.trim() : '';
    if (!to) return { payload: null, hint: 'Gib eine E-Mail-Adresse ein.' };
    if (to.length > 254 || encodeUriField(to.slice(0, to.lastIndexOf('@'))).replace(/%[0-9a-f]{2}/gi, 'x').length > 64 || CONTROL_CHAR_RE.test(to) || !EMAIL_ADDRESS_RE.test(to)) {
        return { payload: null, hint: 'Gib eine gueltige E-Mail-Adresse ohne Steuerzeichen ein.' };
    }
    const rawSubject = typeof emailSubject.value === 'string' ? emailSubject.value.trim() : '';
    if (CONTROL_CHAR_RE.test(rawSubject)) {
        return { payload: null, hint: 'Der E-Mail-Betreff darf keine Zeilenumbrueche oder Steuerzeichen enthalten.' };
    }
    const rawBody = typeof emailBody.value === 'string' ? emailBody.value : '';
    if (/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]/.test(rawBody)) {
        return { payload: null, hint: 'Der E-Mail-Text darf keine Steuerzeichen enthalten.' };
    }
    const subject = encodeUriField(rawSubject);
    const body = encodeUriField(rawBody.replace(/\r\n|[\r\n]/g, '\r\n'));
    const query = [
        subject ? `subject=${subject}` : '',
        body ? `body=${body}` : ''
    ].filter(Boolean).join('&');
    return { payload: `mailto:${encodeUriField(to)}${query ? `?${query}` : ''}` };
}

function isValidPhoneSyntax(phone) {
    if (typeof phone !== 'string' || phone.length === 0 || phone.length > 32
        || /[\x00-\x1f\x7f-\x9f\u2028\u2029]/.test(phone)
        || !/^\+?[0-9().\- ]+$/.test(phone) || !/[0-9]/.test(phone) || /\(\s*\)/.test(phone)) {
        return false;
    }
    let parentheses = 0;
    for (const character of phone) {
        if (character === '(' && parentheses++) return false;
        if (character === ')' && --parentheses < 0) return false;
    }
    return parentheses === 0;
}

function getPhoneInput() {
    const phone = typeof phoneNumber.value === 'string' ? phoneNumber.value.trim() : '';
    if (!phone) return { payload: null, hint: 'Gib eine Telefonnummer ein.' };
    if (!isValidPhoneSyntax(phone)) {
        return { payload: null, hint: 'Gib eine gueltige Telefonnummer ein (z. B. +43 660 1234567).' };
    }
    return { payload: `tel:${phone.replace(/\s+/g, '')}` };
}

function getSmsInput() {
    const phone = typeof smsPhone.value === 'string' ? smsPhone.value.trim() : '';
    if (!phone) return { payload: null, hint: 'Gib eine Telefonnummer fuer SMS ein.' };
    if (!isValidPhoneSyntax(phone)) {
        return { payload: null, hint: 'Gib eine gueltige Telefonnummer fuer SMS ein (z. B. +43 660 1234567).' };
    }
    const rawMessage = typeof smsMessage.value === 'string' ? smsMessage.value : '';
    if (/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]/.test(rawMessage)) {
        return { payload: null, hint: 'Die SMS-Nachricht darf keine Steuerzeichen enthalten.' };
    }
    const safeMessage = rawMessage.replace(/[\uD800-\uDFFF]/gu, '\uFFFD');
    return { payload: `SMSTO:${phone.replace(/\s+/g, '')}:${safeMessage}` };
}

function getVCardInput() {
    const first = escapeVCardField(vcardFirst.value);
    const last = escapeVCardField(vcardLast.value);
    const org = escapeVCardField(vcardOrg.value);
    const rawPhone = typeof vcardPhone.value === 'string' ? vcardPhone.value : '';
    if (rawPhone !== wellFormedText(rawPhone) || CONTROL_CHAR_RE.test(rawPhone)) {
        return { payload: null, hint: 'Gib eine gueltige Telefonnummer fuer die vCard ein.' };
    }
    const phone = escapeVCardField(rawPhone);
    const rawEmail = typeof vcardEmail.value === 'string' ? vcardEmail.value.trim() : '';
    if (phone && (phone.length > 32 || !/^(?:[^()]|\([^()]*\))*$/.test(phone) || /\(\s*\)/.test(phone) || !/^\+?[0-9().\- ]+$/.test(phone) || !/[0-9]/.test(phone))) {
        return { payload: null, hint: 'Gib eine gueltige Telefonnummer fuer die vCard ein.' };
    }
    if (rawEmail && (rawEmail.length > 254 || encodeUriField(rawEmail.slice(0, rawEmail.lastIndexOf('@'))).replace(/%[0-9a-f]{2}/gi, 'x').length > 64
        || CONTROL_CHAR_RE.test(rawEmail) || !EMAIL_ADDRESS_RE.test(rawEmail))) {
        return { payload: null, hint: 'Gib eine gueltige E-Mail-Adresse fuer die vCard ein.' };
    }
    const email = escapeVCardField(rawEmail);
    const url = typeof vcardUrl.value === 'string' ? vcardUrl.value.trim() : '';
    const fullName = [first, last].filter(Boolean).join(' ');
    if (!fullName && !org && !phone && !email) {
        return { payload: null, hint: 'Gib mindestens Name, Telefon oder E-Mail ein.' };
    }
    if (url && (CONTROL_CHAR_RE.test(url) || /[\\ ]/.test(url) || !isValidHttpUrl(url))) {
        return { payload: null, hint: 'Die vCard-URL muss eine gueltige http(s)-Adresse ohne Leerzeichen, Steuerzeichen oder Backslashes sein.' };
    }
    const payload = [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `N:${last};${first};;;`,
        `FN:${fullName || org || email || phone}`,
        org ? `ORG:${org}` : '',
        phone ? `TEL:${phone}` : '',
        email ? `EMAIL:${email}` : '',
        url ? `URL:${wellFormedText(url)}` : '',
        'END:VCARD'
    ].filter(Boolean).join('\r\n');
    return { payload: `${payload}\r\n` };
}

function getPaypalInput() {
    const handle = normalizePaypalHandle(paypalHandle.value);
    if (!handle) return { payload: null, hint: 'Gib einen gueltigen PayPal.me Namen ein.' };
    const amount = (typeof paypalAmount.value === 'string' ? paypalAmount.value : '').trim().replace(',', '.');
    if (amount) {
        const numeric = Number(amount);
        if (!/^\d+(?:\.\d{1,2})?$/.test(amount) || !Number.isFinite(numeric) || numeric <= 0 || numeric > 1_000_000) {
            return { payload: null, hint: 'Gib einen gueltigen Betrag ein, z. B. 25,00.' };
        }
    }
    return { payload: `https://paypal.me/${encodeUriField(handle)}${amount ? `/${encodeUriField(amount)}` : ''}` };
}

function getInputResult() {
    if (currentTab === 'link') return getPlainInput(typeof qrText.value === 'string' ? qrText.value.trim() : '', 'Gib eine URL oder einen Text ein.');
    if (currentTab === 'text') return getPlainInput(plainText.value, 'Gib einen Text ein.');
    if (currentTab === 'wifi') return getWifiInput();
    if (currentTab === 'email') return getEmailInput();
    if (currentTab === 'phone') return getPhoneInput();
    if (currentTab === 'sms') return getSmsInput();
    if (currentTab === 'vcard') return getVCardInput();
    if (currentTab === 'paypal') return getPaypalInput();
    if (currentTab === 'more') return getPlainInput(customPayload.value, 'Gib einen eigenen QR-Inhalt ein.');
    return { payload: null, hint: '' };
}

// --- QR Code Rendering ---

// Version 40 capacity for a single byte-mode segment, including the mode and length overhead.
const QR_BYTE_LIMITS = new Map([['L', 2953], ['M', 2331], ['Q', 1663], ['H', 1273]]);
const QR_DECORATION_MIN_VERSION = 5;
const QR_DECORATION_VERSION_BYTE_LIMITS = { L: 106, M: 84, Q: 60, H: 44 };
const qrTextEncoder = new TextEncoder();
qrcode.stringToBytes = value => qrTextEncoder.encode(value);

class QrCapacityError extends RangeError {}

function prepareQrSymbol(text, ecc, withDecoration = false) {
    if (typeof text !== 'string' || text.length === 0) {
        throw new RangeError('QR-Inhalt muss ein nicht-leerer Text sein.');
    }
    const byteLimit = QR_BYTE_LIMITS.get(ecc);
    if (!byteLimit) throw new RangeError('Ungueltige Fehlerkorrekturstufe.');
    const needsUtf8Eci = /[^\x00-\x7f]/.test(text);
    // The 12-bit ECI designator takes one more payload byte after packing.
    const capacityAdjustment = needsUtf8Eci ? 1 : 0;
    const limit = byteLimit - capacityAdjustment;
    // UTF-8 needs at least one byte per UTF-16 code unit.
    const bytes = text.length <= limit ? qrTextEncoder.encode(text) : null;
    if (!bytes || bytes.length > limit) {
        throw new QrCapacityError(`Maximal ${limit} UTF-8-Bytes bei Fehlerkorrektur ${ecc}. Kuerze den Inhalt.`);
    }
    const payload = wellFormedText(text);
    // Compact symbols need extra codewords to recover from modules covered by badges or logos.
    const version = withDecoration && bytes.length <= QR_DECORATION_VERSION_BYTE_LIMITS[ecc] - capacityAdjustment
        ? QR_DECORATION_MIN_VERSION
        : 0;
    const qr = qrcode(version, ecc);
    qr.addData(payload, needsUtf8Eci ? 'ByteUTF8' : 'Byte');
    qr.make();
    return { qr, payload, byteLength: bytes.length };
}

function effectiveEcc() {
    if (QR_BYTE_LIMITS.has(eccLevel.value)) return eccLevel.value;
    return (logoEnabled.checked && uploadedLogo) ? 'H' : 'M';
}

function getRenderOptions() {
    return {
        fgColor: normalizeHexColor(fgColor.value, '#111827'),
        bgColor: normalizeHexColor(bgColor.value, '#ffffff'),
        useGradient: colorMode === 'gradient',
        gradientColor: normalizeHexColor(gradientColor.value, '#6c5ce7'),
        gradientType: gradientType.value,
        transparentBackground: colorMode === 'transparent',
        qrStyle: qrStyle.value,
        finderStyle: finderStyle.value,
        outputSize: Math.round(clampFiniteNumber(parseInt(pixelSize.value, 10), 64, 4096, 512)),
        quietZone: Math.round(clampFiniteNumber(parseInt(quietZone.value, 10), 0, 16, 4)),
        moduleScale: clampFiniteNumber(parseInt(moduleScale.value, 10) / 100, 0.5, 1, 0.92),
        logo: logoEnabled.checked ? uploadedLogo : null,
        logoSize: clampFiniteNumber(parseInt(logoSize.value, 10) / 100, 0.05, 0.4, 0.2),
        useBadge: useBadge.checked,
        badgeText: wellFormedText((typeof badgeText.value === 'string' ? badgeText.value : '').trim().slice(0, 6)) || 'QR'
    };
}

function roundedRectPath(ctx, x, y, width, height, radius) {
    if (!ctx || typeof ctx.beginPath !== 'function' || typeof ctx.moveTo !== 'function'
        || typeof ctx.lineTo !== 'function' || typeof ctx.quadraticCurveTo !== 'function'
        || typeof ctx.closePath !== 'function'
        || !Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return;
    const r = Number.isFinite(radius) ? Math.max(0, Math.min(radius, width / 2, height / 2)) : 0;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + width - r, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + r);
    ctx.lineTo(x + width, y + height - r);
    ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    ctx.lineTo(x + r, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
}

function fillRoundedRect(ctx, x, y, width, height, radius) {
    if (!ctx || typeof ctx.fill !== 'function' || !Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return;
    roundedRectPath(ctx, x, y, width, height, radius);
    ctx.fill();
}

function fillCircle(ctx, x, y, radius) {
    if (!ctx || typeof ctx.beginPath !== 'function' || typeof ctx.arc !== 'function' || typeof ctx.fill !== 'function'
        || !Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(radius) || radius <= 0) return;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
}

function getModuleFill(ctx, size, options) {
    const opts = options && typeof options === 'object' ? options : {};
    const fgColor = normalizeHexColor(opts.fgColor, '#111827');
    const gradientMethod = opts.gradientType === 'radial' ? 'createRadialGradient' : 'createLinearGradient';
    if (!opts.useGradient || !Number.isFinite(size) || size <= 0 || !ctx || typeof ctx[gradientMethod] !== 'function') return fgColor;

    const gradientColor = normalizeHexColor(opts.gradientColor, fgColor);
    if (opts.gradientType === 'radial') {
        const gradient = ctx.createRadialGradient(size * 0.5, size * 0.5, size * 0.1, size * 0.5, size * 0.5, size * 0.65);
        gradient.addColorStop(0, gradientColor);
        gradient.addColorStop(1, fgColor);
        return gradient;
    }

    const gradient = ctx.createLinearGradient(0, 0, size, size);
    gradient.addColorStop(0, gradientColor);
    gradient.addColorStop(1, fgColor);
    return gradient;
}

function paintLightArea(ctx, x, y, width, height, radius, options) {
    if (!ctx || typeof ctx.save !== 'function' || typeof ctx.restore !== 'function') return;
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return;
    const opts = options && typeof options === 'object' ? options : {};
    ctx.save();
    ctx.fillStyle = opts.transparentBackground ? '#ffffff' : normalizeHexColor(opts.bgColor, '#ffffff');
    fillRoundedRect(ctx, x, y, width, height, radius);
    ctx.restore();
}

function getCenterDecoration(size, options) {
    if (!options || typeof options !== 'object') return null;
    const { logo, useBadge, logoSize } = options;
    if (!Number.isFinite(size) || size <= 0 || !Number.isFinite(logoSize) || logoSize <= 0) return null;
    const validLogo = hasValidLogoDimensions(logo) ? logo : null;
    if (!validLogo && !useBadge) return null;
    const target = size * logoSize;
    const scale = validLogo ? target / Math.max(validLogo.naturalWidth, validLogo.naturalHeight) : 1;
    const w = validLogo ? validLogo.naturalWidth * scale : target;
    const h = validLogo ? validLogo.naturalHeight * scale : target;
    const x = (size - w) / 2;
    const y = (size - h) / 2;
    const padding = Math.max(8, size * 0.018);
    return {
        x, y, w, h,
        radius: Math.max(10, size * 0.035),
        matte: { x: x - padding, y: y - padding, w: w + padding * 2, h: h + padding * 2 },
    };
}

function cellIntersectsRect(x, y, cellSize, rect) {
    if (!rect || typeof rect !== 'object'
        || !Number.isFinite(x) || !Number.isFinite(y)
        || !Number.isFinite(cellSize) || cellSize <= 0
        || !Number.isFinite(rect.x) || !Number.isFinite(rect.y)
        || !Number.isFinite(rect.w) || !Number.isFinite(rect.h)
        || rect.w <= 0 || rect.h <= 0) {
        return false;
    }
    return x + cellSize > rect.x && x < rect.x + rect.w
        && y + cellSize > rect.y && y < rect.y + rect.h;
}

function isFinderZone(row, col, moduleCount) {
    if (!Number.isInteger(moduleCount) || moduleCount < 21
        || !Number.isInteger(row) || !Number.isInteger(col)
        || row < 0 || row >= moduleCount || col < 0 || col >= moduleCount) {
        return false;
    }
    const inTop = row < 7;
    const inBottom = row >= moduleCount - 7;
    const inLeft = col < 7;
    const inRight = col >= moduleCount - 7;
    return (inTop && inLeft) || (inTop && inRight) || (inBottom && inLeft);
}

function drawModule(ctx, x, y, cellSize, options) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(cellSize) || cellSize <= 0) return;
    const opts = options && typeof options === 'object' ? options : {};
    const size = cellSize * clampFiniteNumber(opts.moduleScale, 0.5, 1, 0.92);
    const offset = (cellSize - size) / 2;
    const px = x + offset;
    const py = y + offset;

    if (opts.qrStyle === 'dots') {
        fillCircle(ctx, px + size / 2, py + size / 2, size / 2);
        return;
    }

    if (opts.qrStyle === 'rounded') {
        fillRoundedRect(ctx, px, py, size, size, size * 0.28);
        return;
    }

    if (opts.qrStyle === 'classy') {
        fillRoundedRect(ctx, px, py, size, size, size * 0.48);
        return;
    }

    if (!ctx || typeof ctx.fillRect !== 'function') return;
    ctx.fillRect(px, py, size, size);
}

function drawFinderShape(ctx, x, y, size, style, fillStyle, options) {
    if (!ctx || typeof ctx.save !== 'function' || typeof ctx.restore !== 'function'
        || !Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(size) || size <= 0) return;
    ctx.save();
    ctx.fillStyle = fillStyle;

    if (style === 'circle') {
        fillCircle(ctx, x + size / 2, y + size / 2, size / 2);
        paintLightArea(ctx, x + size / 7, y + size / 7, size * 5 / 7, size * 5 / 7, size / 2, options);
        ctx.fillStyle = fillStyle;
        fillCircle(ctx, x + size / 2, y + size / 2, size * 1.5 / 7);
        ctx.restore();
        return;
    }

    const radius = style === 'rounded' ? size * 0.18 : 0;
    fillRoundedRect(ctx, x, y, size, size, radius);
    paintLightArea(ctx, x + size / 7, y + size / 7, size * 5 / 7, size * 5 / 7, radius, options);
    ctx.fillStyle = fillStyle;
    fillRoundedRect(ctx, x + size * 2 / 7, y + size * 2 / 7, size * 3 / 7, size * 3 / 7, radius * 0.7);
    ctx.restore();
}

function drawFinderPatterns(ctx, moduleCount, cellSize, offset, fillStyle, options) {
    if (!Number.isInteger(moduleCount) || moduleCount < 21
        || !Number.isFinite(cellSize) || cellSize <= 0
        || !Number.isFinite(offset)) {
        return;
    }
    const opts = options && typeof options === 'object' ? options : {};
    const finderSize = cellSize * 7;
    const last = offset + (moduleCount - 7) * cellSize;
    drawFinderShape(ctx, offset, offset, finderSize, opts.finderStyle, fillStyle, opts);
    drawFinderShape(ctx, last, offset, finderSize, opts.finderStyle, fillStyle, opts);
    drawFinderShape(ctx, offset, last, finderSize, opts.finderStyle, fillStyle, opts);
}

function drawCenterDecoration(ctx, size, options, decoration) {
    if (!ctx || typeof ctx !== 'object' || !decoration || typeof decoration !== 'object' || !decoration.matte || typeof decoration.matte !== 'object') return;
    const opts = options && typeof options === 'object' ? options : {};
    const { x, y, w, h, radius, matte } = decoration;
    if (!Number.isFinite(size) || size <= 0 || !Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return;
    paintLightArea(ctx, matte.x, matte.y, matte.w, matte.h, radius, opts);
    if (hasValidLogoDimensions(opts.logo)) {
        if (typeof ctx.drawImage !== 'function') return;
        ctx.drawImage(opts.logo, x, y, w, h);
        return;
    }

    if (typeof ctx.save !== 'function' || typeof ctx.fillText !== 'function' || typeof ctx.restore !== 'function') return;
    ctx.save();
    ctx.fillStyle = getModuleFill(ctx, size, opts);
    fillRoundedRect(ctx, x, y, w, h, radius);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${Math.max(14, Math.floor(w * 0.28))}px Outfit, Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const badgeText = typeof opts.badgeText === 'string' && opts.badgeText.trim() ? opts.badgeText : 'QR';
    ctx.fillText(badgeText, size / 2, size / 2);
    ctx.restore();
}

function renderToCanvas(qr, options) {
    const moduleCount = qr && typeof qr.getModuleCount === 'function' && typeof qr.isDark === 'function'
        ? qr.getModuleCount()
        : 0;
    if (!Number.isInteger(moduleCount) || moduleCount < 21) {
        throw new RangeError('Ungueltige QR-Matrix.');
    }
    const opts = options && typeof options === 'object' ? options : {};
    const safeOptions = {
        ...opts,
        fgColor: normalizeHexColor(opts.fgColor, '#111827'),
        bgColor: normalizeHexColor(opts.bgColor, '#ffffff'),
        gradientColor: normalizeHexColor(opts.gradientColor, '#6c5ce7'),
        outputSize: Math.round(clampFiniteNumber(opts.outputSize, 64, 4096, 512)),
        quietZone: Math.round(clampFiniteNumber(opts.quietZone, 0, 16, 4)),
        moduleScale: clampFiniteNumber(opts.moduleScale, 0.5, 1, 0.92),
        logoSize: clampFiniteNumber(opts.logoSize, 0.05, 0.4, 0.2),
        badgeText: typeof opts.badgeText === 'string' && opts.badgeText.trim() ? opts.badgeText : 'QR',
    };
    const actualSize = safeOptions.outputSize;
    const cellSize = actualSize / (moduleCount + safeOptions.quietZone * 2);
    const offset = safeOptions.quietZone * cellSize;

    const canvas = document.createElement('canvas');
    canvas.width = actualSize;
    canvas.height = actualSize;
    canvas.setAttribute('aria-label', 'Generierter QR-Code');
    canvas.setAttribute('role', 'img');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
        throw new Error('Canvas-Kontext fuer QR-Rendering nicht verfuegbar.');
    }
    ctx.imageSmoothingEnabled = false;

    ctx.clearRect(0, 0, actualSize, actualSize);
    if (!safeOptions.transparentBackground) {
        ctx.fillStyle = safeOptions.bgColor;
        ctx.fillRect(0, 0, actualSize, actualSize);
    }

    const fillStyle = getModuleFill(ctx, actualSize, safeOptions);
    ctx.fillStyle = fillStyle;

    const decoration = getCenterDecoration(actualSize, safeOptions);
    const clearRect = decoration?.matte;

    for (let row = 0; row < moduleCount; row++) {
        for (let col = 0; col < moduleCount; col++) {
            if (!qr.isDark(row, col) || isFinderZone(row, col, moduleCount)) continue;
            const px = offset + col * cellSize;
            const py = offset + row * cellSize;
            if (cellIntersectsRect(px, py, cellSize, clearRect)) continue;
            drawModule(ctx, px, py, cellSize, safeOptions);
        }
    }

    drawFinderPatterns(ctx, moduleCount, cellSize, offset, fillStyle, safeOptions);
    drawCenterDecoration(ctx, actualSize, safeOptions, decoration);

    return { canvas, ctx, actualSize };
}

// --- Export Builders ---

function trimNumber(value) {
    const num = Number(value);
    if (!Number.isFinite(num)) return '0';
    const trimmed = num.toFixed(3).replace(/\.?0+$/, '');
    return trimmed === '-0' ? '0' : trimmed;
}

function svgRect(x, y, width, height, radius, fill) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return '';
    const r = Number.isFinite(radius) ? Math.max(0, Math.min(radius, width / 2, height / 2)) : 0;
    const rx = r ? ` rx="${trimNumber(r)}" ry="${trimNumber(r)}"` : '';
    const safeFill = typeof fill === 'string'
        ? fill.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')
        : '';
    return `<rect x="${trimNumber(x)}" y="${trimNumber(y)}" width="${trimNumber(width)}" height="${trimNumber(height)}"${rx} fill="${safeFill}"/>`;
}

function svgCircle(cx, cy, radius, fill) {
    if (!Number.isFinite(cx) || !Number.isFinite(cy) || !Number.isFinite(radius) || radius <= 0) return '';
    const safeFill = typeof fill === 'string'
        ? fill.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')
        : '';
    return `<circle cx="${trimNumber(cx)}" cy="${trimNumber(cy)}" r="${trimNumber(radius)}" fill="${safeFill}"/>`;
}

function svgModule(x, y, cellSize, options, fill) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(cellSize) || cellSize <= 0) return '';
    const opts = options && typeof options === 'object' ? options : {};
    const size = cellSize * clampFiniteNumber(opts.moduleScale, 0.5, 1, 0.92);
    const offset = (cellSize - size) / 2;
    const px = x + offset;
    const py = y + offset;

    if (opts.qrStyle === 'dots') {
        return svgCircle(px + size / 2, py + size / 2, size / 2, fill);
    }

    if (opts.qrStyle === 'rounded') {
        return svgRect(px, py, size, size, size * 0.28, fill);
    }

    if (opts.qrStyle === 'classy') {
        return svgRect(px, py, size, size, size * 0.48, fill);
    }

    return svgRect(px, py, size, size, 0, fill);
}

function svgFinder(x, y, size, options, fill, light) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(size) || size <= 0) return '';
    const opts = options && typeof options === 'object' ? options : {};
    if (opts.finderStyle === 'circle') {
        return [
            svgCircle(x + size / 2, y + size / 2, size / 2, fill),
            svgCircle(x + size / 2, y + size / 2, size * 2.5 / 7, light),
            svgCircle(x + size / 2, y + size / 2, size * 1.5 / 7, fill)
        ].join('');
    }

    const radius = opts.finderStyle === 'rounded' ? size * 0.18 : 0;
    return [
        svgRect(x, y, size, size, radius, fill),
        svgRect(x + size / 7, y + size / 7, size * 5 / 7, size * 5 / 7, radius, light),
        svgRect(x + size * 2 / 7, y + size * 2 / 7, size * 3 / 7, size * 3 / 7, radius * 0.7, fill)
    ].join('');
}

function buildSvg(qr, options) {
    const moduleCount = qr && typeof qr.getModuleCount === 'function' && typeof qr.isDark === 'function'
        ? qr.getModuleCount()
        : 0;
    if (!Number.isInteger(moduleCount) || moduleCount < 21) {
        throw new RangeError('Ungueltige QR-Matrix.');
    }
    const opts = options && typeof options === 'object' ? options : {};
    const size = Math.round(clampFiniteNumber(opts.outputSize, 64, 4096, 512));
    const quiet = Math.round(clampFiniteNumber(opts.quietZone, 0, 16, 4));
    const safeOptions = {
        ...opts,
        outputSize: size,
        quietZone: quiet,
        moduleScale: clampFiniteNumber(opts.moduleScale, 0.5, 1, 0.92),
        logoSize: clampFiniteNumber(opts.logoSize, 0.05, 0.4, 0.2),
        badgeText: typeof opts.badgeText === 'string' && opts.badgeText.trim() ? opts.badgeText : 'QR',
    };
    const cellSize = size / (moduleCount + quiet * 2);
    const offset = quiet * cellSize;
    const fg = normalizeHexColor(opts.fgColor, '#111827');
    const light = opts.transparentBackground ? '#ffffff' : normalizeHexColor(opts.bgColor, '#ffffff');
    const gradient = opts.useGradient ? normalizeHexColor(opts.gradientColor, fg) : '';
    const fill = opts.useGradient ? 'url(#qrGradient)' : fg;
    // The first radial stop preserves the canvas gradient's 10% inner radius.
    const defs = opts.useGradient
        ? opts.gradientType === 'radial'
            ? `<defs><radialGradient id="qrGradient" gradientUnits="userSpaceOnUse" cx="${trimNumber(size * 0.5)}" cy="${trimNumber(size * 0.5)}" r="${trimNumber(size * 0.65)}"><stop offset="${0.1 / 0.65}" stop-color="${gradient}"/><stop offset="100%" stop-color="${fg}"/></radialGradient></defs>`
            : `<defs><linearGradient id="qrGradient" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${trimNumber(size)}" y2="${trimNumber(size)}"><stop offset="0%" stop-color="${gradient}"/><stop offset="100%" stop-color="${fg}"/></linearGradient></defs>`
        : '';

    const parts = [
        `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="Generierter QR-Code">`,
        defs
    ];

    if (!opts.transparentBackground) {
        parts.push(svgRect(0, 0, size, size, 0, light));
    }

    const decoration = getCenterDecoration(size, safeOptions);
    const clearRect = decoration?.matte;

    for (let row = 0; row < moduleCount; row++) {
        for (let col = 0; col < moduleCount; col++) {
            if (!qr.isDark(row, col) || isFinderZone(row, col, moduleCount)) continue;
            const px = offset + col * cellSize;
            const py = offset + row * cellSize;
            if (cellIntersectsRect(px, py, cellSize, clearRect)) continue;
            parts.push(svgModule(px, py, cellSize, safeOptions, fill));
        }
    }

    const finderSize = cellSize * 7;
    const last = offset + (moduleCount - 7) * cellSize;
    parts.push(svgFinder(offset, offset, finderSize, safeOptions, fill, light));
    parts.push(svgFinder(last, offset, finderSize, safeOptions, fill, light));
    parts.push(svgFinder(offset, last, finderSize, safeOptions, fill, light));

    if (decoration) {
        const { x, y, w, h, radius, matte } = decoration;
        parts.push(svgRect(matte.x, matte.y, matte.w, matte.h, radius, light));
        if (hasValidLogoDimensions(opts.logo)) {
            const logoHref = opts.logo.svgSrc || opts.logo.src;
            if (typeof logoHref === 'string' && /^data:image\/(?:png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+$/.test(logoHref)) {
                parts.push(`<image href="${escapeXml(logoHref)}" x="${trimNumber(x)}" y="${trimNumber(y)}" width="${trimNumber(w)}" height="${trimNumber(h)}" preserveAspectRatio="xMidYMid meet"/>`);
            }
        } else {
            parts.push(svgRect(x, y, w, h, radius, fill));
            parts.push(`<text x="${trimNumber(size / 2)}" y="${trimNumber(size / 2)}" text-anchor="middle" dominant-baseline="middle" fill="#ffffff" font-family="Outfit, Arial, sans-serif" font-size="${Math.max(14, Math.floor(w * 0.28))}" font-weight="700">${escapeXml(safeOptions.badgeText)}</text>`);
        }
    }

    parts.push('</svg>');
    return parts.join('');
}

function hexToRgb(hex, fallback = '#000000') {
    const safeFallback = typeof fallback === 'string' && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(fallback.trim())
        ? fallback.trim().slice(1)
        : '000000';
    const raw = typeof hex === 'string' && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex.trim())
        ? hex.trim().slice(1)
        : safeFallback;
    const value = raw.length === 3
        ? raw.split('').map(char => char + char).join('')
        : raw;
    return {
        r: parseInt(value.slice(0, 2), 16) / 255,
        g: parseInt(value.slice(2, 4), 16) / 255,
        b: parseInt(value.slice(4, 6), 16) / 255
    };
}

function buildEps(qr, options) {
    const moduleCount = qr && typeof qr.getModuleCount === 'function' && typeof qr.isDark === 'function'
        ? qr.getModuleCount()
        : 0;
    if (!Number.isInteger(moduleCount) || moduleCount < 21) {
        throw new RangeError('Ungueltige QR-Matrix.');
    }
    const opts = options && typeof options === 'object' ? options : {};
    const size = Math.round(clampFiniteNumber(opts.outputSize, 64, 4096, 512));
    const quiet = Math.round(clampFiniteNumber(opts.quietZone, 0, 16, 4));
    const scale = clampFiniteNumber(opts.moduleScale, 0.5, 1, 0.92);
    const cellSize = size / (moduleCount + quiet * 2);
    const offset = quiet * cellSize;
    const fg = hexToRgb(opts.fgColor, '#111827');
    const bg = hexToRgb(opts.bgColor, '#ffffff');
    const drawSize = cellSize * scale;
    const commands = [
        '%!PS-Adobe-3.0 EPSF-3.0',
        `%%BoundingBox: 0 0 ${size} ${size}`,
        '%%Creator: QR-Code Generator',
        '%%EndComments'
    ];

    if (!opts.transparentBackground) {
        commands.push(`${bg.r.toFixed(4)} ${bg.g.toFixed(4)} ${bg.b.toFixed(4)} setrgbcolor`);
        commands.push(`0 0 ${size} ${size} rectfill`);
    }

    commands.push(`${fg.r.toFixed(4)} ${fg.g.toFixed(4)} ${fg.b.toFixed(4)} setrgbcolor`);

    for (let row = 0; row < moduleCount; row++) {
        for (let col = 0; col < moduleCount; col++) {
            if (!qr.isDark(row, col) || isFinderZone(row, col, moduleCount)) continue;
            const x = offset + col * cellSize + (cellSize - drawSize) / 2;
            const y = size - (offset + row * cellSize + (cellSize + drawSize) / 2);

            if (opts.qrStyle === 'dots') {
                commands.push(`newpath ${trimNumber(x + drawSize / 2)} ${trimNumber(y + drawSize / 2)} ${trimNumber(drawSize / 2)} 0 360 arc fill`);
            } else {
                commands.push(`${trimNumber(x)} ${trimNumber(y)} ${trimNumber(drawSize)} ${trimNumber(drawSize)} rectfill`);
            }
        }
    }

    // Continuous finder rings remain recognizable when EPS is rasterized at print resolution.
    const rectanglePath = (x, y, width) => {
        const w = trimNumber(width);
        return `${trimNumber(x)} ${trimNumber(y)} moveto ${w} 0 rlineto 0 ${w} rlineto -${w} 0 rlineto closepath`;
    };
    const far = offset + (moduleCount - 7) * cellSize;
    for (const [x, y] of [[offset, far], [far, far], [offset, offset]]) {
        const outer = rectanglePath(x, y, 7 * cellSize);
        const inner = rectanglePath(x + cellSize, y + cellSize, 5 * cellSize);
        commands.push(`newpath ${outer} ${inner} eofill`);
        commands.push(`${trimNumber(x + 2 * cellSize)} ${trimNumber(y + 2 * cellSize)} ${trimNumber(3 * cellSize)} ${trimNumber(3 * cellSize)} rectfill`);
    }

    const hasLogo = opts.logo && Number.isFinite(opts.logo.naturalWidth) && opts.logo.naturalWidth > 0
        && Number.isFinite(opts.logo.naturalHeight) && opts.logo.naturalHeight > 0;
    if (opts.useBadge && !hasLogo) {
        const w = size * clampFiniteNumber(opts.logoSize, 0.05, 0.4, 0.2);
        const h = w;
        const x = (size - w) / 2;
        const y = (size - h) / 2;
        const padding = Math.max(8, size * 0.018);
        const matte = { x: x - padding, y: y - padding, w: w + padding * 2, h: h + padding * 2 };
        commands.push('1.0000 1.0000 1.0000 setrgbcolor');
        commands.push(`${trimNumber(matte.x)} ${trimNumber(size - matte.y - matte.h)} ${trimNumber(matte.w)} ${trimNumber(matte.h)} rectfill`);
        commands.push(`${fg.r.toFixed(4)} ${fg.g.toFixed(4)} ${fg.b.toFixed(4)} setrgbcolor`);
        commands.push(`${trimNumber(x)} ${trimNumber(size - y - h)} ${trimNumber(w)} ${trimNumber(h)} rectfill`);
        const badgeText = (typeof opts.badgeText === 'string' && opts.badgeText.trim() ? opts.badgeText : 'QR')
            .replace(/[^\x20-\x7e]/g, '?').replace(/[\\()]/g, '\\$&');
        commands.push(`/Helvetica-Bold findfont ${trimNumber(Math.max(14, Math.floor(w * 0.28)))} scalefont setfont`);
        commands.push(`1.0000 1.0000 1.0000 setrgbcolor`);
        commands.push(`${trimNumber(size / 2)} ${trimNumber(size / 2 - h / 2)} moveto (${badgeText}) dup stringwidth pop 2 div neg 0 rmoveto show`);
    }

    commands.push('showpage', '%%EOF');
    return commands.join('\n');
}

function buildPdfBlob(canvas) {
    const maxDim = typeof MAX_IMAGE_DIMENSION === 'number' ? MAX_IMAGE_DIMENSION : 4096;
    const maxPixels = typeof MAX_IMAGE_PIXELS === 'number' ? MAX_IMAGE_PIXELS : 8_000_000;
    if (!canvas || !Number.isInteger(canvas.width) || !Number.isInteger(canvas.height)
        || canvas.width < 1 || canvas.height < 1 || canvas.width > maxDim || canvas.height > maxDim
        || canvas.width * canvas.height > maxPixels) {
        throw new Error('Ungueltige Canvas-Dimensionen fuer PDF-Export.');
    }
    const pdfCanvas = document.createElement('canvas');
    pdfCanvas.width = canvas.width;
    pdfCanvas.height = canvas.height;
    const ctx = pdfCanvas.getContext('2d');
    if (!ctx) {
        throw new Error('Canvas-Kontext fuer PDF-Export nicht verfuegbar.');
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, pdfCanvas.width, pdfCanvas.height);
    ctx.drawImage(canvas, 0, 0);

    const dataUrl = pdfCanvas.toDataURL('image/jpeg', 0.95);
    if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/jpeg;base64,')) {
        throw new Error('JPEG-Kodierung fuer PDF-Export nicht verfuegbar.');
    }
    const base64Payload = dataUrl.slice('data:image/jpeg;base64,'.length);
    if (base64Payload.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64Payload)) {
        throw new Error('JPEG-Kodierung fuer PDF-Export lieferte ungueltige Daten.');
    }
    const jpgBinary = atob(base64Payload);
    if (!jpgBinary || jpgBinary.length < 4
        || jpgBinary.charCodeAt(0) !== 0xff || jpgBinary.charCodeAt(1) !== 0xd8
        || jpgBinary.charCodeAt(jpgBinary.length - 2) !== 0xff || jpgBinary.charCodeAt(jpgBinary.length - 1) !== 0xd9) {
        throw new Error('JPEG-Kodierung fuer PDF-Export lieferte ungueltige Daten.');
    }
    const pageSize = 612;
    const imageSize = 480;
    const imageOffset = (pageSize - imageSize) / 2;
    const content = `q\n${imageSize} 0 0 ${imageSize} ${imageOffset} ${imageOffset} cm\n/Im0 Do\nQ`;

    let pdf = '%PDF-1.4\n';
    const offsets = [];
    const addObject = (number, body) => {
        offsets.push(pdf.length);
        pdf += `${number} 0 obj\n${body}\nendobj\n`;
    };

    addObject(1, '<< /Type /Catalog /Pages 2 0 R >>');
    addObject(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    addObject(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageSize} ${pageSize}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
    addObject(4, `<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpgBinary.length} >>\nstream\n${jpgBinary}\nendstream`);
    addObject(5, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);

    const xrefOffset = pdf.length;
    pdf += 'xref\n0 6\n0000000000 65535 f \n';
    offsets.forEach(offset => {
        pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
    });
    pdf += `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

    const bytes = new Uint8Array(pdf.length);
    for (let i = 0; i < pdf.length; i++) {
        bytes[i] = pdf.charCodeAt(i) & 0xff;
    }
    return new Blob([bytes], { type: 'application/pdf' });
}

function canvasToBlob(canvas, type) {
    if (!canvas || typeof canvas.toBlob !== 'function') {
        return Promise.reject(new Error('Canvas export failed'));
    }
    return new Promise((resolve, reject) => {
        canvas.toBlob(blob => {
            if (blob && blob.size > 0 && blob.type === type) {
                resolve(blob);
            } else {
                reject(new Error('Canvas export failed'));
            }
        }, type);
    });
}

function buildExportBlob(preview, format) {
    if (!preview || typeof preview !== 'object') {
        throw new Error('Ungueltige Export-Vorschau.');
    }
    const { canvas, qr, options } = preview;
    switch (format) {
        case 'svg':
            return new Blob([buildSvg(qr, options)], { type: 'image/svg+xml;charset=utf-8' });
        case 'pdf':
            return buildPdfBlob(canvas);
        case 'eps':
            return new Blob([buildEps(qr, options)], { type: 'application/postscript' });
        case 'png':
            return canvasToBlob(canvas, 'image/png');
        default:
            throw new Error('Unsupported export format');
    }
}

function downloadBlob(blob, filename) {
    if (!blob || typeof blob !== 'object' || typeof blob.size !== 'number' || !Number.isFinite(blob.size) || blob.size <= 0) {
        throw new Error('Ungueltige Exportdaten fuer Download.');
    }
    if (typeof filename !== 'string' || !filename.trim() || filename.length > 128
        || /[\x00-\x1f\x7f-\x9f\u2028\u2029/\\]/.test(filename) || filename.includes('..')) {
        throw new Error('Ungueltiger Dateiname fuer Download.');
    }
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    try {
        link.download = filename;
        link.href = url;
        document.body.appendChild(link);
        link.click();
    } finally {
        // Give the browser time to consume the URL before revoking it.
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        link.remove();
    }
}

// --- Scan Check (contrast, decoration coverage, payload length) ---

function relativeLuminance(hex) {
    const { r, g, b } = hexToRgb(hex);
    const channel = (c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function runScanCheck(byteLength, options, ecc, moduleCount) {
    options = options && typeof options === 'object' ? options : {};
    const warnings = [];
    const bg = relativeLuminance(options.transparentBackground ? '#ffffff' : options.bgColor);
    const fg = relativeLuminance(options.fgColor);
    const stop = options.useGradient ? relativeLuminance(options.gradientColor) : fg;
    const lightest = Math.max(fg, stop);

    // Measure contrast in the dark-on-light direction used for QR codes.
    if (Math.min(fg, stop) > bg) {
        warnings.push('Vordergrund ist heller als der Hintergrund - viele Scanner lesen invertierte Codes nicht.');
    } else if ((bg + 0.05) / (lightest + 0.05) < 2.5) {
        warnings.push('Kontrast ist gering - waehle dunklere QR-Farben oder einen helleren Hintergrund.');
    }

    if (options.logo || options.useBadge) {
        const decoration = getCenterDecoration(options.outputSize, options);
        const symbolSize = options.outputSize * moduleCount / (moduleCount + options.quietZone * 2);
        if (decoration && Number.isFinite(symbolSize) && symbolSize > 0) {
            const { matte } = decoration;
            const coverage = matte.w * matte.h / (symbolSize * symbolSize) * 100;
            const eccCapacity = Object.prototype.hasOwnProperty.call(ECC_CAPACITY, ecc)
                ? ECC_CAPACITY[ecc]
                : ECC_CAPACITY.M;
            if (coverage > eccCapacity * 0.6) {
                const hasLogo = typeof hasValidLogoDimensions === 'function'
                    ? hasValidLogoDimensions(options.logo)
                    : Boolean(options.logo);
                warnings.push(hasLogo
                    ? 'Logo verdeckt viel Flaeche - verkleinere das Logo oder erhoehe die Fehlerkorrektur.'
                    : 'Badge verdeckt viel Flaeche - schalte das Badge aus oder erhoehe die Fehlerkorrektur.');
            }
        }
    }

    if (byteLength > 1000) {
        warnings.push('Sehr viele Daten - der Code wird feinteilig und braucht eine groessere Darstellung.');
    }

    return warnings;
}

// --- Live Rendering ---

function setExportEnabled(enabled) {
    if (downloadBtn) downloadBtn.disabled = !enabled;
    if (shareBtn) shareBtn.disabled = !enabled || sharePending;
}

function invalidatePreview() {
    exportPreview = null;
    setExportEnabled(false);
}

function renderGhostPreview() {
    if (!qrcodeDiv) return;
    try {
        const options = getRenderOptions();
        const { qr } = prepareQrSymbol(GHOST_PAYLOAD, 'M');
        const { canvas } = renderToCanvas(qr, options);
        canvas.classList.add('ghost');
        qrcodeDiv.innerHTML = '';
        qrcodeDiv.appendChild(canvas);
    } catch (err) {
        qrcodeDiv.innerHTML = '<div class="empty-state">QR-Code wird hier angezeigt</div>';
    }
}

function renderPreview() {
    invalidatePreview();
    try {
        const result = getInputResult();
        if (!result.payload) {
            renderGhostPreview();
            setStatus('idle', 'Warte auf Inhalt', result.hint || 'Gib oben einen Inhalt ein - die Vorschau aktualisiert sich live.');
            return;
        }

        const options = getRenderOptions();
        const ecc = effectiveEcc();
        const { qr, payload, byteLength } = prepareQrSymbol(result.payload, ecc, options.useBadge || Boolean(options.logo));
        const { canvas } = renderToCanvas(qr, options);
        const warnings = runScanCheck(byteLength, options, ecc, qr.getModuleCount());
        qrcodeDiv.innerHTML = '';
        qrcodeDiv.appendChild(canvas);

        if (warnings.length) {
            setStatus('warn', 'Eingeschraenkt scanbar', warnings[0]);
        } else {
            const detail = options.transparentBackground
                ? 'Die Kontrastpruefung bezieht sich auf einen weissen Untergrund.'
                : 'Dein QR-Code ist bereit zum Download.';
            setStatus('ok', 'Gut scanbar', detail);
        }
        if (!logoLoad) {
            exportPreview = { qr, payload, options, canvas, type: TYPE_LABELS[currentTab] || 'QR' };
            setExportEnabled(true);
        }
    } catch (error) {
        renderGhostPreview();
        if (error instanceof QrCapacityError) {
            setStatus('warn', 'Zu viele Daten', error.message);
        } else {
            setStatus('warn', 'QR-Code konnte nicht erstellt werden', 'Pruefe den Inhalt und die Einstellungen.');
        }
    }
}

function scheduleRender(options = {}) {
    const preserveError = Boolean(options?.preserveError);
    invalidatePreview();
    window.clearTimeout(renderTimer);
    renderTimer = window.setTimeout(() => {
        if (!preserveError) clearError();
        renderPreview();
        saveSettings();
    }, 150);
}

// --- Style Presets ---

function renderPresetThumb(canvasHost, preset) {
    try {
        const { qr } = prepareQrSymbol('QR-CODE', 'M');
        const { canvas } = renderToCanvas(qr, {
            fgColor: preset.fg,
            bgColor: preset.bg,
            useGradient: preset.colorMode === 'gradient',
            gradientColor: preset.gradient,
            gradientType: 'linear',
            transparentBackground: false,
            qrStyle: preset.qrStyle,
            finderStyle: preset.finderStyle,
            outputSize: 96,
            quietZone: 2,
            moduleScale: 0.92,
            logo: null,
            logoSize: 0.2,
            useBadge: false,
            badgeText: 'QR'
        });
        canvas.removeAttribute('role');
        canvas.removeAttribute('aria-label');
        canvasHost.appendChild(canvas);
    } catch (err) {
        // Thumbnail ist rein dekorativ - Fehler still ignorieren.
    }
}

function markPreset(name) {
    currentPreset = name;
    document.querySelectorAll('.style-preset').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.stylePreset === name);
    });
}

function applyStylePreset(name) {
    if (typeof name !== 'string' || !Object.prototype.hasOwnProperty.call(STYLE_PRESETS, name)) return;
    const preset = STYLE_PRESETS[name];
    suppressPersist = true;
    qrStyle.value = preset.qrStyle;
    finderStyle.value = preset.finderStyle;
    fgColor.value = preset.fg;
    bgColor.value = preset.bg;
    gradientColor.value = preset.gradient;
    setColorMode(preset.colorMode, { silent: true });
    suppressPersist = false;
    markPreset(name);
    scheduleRender();
}

function initStylePresets() {
    Object.entries(STYLE_PRESETS).forEach(([name, preset]) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'style-preset';
        btn.dataset.stylePreset = name;
        const thumb = document.createElement('span');
        thumb.className = 'preset-thumb';
        renderPresetThumb(thumb, preset);
        const label = document.createElement('span');
        label.className = 'preset-label';
        label.textContent = preset.label;
        btn.append(thumb, label);
        btn.addEventListener('click', () => applyStylePreset(name));
        stylePresetsDiv.appendChild(btn);
    });

    const customBtn = document.createElement('button');
    customBtn.type = 'button';
    customBtn.className = 'style-preset preset-custom';
    customBtn.dataset.stylePreset = 'custom';
    const thumb = document.createElement('span');
    thumb.className = 'preset-thumb custom-thumb';
    thumb.textContent = '+';
    const label = document.createElement('span');
    label.className = 'preset-label';
    label.textContent = 'Eigene';
    customBtn.append(thumb, label);
    customBtn.addEventListener('click', () => {
        const advanced = document.getElementById('advancedDetails');
        if (advanced) {
            advanced.open = true;
            if (typeof advanced.scrollIntoView === 'function') {
                advanced.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
        }
        markPreset('custom');
    });
    stylePresetsDiv.appendChild(customBtn);

    markPreset(currentPreset);
}

// --- Color Mode + Swatches ---

function setColorMode(mode, opts = {}) {
    if (!['solid', 'gradient', 'transparent'].includes(mode)) return;
    colorMode = mode;
    document.querySelectorAll('.mode-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.colorMode === mode);
    });
    gradientField.hidden = mode !== 'gradient';
    bgField.hidden = mode === 'transparent';
    if (!opts?.silent) {
        markPreset('custom');
        scheduleRender();
    }
}

function initColorSwatches() {
    Object.entries(COLOR_SWATCHES).forEach(([name, swatch]) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pair-swatch';
        btn.dataset.swatch = name;
        btn.title = name;
        // Zweigeteilter Dot: oben Hintergrund-, unten Vordergrundfarbe —
        // so bleiben auch dunkle Paletten auf dunklem UI sichtbar.
        const fgPart = swatch.mode === 'gradient'
            ? `linear-gradient(135deg, ${swatch.gradient}, ${swatch.fg})`
            : `linear-gradient(135deg, ${swatch.fg}, ${swatch.fg})`;
        btn.style.background = `linear-gradient(135deg, ${swatch.bg} 0%, ${swatch.bg} 38%, transparent 38%), ${fgPart}`;
        btn.addEventListener('click', () => {
            fgColor.value = swatch.fg;
            bgColor.value = swatch.bg;
            gradientColor.value = swatch.gradient;
            setColorMode(swatch.mode, { silent: true });
            markPreset('custom');
            scheduleRender();
        });
        colorSwatchesDiv.appendChild(btn);
    });
}

// --- Branding Summary + ECC Note ---

function updateLogoState() {
    const enabled = Boolean(logoEnabled?.checked);
    if (logoOptions) logoOptions.hidden = !enabled;
    if (logoInput) logoInput.disabled = !enabled;
    if (logoSize) logoSize.disabled = !enabled;
    updateBrandingSummary();
    updateEccNote();
}

function updateBrandingSummary() {
    if (!brandingSummary) return;
    const parts = [];
    if (logoEnabled?.checked && uploadedLogo) parts.push('Logo aktiv');
    else if (useBadge?.checked) parts.push(`Badge "${(typeof badgeText?.value === 'string' ? badgeText.value : '').trim().toUpperCase() || 'QR'}"`);
    brandingSummary.textContent = parts.length ? parts.join(' / ') : 'Aus';
}

function updateEccNote() {
    if (!eccNote) return;
    eccNote.hidden = !(eccLevel?.value === 'auto' && logoEnabled?.checked && uploadedLogo);
}

// --- Type Auto-Detection (paste into link field) ---

const PAYLOAD_PATTERNS = [
    { re: /^WIFI:/i, label: 'WLAN-Code erkannt', target: 'more' },
    { re: /^BEGIN:VCARD/i, label: 'vCard erkannt', target: 'more' },
    { re: /^SMSTO:/i, label: 'SMS-Code erkannt', target: 'more' },
    { re: /^geo:/i, label: 'Geo-Koordinaten erkannt', target: 'more' },
    { re: /^tel:/i, label: 'Telefonnummer erkannt', target: 'phone' },
    { re: /^mailto:/i, label: 'E-Mail-Link erkannt', target: 'email' }
];

let suggestionTarget = null;

function updateTypeSuggestion() {
    const value = typeof qrText.value === 'string' ? qrText.value.trim() : '';
    const match = PAYLOAD_PATTERNS.find(p => p.re.test(value));
    if (!match) {
        typeSuggestion.hidden = true;
        suggestionTarget = null;
        return;
    }
    if (match.target === 'email' && !value.replace(/^mailto:/i, '').trim()) {
        typeSuggestion.hidden = true;
        suggestionTarget = null;
        return;
    }
    if (match.target === 'phone' && !value.replace(/^tel:/i, '').trim()) {
        typeSuggestion.hidden = true;
        suggestionTarget = null;
        return;
    }
    // The email and phone forms only round-trip simple values without parameters, headers or control chars.
    let target = match.target;
    if (target === 'email') {
        const rawAddr = value.replace(/^mailto:/i, '');
        if (rawAddr.length > 254 || encodeURIComponent(rawAddr.slice(0, rawAddr.lastIndexOf('@')).replace(/[\uD800-\uDFFF]/gu, '\uFFFD')).replace(/%[0-9a-f]{2}/gi, 'x').length > 64 || /[?%,;#]/.test(value) || CONTROL_CHAR_RE.test(rawAddr) || !EMAIL_ADDRESS_RE.test(rawAddr)) {
            target = 'more';
        }
    } else if (target === 'phone') {
        const rawPhone = value.replace(/^tel:/i, '').trim();
        if (!isValidPhoneSyntax(rawPhone)) {
            target = 'more';
        }
    }
    suggestionTarget = { target, value };
    typeSuggestionText.textContent = match.label;
    typeSuggestion.hidden = false;
}

function applyTypeSuggestion() {
    if (!suggestionTarget) return;
    const { target, value } = suggestionTarget;
    const rawValue = typeof value === 'string' ? value : '';
    if (target === 'phone') {
        phoneNumber.value = rawValue.replace(/^tel:/i, '');
    } else if (target === 'email') {
        emailTo.value = rawValue.replace(/^mailto:/i, '');
        emailSubject.value = '';
        emailBody.value = '';
    } else {
        customPayload.value = rawValue;
    }
    qrText.value = '';
    updateCharacterCount();
    typeSuggestion.hidden = true;
    suggestionTarget = null;
    activateTab(document.querySelector(`.tab[data-tab="${target}"]`));
}

// --- Settings Persistence (Design only, kein Inhalt) ---

function saveSettings() {
    if (suppressPersist) return;
    try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify({
            preset: currentPreset,
            colorMode,
            fg: fgColor.value,
            bg: bgColor.value,
            gradient: gradientColor.value,
            gradientType: gradientType.value,
            qrStyle: qrStyle.value,
            finderStyle: finderStyle.value,
            ecc: eccLevel.value,
            quietZone: quietZone.value,
            moduleScale: moduleScale.value,
            pixelSize: pixelSize.value,
            format: selectedFormat,
            useBadge: useBadge.checked
        }));
    } catch (err) {
        // localStorage nicht verfuegbar (z.B. private mode) - Persistenz still deaktivieren.
    }
}

function restoreSettings() {
    let saved = null;
    try {
        saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null');
    } catch (err) {
        return;
    }
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return;
    suppressPersist = true;
    for (const [control, value] of [[fgColor, saved.fg], [bgColor, saved.bg], [gradientColor, saved.gradient]]) {
        const color = normalizeHexColor(value, '');
        if (color) control.value = color;
    }
    for (const [select, setting] of [
        [gradientType, saved.gradientType], [qrStyle, saved.qrStyle],
        [finderStyle, saved.finderStyle], [eccLevel, saved.ecc],
        [quietZone, saved.quietZone], [pixelSize, saved.pixelSize],
    ]) {
        const value = typeof setting === 'number' ? String(setting) : setting;
        if (Array.from(select.options).some(option => option.value === value)) select.value = value;
    }
    const savedScale = readNumber(saved.moduleScale);
    if (Number.isInteger(savedScale) && savedScale >= 65 && savedScale <= 100) moduleScale.value = String(savedScale);
    if (typeof saved.useBadge === 'boolean') useBadge.checked = saved.useBadge;
    if (['solid', 'gradient', 'transparent'].includes(saved.colorMode)) setColorMode(saved.colorMode, { silent: true });
    if (typeof saved.preset === 'string' && (saved.preset === 'custom'
        || (typeof STYLE_PRESETS === 'object' && Object.prototype.hasOwnProperty.call(STYLE_PRESETS, saved.preset)))) {
        currentPreset = saved.preset;
    }
    if (typeof saved.format === 'string' && ['png', 'svg', 'pdf', 'eps'].includes(saved.format)) {
        selectedFormat = saved.format;
    }
    suppressPersist = false;
}

// --- Format / Export ---

function setSelectedFormat(requestedFormat) {
    const format = Object.keys(FORMAT_HINTS).includes(requestedFormat) ? requestedFormat : 'png';
    selectedFormat = format;
    document.querySelectorAll('.format-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.format === format);
    });
    downloadBtn.textContent = `Herunterladen (${format.toUpperCase()})`;
    formatHint.textContent = FORMAT_HINTS[format];
    const vector = format === 'svg' || format === 'eps';
    pixelSize.disabled = vector;
    saveSettings();
}

function getHistory() {
    try {
        const items = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
        if (!Array.isArray(items)) return [];
        const history = [];
        const historyControlRe = /[\x00-\x1f\x7f-\x9f\u2028\u2029]/;
        for (const entry of items) {
            if (entry && typeof entry.type === 'string' && entry.type.trim() && entry.type.length <= 64 &&
                !historyControlRe.test(entry.type) &&
                typeof entry.time === 'string' && entry.time.trim() && entry.time.length <= 64 &&
                !historyControlRe.test(entry.time) &&
                ['png', 'svg', 'pdf', 'eps', 'share'].includes(entry.format)) {
                history.push(entry);
                if (history.length === 8) break;
            }
        }
        return history;
    } catch (err) {
        return [];
    }
}

function saveHistory(items) {
    if (!Array.isArray(items)) return;
    try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(items.slice(0, 8)));
    } catch {
        // History is optional when storage is disabled or full.
    }
}

function renderHistory() {
    if (!historyList) return;
    const items = getHistory();
    historyList.innerHTML = '';
    if (!items.length) {
        const item = document.createElement('li');
        item.textContent = 'Noch keine Exporte.';
        historyList.appendChild(item);
        return;
    }
    items.forEach(entry => {
        const item = document.createElement('li');
        const left = document.createElement('span');
        const right = document.createElement('span');
        left.textContent = `${entry.type} - ${entry.format.toUpperCase()}`;
        right.textContent = entry.time;
        item.append(left, right);
        historyList.appendChild(item);
    });
}

function recordExport(format, type) {
    if (!['png', 'svg', 'pdf', 'eps', 'share'].includes(format)
        || typeof type !== 'string' || !type.trim() || type.length > 64
        || /[\x00-\x1f\x7f-\x9f\u2028\u2029]/.test(type)) {
        return;
    }
    const now = new Date();
    const items = getHistory();
    items.unshift({
        type,
        format,
        time: now.toLocaleString('de-AT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
    });
    saveHistory(items);
    renderHistory();
}

// --- Reset + Undo ---

function captureSnapshot() {
    const fields = [
        qrText, plainText, wifiSsid, wifiPassword, emailTo, emailSubject, emailBody,
        phoneNumber, smsPhone, smsMessage, vcardFirst, vcardLast, vcardOrg, vcardPhone,
        vcardEmail, vcardUrl, paypalHandle, paypalAmount, customPayload,
        wifiSecurity, eccLevel, pixelSize, quietZone, moduleScale, logoSize, badgeText,
        fgColor, bgColor, gradientColor, gradientType, qrStyle, finderStyle
    ];
    return {
        values: fields.map(f => f.value),
        fields,
        checks: [wifiHidden.checked, logoEnabled.checked, useBadge.checked],
        tab: currentTab,
        preset: currentPreset,
        mode: colorMode,
        format: selectedFormat,
        logo: uploadedLogo,
        logoLabel: logoName.textContent
    };
}

function restoreSnapshot(snap) {
    if (!snap || typeof snap !== 'object'
        || typeof snap.tab !== 'string' || !Object.prototype.hasOwnProperty.call(TYPE_LABELS, snap.tab)
        || !Array.isArray(snap.fields) || !Array.isArray(snap.values)
        || !Array.isArray(snap.checks) || snap.checks.length < 3) {
        return;
    }
    stopLogoLoad();
    logoInput.value = '';
    activateTab(document.querySelector(`.tab[data-tab="${snap.tab}"]`));
    snap.fields.forEach((f, i) => {
        if (f && typeof f === 'object' && i < snap.values.length && snap.values[i] !== undefined) {
            f.value = snap.values[i];
        }
    });
    [wifiHidden.checked, logoEnabled.checked, useBadge.checked] = snap.checks;
    uploadedLogo = snap.logo;
    logoName.textContent = snap.logoLabel;
    currentPreset = snap.preset;
    setColorMode(snap.mode, { silent: true });
    markPreset(snap.preset);
    setSelectedFormat(snap.format);
    updateCharacterCount();
    updateTypeSuggestion();
    updateLogoState();
    updateBrandingSummary();
    moduleScaleVal.textContent = `${moduleScale.value}%`;
    logoSizeVal.textContent = `${logoSize.value}%`;
    scheduleRender();
}

function showUndoToast() {
    if (!undoToast) return;
    undoToast.hidden = false;
    window.clearTimeout(undoTimer);
    undoTimer = window.setTimeout(() => {
        undoToast.hidden = true;
        undoSnapshot = null;
    }, 6000);
}

function resetApp() {
    stopLogoLoad();
    undoSnapshot = captureSnapshot();
    invalidatePreview();
    [
        qrText, plainText, wifiSsid, wifiPassword, emailTo, emailSubject, emailBody,
        phoneNumber, smsPhone, smsMessage, vcardFirst, vcardLast, vcardOrg, vcardPhone,
        vcardEmail, vcardUrl, paypalHandle, paypalAmount, customPayload
    ].forEach(control => { control.value = ''; });
    wifiSecurity.value = 'WPA';
    wifiHidden.checked = false;
    eccLevel.value = 'auto';
    pixelSize.value = '512';
    quietZone.value = '4';
    moduleScale.value = '92';
    moduleScaleVal.textContent = '92%';
    gradientType.value = 'linear';
    logoSize.value = '20';
    logoSizeVal.textContent = '20%';
    logoEnabled.checked = false;
    useBadge.checked = true;
    badgeText.value = 'LINK';
    uploadedLogo = null;
    logoInput.value = '';
    logoName.textContent = 'Kein Logo ausgewaehlt';
    updateTypeSuggestion();
    applyStylePreset('orchid');
    setSelectedFormat('png');
    updateCharacterCount();
    updateLogoState();
    activateTab(document.querySelector('.tab[data-tab="link"]'));
    clearError();
    showUndoToast();
}

// --- Event Listeners ---

function updateCharacterCount() {
    charCount.textContent = String(typeof qrText.value === 'string' ? qrText.value.length : 0);
}

qrText.addEventListener('input', () => {
    updateCharacterCount();
    updateTypeSuggestion();
    scheduleRender();
});

[
    plainText,
    emailTo,
    emailSubject,
    emailBody,
    phoneNumber,
    smsPhone,
    smsMessage,
    vcardFirst,
    vcardLast,
    vcardOrg,
    vcardPhone,
    vcardEmail,
    vcardUrl,
    paypalHandle,
    paypalAmount,
    customPayload,
    wifiSsid,
    wifiPassword,
    wifiSecurity,
    wifiHidden
].forEach(control => {
    control.addEventListener('input', scheduleRender);
    control.addEventListener('change', scheduleRender);
});

document.querySelectorAll('.clear-field').forEach(button => {
    button.addEventListener('click', () => {
        const target = document.getElementById(button.dataset.clear);
        if (!target) return;
        target.value = '';
        updateCharacterCount();
        updateTypeSuggestion();
        target.focus();
        scheduleRender();
    });
});

resetBtn.addEventListener('click', resetApp);

undoResetBtn.addEventListener('click', () => {
    if (!undoSnapshot) return;
    restoreSnapshot(undoSnapshot);
    undoSnapshot = null;
    undoToast.hidden = true;
});

historyToggle.addEventListener('click', () => {
    historyDrawer.hidden = !historyDrawer.hidden;
    renderHistory();
});

clearHistoryBtn.addEventListener('click', () => {
    saveHistory([]);
    renderHistory();
});

[fgColor, bgColor, gradientColor].forEach(control => {
    control.addEventListener('input', () => {
        markPreset('custom');
        scheduleRender();
    });
});

[qrStyle, finderStyle].forEach(control => {
    control.addEventListener('change', () => {
        markPreset('custom');
        scheduleRender();
    });
});

[eccLevel, quietZone, gradientType, moduleScale, logoSize, badgeText, pixelSize].forEach(control => {
    control.addEventListener('input', scheduleRender);
    control.addEventListener('change', scheduleRender);
});

eccLevel.addEventListener('change', updateEccNote);

useBadge.addEventListener('change', () => {
    updateBrandingSummary();
    scheduleRender();
});

badgeText.addEventListener('input', updateBrandingSummary);

logoEnabled.addEventListener('change', () => {
    if (!logoEnabled.checked && logoLoad) {
        stopLogoLoad();
        logoInput.value = '';
    }
    updateLogoState();
    scheduleRender();
});

logoSize.addEventListener('input', (e) => {
    logoSizeVal.textContent = `${e.target.value}%`;
});

moduleScale.addEventListener('input', (e) => {
    moduleScaleVal.textContent = `${e.target.value}%`;
});

document.querySelectorAll('.mode-btn').forEach(button => {
    button.addEventListener('click', () => setColorMode(button.dataset.colorMode));
});

document.querySelectorAll('.format-btn').forEach(button => {
    button.addEventListener('click', () => setSelectedFormat(button.dataset.format));
});

typeSuggestionBtn.addEventListener('click', applyTypeSuggestion);

// Cmd/Ctrl+S laedt den aktuellen QR-Code herunter
document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey
        && typeof e.key === 'string' && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (!downloadBtn.disabled) downloadBtn.click();
    }
});

logoInput.addEventListener('change', event => changeLogo(event?.target?.files?.[0]));

// Generate timestamp string for download filenames: YYYYMMDD-HHMMSS
function getTimestampSuffix() {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const year = now.getFullYear();
    const formattedYear = year >= 0 && year <= 9999
        ? String(year).padStart(4, '0')
        : `${year < 0 ? '-' : '+'}${String(Math.abs(year)).padStart(6, '0')}`;
    const date = `${formattedYear}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
    const time = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
    return `${date}-${time}`;
}

downloadBtn.addEventListener('click', async () => {
    const preview = exportPreview;
    if (downloadBtn.disabled || !preview) return;
    const format = selectedFormat;
    try {
        const filename = `qrcode-${getTimestampSuffix()}.${format}`;
        const blob = await buildExportBlob(preview, format);
        downloadBlob(blob, filename);
        recordExport(format, preview.type);
    } catch {
        if (exportPreview === preview) {
            showError('Fehler beim Download. Bitte versuche es erneut.');
        }
    }
});

shareBtn.addEventListener('click', async () => {
    const preview = exportPreview;
    if (shareBtn.disabled || !preview) return;
    sharePending = true;
    shareBtn.disabled = true;
    try {
        if (typeof navigator.share === 'function' && typeof navigator.canShare === 'function') {
            const blob = await buildExportBlob(preview, 'png');
            const files = [new File([blob], `qrcode-${getTimestampSuffix()}.png`, { type: 'image/png' })];
            if (navigator.canShare({ files })) {
                await navigator.share({ files, title: 'QR-Code' });
                recordExport('share', preview.type);
                return;
            }
        }

        await navigator.clipboard.writeText(preview.payload);
        if (exportPreview === preview) {
            setStatus('ok', 'Inhalt kopiert', 'Der QR-Inhalt wurde in die Zwischenablage kopiert.');
        }
    } catch (err) {
        if (err?.name !== 'AbortError' && exportPreview === preview) {
            showError('Teilen ist in diesem Browser nicht verfuegbar.');
        }
    } finally {
        sharePending = false;
        shareBtn.disabled = !exportPreview;
    }
});

// --- Init ---

document.body.dataset.theme = 'orchid';
restoreSettings();
initTabs();
initStylePresets();
initColorSwatches();
setColorMode(colorMode, { silent: true });
markPreset(currentPreset);
updateCharacterCount();
updateLogoState();
updateBrandingSummary();
moduleScaleVal.textContent = `${moduleScale.value}%`;
setSelectedFormat(selectedFormat);
renderHistory();
renderPreview();
