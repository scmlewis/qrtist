function initAccordionAnimations() {
    const panels = document.querySelectorAll('#panelDesign, #panelData');
    if (!panels.length) return;

    panels.forEach(panel => panel.querySelectorAll('details').forEach((details) => {
        const body = details.querySelector('.acc-body');
        const summary = details.querySelector('summary');
        if (!body || !summary) return;

        const wrap = document.createElement('div');
        wrap.className = 'acc-body-wrap';
        body.parentNode.insertBefore(wrap, body);
        wrap.appendChild(body);

        const inner = document.createElement('div');
        inner.className = body.className.replace('acc-body', '').trim();
        body.className = 'acc-body';
        while (body.firstChild) inner.appendChild(body.firstChild);
        body.appendChild(inner);

        const initiallyOpen = details.hasAttribute('open');
        details.setAttribute('open', '');
        if (initiallyOpen) {
            details.classList.add('acc-open');
        }
        summary.setAttribute('aria-expanded', initiallyOpen ? 'true' : 'false');

        summary.addEventListener('click', (e) => {
            e.preventDefault();
            const willOpen = !details.classList.contains('acc-open');
            if (willOpen && panel.id === 'panelDesign') {
                panel.querySelectorAll('details.acc-open').forEach((other) => {
                    if (other !== details) {
                        other.classList.remove('acc-open');
                        const otherSum = other.querySelector('summary');
                        if (otherSum) otherSum.setAttribute('aria-expanded', 'false');
                    }
                });
            }
            details.classList.toggle('acc-open', willOpen);
            summary.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
        });
    }));
}

export function initAnimations() {
    initAccordionAnimations();
}
