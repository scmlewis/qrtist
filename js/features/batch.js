import { showToast } from '../core/toast.js';
import { st } from '../core/state.js';
import { fgColorInput, bgColorInput, qrSize } from '../core/dom.js';

function createBatchQR(data, opts) {
    return new QRCodeStyling({
        width: opts.width,
        height: opts.height,
        data,
        dotsOptions: { color: opts.color || fgColorInput.value, type: st.currentPattern },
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

    function openOverlay() { overlay.classList.remove('hidden'); }
    function closeOverlay() { overlay.classList.add('hidden'); }

    batchBtn.addEventListener('click', openOverlay);
    closeBtn.addEventListener('click', closeOverlay);
    backBtn.addEventListener('click', closeOverlay);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) closeOverlay(); });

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
        const lines = pasteInput.value.split('\n').map(l => l.trim()).filter(l => l.length > 0).slice(0, 100);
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
            const rows = text.split('\n').map(r => r.trim()).filter(r => r.length > 0);
            if (rows.length < 2) return;
            const headers = parseCsvLine(rows[0]).map(h => h.toLowerCase());
            const dataIdx = headers.indexOf('data');
            const labelIdx = headers.indexOf('label');
            const colorIdx = headers.indexOf('color');
            batchItems = [];
            for (let i = 1; i < Math.min(rows.length, 101); i++) {
                const cols = parseCsvLine(rows[i]);
                batchItems.push({
                    data: dataIdx >= 0 ? cols[dataIdx] : cols[0],
                    label: labelIdx >= 0 ? cols[labelIdx] : `qr-${String(i).padStart(3, '0')}`,
                    color: colorIdx >= 0 ? cols[colorIdx] : null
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

            const miniQr = createBatchQR(item.data, { width: 80, height: 80, color: item.color });
            miniQr.append(canvasWrap);
        });
    }

    downloadZip.addEventListener('click', async () => {
        if (!batchItems.length || typeof JSZip === 'undefined') return;
        const zip = new JSZip();
        const size = parseInt(qrSize.value) || 300;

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

        downloadZip.textContent = 'Download ZIP';
        downloadZip.disabled = false;
    });

    downloadSheet.addEventListener('click', () => {
        if (!batchItems.length) return;
        const csvContent = 'data,label,color\r\n' + batchItems.map(item =>
            [item.data, item.label, item.color || ''].map(escapeCsv).join(',')
        ).join('\r\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'qrtist-batch.csv';
        a.click();
        URL.revokeObjectURL(url);
    });
}
