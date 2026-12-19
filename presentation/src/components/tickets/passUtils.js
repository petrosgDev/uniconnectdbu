import { escapeHtml, formatEventDate, generateQrMatrix } from '../../services/apiClient.js';

export function copyTextToClipboard(text, onDone) {
  const val = String(text || '');
  if (!val) return;
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    navigator.clipboard.writeText(val).then(
      () => {
        if (onDone) onDone(true);
      },
      () => fallbackCopy(val, onDone)
    );
    return;
  }
  fallbackCopy(val, onDone);
}

function fallbackCopy(val, onDone) {
  try {
    const ta = document.createElement('textarea');
    ta.value = val;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    if (onDone) onDone(true);
  } catch (_) {
    if (onDone) onDone(false);
  }
}

export function formatIsoTimestamp(isoStr) {
  if (!isoStr) return '—';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return String(isoStr);
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function buildPassSvgString(ticket, evt, user) {
  const esc = escapeHtml;
  const matrix = generateQrMatrix(ticket.id);
  const cells = matrix.length;
  const cellSize = 7;
  const qrPx = cells * cellSize;
  const pad = 16;
  const boxSize = qrPx + pad * 2;
  let qrRects = `<rect x="0" y="0" width="${boxSize}" height="${boxSize}" rx="8" fill="#FFFFFF"/>`;
  for (let r = 0; r < cells; r += 1) {
    for (let c = 0; c < cells; c += 1) {
      if (matrix[r][c]) {
        qrRects += `<rect x="${pad + c * cellSize}" y="${pad + r * cellSize}" width="${cellSize}" height="${cellSize}" fill="#090909"/>`;
      }
    }
  }
  const statusText =
    ticket.status === 'checked_in' ? 'CHECKED IN' : ticket.status === 'cancelled' ? 'CANCELLED' : 'CONFIRMED';
  const tierText = evt && Number(evt.priceEtb) > 0 ? `Full Pass · ${evt.priceEtb} ETB` : 'Full Pass · Free';
  const cs = typeof getComputedStyle === 'function' ? getComputedStyle(document.documentElement) : null;
  const accentStroke = (cs && cs.getPropertyValue('--gold').trim()) || '#2D7FB8';
  const accentText = (cs && cs.getPropertyValue('--gold-on-dark').trim()) || '#5FB2EA';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="840" height="440" viewBox="0 0 840 440">
  <rect width="840" height="440" rx="16" fill="#0C0B09"/>
  <rect x="16" y="16" width="808" height="408" rx="12" fill="#161411" stroke="${esc(accentStroke)}" stroke-width="1.5"/>
  <text x="44" y="56" fill="${esc(accentText)}" font-family="sans-serif" font-size="13" font-weight="700" letter-spacing="2">UNICONNECT DBU · DIGITAL CAMPUS PASS</text>
  <text x="44" y="96" fill="#F8F8F6" font-family="sans-serif" font-size="24" font-weight="700">${esc(ticket.eventTitle)}</text>
  <text x="44" y="124" fill="#9D9A93" font-family="sans-serif" font-size="14">${esc(ticket.eventCategory)} · ${esc(tierText)}</text>
  <line x1="44" y1="146" x2="540" y2="146" stroke="#2D2A24" stroke-width="1"/>
  <text x="44" y="182" fill="#9D9A93" font-family="sans-serif" font-size="12">ATTENDEE</text>
  <text x="44" y="204" fill="#F8F8F6" font-family="sans-serif" font-size="16" font-weight="600">${esc(ticket.studentName)} (${esc((user && user.studentIdNumber) || ticket.studentId || 'DBU')})</text>
  <text x="44" y="242" fill="#9D9A93" font-family="sans-serif" font-size="12">DATE &amp; TIME</text>
  <text x="44" y="264" fill="#F8F8F6" font-family="sans-serif" font-size="15">${esc(formatEventDate(ticket.eventDate))} · ${esc(ticket.eventTime)}</text>
  <text x="44" y="302" fill="#9D9A93" font-family="sans-serif" font-size="12">CAMPUS VENUE</text>
  <text x="44" y="324" fill="#F8F8F6" font-family="sans-serif" font-size="15">${esc(ticket.venue)}</text>
  <text x="44" y="384" fill="${esc(accentText)}" font-family="sans-serif" font-size="16" font-weight="700">TICKET ID: ${esc(ticket.id)}</text>
  <text x="540" y="384" fill="#F8F8F6" font-family="sans-serif" font-size="14" font-weight="700" text-anchor="end">${statusText}</text>
  <line x1="566" y1="40" x2="566" y2="400" stroke="#2D2A24" stroke-width="1.5" stroke-dasharray="6 6"/>
  <g transform="translate(600, 96)">${qrRects}</g>
  <text x="696" y="326" fill="#9D9A93" font-family="sans-serif" font-size="12" text-anchor="middle" letter-spacing="1.5">SCAN AT VENUE DOOR</text>
</svg>`;
}

export function downloadQrCodeSvg(ticket) {
  if (!ticket || !ticket.id) return;
  const matrix = generateQrMatrix(ticket.id);
  const cells = matrix.length;
  const cellSize = 10;
  const qrPx = cells * cellSize;
  const pad = 24;
  const size = qrPx + pad * 2;
  let qrRects = `<rect width="${size}" height="${size}" rx="12" fill="#FFFFFF"/>`;
  for (let r = 0; r < cells; r += 1) {
    for (let c = 0; c < cells; c += 1) {
      if (matrix[r][c]) {
        qrRects += `<rect x="${pad + c * cellSize}" y="${pad + r * cellSize}" width="${cellSize}" height="${cellSize}" fill="#090909"/>`;
      }
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${qrRects}</svg>`;
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${ticket.id}-qr.svg`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function downloadPassSvg(ticket, evt, user) {
  const svg = buildPassSvgString(ticket, evt, user);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${ticket.id}.svg`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function downloadCalendarIcs(ticket, evt) {
  const cleanDate = String(ticket.eventDate || '2026-12-15').replace(/-/g, '');
  const timeMatch = /(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})/.exec(String(ticket.eventTime || ''));
  const startClock = timeMatch ? `${timeMatch[1].padStart(2, '0')}${timeMatch[2]}00` : '090000';
  const endClock = timeMatch ? `${timeMatch[3].padStart(2, '0')}${timeMatch[4]}00` : '120000';
  const desc = [
    `Ticket ID: ${ticket.id}`,
    `Attendee: ${ticket.studentName}`,
    evt && evt.organizer ? `Organizer: ${evt.organizer}` : '',
    evt && evt.description ? evt.description : '',
  ]
    .filter(Boolean)
    .join('\\n')
    .replace(/,/g, '\\,');

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//UniConnect DBU//Campus Pass//EN',
    'BEGIN:VEVENT',
    `UID:${ticket.id}@eventhub.dbu.edu.et`,
    `DTSTAMP:${cleanDate}T080000Z`,
    `DTSTART:${cleanDate}T${startClock}`,
    `DTEND:${cleanDate}T${endClock}`,
    `SUMMARY:${ticket.eventTitle} (${ticket.id})`,
    `LOCATION:${ticket.venue}, Debre Birhan University`,
    `DESCRIPTION:${desc}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${ticket.id}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

