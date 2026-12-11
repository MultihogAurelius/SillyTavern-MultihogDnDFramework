import { describe, expect, it } from 'vitest';
import { buildCyoaModeBlock, buildCyoaPrompt } from '../constants.js';

describe('CYOA generation preferences', () => {
    it('defaults to five narrative-decided choices without slot rules', () => {
        const prompt = buildCyoaPrompt();
        expect(prompt).toContain('exactly 5 choices');
        expect(prompt).not.toContain('STRICT GENERATION ORDER');
        expect(prompt).toContain('DC 13');
    });

    it('preserves older custom slot layouts and allows an explicit override', () => {
        const slots = [{ type: 'trait', label: 'Illithid' }, { type: 'normal' }];
        expect(buildCyoaPrompt({ slots })).toContain('1. MUST use TRAIT/ABILITY [Illithid].');
        expect(buildCyoaPrompt({ slots, choiceMode: 'narrative' })).not.toContain('STRICT GENERATION ORDER');
        expect(buildCyoaPrompt({ choiceMode: 'custom' })).toContain('STRICT GENERATION ORDER');
    });

    it('omits targets from choice examples while retaining mechanics in either mode', () => {
        for (const choiceMode of ['narrative', 'custom']) {
            const prompt = buildCyoaModeBlock({ choiceMode, useDcInChoices: false });
            expect(prompt).toContain('Omit DCs and AC targets from every offered choice');
            expect(prompt).not.toMatch(/\b(?:DC|AC) \d+/);
            expect(prompt).toContain('[Stealth (+6: Void-Runner)]');
            expect(prompt).toContain('[Illithid]');
            expect(prompt).toContain('[-1 Smoke Bomb]');
        }
    });
});
