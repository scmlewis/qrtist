import { describe, it, expect } from 'vitest';

describe('input/types encoders', () => {
    it('encodes all configured types', async () => {
        const { qrTypeConfig } = await import('../../js/input/types.js');
        const cases = [
            ['url', { urlInput: 'https://example.com' }, 'https://example.com'],
            ['text', { textInput: 'Hello World' }, 'Hello World'],
            ['email', { emailInput: 'a@b.com', subjectInput: 'Hi' }, 'mailto:a@b.com?subject=Hi'],
            ['phone', { phoneInput: '+14155552671' }, 'tel:+14155552671'],
            ['wifi', { wifiSsid: 'MyNetwork', wifiPassword: 'pw', wifiSecurity: 'WPA' }, 'WIFI:S:MyNetwork;T:WPA;P:pw;;'],
            ['sms', { smsNumber: '+14155552671', smsBody: 'Hi' }, 'smsto:+14155552671?body=Hi'],
            ['crypto', { cryptoCoin: 'bitcoin', cryptoAddress: '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa', cryptoAmount: '0.001' }, 'bitcoin:1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa?amount=0.001']
        ];
        for (const [type, values, expected] of cases) {
            expect(qrTypeConfig[type].encode(values)).toBe(expected);
        }
    });

    it('emits valid vCard for vcard type', async () => {
        const { qrTypeConfig } = await import('../../js/input/types.js');
        const vc = qrTypeConfig.vcard.encode({ vcardName: 'Jane Doe', vcardEmail: 'jane@example.com', vcardPhone: '+1' });
        expect(vc).toContain('BEGIN:VCARD');
        expect(vc).toContain('FN:Jane Doe');
        expect(vc).toContain('END:VCARD');
    });

    it('emits iCalendar with floating local time for calendar type', async () => {
        const { qrTypeConfig } = await import('../../js/input/types.js');
        const cal = qrTypeConfig.calendar.encode({ calTitle: 'Team Meeting', calStart: '2026-08-20T14:00' });
        expect(cal).toContain('BEGIN:VCALENDAR');
        expect(cal).toContain('SUMMARY:Team Meeting');
        expect(cal).toContain('DTSTART:20260820T140000');
        expect(cal).not.toContain('DTSTART:20260820T140000Z');
    });

    it('handles open WiFi networks and escapes special characters', async () => {
        const { qrTypeConfig } = await import('../../js/input/types.js');
        expect(qrTypeConfig.wifi.encode({ wifiSsid: 'Cafe;Guest', wifiPassword: '', wifiSecurity: 'nopass' }))
            .toBe('WIFI:S:Cafe\\;Guest;T:nopass;P:;;');
        expect(qrTypeConfig.wifi.encode({ wifiSsid: 'Home:5G', wifiPassword: 'a;b\\c', wifiSecurity: 'WPA' }))
            .toBe('WIFI:S:Home\\:5G;T:WPA;P:a\\;b\\\\c;;');
    });

    it('URL-encodes social usernames', async () => {
        const { qrTypeConfig } = await import('../../js/input/types.js');
        expect(qrTypeConfig.social.encode({ socialPlatform: 'github', socialUsername: 'a/b c' }))
            .toBe('https://github.com/a%2Fb%20c');
    });

    it('returns empty string when required inputs are cleared instead of dummy fallbacks', async () => {
        const { qrTypeConfig } = await import('../../js/input/types.js');
        expect(qrTypeConfig.url.fields[0].type).toBe('url');
        expect(qrTypeConfig.url.encode({ urlInput: '' })).toBe('');
        expect(qrTypeConfig.text.encode({ textInput: '   ' })).toBe('');
        expect(qrTypeConfig.email.encode({ emailInput: '' })).toBe('');
        expect(qrTypeConfig.phone.encode({ phoneInput: '' })).toBe('');
        expect(qrTypeConfig.wifi.encode({ wifiSsid: '' })).toBe('');
        expect(qrTypeConfig.maps.encode({ mapsAddress: '' })).toBe('');
        expect(qrTypeConfig.calendar.encode({ calTitle: '' })).toBe('');
        expect(qrTypeConfig.sms.encode({ smsNumber: '' })).toBe('');
    });
});
