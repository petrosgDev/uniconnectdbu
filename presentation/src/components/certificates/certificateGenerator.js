import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import { escapeHtml, generateQrMatrix } from '../../services/apiClient.js';

export const CERTIFICATE_TEMPLATES = [
  {
    id: 'classic-crest',
    name: 'Classic University Crest',
    description: 'Ivory academic frame with DBU navy border, gold inner rule, and classic serif honors.',
    accent: '#B8860B',
    primary: '#0F4B7D',
    surface: '#FCF9F2',
  },
  {
    id: 'modern-blue',
    name: 'Modern Executive Blue',
    description: 'Crisp white credential with DBU cobalt header bar and sleek modern typography.',
    accent: '#1476B0',
    primary: '#0F4B7D',
    surface: '#FFFFFF',
  },
  {
    id: 'minimal-gold',
    name: 'Minimal Gold Honors',
    description: 'Architectural obsidian & gold double-border layout for distinction & leadership awards.',
    accent: '#B8860B',
    primary: '#18181B',
    surface: '#FCFBF8',
  },
];

export const PARTICIPANT_DATA_FIELDS = [
  { key: 'fullName', label: 'Full Name', required: true, hint: 'Participant full name (always shown)' },
  { key: 'universityId', label: 'University ID', required: false, hint: 'e.g., DBU/1408/16' },
  { key: 'department', label: 'Department', required: false, hint: 'Academic department / college' },
  { key: 'email', label: 'Email Address', required: false, hint: 'University email address' },
  { key: 'ticketId', label: 'Registration / Pass ID', required: false, hint: 'Verified QR ticket code' },
];

export function parseIncludedFields(raw) {
  const list = Array.isArray(raw)
    ? raw
    : String(raw || 'fullName,universityId,department')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
  if (!list.includes('fullName')) list.unshift('fullName');
  return Array.from(new Set(list));
}

export function templatePalette(templateId) {
  const key = String(templateId || 'classic-crest').toLowerCase();
  if (key === 'modern-blue' || key === 'modern') {
    return {
      id: 'modern-blue',
      bg: [255, 255, 255],
      bgHex: '#FFFFFF',
      primary: [15, 75, 125],
      primaryHex: '#0F4B7D',
      accent: [20, 118, 176],
      accentHex: '#1476B0',
      ink: [23, 33, 43],
      inkHex: '#17212B',
      muted: [95, 108, 122],
      mutedHex: '#5F6C7A',
      hairline: [203, 213, 225],
      hairlineHex: '#CBD5E1',
    };
  }
  if (key === 'minimal-gold' || key === 'minimal') {
    return {
      id: 'minimal-gold',
      bg: [252, 251, 248],
      bgHex: '#FCFBF8',
      primary: [24, 24, 27],
      primaryHex: '#18181B',
      accent: [184, 134, 11],
      accentHex: '#B8860B',
      ink: [24, 24, 27],
      inkHex: '#18181B',
      muted: [100, 105, 114],
      mutedHex: '#646972',
      hairline: [212, 208, 198],
      hairlineHex: '#D4D0C6',
    };
  }
  return {
    id: 'classic-crest',
    bg: [252, 249, 242],
    bgHex: '#FCF9F2',
    primary: [15, 75, 125],
    primaryHex: '#0F4B7D',
    accent: [184, 134, 11],
    accentHex: '#B8860B',
    ink: [23, 33, 43],
    inkHex: '#17212B',
    muted: [92, 102, 114],
    mutedHex: '#5C6672',
    hairline: [210, 200, 180],
    hairlineHex: '#D2C8B4',
  };
}

export function buildParticipantMetaItems(cert) {
  const fields = parseIncludedFields(cert?.includedFields);
  const items = [];
  if (fields.includes('universityId') && cert?.recipientUniversityId) {
    items.push({ key: 'universityId', label: 'University ID', value: cert.recipientUniversityId });
  }
  if (fields.includes('department') && cert?.recipientDepartment) {
    items.push({ key: 'department', label: 'Department', value: cert.recipientDepartment });
  }
  if (fields.includes('email') && cert?.recipientEmail) {
    items.push({ key: 'email', label: 'Email', value: cert.recipientEmail });
  }
  if (fields.includes('ticketId') && cert?.ticketId) {
    items.push({ key: 'ticketId', label: 'Pass ID', value: cert.ticketId });
  }
  return items;
}

export function buildVerificationUrl(code) {
  const clean = String(code || '').trim();
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/certificates?verify=${encodeURIComponent(clean)}`;
  }
  return clean;
}

async function loadImageDataUrl(src) {
  if (!src || typeof window === 'undefined') return null;
  const trimmed = String(src).trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('data:image/')) {
    return trimmed;
  }
  try {
    const resolved = trimmed.startsWith('/') || trimmed.startsWith('http') ? trimmed : `/${trimmed}`;
    const res = await fetch(resolved, { mode: 'cors' });
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch (_) {
    return null;
  }
}

function pdfSafe(val) {
  return String(val == null ? '' : val)
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u00B7/g, '|')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[^\x20-\xFF]/g, ' ')
    .trim();
}

export async function generateCertificatePdfBlob(cert) {
  const palette = templatePalette(cert.templateId);
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();  // 841.89
  const pageH = doc.internal.pageSize.getHeight(); // 595.28

  // 1. Background
  doc.setFillColor(...palette.bg);
  doc.rect(0, 0, pageW, pageH, 'F');

  if (palette.id === 'modern-blue') {
    doc.setFillColor(...palette.primary);
    doc.rect(0, 0, pageW, 64, 'F');
    doc.rect(0, pageH - 14, pageW, 14, 'F');
  }

  // Outer & Inner Borders
  doc.setDrawColor(...palette.primary);
  doc.setLineWidth(2.4);
  doc.rect(24, 24, pageW - 48, pageH - 48, 'S');

  doc.setDrawColor(...palette.accent);
  doc.setLineWidth(0.9);
  doc.rect(34, 34, pageW - 68, pageH - 68, 'S');

  // Corner accents
  const cLen = 14;
  doc.setLineWidth(2);
  // Top-left
  doc.line(34, 34 + cLen, 34, 34); doc.line(34, 34, 34 + cLen, 34);
  // Top-right
  doc.line(pageW - 34 - cLen, 34, pageW - 34, 34); doc.line(pageW - 34, 34, pageW - 34, 34 + cLen);
  // Bottom-left
  doc.line(34, pageH - 34 - cLen, 34, pageH - 34); doc.line(34, pageH - 34, 34 + cLen, pageH - 34);
  // Bottom-right
  doc.line(pageW - 34 - cLen, pageH - 34, pageW - 34, pageH - 34); doc.line(pageW - 34, pageH - 34 - cLen, pageW - 34, pageH - 34);

  // 2. University Crest & Optional Organizer Logo
  const uniCrestData = await loadImageDataUrl('/assets/aistudio/image_abd70453.png');
  const orgLogoData = await loadImageDataUrl(cert.logoUrl);

  if (palette.id === 'modern-blue') {
    if (uniCrestData) {
      try { doc.addImage(uniCrestData, 'PNG', 44, 12, 40, 40); } catch (_) {}
    }
    if (orgLogoData) {
      try { doc.addImage(orgLogoData, 'PNG', pageW - 94, 12, 48, 40); } catch (_) {}
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(255, 255, 255);
    doc.text('DEBRE BIRHAN UNIVERSITY  |  UNICONNECT OFFICIAL CREDENTIAL', pageW / 2, 36, { align: 'center' });
  } else {
    if (uniCrestData) {
      try { doc.addImage(uniCrestData, 'PNG', pageW / 2 - 24, 46, 48, 48); } catch (_) {}
    }
    if (orgLogoData) {
      try { doc.addImage(orgLogoData, 'PNG', pageW - 122, 48, 64, 52); } catch (_) {}
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...palette.primary);
    doc.text('DEBRE BIRHAN UNIVERSITY  |  OFFICE OF STUDENT AFFAIRS & EVENTS', pageW / 2, uniCrestData ? 114 : 74, {
      align: 'center',
    });
  }

  // 3. Certificate Title
  let cursorY = palette.id === 'modern-blue' ? 122 : 154;
  doc.setFont('times', 'bold');
  doc.setFontSize(28);
  doc.setTextColor(...palette.ink);
  const titleLines = doc.splitTextToSize(pdfSafe(cert.title || 'Certificate of Completion'), pageW - 160);
  titleLines.forEach((line) => {
    doc.text(line, pageW / 2, cursorY, { align: 'center' });
    cursorY += 32;
  });

  doc.setDrawColor(...palette.accent);
  doc.setLineWidth(1.2);
  doc.line(pageW / 2 - 95, cursorY - 12, pageW / 2 + 95, cursorY - 12);

  cursorY += 16;
  doc.setFont('times', 'italic');
  doc.setFontSize(13);
  doc.setTextColor(...palette.muted);
  doc.text('This certificate is proudly presented to', pageW / 2, cursorY, { align: 'center' });

  // 4. Participant Name
  cursorY += 38;
  const recipientName = pdfSafe(cert.recipientName || 'Verified Participant');
  doc.setFont('times', 'bold');
  doc.setFontSize(30);
  doc.setTextColor(...palette.primary);
  doc.text(recipientName, pageW / 2, cursorY, { align: 'center' });

  const nameW = Math.min(460, Math.max(240, doc.getTextWidth(recipientName) + 44));
  doc.setDrawColor(...palette.hairline);
  doc.setLineWidth(0.9);
  doc.line(pageW / 2 - nameW / 2, cursorY + 9, pageW / 2 + nameW / 2, cursorY + 9);

  // 5. Selective Participant Data Fields (controlled by organizer)
  const metaItems = buildParticipantMetaItems(cert);
  if (metaItems.length) {
    cursorY += 27;
    const metaText = pdfSafe(metaItems.map((m) => `${m.label}: ${m.value}`).join('   |   '));
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(...palette.muted);
    const metaLines = doc.splitTextToSize(metaText, pageW - 160);
    metaLines.forEach((ml) => {
      doc.text(ml, pageW / 2, cursorY, { align: 'center' });
      cursorY += 14;
    });
  } else {
    cursorY += 14;
  }

  // 6. Event Name, Description & Dates
  cursorY += 12;
  doc.setFont('times', 'normal');
  doc.setFontSize(12.5);
  doc.setTextColor(...palette.muted);
  doc.text('for verified attendance and successful completion of', pageW / 2, cursorY, { align: 'center' });

  cursorY += 25;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(...palette.ink);
  const eventLines = doc.splitTextToSize(pdfSafe(cert.eventName || 'DBU Campus Event'), pageW - 180);
  eventLines.slice(0, 2).forEach((el) => {
    doc.text(el, pageW / 2, cursorY, { align: 'center' });
    cursorY += 21;
  });

  if (cert.eventDescription) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(...palette.muted);
    const descLines = doc.splitTextToSize(pdfSafe(cert.eventDescription), pageW - 220);
    descLines.slice(0, 2).forEach((dl) => {
      doc.text(dl, pageW / 2, cursorY, { align: 'center' });
      cursorY += 13;
    });
  }

  const dateParts = [];
  if (cert.eventDate) dateParts.push(`Event Date: ${cert.eventDate}`);
  if (cert.completionDate) dateParts.push(`Completion Date: ${cert.completionDate}`);
  if (dateParts.length) {
    cursorY += 6;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(...palette.muted);
    doc.text(pdfSafe(dateParts.join('   |   ')), pageW / 2, cursorY, { align: 'center' });
  }

  // 7. Footer: Signature (Left), Certificate Details (Center), QR Verification (Right)
  const footerBaseY = pageH - 72;
  const sigCenterX = 165;
  const sigData = await loadImageDataUrl(cert.signatureUrl);
  if (sigData) {
    try { doc.addImage(sigData, 'PNG', sigCenterX - 55, footerBaseY - 72, 110, 38); } catch (_) {}
  }
  doc.setDrawColor(...palette.hairline);
  doc.setLineWidth(1);
  doc.line(sigCenterX - 85, footerBaseY - 28, sigCenterX + 85, footerBaseY - 28);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...palette.ink);
  doc.text(pdfSafe(cert.signatoryName || cert.organizerName || 'Authorized Signatory'), sigCenterX, footerBaseY - 13, {
    align: 'center',
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...palette.muted);
  doc.text(pdfSafe(cert.signatoryTitle || cert.organizerName || 'Debre Birhan University'), sigCenterX, footerBaseY, {
    align: 'center',
  });

  // Center metadata
  const centerX = pageW / 2;
  const certCode = pdfSafe(cert.certificateCode || 'CERT-DBU-2026');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...palette.primary);
  doc.text(`Certificate ID: ${certCode}`, centerX, footerBaseY - 30, { align: 'center' });

  const issueParts = [`Issued: ${pdfSafe(cert.issueDate || '-')}`];
  if (Number(cert.hoursCompleted) > 0) issueParts.push(`${cert.hoursCompleted} Credited Hours`);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...palette.muted);
  doc.text(issueParts.join('  |  '), centerX, footerBaseY - 14, { align: 'center' });
  doc.setFontSize(8.5);
  doc.text(pdfSafe(cert.organizerName || cert.issuer || 'UniConnect DBU'), centerX, footerBaseY, { align: 'center' });

  // Right QR Verification Matrix
  const qrSize = 72;
  const qrX = pageW - 138;
  const qrY = footerBaseY - 82;
  try {
    const qr = QRCode.create(buildVerificationUrl(certCode), { errorCorrectionLevel: 'M' });
    const count = qr.modules.size;
    const cell = qrSize / count;
    doc.setFillColor(255, 255, 255);
    doc.rect(qrX - 3, qrY - 3, qrSize + 6, qrSize + 6, 'F');
    doc.setFillColor(...palette.primary);
    for (let r = 0; r < count; r += 1) {
      for (let c = 0; c < count; c += 1) {
        if (qr.modules.get(r, c)) {
          doc.rect(qrX + c * cell, qrY + r * cell, cell, cell, 'F');
        }
      }
    }
  } catch (_) {}

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...palette.muted);
  doc.text('SCAN TO VERIFY', qrX + qrSize / 2, footerBaseY + 2, { align: 'center' });

  return doc.output('blob');
}

export async function downloadCertificatePdf(cert) {
  const blob = await generateCertificatePdfBlob(cert);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${String(cert.certificateCode || 'certificate').replace(/[^a-zA-Z0-9._-]/g, '_')}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function buildRichCertificateSvg(cert) {
  const safe = escapeHtml;
  const palette = templatePalette(cert.templateId);
  const metaItems = buildParticipantMetaItems(cert);
  const metaLine = metaItems.map((m) => `${m.label}: ${m.value}`).join('   ·   ');
  const qrMatrix = generateQrMatrix(buildVerificationUrl(cert.certificateCode));
  const cells = qrMatrix.length;
  const qrSize = 92;
  const cellPx = qrSize / cells;
  let qrRects = `<rect x="0" y="0" width="${qrSize}" height="${qrSize}" rx="4" fill="#FFFFFF"/>`;
  for (let r = 0; r < cells; r += 1) {
    for (let c = 0; c < cells; c += 1) {
      if (qrMatrix[r][c]) {
        qrRects += `<rect x="${(c * cellPx).toFixed(2)}" y="${(r * cellPx).toFixed(2)}" width="${cellPx.toFixed(2)}" height="${cellPx.toFixed(2)}" fill="${palette.primaryHex}"/>`;
      }
    }
  }
  const topBar =
    palette.id === 'modern-blue'
      ? `<rect x="0" y="0" width="1200" height="84" fill="${palette.primaryHex}"/>
         <text x="600" y="50" fill="#FFFFFF" font-family="sans-serif" font-size="16" font-weight="700" letter-spacing="3.5" text-anchor="middle">DEBRE BIRHAN UNIVERSITY · UNICONNECT OFFICIAL CREDENTIAL</text>`
      : `<text x="600" y="108" fill="${palette.primaryHex}" font-family="sans-serif" font-size="15" font-weight="700" letter-spacing="3.5" text-anchor="middle">DEBRE BIRHAN UNIVERSITY · OFFICE OF STUDENT AFFAIRS &amp; EVENTS</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="840" viewBox="0 0 1200 840">
  <rect width="1200" height="840" fill="${palette.bgHex}"/>
  ${topBar}
  <rect x="30" y="30" width="1140" height="780" fill="none" stroke="${palette.primaryHex}" stroke-width="3"/>
  <rect x="44" y="44" width="1112" height="752" fill="none" stroke="${palette.accentHex}" stroke-width="1.2"/>
  <text x="600" y="188" fill="${palette.inkHex}" font-family="Georgia, serif" font-size="44" font-weight="700" text-anchor="middle">${safe(cert.title || 'Certificate of Completion')}</text>
  <line x1="470" y1="212" x2="730" y2="212" stroke="${palette.accentHex}" stroke-width="2"/>
  <text x="600" y="260" fill="${palette.mutedHex}" font-family="Georgia, serif" font-style="italic" font-size="19" text-anchor="middle">This certificate is proudly presented to</text>
  <text x="600" y="330" fill="${palette.primaryHex}" font-family="Georgia, serif" font-size="48" font-weight="700" text-anchor="middle">${safe(cert.recipientName || 'Verified Participant')}</text>
  <line x1="340" y1="348" x2="860" y2="348" stroke="${palette.hairlineHex}" stroke-width="1.2"/>
  ${metaLine ? `<text x="600" y="384" fill="${palette.mutedHex}" font-family="sans-serif" font-size="16" text-anchor="middle">${safe(metaLine)}</text>` : ''}
  <text x="600" y="445" fill="${palette.mutedHex}" font-family="Georgia, serif" font-size="18" text-anchor="middle">for verified attendance and successful completion of</text>
  <text x="600" y="490" fill="${palette.inkHex}" font-family="sans-serif" font-size="28" font-weight="700" text-anchor="middle">${safe(cert.eventName || 'DBU Campus Event')}</text>
  <text x="600" y="528" fill="${palette.mutedHex}" font-family="sans-serif" font-size="15" text-anchor="middle">${safe(cert.eventDescription || '')}</text>
  <text x="600" y="564" fill="${palette.mutedHex}" font-family="sans-serif" font-size="15" text-anchor="middle">${cert.eventDate ? `Event Date: ${safe(cert.eventDate)}` : ''}${cert.completionDate ? `  ·  Completion Date: ${safe(cert.completionDate)}` : ''}</text>
  <line x1="110" y1="688" x2="360" y2="688" stroke="${palette.hairlineHex}" stroke-width="1.5"/>
  <text x="235" y="716" fill="${palette.inkHex}" font-family="sans-serif" font-size="16" font-weight="700" text-anchor="middle">${safe(cert.signatoryName || cert.organizerName || 'Authorized Signatory')}</text>
  <text x="235" y="738" fill="${palette.mutedHex}" font-family="sans-serif" font-size="13" text-anchor="middle">${safe(cert.signatoryTitle || 'Debre Birhan University')}</text>
  <text x="600" y="688" fill="${palette.primaryHex}" font-family="sans-serif" font-size="15" font-weight="700" text-anchor="middle">Certificate ID: ${safe(cert.certificateCode)}</text>
  <text x="600" y="714" fill="${palette.mutedHex}" font-family="sans-serif" font-size="14" text-anchor="middle">Issued: ${safe(cert.issueDate || '-')} · ${Number(cert.hoursCompleted) || 4} Credited Hours</text>
  <text x="600" y="738" fill="${palette.mutedHex}" font-family="sans-serif" font-size="13" text-anchor="middle">${safe(cert.organizerName || cert.issuer || 'UniConnect DBU')}</text>
  <g transform="translate(970, 620)">${qrRects}</g>
  <text x="1016" y="734" fill="${palette.mutedHex}" font-family="sans-serif" font-size="11" font-weight="700" text-anchor="middle">SCAN TO VERIFY</text>
</svg>`;
}

