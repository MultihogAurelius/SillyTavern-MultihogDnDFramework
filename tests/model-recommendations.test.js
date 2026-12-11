import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const guidanceFiles = [
    'README.md',
    'docs/multihogDnDdoc.md',
    'index.js',
    'renderer.js',
    'adventure-companion.js',
];

describe('model recommendation guidance', () => {
    it('keeps model guidance tentative across all active recommendation surfaces', () => {
        const onboarding = readFileSync(new URL('../renderer.js', import.meta.url), 'utf8');
        const lorebookHelp = readFileSync(new URL('../index.js', import.meta.url), 'utf8');

        expect(onboarding).toContain('Use any model that performs as well as <b>Qwen 4 35B A3B</b> or better.');
        expect(lorebookHelp).toContain("I've been recommending Gemini Flash-Lite and Flash, but Deepseek V4 Flash 0731 and GPT-5.6 Luna are also very promising");

        for (const filename of guidanceFiles) {
            const text = readFileSync(new URL(`../${filename}`, import.meta.url), 'utf8');
            expect(text).not.toContain('GPT-5.6 Luna is now the primary recommendation');
            expect(text).not.toContain('Gemini 3.5 Flash-Lite is probably still the best choice');
            expect(text).not.toContain('recommended tracker model Gemini 3.5 Flash-Lite');
        }

        const documentation = readFileSync(new URL('../docs/multihogDnDdoc.md', import.meta.url), 'utf8');
        expect(documentation).toContain("For the narrator, I'd recommend trying at least the following:");
        expect(documentation).toContain('- MiMo 2.5 Pro');
        expect(documentation).toContain('- Deepseek V4 Pro and latest Flash');
        expect(documentation).toContain('- GPT-5.6 Luna, for its great cost-efficiency. Seems to be a decent model overall.');
        expect(documentation).toContain('there is no firm recommendation yet');
    });
});
