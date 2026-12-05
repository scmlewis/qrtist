export function initPanels(deps) {
    const panels = [
        document.getElementById('panelData'),
        document.getElementById('panelDesign')
    ];
    const previewPanel = document.getElementById('panelPreview');
    const qrContainer = document.getElementById('qrCodeContainer');
    const expandBtn = document.getElementById('mobilePreviewExpandBtn');
    const tabBtns = document.querySelectorAll('.mobile-tab-btn');
    let currentMobileTab = 0;

    function switchMobileTab(index) {
        currentMobileTab = index;
        panels.forEach((p, i) => {
            if (!p) return;
            p.classList.toggle('mobile-active-panel', i === index);
        });
        tabBtns.forEach((btn, i) => {
            btn.classList.toggle('tab-active', i === index);
        });
    }

    function toggleMobilePreviewExpand() {
        if (!previewPanel || window.innerWidth >= 768) return;
        const expanded = previewPanel.classList.toggle('mobile-preview-expanded');
        if (expandBtn) {
            expandBtn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
            expandBtn.setAttribute('aria-label', expanded ? 'Collapse preview' : 'Expand preview');
        }
        if (deps && deps.constrainPreview) deps.constrainPreview();
    }

    function applyMobileLayout() {
        if (window.innerWidth < 768) {
            switchMobileTab(currentMobileTab);
        } else {
            panels.forEach(p => { if (p) p.classList.remove('mobile-active-panel'); });
            if (previewPanel) previewPanel.classList.remove('mobile-preview-expanded');
        }
        if (deps && deps.constrainPreview) deps.constrainPreview();
    }

    // Live preview is always visible on mobile now, so no tab-badge needed
    window.__isMobilePreviewTab = () => true;

    tabBtns.forEach((btn, i) => {
        btn.addEventListener('click', () => switchMobileTab(i));
    });

    if (expandBtn) expandBtn.addEventListener('click', toggleMobilePreviewExpand);
    if (qrContainer) {
        qrContainer.addEventListener('click', () => {
            if (window.innerWidth < 768 && !document.body.classList.contains('scan-mode-active')) {
                toggleMobilePreviewExpand();
            }
        });
    }

    window.addEventListener('resize', applyMobileLayout);
    applyMobileLayout();
}
