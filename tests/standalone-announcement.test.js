import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { testExtensionSettings } from './setup.js';
import { bindGetSettings } from '../src/state/settings-ref.js';
import { configureRuntimeActions } from '../src/app/runtime-bridge.js';
import { applyCriticalSettingsBackup, CRITICAL_SETTINGS_BACKUP_KEY } from '../src/state/critical-settings-backup.js';
import {
    STANDALONE_ANNOUNCEMENT_HTML,
    STANDALONE_ANNOUNCEMENT_SEEN_KEY,
    getActiveStandaloneAnnouncementPromise,
    hasSeenStandaloneAnnouncement,
    installStandaloneAnnouncement,
    maybeShowStandaloneAnnouncement,
    resetStandaloneAnnouncementSessionStateForTests,
    showStandaloneAnnouncement,
} from '../src/ui/standalone-announcement.js';

describe('Multihog Standalone announcement popup', () => {
    let settingsObj;
    let saveSettingsMock;
    let callGenericPopupMock;
    let originalSillyTavern;

    beforeEach(() => {
        localStorage.clear();
        for (const key of Object.keys(testExtensionSettings)) delete testExtensionSettings[key];
        settingsObj = { standaloneAnnouncementSeen: false };
        bindGetSettings(() => settingsObj);
        saveSettingsMock = vi.fn();
        configureRuntimeActions({ saveSettings: saveSettingsMock });
        callGenericPopupMock = vi.fn(async () => 1);
        originalSillyTavern = globalThis.SillyTavern;
        resetStandaloneAnnouncementSessionStateForTests();
        globalThis.SillyTavern = {
            getContext: () => ({
                extensionSettings: testExtensionSettings,
                POPUP_TYPE: { TEXT: 1 },
                callGenericPopup: callGenericPopupMock,
            }),
        };
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        globalThis.SillyTavern = originalSillyTavern;
        resetStandaloneAnnouncementSessionStateForTests();
    });

    it('contains the updated Multihog Standalone copy and link', () => {
        expect(STANDALONE_ANNOUNCEMENT_HTML).toContain('<h3 id="rt-onboarding-announcement-title">Multihog Standalone</h3>');
        expect(STANDALONE_ANNOUNCEMENT_HTML).toContain('Multihog is now available as its own app! Don\'t worry, it\'s still built upon SillyTavern and looks outwardly pretty much the same with a few new buttons.');
        expect(STANDALONE_ANNOUNCEMENT_HTML).toContain('<strong>I highly recommend moving to the fork because it has already overtaken this extension in a major way.</strong>');
        expect(STANDALONE_ANNOUNCEMENT_HTML).toContain('Of course, you\'re free to use this extension forever if you like, but the fork will advance in features while this extension will mostly not.');
        expect(STANDALONE_ANNOUNCEMENT_HTML).toContain('href="https://github.com/MultihogAurelius/MultihogDnDFramework-Standalone"');
        expect(STANDALONE_ANNOUNCEMENT_HTML).toContain('<h4>What this means</h4>');
        expect(STANDALONE_ANNOUNCEMENT_HTML).toContain('This is a big deal because it means I\'m no longer limited by SillyTavern\'s core - though I appreciate what the ST devs have made, obviously. There would be no Multihog without ST.');
        expect(STANDALONE_ANNOUNCEMENT_HTML).toContain('That being said, this fork allows me to make a much more focused RPG platform by cutting all (for Multihog) unnecessary features and legacy settings. And that\'s exactly what I\'ve already done as well as having added many quality of life features and general improvements.');
        expect(STANDALONE_ANNOUNCEMENT_HTML).toContain('I also refactored the storage layer to use SQLite, which ensures there will never be data loss (which was a risk with ST\'s monolithic settings.json loop for extensions.)');
        expect(STANDALONE_ANNOUNCEMENT_HTML).toContain('So I welcome everyone to try the fork. It\'s still early and may be buggy, but I dare say it is better than this extension.');
    });

    it('auto-displays exactly once even without clicking the NEW button', async () => {
        expect(hasSeenStandaloneAnnouncement()).toBe(false);

        const firstPromise = maybeShowStandaloneAnnouncement();
        expect(firstPromise).not.toBeNull();
        expect(getActiveStandaloneAnnouncementPromise()).toBe(firstPromise);
        await firstPromise;

        expect(callGenericPopupMock).toHaveBeenCalledTimes(1);
        expect(localStorage.getItem(STANDALONE_ANNOUNCEMENT_SEEN_KEY)).toBe('1');
        expect(settingsObj.standaloneAnnouncementSeen).toBe(true);
        expect(saveSettingsMock).toHaveBeenCalledWith(true);
        expect(localStorage.getItem(CRITICAL_SETTINGS_BACKUP_KEY)).toBeTruthy();
        expect(getActiveStandaloneAnnouncementPromise()).toBeNull();

        // Second call in the same session does nothing.
        expect(maybeShowStandaloneAnnouncement()).toBeNull();
        expect(callGenericPopupMock).toHaveBeenCalledTimes(1);

        // Simulate page reload with localStorage preserved.
        resetStandaloneAnnouncementSessionStateForTests();
        expect(maybeShowStandaloneAnnouncement()).toBeNull();
        expect(callGenericPopupMock).toHaveBeenCalledTimes(1);

        // Simulate fresh browser where only settings.json has standaloneAnnouncementSeen: true.
        localStorage.clear();
        expect(maybeShowStandaloneAnnouncement()).toBeNull();
        expect(callGenericPopupMock).toHaveBeenCalledTimes(1);
    });

    it('does not auto-display while the API setup gate overlay is open', async () => {
        vi.stubGlobal('document', {
            getElementById: (id) => (id === 'rt-api-setup-gate' ? {} : null),
        });

        expect(maybeShowStandaloneAnnouncement()).toBeNull();
        expect(callGenericPopupMock).not.toHaveBeenCalled();
        expect(hasSeenStandaloneAnnouncement()).toBe(false);
    });

    it('does not mark seen when callGenericPopup is unavailable or throws', async () => {
        globalThis.SillyTavern = {
            getContext: () => ({ extensionSettings: testExtensionSettings }),
        };
        expect(maybeShowStandaloneAnnouncement()).toBeNull();
        expect(hasSeenStandaloneAnnouncement()).toBe(false);

        const throwingPopup = vi.fn(() => {
            throw new Error('popup not ready');
        });
        globalThis.SillyTavern = {
            getContext: () => ({
                extensionSettings: testExtensionSettings,
                POPUP_TYPE: { TEXT: 1 },
                callGenericPopup: throwingPopup,
            }),
        };
        await showStandaloneAnnouncement();
        expect(hasSeenStandaloneAnnouncement()).toBe(false);
    });

    it('allows clicking the NEW button to reopen on demand and marks seen if clicked first', async () => {
        await showStandaloneAnnouncement();
        expect(callGenericPopupMock).toHaveBeenCalledTimes(1);
        expect(hasSeenStandaloneAnnouncement()).toBe(true);

        // Auto-show should not trigger after manual NEW click.
        expect(maybeShowStandaloneAnnouncement()).toBeNull();
        expect(callGenericPopupMock).toHaveBeenCalledTimes(1);

        // Clicking NEW again still re-opens the popup for the user.
        await showStandaloneAnnouncement();
        expect(callGenericPopupMock).toHaveBeenCalledTimes(2);
    });

    it('installs on APP_READY and waits for it before firing', async () => {
        const onceListeners = new Map();
        globalThis.SillyTavern = {
            getContext: () => ({
                POPUP_TYPE: { TEXT: 1 },
                callGenericPopup: callGenericPopupMock,
                eventTypes: { APP_READY: 'APP_READY' },
                eventSource: {
                    once: (evt, fn) => onceListeners.set(evt, fn),
                },
            }),
        };

        installStandaloneAnnouncement();
        expect(callGenericPopupMock).not.toHaveBeenCalled();
        expect(onceListeners.has('APP_READY')).toBe(true);

        onceListeners.get('APP_READY')();
        await getActiveStandaloneAnnouncementPromise();
        expect(callGenericPopupMock).toHaveBeenCalledTimes(1);
    });

    it('heals standaloneAnnouncementSeen from critical settings backup if disk save was cancelled', async () => {
        await maybeShowStandaloneAnnouncement();
        const disk = { standaloneAnnouncementSeen: false, criticalSettingsSyncedTs: 0 };

        expect(applyCriticalSettingsBackup(disk)).toBe(true);
        expect(disk.standaloneAnnouncementSeen).toBe(true);
    });

    it('is wired into index.js startup, api-setup-gate, and card-events', () => {
        const indexSource = readFileSync(new URL('../index.js', import.meta.url), 'utf8');
        const gateSource = readFileSync(new URL('../src/ui/api-setup-gate.js', import.meta.url), 'utf8');
        const cardEventsSource = readFileSync(new URL('../src/ui/panel/card-events.js', import.meta.url), 'utf8');

        expect(indexSource).toContain('installStandaloneAnnouncement()');
        expect(indexSource).toContain('getActiveStandaloneAnnouncementPromise()');
        expect(gateSource).toContain('maybeShowStandaloneAnnouncement()');
        expect(cardEventsSource).toContain('showStandaloneAnnouncement');
    });
});
