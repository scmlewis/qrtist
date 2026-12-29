const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const ROOT = path.resolve(__dirname, '..');
const qrBundleSrc = fs.readFileSync(path.join(ROOT, 'qr-bundle.js'), 'utf8');
const appSrc = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');

// ── Minimal DOM fixture for v2 tests ─────────────────────────────────
function buildHtml() {
    return `<!doctype html>
<html><head><meta charset="utf-8"><title>test</title></head>
<body>
<select id="qrType">
  <option value="url">URL</option>
  <option value="text">Text</option>
  <option value="email">Email</option>
  <option value="phone">Phone</option>
  <option value="wifi">WiFi</option>
  <option value="wifi-direct">WiFi Direct</option>
  <option value="calendar">Calendar Event</option>
  <option value="geo">Geolocation</option>
  <option value="deeplink">App Deep Link</option>
  <option value="social">Social Share</option>
  <option value="vcard">vCard</option>
</select>
<div id="inputFields"></div>
<input type="color" id="fgColor" value="#000000">
<input type="text" id="fgColorText" value="#000000">
<input type="color" id="bgColor" value="#ffffff">
<input type="text" id="bgColorText" value="#ffffff">
<input type="color" id="frameColor" value="#000000">
<input type="text" id="frameColorText" value="#000000">
<input type="text" id="frameText" maxlength="30">
<input type="range" id="qrSize" min="200" max="600" value="300">
<span id="qrSizeValue">300</span>
<span id="qrSizeLabel">300</span>
<span id="qrSizeLabel2">300</span>
<input type="range" id="logoSize" min="10" max="30" value="20">
<span id="logoSizeValue">20</span>
<input type="range" id="logoMargin" min="0" max="50" value="10">
<span id="logoMarginValue">10</span>
<input type="color" id="logoColor" value="#000000">
<input type="text" id="logoColorText" value="#000000">
<div id="qrCodeContainer"></div>
<div id="contrastWarning" class="hidden"><span id="contrastWarningText"></span></div>
<div id="scannabilityInfo" class="hidden"></div>
<div id="frameLabelPreview" class="hidden"><span id="frameLabelText"></span></div>
<div id="gradColor2Row" class="hidden"></div>
<input type="color" id="gradColor2" value="#3b82f6">
<input type="text" id="gradColor2Text" value="#3b82f6">
<button id="gradientToggle" role="switch" aria-pressed="false"></button>
<div id="logoGrid">
  <button data-logo="none" class="logo-btn selected"></button>
  <button data-logo="globe" class="logo-btn"></button>
  <button data-logo="scan-brackets" class="logo-btn"></button>
  <button data-logo="scan-text" class="logo-btn"></button>
</div>
<input type="file" id="logoInput" accept="image/*" class="hidden">
<div id="logoPreview" class="hidden"><img id="logoImg"><button id="logoRemove">Remove</button></div>
<div id="customLogoBtn" class="hidden"></div>
<div id="logoControls" class="hidden"></div>
<div id="templateGrid"></div>
<div id="presetStrip"></div>
<div id="shapeGrid"></div>
<div id="outerCornerGrid"></div>
<div id="innerCornerGrid"></div>
<div id="savedDesignsSection" style="display:none;">
  <div id="savedDesignsStrip"></div>
</div>
<button id="clearSavedDesigns">Clear all</button>
<button id="downloadPng"></button>
<button id="downloadSvg"></button>
<button id="copyShareLink"></button>
<button id="exportConfig"></button>
<button id="importConfig"></button>
<input type="file" id="importConfigInput" accept=".json" class="hidden">
<button id="resetDesign"></button>
<button id="undoBtn" disabled></button>
<button id="redoBtn" disabled></button>
<div id="toastContainer" aria-live="polite"></div>
<div id="headerMenu" class="hidden"></div>
<button id="headerMenuBtn"></button>
<button id="resetDesignFromMenu"></button>
<button id="mobileNextBtn"></button>
<button class="mobile-tab-btn" data-tab="0"></button>
<button class="mobile-tab-btn" data-tab="1"></button>
<button class="mobile-tab-btn" data-tab="2"></button>
<button id="downloadPngMobile"></button>
<button id="downloadSvgMobile"></button>
<button id="mobileDownloadFAB" class="mobile-fab"></button>
<div class="frame-btn" data-frame="none"></div>
<div class="frame-btn" data-frame="simple"></div>
<div class="frame-btn" data-frame="rounded-rect"></div>
<div class="frame-btn" data-frame="thick-border"></div>
<div class="frame-btn" data-frame="double"></div>
<div id="batchModal" class="batch-overlay hidden">
  <div class="batch-panel">
    <textarea id="batchInput"></textarea>
    <input type="file" id="batchFileInput" accept=".csv,.txt" class="hidden">
    <span id="batchCount">0 items</span>
    <div id="batchPreviewGrid"></div>
    <button id="batchGenerate">Generate All</button>
    <button id="batchDownloadZip" class="hidden">Download ZIP</button>
  </div>
</div>
</body></html>`;
}

// Convert let/const to var for eval access
const testAppSrc = appSrc
    .replace(/^\s*(let|const)\s+/gm, 'var ');

// Browser mocks
const browserMocks = `
if (typeof CanvasRenderingContext2D === 'undefined') {
    CanvasRenderingContext2D = function() {};
    CanvasRenderingContext2D.prototype = {
        fillRect: function() {}, strokeRect: function() {}, clearRect: function() {},
        beginPath: function() {},
        closePath: function() {}, moveTo: function() {}, lineTo: function() {},
        arc: function() {}, fill: function() {}, stroke: function() {},
        roundRect: function() { return this; }, arcTo: function() {},
        drawImage: function() {}, getImageData: function() { return { data: [] }; },
        createLinearGradient: function() { return { addColorStop: function() {} }; },
        fillText: function() {},
    };
}
if (typeof TextEncoder === 'undefined') {
    TextEncoder = class { encode(s) { const arr = []; for (let i = 0; i < s.length; i++) { let c = s.charCodeAt(i); if (c < 0x80) arr.push(c); else if (c < 0x800) { arr.push(0xc0 | (c >> 6)); arr.push(0x80 | (c & 0x3f)); } else { arr.push(0xe0 | (c >> 12)); arr.push(0x80 | ((c >> 6) & 0x3f)); arr.push(0x80 | (c & 0x3f)); } } return new Uint8Array(arr); } };
}
if (typeof TextDecoder === 'undefined') {
    TextDecoder = class { decode(b) { let s = ''; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return s; } };
}
if (typeof requestAnimationFrame === 'undefined') {
    requestAnimationFrame = function(cb) { return setTimeout(cb, 0); };
    cancelAnimationFrame = function(id) { clearTimeout(id); };
}
if (typeof lucide === 'undefined') {
    lucide = { createIcons: function() {} };
}
if (typeof HTMLCanvasElement !== 'undefined') {
    HTMLCanvasElement.prototype.getContext = function(type) {
        if (type === '2d') return new CanvasRenderingContext2D();
        return null;
    };
    HTMLCanvasElement.prototype.toDataURL = function() { return 'data:image/png;base64,'; };
    HTMLCanvasElement.prototype.toBlob = function(cb) { cb(new Blob([])); };
}
if (typeof window !== 'undefined') {
    if (!window.TextEncoder) window.TextEncoder = TextEncoder;
    if (!window.TextDecoder) window.TextDecoder = TextDecoder;
    if (!window.requestAnimationFrame) window.requestAnimationFrame = requestAnimationFrame;
    if (!window.cancelAnimationFrame) window.cancelAnimationFrame = cancelAnimationFrame;
    if (!window.lucide) window.lucide = lucide;
    if (window.HTMLCanvasElement && !window.HTMLCanvasElement.prototype.getContext) {
        window.HTMLCanvasElement.prototype.getContext = function(type) {
            if (type === '2d') return new CanvasRenderingContext2D();
            return null;
        };
    }
}
`;

let passed = 0;
let failed = 0;
const failures = [];

function assert(condition, msg) {
    if (condition) { passed++; }
    else { failed++; failures.push(msg); console.error('  FAIL:', msg); }
}

function assertEqual(actual, expected, msg) {
    if (actual === expected) { passed++; }
    else {
        failed++;
        const detail = `${msg} — expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`;
        failures.push(detail);
        console.error('  FAIL:', detail);
    }
}

function assertIncludes(haystack, needle, msg) {
    if (haystack.includes(needle)) { passed++; }
    else {
        failed++;
        const detail = `${msg} — string does not contain ${JSON.stringify(needle)}`;
        failures.push(detail);
        console.error('  FAIL:', detail);
    }
}

function createDom() {
    const dom = new JSDOM(buildHtml(), { runScripts: 'dangerously', resources: 'usable', url: 'http://localhost/' });
    dom.window.eval(qrBundleSrc);
    dom.window.eval(browserMocks);
    dom.window.eval(testAppSrc);
    return dom;
}

// ══════════════════════════════════════════════════════════════════════
// TEST 1: WiFi Direct Encoding
// ══════════════════════════════════════════════════════════════════════
console.log('\n=== Test 1: WiFi Direct Encoding ===');

(function testWifiDirectBasic() {
    const dom = createDom();
    const result = dom.window.eval(`qrTypeConfig['wifi-direct'].encode({
        wdSsid: 'MyHotspot', wdPassword: 'pass1234', wdSecurity: 'WPA'
    })`);
    assertIncludes(result, 'WIFI:S:MyHotspot', 'WiFi Direct has SSID');
    assertIncludes(result, 'T:WPA', 'WiFi Direct has security');
    assertIncludes(result, 'P:pass1234', 'WiFi Direct has password');
    assertIncludes(result, 'H:true', 'WiFi Direct has H:true flag');
})();

(function testWifiDirectOpen() {
    const dom = createDom();
    const result = dom.window.eval(`qrTypeConfig['wifi-direct'].encode({
        wdSsid: 'OpenNet', wdPassword: '', wdSecurity: 'nopass'
    })`);
    assertIncludes(result, 'S:OpenNet', 'WiFi Direct open has SSID');
    assertIncludes(result, 'T:nopass', 'WiFi Direct open has nopass');
    assertIncludes(result, 'H:true', 'WiFi Direct open has H:true');
})();

(function testWifiDirectDefaults() {
    const dom = createDom();
    const result = dom.window.eval(`qrTypeConfig['wifi-direct'].encode({})`);
    assertIncludes(result, 'S:MyHotspot', 'WiFi Direct default SSID');
    assertIncludes(result, 'H:true', 'WiFi Direct default has H:true');
})();

// ══════════════════════════════════════════════════════════════════════
// TEST 2: Calendar Event Encoding
// ══════════════════════════════════════════════════════════════════════
console.log('\n=== Test 2: Calendar Event Encoding ===');

(function testCalendarBasic() {
    const dom = createDom();
    const result = dom.window.eval(`qrTypeConfig.calendar.encode({
        calSummary: 'Team Meeting',
        calLocation: 'Room 42',
        calStart: '2026-07-15T10:00:00',
        calEnd: '2026-07-15T11:00:00',
        calDescription: 'Weekly sync'
    })`);
    assert(result.startsWith('BEGIN:VEVENT'), 'Calendar starts with BEGIN:VEVENT');
    assert(result.includes('END:VEVENT'), 'Calendar ends with END:VEVENT');
    assertIncludes(result, 'SUMMARY:Team Meeting', 'Calendar has summary');
    assertIncludes(result, 'LOCATION:Room 42', 'Calendar has location');
    assertIncludes(result, 'DTSTART:20260715T100000', 'Calendar has start time (stripped separators)');
    assertIncludes(result, 'DTEND:20260715T110000', 'Calendar has end time (stripped separators)');
    assertIncludes(result, 'DESCRIPTION:Weekly sync', 'Calendar has description');
})();

(function testCalendarMinimal() {
    const dom = createDom();
    const result = dom.window.eval(`qrTypeConfig.calendar.encode({
        calSummary: 'Quick Call',
        calLocation: '',
        calStart: '',
        calEnd: '',
        calDescription: ''
    })`);
    assert(result.startsWith('BEGIN:VEVENT'), 'Minimal calendar starts with BEGIN:VEVENT');
    assertIncludes(result, 'SUMMARY:Quick Call', 'Minimal calendar has summary');
    assert(!result.includes('LOCATION:'), 'Minimal calendar omits empty location');
    assert(!result.includes('DTSTART:'), 'Minimal calendar omits empty start');
    assert(!result.includes('DTEND:'), 'Minimal calendar omits empty end');
    assert(!result.includes('DESCRIPTION:'), 'Minimal calendar omits empty description');
})();

(function testCalendarLineCount() {
    const dom = createDom();
    const result = dom.window.eval(`qrTypeConfig.calendar.encode({
        calSummary: 'Test', calLocation: '', calStart: '', calEnd: '', calDescription: ''
    })`);
    const lines = result.split('\n');
    assertEqual(lines.length, 3, 'Calendar with only summary has 3 lines (BEGIN, SUMMARY, END)');
})();

// ══════════════════════════════════════════════════════════════════════
// TEST 3: Geolocation Encoding
// ══════════════════════════════════════════════════════════════════════
console.log('\n=== Test 3: Geolocation Encoding ===');

(function testGeoBasic() {
    const dom = createDom();
    const result = dom.window.eval(`qrTypeConfig.geo.encode({
        geoLat: '40.7128', geoLng: '-74.0060', geoZoom: '15'
    })`);
    assertIncludes(result, 'geo:40.7128', 'Geo has latitude');
    assertIncludes(result, '-74.0060', 'Geo has longitude');
    assertIncludes(result, '?z=15', 'Geo has zoom level');
})();

(function testGeoDefault() {
    const dom = createDom();
    const result = dom.window.eval(`qrTypeConfig.geo.encode({})`);
    assertIncludes(result, 'geo:37.7749', 'Geo default lat');
    assertIncludes(result, '-122.4194', 'Geo default lng');
    assertIncludes(result, '?z=15', 'Geo default zoom');
})();

(function testGeoZoomLevels() {
    const dom = createDom();
    [18, 15, 12, 8].forEach(z => {
        const result = dom.window.eval(`qrTypeConfig.geo.encode({
            geoLat: '0', geoLng: '0', geoZoom: '${z}'
        })`);
        assertIncludes(result, `?z=${z}`, `Geo zoom level ${z}`);
    });
})();

// ══════════════════════════════════════════════════════════════════════
// TEST 4: Deep Link Encoding
// ══════════════════════════════════════════════════════════════════════
console.log('\n=== Test 4: Deep Link Encoding ===');

(function testDeepLinkUniversal() {
    const dom = createDom();
    const result = dom.window.eval(`qrTypeConfig.deeplink.encode({
        dlUri: 'https://example.com/path/to/page'
    })`);
    assertEqual(result, 'https://example.com/path/to/page', 'Deep link passes through universal link');
})();

(function testDeepLinkCustomScheme() {
    const dom = createDom();
    const result = dom.window.eval(`qrTypeConfig.deeplink.encode({
        dlUri: 'myapp://item/123'
    })`);
    assertEqual(result, 'myapp://item/123', 'Deep link passes through custom scheme');
})();

(function testDeepLinkDefault() {
    const dom = createDom();
    const result = dom.window.eval(`qrTypeConfig.deeplink.encode({})`);
    assertEqual(result, 'https://example.com', 'Deep link default');
})();

// ══════════════════════════════════════════════════════════════════════
// TEST 5: Social Media Encoding
// ══════════════════════════════════════════════════════════════════════
console.log('\n=== Test 5: Social Media Encoding ===');

(function testSocialTwitter() {
    const dom = createDom();
    const result = dom.window.eval(`qrTypeConfig.social.encode({
        socialPlatform: 'twitter', socialText: 'Hello World', socialUrl: ''
    })`);
    assertIncludes(result, 'twitter.com/intent/tweet', 'Twitter share URL');
    assertIncludes(result, 'text=Hello%20World', 'Twitter has encoded text');
})();

(function testSocialTwitterWithUrl() {
    const dom = createDom();
    const result = dom.window.eval(`qrTypeConfig.social.encode({
        socialPlatform: 'twitter', socialText: 'Check this', socialUrl: 'https://example.com'
    })`);
    assertIncludes(result, 'url=https%3A%2F%2Fexample.com', 'Twitter has encoded URL');
})();

(function testSocialLinkedIn() {
    const dom = createDom();
    const result = dom.window.eval(`qrTypeConfig.social.encode({
        socialPlatform: 'linkedin', socialText: 'Post', socialUrl: 'https://example.com'
    })`);
    assertIncludes(result, 'linkedin.com/sharing/share-offsite', 'LinkedIn share URL');
    assertIncludes(result, 'url=https%3A%2F%2Fexample.com', 'LinkedIn uses URL');
})();

(function testSocialLinkedInFallback() {
    const dom = createDom();
    const result = dom.window.eval(`qrTypeConfig.social.encode({
        socialPlatform: 'linkedin', socialText: 'Post', socialUrl: ''
    })`);
    assertIncludes(result, 'url=Post', 'LinkedIn falls back to text');
})();

(function testSocialFacebook() {
    const dom = createDom();
    const result = dom.window.eval(`qrTypeConfig.social.encode({
        socialPlatform: 'facebook', socialText: 'Share', socialUrl: 'https://test.com'
    })`);
    assertIncludes(result, 'facebook.com/sharer/sharer.php', 'Facebook share URL');
    assertIncludes(result, 'u=https%3A%2F%2Ftest.com', 'Facebook has URL');
})();

(function testSocialWhatsApp() {
    const dom = createDom();
    const result = dom.window.eval(`qrTypeConfig.social.encode({
        socialPlatform: 'whatsapp', socialText: 'Hi there', socialUrl: ''
    })`);
    assertIncludes(result, 'wa.me/?text=Hi%20there', 'WhatsApp share URL');
})();

(function testSocialWhatsAppWithUrl() {
    const dom = createDom();
    const result = dom.window.eval(`qrTypeConfig.social.encode({
        socialPlatform: 'whatsapp', socialText: 'Hi', socialUrl: 'https://x.com'
    })`);
    assertIncludes(result, 'wa.me/?text=Hi', 'WhatsApp text present');
    assertIncludes(result, '%20https%3A%2F%2Fx.com', 'WhatsApp has URL appended');
})();

(function testSocialTelegram() {
    const dom = createDom();
    const result = dom.window.eval(`qrTypeConfig.social.encode({
        socialPlatform: 'telegram', socialText: 'Share this', socialUrl: 'https://example.com'
    })`);
    assertIncludes(result, 't.me/share/url', 'Telegram share URL');
    assertIncludes(result, 'text=Share%20this', 'Telegram has text');
})();

(function testSocialReddit() {
    const dom = createDom();
    const result = dom.window.eval(`qrTypeConfig.social.encode({
        socialPlatform: 'reddit', socialText: 'Cool link', socialUrl: 'https://reddit.com/post'
    })`);
    assertIncludes(result, 'reddit.com/submit', 'Reddit share URL');
    assertIncludes(result, 'title=Cool%20link', 'Reddit has title');
})();

(function testSocialEmail() {
    const dom = createDom();
    const result = dom.window.eval(`qrTypeConfig.social.encode({
        socialPlatform: 'email', socialText: 'Subject', socialUrl: 'https://body.com'
    })`);
    assert(result.startsWith('mailto:'), 'Email starts with mailto:');
    assertIncludes(result, 'subject=Subject', 'Email has subject');
    assertIncludes(result, 'body=https%3A%2F%2Fbody.com', 'Email has body URL');
})();

(function testSocialAllPlatformsExist() {
    const dom = createDom();
    const platforms = ['twitter', 'linkedin', 'facebook', 'whatsapp', 'telegram', 'reddit', 'email'];
    platforms.forEach(p => {
        const result = dom.window.eval(`qrTypeConfig.social.encode({
            socialPlatform: '${p}', socialText: 'test', socialUrl: ''
        })`);
        assert(typeof result === 'string' && result.length > 0, `Platform '${p}' produces output`);
    });
})();

// ══════════════════════════════════════════════════════════════════════
// TEST 6: All QR Types Have Valid Config
// ══════════════════════════════════════════════════════════════════════
console.log('\n=== Test 6: All QR Types Have Valid Config ===');

(function testAllTypesExist() {
    const dom = createDom();
    const types = ['url', 'text', 'email', 'phone', 'wifi', 'wifi-direct', 'calendar', 'geo', 'deeplink', 'social', 'vcard'];
    types.forEach(t => {
        const hasFields = dom.window.eval(`Array.isArray(qrTypeConfig['${t}'].fields)`);
        const hasEncode = dom.window.eval(`typeof qrTypeConfig['${t}'].encode === 'function'`);
        assert(hasFields, `Type '${t}' has fields array`);
        assert(hasEncode, `Type '${t}' has encode function`);
    });
})();

(function testAllTypesProduceOutput() {
    const dom = createDom();
    const types = ['url', 'text', 'email', 'phone', 'wifi', 'wifi-direct', 'calendar', 'geo', 'deeplink', 'vcard'];
    types.forEach(t => {
        const result = dom.window.eval(`qrTypeConfig['${t}'].encode({})`);
        assert(typeof result === 'string' && result.length > 0, `Type '${t}' encode produces non-empty string`);
    });
    // Social encode with default values returns a URL
    const socialResult = dom.window.eval(`qrTypeConfig['social'].encode({
        socialPlatform: 'twitter', socialText: 'Hello', socialUrl: ''
    })`);
    assert(typeof socialResult === 'string' && socialResult.length > 0, `Type 'social' encode with platform produces non-empty string`);
})();

// ══════════════════════════════════════════════════════════════════════
// TEST 7: Presets System
// ══════════════════════════════════════════════════════════════════════
console.log('\n=== Test 7: Presets System ===');

(function testPresetsCount() {
    const dom = createDom();
    const count = dom.window.eval('PRESETS.length');
    assertEqual(count, 8, 'PRESETS has 8 entries');
})();

(function testPresetsHaveRequiredProperties() {
    const dom = createDom();
    const props = ['id', 'name', 'fg', 'bg', 'dots', 'outer', 'inner', 'frame', 'frameColor', 'gradient'];
    dom.window.eval('PRESETS').forEach((p, i) => {
        props.forEach(prop => {
            assert(p.hasOwnProperty(prop), `PRESETS[${i}] (${p.id}) has property '${prop}'`);
        });
    });
})();

(function testPresetsHaveUniqueIds() {
    const dom = createDom();
    const presets = dom.window.eval('PRESETS');
    const ids = presets.map(p => p.id);
    const unique = new Set(ids);
    assertEqual(unique.size, ids.length, 'All preset IDs are unique');
})();

(function testApplyPresetSetsColors() {
    const dom = createDom();
    dom.window.eval(`applyPreset(PRESETS.find(p => p.id === 'neon'))`);
    assertEqual(dom.window.eval('fgColorInput.value'), '#00ff88', 'applyPreset sets fg color');
    assertEqual(dom.window.eval('bgColorInput.value'), '#0a0a0a', 'applyPreset sets bg color');
})();

(function testApplyPresetSetsShapes() {
    const dom = createDom();
    dom.window.eval(`applyPreset(PRESETS.find(p => p.id === 'neon'))`);
    assertEqual(dom.window.eval('currentPattern'), 'dots', 'applyPreset sets dots pattern');
    assertEqual(dom.window.eval('currentOuterCorner'), 'circle', 'applyPreset sets outer corner');
    assertEqual(dom.window.eval('currentInnerCorner'), 'dot', 'applyPreset sets inner corner');
})();

(function testApplyPresetSetsFrame() {
    const dom = createDom();
    dom.window.eval(`applyPreset(PRESETS.find(p => p.id === 'corporate'))`);
    assertEqual(dom.window.eval('selectedFrame'), 'simple', 'applyPreset sets frame');
    assertEqual(dom.window.eval('frameColorInput.value'), '#1e40af', 'applyPreset sets frame color');
})();

(function testGradientPresetEnablesGradient() {
    const dom = createDom();
    dom.window.eval(`applyPreset(PRESETS.find(p => p.id === 'sunset'))`);
    assertEqual(dom.window.eval('useGradient'), true, 'Gradient preset enables gradient');
    assertEqual(dom.window.eval('gradientColor2'), '#ef4444', 'Gradient preset sets gradient color');
    const ariaPressed = dom.window.eval('gradientToggleBtn.getAttribute("aria-pressed")');
    assertEqual(ariaPressed, 'true', 'Gradient toggle aria-pressed is true');
})();

(function testNonGradientPresetDisablesGradient() {
    const dom = createDom();
    dom.window.eval(`applyPreset(PRESETS.find(p => p.id === 'bold'))`);
    assertEqual(dom.window.eval('useGradient'), false, 'Non-gradient preset disables gradient');
    const ariaPressed = dom.window.eval('gradientToggleBtn.getAttribute("aria-pressed")');
    assertEqual(ariaPressed, 'false', 'Gradient toggle aria-pressed is false');
})();

// ══════════════════════════════════════════════════════════════════════
// TEST 8: Saved Designs (localStorage)
// ══════════════════════════════════════════════════════════════════════
console.log('\n=== Test 8: Saved Designs ===');

(function testGetSavedDesignsEmpty() {
    const dom = createDom();
    dom.window.eval('localStorage.clear()');
    const result = dom.window.eval('getSavedDesigns()');
    assert(Array.isArray(result), 'getSavedDesigns returns array');
    assertEqual(result.length, 0, 'getSavedDesigns returns empty when no designs');
})();

(function testSaveDesignStoresToLocalStorage() {
    const dom = createDom();
    dom.window.eval('localStorage.clear()');
    dom.window.eval(`saveDesign({ id: 'test1', timestamp: Date.now(), thumbnail: 'data:image/png;base64,abc', config: { type: 'url' }, type: 'url', label: 'URL' })`);
    const stored = dom.window.eval('JSON.parse(localStorage.getItem("qrtist_v1_designs"))');
    assert(Array.isArray(stored), 'localStorage contains array');
    assertEqual(stored.length, 1, 'localStorage has 1 design');
    assertEqual(stored[0].id, 'test1', 'Stored design has correct id');
})();

(function testGetSavedDesignsReturnsSaved() {
    const dom = createDom();
    dom.window.eval('localStorage.clear()');
    dom.window.eval(`saveDesign({ id: 'a', timestamp: 1, thumbnail: 'x', config: {}, type: 'url', label: 'URL' })`);
    dom.window.eval(`saveDesign({ id: 'b', timestamp: 2, thumbnail: 'y', config: {}, type: 'text', label: 'Text' })`);
    const result = dom.window.eval('getSavedDesigns()');
    assertEqual(result.length, 2, 'getSavedDesigns returns 2 entries');
    assertEqual(result[0].id, 'b', 'Most recent design is first (LRU order)');
})();

(function testDeleteSavedDesign() {
    const dom = createDom();
    dom.window.eval('localStorage.clear()');
    dom.window.eval(`saveDesign({ id: 'x', timestamp: 1, thumbnail: 'a', config: {}, type: 'url', label: 'URL' })`);
    dom.window.eval(`saveDesign({ id: 'y', timestamp: 2, thumbnail: 'b', config: {}, type: 'text', label: 'Text' })`);
    dom.window.eval('deleteSavedDesign("x")');
    const result = dom.window.eval('getSavedDesigns()');
    assertEqual(result.length, 1, 'deleteSavedDesign removes entry');
    assertEqual(result[0].id, 'y', 'Correct entry remains');
})();

(function testLRUCapAt20() {
    const dom = createDom();
    dom.window.eval('localStorage.clear()');
    for (let i = 0; i < 25; i++) {
        dom.window.eval(`saveDesign({ id: '${i}', timestamp: ${i}, thumbnail: 't', config: {}, type: 'url', label: 'URL' })`);
    }
    const result = dom.window.eval('getSavedDesigns()');
    assertEqual(result.length, 20, 'LRU cap at 20 entries');
    assertEqual(result[0].id, '24', 'Most recent entry preserved');
})();

(function testClearSavedDesigns() {
    const dom = createDom();
    dom.window.eval('localStorage.clear()');
    dom.window.eval(`saveDesign({ id: 'z', timestamp: 1, thumbnail: 't', config: {}, type: 'url', label: 'URL' })`);
    dom.window.eval('localStorage.removeItem("qrtist_v1_designs")');
    const result = dom.window.eval('getSavedDesigns()');
    assertEqual(result.length, 0, 'Clearing localStorage empties designs');
})();

// ══════════════════════════════════════════════════════════════════════
// TEST 9: Batch Generation Helpers
// ══════════════════════════════════════════════════════════════════════
console.log('\n=== Test 9: Batch Generation ===');

(function testBatchModalExists() {
    const dom = createDom();
    const modal = dom.window.document.getElementById('batchModal');
    assert(modal !== null, 'Batch modal exists in DOM');
    assert(modal.classList.contains('hidden'), 'Batch modal starts hidden');
})();

(function testBatchFileInputAccept() {
    const dom = createDom();
    const input = dom.window.document.getElementById('batchFileInput');
    assert(input !== null, 'Batch file input exists');
    assertIncludes(input.getAttribute('accept'), '.csv', 'Batch file input accepts CSV');
    assertIncludes(input.getAttribute('accept'), '.txt', 'Batch file input accepts TXT');
})();

(function testBatchTextareaExists() {
    const dom = createDom();
    const textarea = dom.window.document.getElementById('batchInput');
    assert(textarea !== null, 'Batch textarea exists');
})();

// ══════════════════════════════════════════════════════════════════════
// TEST 10: Mobile FAB
// ══════════════════════════════════════════════════════════════════════
console.log('\n=== Test 10: Mobile FAB ===');

(function testFABExists() {
    const dom = createDom();
    const fab = dom.window.document.getElementById('mobileDownloadFAB');
    assert(fab !== null, 'Mobile download FAB exists');
})();

(function testFABHasCorrectClass() {
    const dom = createDom();
    const fab = dom.window.document.getElementById('mobileDownloadFAB');
    assert(fab.classList.contains('mobile-fab'), 'FAB has mobile-fab class');
})();

// ══════════════════════════════════════════════════════════════════════
// TEST 11: Presets UI Renders
// ══════════════════════════════════════════════════════════════════════
console.log('\n=== Test 11: Presets UI Rendering ===');

(function testPresetStripRenders() {
    const dom = createDom();
    dom.window.eval('renderPresets()');
    const strip = dom.window.document.getElementById('presetStrip');
    const buttons = strip.querySelectorAll('.preset-btn');
    assertEqual(buttons.length, 8, 'Preset strip renders 8 buttons');
})();

(function testPresetButtonsHaveDataAttribute() {
    const dom = createDom();
    dom.window.eval('renderPresets()');
    const strip = dom.window.document.getElementById('presetStrip');
    const firstBtn = strip.querySelector('.preset-btn');
    assert(firstBtn.getAttribute('data-preset') !== null, 'Preset buttons have data-preset attribute');
})();

// ══════════════════════════════════════════════════════════════════════
// TEST 12: Filename Generation for New Types
// ══════════════════════════════════════════════════════════════════════
console.log('\n=== Test 12: Filename Generation ===');

(function testFilenameLabels() {
    const dom = createDom();
    const types = {
        'wifi-direct': 'wifi-direct',
        'calendar': 'event',
        'geo': 'location',
        'deeplink': 'deeplink',
        'social': 'social'
    };
    Object.entries(types).forEach(([type, expected]) => {
        dom.window.eval(`qrType.value = '${type}'`);
        const filename = dom.window.eval('generateQRFilename()');
        assertIncludes(filename, expected, `Filename for '${type}' includes '${expected}'`);
    });
})();

// ══════════════════════════════════════════════════════════════════════
// TEST 13: Render Input Fields for New Types
// ══════════════════════════════════════════════════════════════════════
console.log('\n=== Test 13: Render Input Fields ===');

(function testWiFiDirectFields() {
    const dom = createDom();
    dom.window.eval('qrType.value = "wifi-direct"');
    dom.window.eval('renderInputFields()');
    const fields = dom.window.document.getElementById('inputFields');
    assert(fields.querySelector('#wdSsid') !== null, 'WiFi Direct has SSID field');
    assert(fields.querySelector('#wdPassword') !== null, 'WiFi Direct has password field');
    assert(fields.querySelector('#wdSecurity') !== null, 'WiFi Direct has security field');
})();

(function testCalendarFields() {
    const dom = createDom();
    dom.window.eval('qrType.value = "calendar"');
    dom.window.eval('renderInputFields()');
    const fields = dom.window.document.getElementById('inputFields');
    assert(fields.querySelector('#calSummary') !== null, 'Calendar has summary field');
    assert(fields.querySelector('#calLocation') !== null, 'Calendar has location field');
    assert(fields.querySelector('#calStart') !== null, 'Calendar has start field');
    assert(fields.querySelector('#calEnd') !== null, 'Calendar has end field');
    assert(fields.querySelector('#calDescription') !== null, 'Calendar has description field');
})();

(function testGeoFields() {
    const dom = createDom();
    dom.window.eval('qrType.value = "geo"');
    dom.window.eval('renderInputFields()');
    const fields = dom.window.document.getElementById('inputFields');
    assert(fields.querySelector('#geoLat') !== null, 'Geo has latitude field');
    assert(fields.querySelector('#geoLng') !== null, 'Geo has longitude field');
    assert(fields.querySelector('#geoZoom') !== null, 'Geo has zoom field');
})();

(function testDeepLinkFields() {
    const dom = createDom();
    dom.window.eval('qrType.value = "deeplink"');
    dom.window.eval('renderInputFields()');
    const fields = dom.window.document.getElementById('inputFields');
    assert(fields.querySelector('#dlUri') !== null, 'Deep link has URI field');
    assert(fields.querySelector('#dlFallback') !== null, 'Deep link has fallback field');
})();

(function testSocialFields() {
    const dom = createDom();
    dom.window.eval('qrType.value = "social"');
    dom.window.eval('renderInputFields()');
    const fields = dom.window.document.getElementById('inputFields');
    assert(fields.querySelector('#socialPlatform') !== null, 'Social has platform field');
    assert(fields.querySelector('#socialText') !== null, 'Social has text field');
    assert(fields.querySelector('#socialUrl') !== null, 'Social has URL field');
})();

// ══════════════════════════════════════════════════════════════════════
// SUMMARY
// ══════════════════════════════════════════════════════════════════════
console.log('\n' + '='.repeat(60));
console.log(`RESULTS: ${passed} passed, ${failed} failed`);
if (failures.length > 0) {
    console.log('\nFailed tests:');
    failures.forEach(f => console.log('  -', f));
}
console.log('='.repeat(60));
process.exit(failed > 0 ? 1 : 0);
