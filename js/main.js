import { st } from './core/state.js';
import { qrType, fgColorInput, fgColorText, bgColorInput, bgColorText, frameColorInput, frameColorTextInput, frameTextInput, qrSize, qrSizeValue, contrastWarning, contrastWarningText, scannabilityInfo, qrSizeLabel, qrSizeLabel2, qrCodeContainer, logoInput, logoPreview, logoImg, logoRemove, logoControls, customLogoBtn, logoSize, logoSizeValue, logoMargin, logoMarginValue, logoColorInput, logoColorText, frameBtns, downloadPng, downloadSvg } from './core/dom.js';
import { getContrastRatio } from './core/color.js';
import { sanitizeLogoDataUrl } from './core/sanitize.js';
import { showToast } from './core/toast.js';
import { encodeConfigHash, decodeConfigHash } from './core/hash.js';
import { getConfig, applyConfig } from './core/config.js';
import { createHistory } from './core/undo-redo.js';
import { qrTypeConfig } from './input/types.js';
import { renderInputFields, getInputValues } from './input/fields.js';
import { updateShapeSelection, updateCornerSelection, updateFrameSelection, updateLogoSelection, updateQrShapeSelection, updateTypeChipSelection } from './ui/controls.js';
import { generateStyledSVG } from './design/render-svg.js';
import { getLogoPresetDataUrl } from './design/logo.js';
import { renderTemplates } from './design/templates.js';
import './design/renderer.js';
import { initPanels } from './ui/panels.js';
import { initMenu } from './ui/menu.js';
import { initAnimations } from './ui/animations.js';
import { initScanner } from './features/scanner.js';
import { initBatch } from './features/batch.js';

const deps = {
    render: () => updateQRCode(),
    renderDebounced: () => _debouncedUpdateQRCode(),
    capture: () => captureState(),
    captureDebounced: () => _debounceCapture(),
    constrainPreview: () => constrainPreviewCanvas(),
    filename: () => generateQRFilename(),
    svgOptions: () => getSvgDownloadOptions(),
    reset: () => doReset(),
    copyShare: (btn) => copyShareLink(btn),
    exportCfg: () => exportConfig(),
    importCfg: () => importConfig()
};

const history = createHistory({
    getState: getConfig,
    applyState: (s) => applyConfig(s, deps),
    onChange: updateUndoRedoButtons
});
const captureState = history.capture;
const _debounceCapture = history.debouncedCapture;
const undo = history.undo;
const redo = history.redo;

function updateUndoRedoButtons() {
    const undoBtn = document.getElementById('undoBtn');
    const redoBtn = document.getElementById('redoBtn');
    if (undoBtn) undoBtn.disabled = !history.canUndo();
    if (redoBtn) redoBtn.disabled = !history.canRedo();
}

function applyTemplate(t) {
    if (!t) return;
    fgColorInput.value = t.fg;
    fgColorText.value = t.fg;
    bgColorInput.value = t.bg;
    bgColorText.value = t.bg;
    st.qrShape = t.qrShape === 'circle' ? 'circle' : 'square';
    updateQrShapeSelection();
    st.currentPattern = t.dots;
    updateShapeSelection();
    st.currentOuterCorner = t.outer;
    st.currentInnerCorner = t.inner;
    updateCornerSelection();
    st.selectedFrame = t.frame || 'none';
    frameColorInput.value = t.frameColor || '#000000';
    frameColorTextInput.value = t.frameColor || '#000000';
    updateFrameSelection();
    if (t.logo) {
        st.currentLogoPreset = t.logo;
        logoControls.classList.remove('hidden');
        st.logoColor = t.fg;
        if (logoColorInput) logoColorInput.value = t.fg;
        if (logoColorText) logoColorText.value = t.fg;
    } else {
        st.currentLogoPreset = 'none';
        logoControls.classList.add('hidden');
    }
    updateLogoSelection();
    updateQRCode();
    captureState();
}

let qrAnimFrame;
let _renderDebounceTimer = null;
const _RENDER_DEBOUNCE_MS = 30;

function _debouncedUpdateQRCode() {
    clearTimeout(_renderDebounceTimer);
    _renderDebounceTimer = setTimeout(() => updateQRCode(), _RENDER_DEBOUNCE_MS);
}

function checkContrast() {
    const ratio1 = getContrastRatio(fgColorInput.value, bgColorInput.value);
    const ratio2 = st.useGradient ? getContrastRatio(st.gradientColor2, bgColorInput.value) : ratio1;
    if (Math.min(ratio1, ratio2) < 4.5) {
        if (contrastWarningText) contrastWarningText.textContent = 'Low contrast — verify scannability.';
        contrastWarning.classList.remove('hidden');
    } else {
        contrastWarning.classList.add('hidden');
    }
}

function checkScannability() {
    if (st.currentLogoPreset !== 'none') {
        const pct = parseInt(logoSize.value) || 20;
        const margin = parseInt(logoMargin.value) || 0;
        const isSafe = pct <= 25 && margin >= 4;
        const span = scannabilityInfo.querySelector('span') || scannabilityInfo;
        if (isSafe) {
            scannabilityInfo.style.color = 'var(--md-tertiary)';
            scannabilityInfo.style.background = 'color-mix(in srgb, var(--md-tertiary) 12%, var(--md-surface-container))';
            scannabilityInfo.style.borderColor = 'color-mix(in srgb, var(--md-tertiary) 40%, var(--md-outline-variant))';
            scannabilityInfo.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" class="flex-shrink-0" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg><span>Logo size &amp; margin within safe limits</span>';
        } else {
            scannabilityInfo.style.color = 'var(--md-error)';
            scannabilityInfo.style.background = 'color-mix(in srgb, var(--md-error) 12%, var(--md-surface-container))';
            scannabilityInfo.style.borderColor = 'color-mix(in srgb, var(--md-error) 40%, var(--md-outline-variant))';
            scannabilityInfo.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" class="flex-shrink-0" aria-hidden="true"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg><span>Large logo or tight margin — test scanning</span>';
        }
        scannabilityInfo.classList.remove('hidden');
    } else {
        scannabilityInfo.classList.add('hidden');
    }
}

function handleLogoUpload(file) {
    if (!file.type.startsWith('image/')) {
        showToast('Please select an image file (PNG, JPG, SVG, or WebP)', 'warn');
        return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
        st.logoDataUrl = e.target.result;
        logoImg.src = st.logoDataUrl;
        customLogoBtn.style.display = 'flex';
        customLogoBtn.classList.remove('hidden');
        logoPreview.classList.remove('hidden');
        logoControls.classList.remove('hidden');
        st.currentLogoPreset = 'custom';
        updateLogoSelection();
        updateQRCode();
        checkScannability();
        captureState();
    };
    reader.readAsDataURL(file);
}

document.getElementById('logoGrid').addEventListener('click', (e) => {
    const btn = e.target.closest('.logo-btn');
    if (!btn) return;
    const preset = btn.getAttribute('data-logo');
    if (preset === null) return;
    st.currentLogoPreset = preset;
    updateLogoSelection();
    logoControls.classList.toggle('hidden', preset === 'none');
    updateQRCode();
    captureState();
});

logoInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
        handleLogoUpload(e.target.files[0]);
    }
});

logoRemove.addEventListener('click', () => {
    st.logoDataUrl = null;
    customLogoBtn.style.display = '';
    customLogoBtn.classList.add('hidden');
    logoPreview.classList.add('hidden');
    logoInput.value = '';
    if (st.currentLogoPreset === 'custom') {
        st.currentLogoPreset = 'none';
        updateLogoSelection();
        logoControls.classList.add('hidden');
    }
    updateQRCode();
    captureState();
});

frameBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
        st.selectedFrame = btn.getAttribute('data-frame');
        updateFrameSelection();
        updateQRCode();
        captureState();
    });
});

function drawFrame(ctx, size, frame, frameColor, frameText, textBarHeight, isCircle) {
    const color = frameColor || '#000000';
    const padding = 10;
    const x = padding;
    const y = padding;
    const w = size - padding * 2;
    const h = size - padding * 2;
    ctx.strokeStyle = color;

    if (frame !== 'text-only') {
        if (isCircle) {
            const cx = size / 2;
            const cy = size / 2;
            const r = size / 2 - padding;
            ctx.save();
            switch (frame) {
                case 'rounded-rect':
                    ctx.lineWidth = 3;
                    ctx.setLineDash([8, 6]);
                    ctx.lineCap = 'round';
                    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
                    break;
                case 'simple':
                    ctx.lineWidth = 2;
                    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
                    break;
                case 'thick-border':
                    ctx.lineWidth = 8;
                    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
                    break;
                case 'double':
                    ctx.lineWidth = 2;
                    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
                    ctx.beginPath(); ctx.arc(cx, cy, r - 7, 0, Math.PI * 2); ctx.stroke();
                    break;
            }
            ctx.restore();
        } else {
            switch (frame) {
                case 'rounded-rect':
                    ctx.lineWidth = 3;
                    ctx.beginPath(); ctx.roundRect(x, y, w, h, 20); ctx.stroke();
                    break;
                case 'simple':
                    ctx.lineWidth = 2;
                    ctx.strokeRect(x, y, w, h);
                    break;
                case 'thick-border':
                    ctx.lineWidth = 8;
                    ctx.strokeRect(x, y, w, h);
                    break;
                case 'double':
                    ctx.lineWidth = 2;
                    ctx.strokeRect(x, y, w, h);
                    ctx.strokeRect(x + 7, y + 7, w - 14, h - 14);
                    break;
            }
        }
    }

    if (frameText && textBarHeight > 0) {
        const barY = size;
        const barH = textBarHeight;
        const barPad = 8;
        const barR = isCircle ? Math.floor((barH - 8) / 2) : 8;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(barPad, barY + 4, size - barPad * 2, barH - 8, barR);
        ctx.fill();
        const fontSize = Math.min(16, Math.floor(barH * 0.5));
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(frameText, size / 2, barY + barH / 2 + 2, size - barPad * 4);
    }
}

function setExportButtonsEnabled(enabled) {
    const copyBtn = document.getElementById('copyPngBtn');
    [downloadPng, downloadSvg, copyBtn].forEach((btn) => {
        if (btn) btn.disabled = !enabled;
    });
}

function setPreviewStatus(text, isReady) {
    const el = document.getElementById('previewStatus');
    if (!el) return;
    const dotColor = isReady ? 'var(--md-tertiary)' : 'var(--md-outline)';
    el.innerHTML = `<span class="w-2 h-2 rounded-full inline-block" style="background: ${dotColor};"></span> ${text}`;
}

function persistLocalState() {
    try {
        const cfg = getConfig();
        if (cfg.logoDataUrl && cfg.logoDataUrl.length > 4000) {
            cfg.logoDataUrl = null;
            cfg.logoPreset = 'none';
        }
        localStorage.setItem('qrtist_v1_state', JSON.stringify(cfg));
    } catch (_) {
        // Ignore storage quota / privacy mode errors
    }
}

function updateQRCode() {
    const renderToken = ++st.renderGeneration;
    st.activeRenderGeneration = renderToken;
    const type = qrType.value;
    const config = qrTypeConfig[type];
    const values = getInputValues();
    const data = config.encode(values);

    if (!data) {
        st.qrCode = null;
        setExportButtonsEnabled(false);
        qrCodeContainer.innerHTML = '<div class="flex items-center justify-center text-center text-xs px-4 py-12" style="color: var(--md-on-surface-variant); min-width: 180px;">Enter details on the left to generate your QR code.</div>';
        setPreviewStatus('Waiting for data', false);
        contrastWarning.classList.add('hidden');
        scannabilityInfo.classList.add('hidden');
        persistLocalState();
        return;
    }

    if (data.length > 2953) {
        setExportButtonsEnabled(false);
        contrastWarning.classList.remove('hidden');
        if (contrastWarningText) contrastWarningText.textContent = 'Data too long — QR may not scan. Max ~2953 chars.';
        setPreviewStatus('Data too long', false);
        return;
    }

    setExportButtonsEnabled(true);
    setPreviewStatus('Ready', true);
    persistLocalState();

    const fgColor = fgColorInput.value;
    const bgColor = bgColorInput.value;
    const activeLogoUrl = st.currentLogoPreset === 'custom' ? st.logoDataUrl
        : st.currentLogoPreset !== 'none' ? getLogoPresetDataUrl(st.currentLogoPreset, st.logoColor)
            : null;
    const logoPercent = activeLogoUrl ? parseInt(logoSize.value) : undefined;

    const dotsOpts = { color: fgColor, type: st.currentPattern };
    if (st.useGradient) dotsOpts.gradient = st.gradientColor2;

    const qrOptions = {
        width: st.currentQRSize,
        height: st.currentQRSize,
        data: data,
        qrShape: st.qrShape || 'square',
        dotsOptions: dotsOpts,
        backgroundOptions: { color: bgColor },
        cornersSquareOptions: { type: st.currentOuterCorner },
        cornersDotOptions: { type: st.currentInnerCorner },
        margin: 10,
        errorCorrectionLevel: logoPercent && logoPercent > 20 ? 'H' : 'M'
    };

    try {
        if (!st.qrCode) {
            st.qrCode = new QRCodeStyling(qrOptions);
        } else {
            st.qrCode.options = qrOptions;
        }
        st.qrCode.append(qrCodeContainer);
        const baseCanvas = st.qrCode.canvas;

        requestAnimationFrame(() => {
            if (renderToken !== st.activeRenderGeneration) return;
            if (!baseCanvas || baseCanvas.width === 0) return;

            const ctx = baseCanvas.getContext('2d');
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';

            const originalCanvas = document.createElement('canvas');
            originalCanvas.width = baseCanvas.width;
            originalCanvas.height = baseCanvas.height;
            const originalCtx = originalCanvas.getContext('2d');
            originalCtx.drawImage(baseCanvas, 0, 0);

            processFrameAndLogo(baseCanvas, originalCanvas, bgColor, renderToken);
        });

        constrainPreviewCanvas();
    } catch (err) {
        console.error('Failed to create QRCodeStyling instance:', err);
    }

    checkContrast();
    checkScannability();
    if (window.__isMobilePreviewTab && !window.__isMobilePreviewTab()) {
        const previewTabBtn = document.querySelector('.mobile-tab-btn[data-tab="1"]');
        if (previewTabBtn) {
            previewTabBtn.classList.add('tab-badge');
            clearTimeout(previewTabBtn._badgeTimer);
            previewTabBtn._badgeTimer = setTimeout(
                () => previewTabBtn.classList.remove('tab-badge'), 3000
            );
        }
    }

    // QR preview subtle entry animation
    if (qrAnimFrame) cancelAnimationFrame(qrAnimFrame);
    const qrContainer = document.getElementById('qrCodeContainer');
    if (qrContainer) {
        qrContainer.style.transition = 'opacity 0.3s ease, transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)';
        qrContainer.style.opacity = '0.7';
        qrContainer.style.transform = 'scale(0.98)';
        qrAnimFrame = requestAnimationFrame(() => {
            qrContainer.style.opacity = '1';
            qrContainer.style.transform = 'scale(1)';
        });
    }
}

function processFrameAndLogo(canvas, originalCanvas, bgColor, renderToken) {
    if (renderToken !== st.activeRenderGeneration) return;
    if (st.selectedFrame === undefined || st.selectedFrame === null) {
        st.selectedFrame = 'none';
    }

    const hasFrame = st.selectedFrame !== 'none';
    const hasText = frameTextInput && frameTextInput.value.trim().length > 0;
    const hasLogo = st.currentLogoPreset !== 'none';
    const isCircle = st.qrShape === 'circle';

    if (!hasFrame && !hasText && !hasLogo) {
        constrainPreviewCanvas();
        return;
    }

    const FRAME_PAD = 20;
    const TEXT_BAR_H = 44;

    let finalWidth = canvas.width;
    let finalHeight = canvas.height;

    if (hasFrame) {
        finalWidth = st.currentQRSize + FRAME_PAD * 2;
        finalHeight = st.currentQRSize + FRAME_PAD * 2;
    }
    if (hasText) {
        finalHeight = (hasFrame ? finalHeight : canvas.height) + TEXT_BAR_H;
    }

    let finalCanvas = canvas;
    if (hasFrame || hasText) {
        finalCanvas = document.createElement('canvas');
        finalCanvas.width = finalWidth;
        finalCanvas.height = finalHeight;
        const fc = finalCanvas.getContext('2d');

        if (isCircle) {
            const circleDim = hasFrame ? finalWidth : canvas.width;
            fc.fillStyle = bgColor;
            fc.beginPath();
            fc.arc(finalWidth / 2, circleDim / 2, circleDim / 2, 0, Math.PI * 2);
            fc.fill();
        } else {
            fc.fillStyle = bgColor;
            fc.fillRect(0, 0, finalCanvas.width, finalCanvas.height);
        }

        const qrX = hasFrame ? FRAME_PAD : 0;
        const qrY = hasFrame ? FRAME_PAD : 0;
        fc.drawImage(canvas, qrX, qrY);

        qrCodeContainer.innerHTML = '';
        qrCodeContainer.appendChild(finalCanvas);
        if (st.qrCode) st.qrCode.canvas = finalCanvas;
    }

    if (hasFrame || hasText) {
        const frameCtx = finalCanvas.getContext('2d');
        frameCtx.imageSmoothingEnabled = true;
        frameCtx.imageSmoothingQuality = 'high';

        if (hasFrame) {
            drawFrame(frameCtx, finalWidth, st.selectedFrame, frameColorInput.value, hasText ? frameTextInput.value.trim() : '', TEXT_BAR_H, isCircle);
        } else if (hasText) {
            drawFrame(frameCtx, finalWidth, 'text-only', frameColorInput.value, frameTextInput.value.trim(), TEXT_BAR_H, isCircle);
        }
    }

    if (hasLogo) {
        const logoUrl = st.currentLogoPreset === 'custom' ? st.logoDataUrl
            : getLogoPresetDataUrl(st.currentLogoPreset, st.logoColor);

        if (logoUrl) {
            const logoImg = new Image();
            logoImg.onload = () => {
                if (renderToken !== st.activeRenderGeneration) return;

                let logoPercent = parseInt(logoSize.value) || 20;
                if (logoPercent > 30) {
                    contrastWarning.classList.remove('hidden');
                    if (contrastWarningText) contrastWarningText.textContent = 'Logo too large — reduced to 30%. QR may not be scannable!';
                    logoPercent = 30;
                }

                const innerSize = (isCircle && st.qrCode && st.qrCode._innerQrSize) ? st.qrCode._innerQrSize : st.currentQRSize;
                const rawMargin = parseInt(logoMargin.value) || 10;
                const logoMarginVal = isCircle ? Math.round(rawMargin * (innerSize / st.currentQRSize)) : rawMargin;
                const logoSize_px = (innerSize * logoPercent) / 100;

                const ctx = finalCanvas.getContext('2d');
                ctx.imageSmoothingEnabled = true;
                ctx.imageSmoothingQuality = 'high';

                const logoX = (st.currentQRSize - logoSize_px) / 2 + (hasFrame ? FRAME_PAD : 0);
                const logoY = (st.currentQRSize - logoSize_px) / 2 + (hasFrame ? FRAME_PAD : 0);

                ctx.fillStyle = bgColor;
                ctx.fillRect(logoX - logoMarginVal, logoY - logoMarginVal,
                    logoSize_px + logoMarginVal * 2, logoSize_px + logoMarginVal * 2);

                if (st.currentLogoPreset === 'custom' && st.logoColor && st.logoColor !== '#000000') {
                    const tintCanvas = document.createElement('canvas');
                    tintCanvas.width = Math.max(1, Math.ceil(logoSize_px));
                    tintCanvas.height = Math.max(1, Math.ceil(logoSize_px));
                    const tctx = tintCanvas.getContext('2d');
                    tctx.drawImage(logoImg, 0, 0, tintCanvas.width, tintCanvas.height);
                    tctx.globalCompositeOperation = 'source-atop';
                    tctx.fillStyle = st.logoColor;
                    tctx.fillRect(0, 0, tintCanvas.width, tintCanvas.height);
                    ctx.drawImage(tintCanvas, logoX, logoY, logoSize_px, logoSize_px);
                } else {
                    ctx.drawImage(logoImg, logoX, logoY, logoSize_px, logoSize_px);
                }

                constrainPreviewCanvas();
            };
            logoImg.onerror = () => {
                if (renderToken !== st.activeRenderGeneration) return;
                showToast('Failed to load logo image', 'error');
                constrainPreviewCanvas();
            };
            logoImg.src = logoUrl;
        }
    } else {
        constrainPreviewCanvas();
    }
}

function constrainPreviewCanvas(retries) {
    const canvas = qrCodeContainer.querySelector('canvas');
    if (!canvas || canvas.width === 0) {
        if ((retries || 0) < 20) setTimeout(() => constrainPreviewCanvas((retries || 0) + 1), 25);
        return;
    }
    const MAX = 280;
    const w = canvas.width;
    const h = canvas.height;
    if (w > MAX || h > MAX) {
        const scale = Math.min(MAX / w, MAX / h);
        canvas.style.width = Math.round(w * scale) + 'px';
        canvas.style.height = Math.round(h * scale) + 'px';
    } else {
        canvas.style.width = '';
        canvas.style.height = '';
    }
}

function generateQRFilename() {
    const type = qrType.value;
    const timestamp = new Date().toISOString().slice(0, 10);
    const typeLabel = {
        url: 'url',
        text: 'text',
        email: 'email',
        phone: 'phone',
        wifi: 'wifi',
        vcard: 'contact',
        maps: 'maps',
        calendar: 'calendar',
        sms: 'sms',
        crypto: 'crypto',
        social: 'social'
    }[type] || 'qr';
    return `qr-${typeLabel}-${timestamp}`;
}

function getSvgDownloadOptions() {
    return {
        frameStyle: st.selectedFrame,
        frameColor: frameColorInput.value,
        frameText: frameTextInput.value.trim(),
        logoDataUrl: st.currentLogoPreset === 'custom' ? st.logoDataUrl
            : st.currentLogoPreset !== 'none' ? getLogoPresetDataUrl(st.currentLogoPreset, st.logoColor)
            : null,
        logoSize: parseInt(logoSize.value) || 20,
        logoMargin: parseInt(logoMargin.value) || 10,
        logoColor: st.currentLogoPreset === 'custom' ? st.logoColor : null
    };
}

downloadPng.addEventListener('click', () => {
    if (!st.qrCode) return;
    st.qrCode.download({ name: generateQRFilename(), extension: 'png' });
    showToast('PNG downloaded', 'success');
});

downloadSvg.addEventListener('click', () => {
    if (!st.qrCode) return;
    st.qrCode.download(Object.assign({ name: generateQRFilename(), extension: 'svg' }, getSvgDownloadOptions()));
    showToast('SVG downloaded', 'success');
});

const copyPngBtn = document.getElementById('copyPngBtn');
if (copyPngBtn) {
    copyPngBtn.addEventListener('click', async () => {
        const canvas = st.qrCode && st.qrCode.canvas;
        if (!canvas) {
            showToast('Generate a QR code first', 'warn');
            return;
        }
        if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
            showToast('Image copy not supported in this browser — use PNG download', 'warn');
            return;
        }
        try {
            const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
            if (!blob) throw new Error('Could not encode PNG');
            await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
            const origHtml = copyPngBtn.innerHTML;
            copyPngBtn.textContent = 'Copied!';
            setTimeout(() => { copyPngBtn.innerHTML = origHtml; }, 1600);
            showToast('QR image copied to clipboard', 'success');
        } catch (err) {
            showToast('Could not copy image to clipboard', 'error');
        }
    });
}

function bindPopover(triggerId, menuId) {
    const btn = document.getElementById(triggerId);
    const menu = document.getElementById(menuId);
    if (!btn || !menu) return { close: () => {} };
    const close = (restoreFocus) => {
        menu.classList.add('hidden');
        btn.setAttribute('aria-expanded', 'false');
        document.removeEventListener('click', onDocClick);
        document.removeEventListener('keydown', onKey);
        if (restoreFocus) btn.focus();
    };
    const onDocClick = (ev) => {
        if (!menu.contains(ev.target) && !btn.contains(ev.target)) close(false);
    };
    const onKey = (ev) => {
        if (ev.key === 'Escape') {
            ev.preventDefault();
            close(true);
        }
    };
    btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = !menu.classList.contains('hidden');
        if (isOpen) {
            close(false);
        } else {
            menu.classList.remove('hidden');
            btn.setAttribute('aria-expanded', 'true');
            setTimeout(() => {
                document.addEventListener('click', onDocClick);
                document.addEventListener('keydown', onKey);
            }, 0);
        }
    });
    return { close };
}

const moreTypesPopover = bindPopover('moreTypesBtn', 'moreTypesMenu');
const previewMorePopover = bindPopover('previewMoreBtn', 'previewMoreMenu');

qrType.addEventListener('change', () => {
    updateTypeChipSelection(qrType.value);
    renderInputFields(deps);
    updateQRCode();
    captureState();
});

const qrTypeChips = document.getElementById('qrTypeChips');
if (qrTypeChips) {
    qrTypeChips.addEventListener('click', (e) => {
        const chip = e.target.closest('.type-chip[data-type]');
        if (!chip) return;
        const nextType = chip.getAttribute('data-type');
        moreTypesPopover.close(false);
        if (!nextType || qrType.value === nextType) return;
        qrType.value = nextType;
        updateTypeChipSelection(nextType);
        renderInputFields(deps);
        updateQRCode();
        captureState();
    });
}

function normalizeHex(raw) {
    let val = String(raw || '').trim();
    if (!val.startsWith('#')) val = '#' + val;
    if (/^#[0-9A-F]{3}$/i.test(val)) {
        val = '#' + val[1] + val[1] + val[2] + val[2] + val[3] + val[3];
    }
    return /^#[0-9A-F]{6}$/i.test(val) ? val.toLowerCase() : null;
}

qrSize.addEventListener('input', (e) => {
    st.currentQRSize = parseInt(e.target.value);
    qrSizeValue.textContent = st.currentQRSize;
    if (qrSizeLabel) qrSizeLabel.textContent = st.currentQRSize;
    if (qrSizeLabel2) qrSizeLabel2.textContent = st.currentQRSize;
    _debouncedUpdateQRCode();
    _debounceCapture();
});

fgColorInput.addEventListener('input', (e) => {
    fgColorText.value = e.target.value;
    _debouncedUpdateQRCode();
    _debounceCapture();
});

fgColorText.addEventListener('change', (e) => {
    const hex = normalizeHex(e.target.value);
    if (hex) {
        fgColorInput.value = hex;
        fgColorText.value = hex;
        updateQRCode();
        captureState();
    } else {
        fgColorText.value = fgColorInput.value;
        showToast('Enter a valid hex color (e.g. #1a56db)', 'warn');
    }
});

bgColorInput.addEventListener('input', (e) => {
    bgColorText.value = e.target.value;
    _debouncedUpdateQRCode();
    _debounceCapture();
});

bgColorText.addEventListener('change', (e) => {
    const hex = normalizeHex(e.target.value);
    if (hex) {
        bgColorInput.value = hex;
        bgColorText.value = hex;
        updateQRCode();
        captureState();
    } else {
        bgColorText.value = bgColorInput.value;
        showToast('Enter a valid hex color (e.g. #ffffff)', 'warn');
    }
});

const qrShapeGrid = document.getElementById('qrShapeGrid');
if (qrShapeGrid) {
    qrShapeGrid.addEventListener('click', (e) => {
        const btn = e.target.closest('.qr-shape-btn');
        if (!btn) return;
        st.qrShape = btn.getAttribute('data-qr-shape') === 'circle' ? 'circle' : 'square';
        updateQrShapeSelection();
        updateQRCode();
        captureState();
    });
}

document.getElementById('shapeGrid').addEventListener('click', (e) => {
    const btn = e.target.closest('.shape-btn');
    if (!btn) return;
    st.currentPattern = btn.getAttribute('data-pattern');
    updateShapeSelection();
    updateQRCode();
    captureState();
});

document.getElementById('outerCornerGrid').addEventListener('click', (e) => {
    const btn = e.target.closest('.corner-btn[data-outer]');
    if (!btn) return;
    st.currentOuterCorner = btn.getAttribute('data-outer');
    updateCornerSelection();
    updateQRCode();
    captureState();
});

document.getElementById('innerCornerGrid').addEventListener('click', (e) => {
    const btn = e.target.closest('.corner-btn[data-inner]');
    if (!btn) return;
    st.currentInnerCorner = btn.getAttribute('data-inner');
    updateCornerSelection();
    updateQRCode();
    captureState();
});

const gradientToggleBtn = document.getElementById('gradientToggle');
const gradColor2Input = document.getElementById('gradColor2');
const gradColor2Text = document.getElementById('gradColor2Text');
const gradColor2Row = document.getElementById('gradColor2Row');
if (gradientToggleBtn) {
    gradientToggleBtn.addEventListener('click', () => {
        st.useGradient = !st.useGradient;
        gradientToggleBtn.setAttribute('aria-checked', String(st.useGradient));
        gradientToggleBtn.classList.toggle('active', st.useGradient);
        if (gradColor2Row) gradColor2Row.classList.toggle('hidden', !st.useGradient);
        _debouncedUpdateQRCode();
        captureState();
    });
}
if (gradColor2Input) {
    gradColor2Input.addEventListener('input', (e) => {
        st.gradientColor2 = e.target.value;
        if (gradColor2Text) gradColor2Text.value = e.target.value;
        if (st.useGradient) _debouncedUpdateQRCode();
        _debounceCapture();
    });
}
if (gradColor2Text) {
    gradColor2Text.addEventListener('change', (e) => {
        if (/^#[0-9A-F]{6}$/i.test(e.target.value)) {
            st.gradientColor2 = e.target.value;
            if (gradColor2Input) gradColor2Input.value = e.target.value;
            if (st.useGradient) updateQRCode();
            captureState();
        }
    });
}

frameColorInput.addEventListener('input', (e) => {
    frameColorTextInput.value = e.target.value;
    _debouncedUpdateQRCode();
    _debounceCapture();
});
frameColorTextInput.addEventListener('change', (e) => {
    if (/^#[0-9A-F]{6}$/i.test(e.target.value)) {
        frameColorInput.value = e.target.value;
        updateQRCode();
        captureState();
    }
});

frameTextInput.addEventListener('input', (e) => {
    const count = e.target.value.length;
    const countDisplay = document.getElementById('frameTextCount');
    if (countDisplay) countDisplay.textContent = count;
    const preview = document.getElementById('frameLabelPreview');
    const previewText = document.getElementById('frameLabelText');
    if (previewText && preview) {
        if (e.target.value.trim()) {
            previewText.textContent = e.target.value;
            preview.classList.remove('hidden');
        } else {
            preview.classList.add('hidden');
        }
    }
    _debouncedUpdateQRCode();
    _debounceCapture();
});

logoSize.addEventListener('input', (e) => {
    logoSizeValue.textContent = e.target.value;
    _debouncedUpdateQRCode();
    checkScannability();
    _debounceCapture();
});

logoMargin.addEventListener('input', (e) => {
    logoMarginValue.textContent = e.target.value;
    _debouncedUpdateQRCode();
    _debounceCapture();
});

if (logoColorInput) {
    logoColorInput.addEventListener('input', (e) => {
        st.logoColor = e.target.value;
        if (logoColorText) logoColorText.value = e.target.value;
        _debouncedUpdateQRCode();
        _debounceCapture();
    });
}
if (logoColorText) {
    logoColorText.addEventListener('change', (e) => {
        if (/^#[0-9A-F]{6}$/i.test(e.target.value)) {
            st.logoColor = e.target.value;
            if (logoColorInput) logoColorInput.value = e.target.value;
            updateQRCode();
            captureState();
        }
    });
}

function copyShareLink(targetBtn) {
    const cfg = getConfig();
    let omittedLogo = false;
    if (cfg.logoDataUrl && cfg.logoDataUrl.length > 4000) {
        cfg.logoDataUrl = null;
        cfg.logoPreset = 'none';
        omittedLogo = true;
    }
    const hash = encodeConfigHash(cfg);
    const url = window.location.href.split('#')[0] + '#' + hash;
    navigator.clipboard.writeText(url).then(() => {
        const btn = targetBtn || document.getElementById('copyShareLink');
        if (btn) {
            const origHtml = btn.innerHTML;
            btn.textContent = 'Copied!';
            setTimeout(() => { btn.innerHTML = origHtml; }, 2000);
        }
        showToast(
            omittedLogo ? 'Share link copied (large custom logo omitted)' : 'Share link copied to clipboard',
            omittedLogo ? 'warn' : 'success'
        );
    }).catch(() => {
        showToast('Could not copy share link', 'error');
    });
}

function exportConfig() {
    const cfg = getConfig();
    cfg.logo = cfg.logoDataUrl;
    const json = JSON.stringify(cfg, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `qr-config-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
}

function importConfig() {
    document.getElementById('importConfigInput').click();
}

document.getElementById('importConfigInput').addEventListener('change', (e) => {
    if (!e.target.files[0]) return;
    const reader = new FileReader();
    reader.onload = (event) => {
        try {
            const configObj = JSON.parse(event.target.result);
            applyConfig(configObj, deps);
            // Handle custom logo from import
            const safeLogo = sanitizeLogoDataUrl(configObj.logo);
            if (safeLogo) {
                st.logoDataUrl = safeLogo;
                logoImg.src = st.logoDataUrl;
                customLogoBtn.style.display = 'flex';
                customLogoBtn.classList.remove('hidden');
                logoPreview.classList.remove('hidden');
                st.currentLogoPreset = 'custom';
                updateLogoSelection();
                logoControls.classList.remove('hidden');
                updateQRCode();
            }
            captureState();
            showToast('Configuration imported', 'success');
        } catch (err) {
            showToast('Could not import file — please choose a valid QRtist JSON config', 'error');
        }
    };
    reader.readAsText(e.target.files[0]);
});

document.getElementById('copyShareLink').addEventListener('click', () => {
    previewMorePopover.close(false);
    copyShareLink();
});
document.getElementById('exportConfig').addEventListener('click', () => {
    previewMorePopover.close(false);
    exportConfig();
    showToast('Configuration exported', 'success');
});
document.getElementById('importConfig').addEventListener('click', () => {
    previewMorePopover.close(false);
    importConfig();
});

if (window.location.hash) {
    const hash = window.location.hash.substring(1);
    const cfg = decodeConfigHash(hash);
    if (cfg) {
        applyConfig(cfg, deps);
    } else {
        renderInputFields(deps);
        updateQRCode();
    }
} else {
    let restored = false;
    try {
        const saved = localStorage.getItem('qrtist_v1_state');
        if (saved) {
            const parsed = JSON.parse(saved);
            if (parsed && typeof parsed === 'object') {
                applyConfig(parsed, deps);
                restored = true;
            }
        }
    } catch (_) {
        // Ignore corrupted local state
    }
    if (!restored) {
        renderInputFields(deps);
        updateQRCode();
    }
}
renderTemplates({ onApply: (t) => applyTemplate(t) });

initPanels(deps);
initMenu(deps);
initAnimations();
initScanner(deps);
initBatch();

// ── Reset Design ─────────────────────────────────────────────────────
function doReset() {
    previewMorePopover.close(false);
    qrType.value = 'url';
    updateTypeChipSelection('url');
    renderInputFields(deps);
    fgColorInput.value = '#000000';
    fgColorText.value = '#000000';
    bgColorInput.value = '#ffffff';
    bgColorText.value = '#ffffff';
    st.qrShape = 'square';
    st.currentPattern = 'square';
    st.currentOuterCorner = 'square';
    st.currentInnerCorner = 'square';
    st.useGradient = false;
    st.gradientColor2 = '#3b82f6';
    if (gradColor2Input) gradColor2Input.value = st.gradientColor2;
    if (gradColor2Text) gradColor2Text.value = st.gradientColor2;
    if (gradientToggleBtn) { gradientToggleBtn.setAttribute('aria-checked', 'false'); gradientToggleBtn.classList.remove('active'); }
    if (gradColor2Row) gradColor2Row.classList.add('hidden');
    st.currentQRSize = 300;
    qrSize.value = 300;
    qrSizeValue.textContent = '300';
    if (qrSizeLabel) qrSizeLabel.textContent = '300';
    if (qrSizeLabel2) qrSizeLabel2.textContent = '300';
    logoSize.value = 20;
    logoSizeValue.textContent = '20';
    logoMargin.value = 10;
    logoMarginValue.textContent = '10';
    st.logoColor = '#000000';
    if (logoColorInput) logoColorInput.value = '#000000';
    if (logoColorText) logoColorText.value = '#000000';
    st.selectedFrame = 'none';
    frameColorInput.value = '#000000';
    frameColorTextInput.value = '#000000';
    frameTextInput.value = '';
    const countDisplay = document.getElementById('frameTextCount');
    if (countDisplay) countDisplay.textContent = '0';
    const frameLabelPreview = document.getElementById('frameLabelPreview');
    if (frameLabelPreview) frameLabelPreview.classList.add('hidden');
    st.currentLogoPreset = 'none';
    st.logoDataUrl = null;
    logoImg.src = '';
    customLogoBtn.style.display = '';
    customLogoBtn.classList.add('hidden');
    logoPreview.classList.add('hidden');
    logoInput.value = '';
    logoControls.classList.add('hidden');
    updateQrShapeSelection();
    updateShapeSelection();
    updateCornerSelection();
    updateFrameSelection();
    updateLogoSelection();
    updateQRCode();
    captureState();
    showToast('Design reset to defaults', 'info', 5000, { label: 'Undo', onClick: () => undo() });
}
(function initResetDesign() {
    const btn = document.getElementById('resetDesign');
    if (btn) btn.addEventListener('click', doReset);
})();

// ── Keyboard Shortcuts (Undo/Redo) ───────────────────────────────────
document.addEventListener('keydown', (e) => {
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable)) {
        return;
    }
    const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
    const mod = isMac ? e.metaKey : e.ctrlKey;
    if (!mod) return;
    if (e.key === 'z' || e.key === 'Z') {
        if (e.shiftKey) {
            e.preventDefault();
            redo();
        } else {
            e.preventDefault();
            undo();
        }
    } else if (e.key === 'y') {
        e.preventDefault();
        redo();
    }
});

// ── Undo/Redo Button Init ────────────────────────────────────────────
(function initUndoRedoButtons() {
    const undoBtn = document.getElementById('undoBtn');
    const redoBtn = document.getElementById('redoBtn');
    if (undoBtn) undoBtn.addEventListener('click', undo);
    if (redoBtn) redoBtn.addEventListener('click', redo);
    // Capture initial state after first render
    setTimeout(() => captureState(), 100);
})();

