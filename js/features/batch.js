import { showToast } from '../core/toast.js';
import { st } from '../core/state.js';
import { fgColorInput, bgColorInput, qrSize, frameColorInput, frameTextInput } from '../core/dom.js';
import { generateStyledSVG } from '../design/render-svg.js';
import { escapeHtml } from '../core/sanitize.js';

function createBatchQR(data, opts) {
    const dotsOpts = { color: opts.color || fgColorInput.value, type: st.currentPattern };
    if (st.useGradient && !opts.color) dotsOpts.gradient = st.gradientColor2;
    return new QRCodeStyling({
        width: opts.width,
        height: opts.height,
        data,
        qrShape: st.qrShape || 'square',
        dotsOptions: dotsOpts,
        backgroundOptions: { color: bgColorInput.value },
        cornersSquareOptions: { type: st.currentOuterCorner },
        cornersDotOptions: { type: st.currentInnerCorner },
        margin: opts.margin ?? 2,
        errorCorrectionLevel: 'M'
    });
}

function parseCsvLine(line) {
    const cols = [];
    let current = '';
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"') {
            if (quoted && line[i + 1] === '"') {
                current += '"';
                i++;
            } else {
                quoted = !quoted;
            }
        } else if (char === ',' && !quoted) {
            cols.push(current.trim());
            current = '';
        } else {
            current += char;
        }
    }
    cols.push(current.trim());
    return cols;
}

function escapeCsv(value) {
    const text = String(value ?? '');
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function safeBatchFilename(label, index) {
    const safe = String(label || '')
        .replace(/[<>:"/\\|?*\u0000-\u001F]/g, '-')
        .replace(/^\.+|\.+$/g, '')
        .trim()
        .slice(0, 80);
    return (safe || `qr-${String(index + 1).padStart(3, '0')}`);
}

export function initBatch() {
    const batchBtn = document.getElementById('batchModeBtn');
    const overlay = document.getElementById('batchOverlay');
    const closeBtn = document.getElementById('batchCloseBtn');
    const backBtn = document.getElementById('batchBackBtn');
    const pasteTab = document.getElementById('batchPasteTab');
    const csvTab = document.getElementById('batchCsvTab');
    const pastePanel = document.getElementById('batchPastePanel');
    const csvPanel = document.getElementById('batchCsvPanel');
    const pasteInput = document.getElementById('batchPasteInput');
    const dropZone = document.getElementById('batchDropZone');
    const csvInput = document.getElementById('batchCsvInput');
    const preview = document.getElementById('batchPreview');
    const grid = document.getElementById('batchGrid');
    const countEl = document.getElementById('batchCount');
    const downloadZip = document.getElementById('batchDownloadZip');
    const downloadSheet = document.getElementById('batchDownloadSheet');

    if (!batchBtn || !overlay) return;

    let batchItems = [];

    function getFocusable() {
        return Array.from(overlay.querySelectorAll('button:not([disabled]):not(.hidden), textarea, input:not(.hidden), [tabindex="0"]'))
            .filter(el => el.offsetParent !== null);
    }

    function openOverlay() {
        overlay.classList.remove('hidden');
        setTimeout(() => {
            const first = pasteInput && !pastePanel.classList.contains('hidden') ? pasteInput : closeBtn;
            if (first) first.focus();
        }, 0);
    }
    function closeOverlay() {
        overlay.classList.add('hidden');
        if (batchBtn) batchBtn.focus();
    }

    batchBtn.addEventListener('click', openOverlay);
    closeBtn.addEventListener('click', closeOverlay);
    backBtn.addEventListener('click', closeOverlay);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) closeOverlay(); });
    document.addEventListener('keydown', (e) => {
        if (overlay.classList.contains('hidden')) return;
        if (e.key === 'Escape') {
            e.preventDefault();
            closeOverlay();
            return;
        }
        if (e.key === 'Tab') {
            const focusables = getFocusable();
            if (!focusables.length) return;
            const first = focusables[0];
            const last = focusables[focusables.length - 1];
            if (e.shiftKey && document.activeElement === first) {
                e.preventDefault();
                last.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault();
                first.focus();
            }
        }
    });

    pasteTab.addEventListener('click', () => {
        pasteTab.style.background = 'var(--md-primary)';
        pasteTab.style.color = 'var(--md-on-primary)';
        csvTab.style.background = 'transparent';
        csvTab.style.color = 'var(--md-on-surface-variant)';
        pastePanel.classList.remove('hidden');
        csvPanel.classList.add('hidden');
    });
    csvTab.addEventListener('click', () => {
        csvTab.style.background = 'var(--md-primary)';
        csvTab.style.color = 'var(--md-on-primary)';
        pasteTab.style.background = 'transparent';
        pasteTab.style.color = 'var(--md-on-surface-variant)';
        csvPanel.classList.remove('hidden');
        pastePanel.classList.add('hidden');
    });

    pasteInput.addEventListener('input', () => {
        const allLines = pasteInput.value.split('\n').map(l => l.trim()).filter(l => l.length > 0);
        if (allLines.length > 100) {
            showToast('Batch limited to 100 codes — extra lines ignored', 'warn');
        }
        const lines = allLines.slice(0, 100);
        batchItems = lines.map((line, i) => ({ data: line, label: `qr-${String(i + 1).padStart(3, '0')}`, color: null }));
        renderPreview();
    });

    dropZone.addEventListener('click', () => csvInput.click());
    dropZone.addEventListener('dragover', (e) => { e.preventDefault(); dropZone.classList.add('drag-over'); });
    dropZone.addEventListener('dragleave', () => dropZone.classList.remove('drag-over'));
    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.classList.remove('drag-over');
        if (e.dataTransfer.files.length) parseCsv(e.dataTransfer.files[0]);
    });
    csvInput.addEventListener('change', (e) => {
        if (e.target.files.length) parseCsv(e.target.files[0]);
    });

    function parseCsv(file) {
        const reader = new FileReader();
        reader.onload = (e) => {
            const text = e.target.result;
            const rows = text.split(/\r?\n/).map(r => r.trim()).filter(r => r.length > 0);
            if (rows.length === 0) {
                showToast('CSV file is empty', 'warn');
                return;
            }
            const firstCols = parseCsvLine(rows[0]).map(h => h.toLowerCase());
            const hasHeader = firstCols.includes('data') || firstCols.includes('label') || firstCols.includes('color');
            const startIdx = hasHeader ? 1 : 0;
            const dataIdx = hasHeader ? firstCols.indexOf('data') : 0;
            const labelIdx = hasHeader ? firstCols.indexOf('label') : -1;
            const colorIdx = hasHeader ? firstCols.indexOf('color') : -1;
            const totalDataRows = rows.length - startIdx;
            if (totalDataRows <= 0) {
                showToast('No data rows found in CSV', 'warn');
                return;
            }
            if (totalDataRows > 100) {
                showToast('Batch limited to 100 codes — extra rows ignored', 'warn');
            }
            batchItems = [];
            for (let i = startIdx; i < Math.min(rows.length, startIdx + 100); i++) {
                const cols = parseCsvLine(rows[i]);
                const data = dataIdx >= 0 ? cols[dataIdx] : cols[0];
                if (!data) continue;
                const itemIndex = batchItems.length + 1;
                batchItems.push({
                    data,
                    label: (labelIdx >= 0 && cols[labelIdx]) ? cols[labelIdx] : `qr-${String(itemIndex).padStart(3, '0')}`,
                    color: (colorIdx >= 0 && cols[colorIdx]) ? cols[colorIdx] : null
                });
            }
            renderPreview();
        };
        reader.readAsText(file);
    }

    function renderPreview() {
        grid.innerHTML = '';
        countEl.textContent = batchItems.length;
        if (batchItems.length === 0) {
            preview.classList.add('hidden');
            downloadZip.classList.add('hidden');
            downloadSheet.classList.add('hidden');
            return;
        }
        preview.classList.remove('hidden');
        downloadZip.classList.remove('hidden');
        downloadSheet.classList.remove('hidden');

        batchItems.forEach((item) => {
            const thumb = document.createElement('div');
            thumb.className = 'flex flex-col items-center gap-1';
            const canvasWrap = document.createElement('div');
            canvasWrap.className = 'batch-thumb';
            canvasWrap.style.width = '80px';
            canvasWrap.style.height = '80px';
            canvasWrap.style.borderRadius = '0.5rem';
            canvasWrap.style.background = 'var(--md-surface-container-highest)';
            canvasWrap.style.border = '1px solid var(--md-outline-variant)';
            canvasWrap.style.overflow = 'hidden';
            const label = document.createElement('span');
            label.className = 'text-[10px] truncate w-full text-center';
            label.style.color = 'var(--md-on-surface-variant)';
            label.textContent = item.label;
            thumb.appendChild(canvasWrap);
            thumb.appendChild(label);
            grid.appendChild(thumb);

            const miniQr = createBatchQR(item.data, { width: 72, height: 72, color: item.color });
            miniQr.append(canvasWrap);
        });
    }

    downloadZip.addEventListener('click', async () => {
        if (!batchItems.length) return;
        if (typeof JSZip === 'undefined') {
            showToast('ZIP export is unavailable offline — use SVG Sheet instead', 'warn');
            return;
        }
        const zip = new JSZip();
        const size = parseInt(qrSize.value) || 300;

        const origZipHtml = downloadZip.innerHTML;
        downloadZip.textContent = 'Generating...';
        downloadZip.disabled = true;

        let skipped = 0;
        for (const item of batchItems) {
            try {
                const qr = createBatchQR(item.data, { width: size, height: size, color: item.color, margin: 10 });
                const wrap = document.createElement('div');
                wrap.style.width = size + 'px';
                wrap.style.height = size + 'px';
                qr.append(wrap);
                const canvas = qr.canvas;
                const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
                if (!blob) throw new Error('Could not create PNG');
                zip.file(`${safeBatchFilename(item.label, batchItems.indexOf(item))}.png`, blob);
            } catch (e) {
                skipped++;
                console.warn('Skipping batch item ' + item.label + ': ' + e.message);
            }
        }

        if (skipped > 0) showToast(skipped + ' item(s) skipped due to invalid data', 'warn');

        const content = await zip.generateAsync({ type: 'blob' });
        const url = URL.createObjectURL(content);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'qrtist-batch.zip';
        a.click();
        URL.revokeObjectURL(url);

        downloadZip.innerHTML = origZipHtml;
        downloadZip.disabled = false;
    });

    downloadSheet.addEventListener('click', () => {
        if (!batchItems.length) return;
        const cols = Math.min(4, batchItems.length);
        const rows = Math.ceil(batchItems.length / cols);
        const cellW = 240;
        const qrDim = 200;
        const labelH = 28;
        const gap = 20;
        const pad = 24;
        const cellH = qrDim + labelH;
        const sheetW = pad * 2 + cols * cellW + (cols - 1) * gap;
        const sheetH = pad * 2 + rows * cellH + (rows - 1) * gap;

        const parts = [
            `<svg xmlns="http://www.w3.org/2000/svg" width="${sheetW}" height="${sheetH}" viewBox="0 0 ${sheetW} ${sheetH}">`,
            `<rect width="${sheetW}" height="${sheetH}" fill="#ffffff"/>`
        ];

        batchItems.forEach((item, i) => {
            const col = i % cols;
            const row = Math.floor(i / cols);
            const x = pad + col * (cellW + gap);
            const y = pad + row * (cellH + gap);
            const dotsOpts = { color: item.color || fgColorInput.value, type: st.currentPattern };
            if (st.useGradient && !item.color) dotsOpts.gradient = st.gradientColor2;
            const itemSvg = generateStyledSVG(item.data, {
                width: qrDim,
                qrShape: st.qrShape || 'square',
                dotsOptions: dotsOpts,
                backgroundOptions: { color: bgColorInput.value },
                cornersSquareOptions: { type: st.currentOuterCorner },
                cornersDotOptions: { type: st.currentInnerCorner },
                errorCorrectionLevel: 'M',
                frameStyle: st.selectedFrame || 'none',
                frameColor: frameColorInput ? frameColorInput.value : '#000000',
                frameText: ''
            });
            if (!itemSvg) return;
            // Scope gradient IDs per cell so multiple SVGs don't collide
            const scopedSvg = itemSvg.replace(/qrGrad/g, `qrGrad_${i}`).replace(/qrClip/g, `qrClip_${i}`);
            const offsetX = x + (cellW - qrDim) / 2;
            parts.push(`<g transform="translate(${offsetX}, ${y})">`);
            parts.push(`<svg width="${qrDim}" height="${qrDim}" viewBox="0 0 ${qrDim} ${qrDim}">${scopedSvg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</svg>`);
            parts.push(`</g>`);
            parts.push(`<text x="${x + cellW / 2}" y="${y + qrDim + 18}" font-family="-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif" font-size="12" font-weight="600" fill="#1f2937" text-anchor="middle">${escapeHtml(item.label)}</text>`);
        });

        parts.push(`</svg>`);
        const blob = new Blob([parts.join('\n')], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'qrtist-sheet.svg';
        a.click();
        URL.revokeObjectURL(url);
        showToast('Downloaded SVG sheet', 'success');
    });
}
