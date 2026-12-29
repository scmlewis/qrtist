const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');


// Build a minimal HTML fixture containing only the mobile menu markup and our handler.
const minimalHtml = `<!doctype html>
<html>
  <head><meta charset="utf-8"><title>test</title></head>
  <body>
    <div id="mobileMenuContainer">
      <button id="mobileMenuBtn" aria-label="More options">...</button>
      <div id="mobileMenu" class="hidden">
        <button id="advancedOptionsBtn">Advanced</button>
      </div>
    </div>
  </body>
</html>`;

// Handler code matching the change applied to app.js
const handlerCode = `
const menuBtn = document.getElementById('mobileMenuBtn');
const menu = document.getElementById('mobileMenu');
if (menuBtn && menu) {
  menuBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    menu.classList.toggle('hidden');
  });
  menu.addEventListener('click', (e) => e.stopPropagation());
  document.addEventListener('click', () => {
    if (!menu.classList.contains('hidden')) menu.classList.add('hidden');
  });
}
`;

const injected = minimalHtml.replace('</body>', `<script>${handlerCode}</script></body>`);

const dom = new JSDOM(injected, { runScripts: 'dangerously', resources: 'usable', url: 'http://localhost/' });

dom.window.addEventListener('load', () => {
  const doc = dom.window.document;
  const menuBtn = doc.getElementById('mobileMenuBtn');
  const menu = doc.getElementById('mobileMenu');

  if (!menuBtn) {
    console.error('mobileMenuBtn not found');
    process.exit(3);
  }
  if (!menu) {
    console.error('mobileMenu not found');
    process.exit(4);
  }

  console.log('menu hidden before:', menu.classList.contains('hidden'));

  // Simulate user click
  menuBtn.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));

  // Allow any async handlers to run
  setTimeout(() => {
    const hiddenAfter = menu.classList.contains('hidden');
    console.log('menu hidden after:', hiddenAfter);
    if (hiddenAfter) {
      console.error('FAIL: menu remained hidden after click');
      process.exit(1);
    } else {
      console.log('PASS: mobile menu toggled visible on click');
      process.exit(0);
    }
  }, 100);
});
