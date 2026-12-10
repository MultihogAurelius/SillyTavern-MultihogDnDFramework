import { getSettings } from '../state/settings-ref.js';
import { saveSettings } from '../app/runtime-bridge.js';
import { writeCriticalSettingsBackup } from '../state/critical-settings-backup.js';

export const STANDALONE_ANNOUNCEMENT_SEEN_KEY = 'rpg_tracker_standalone_announcement_seen_v1';

export const STANDALONE_ANNOUNCEMENT_HTML = `
    <div class="rt-onboarding-announcement">
        <h3 id="rt-onboarding-announcement-title">Multihog Standalone</h3>
        <p>Multihog is now available as its own app! Don't worry, it's still built upon SillyTavern and looks outwardly pretty much the same with a few new buttons. <strong>I highly recommend moving to the fork because it has already overtaken this extension in a major way.</strong> Of course, you're free to use this extension forever if you like, but the fork will advance in features while this extension will mostly not.</p>
        <p>The fork integrates Multihog directly into the app as a primary runtime. It's a separate install/GitHub repo: <a href="https://github.com/MultihogAurelius/MultihogDnDFramework-Standalone" target="_blank" rel="noopener noreferrer">https://github.com/MultihogAurelius/MultihogDnDFramework-Standalone</a></p>
        <h4>What this means</h4>
        <p>This is a big deal because it means I'm no longer limited by SillyTavern's core - though I appreciate what the ST devs have made, obviously. There would be no Multihog without ST.</p>
        <p>That being said, this fork allows me to make a much more focused RPG platform by cutting all (for Multihog) unnecessary features and legacy settings. And that's exactly what I've already done as well as having added many quality of life features and general improvements.</p>
        <p>I also refactored the storage layer to use SQLite, which ensures there will never be data loss (which was a risk with ST's monolithic settings.json loop for extensions.)</p>
        <p>So I welcome everyone to try the fork. It's still early and may be buggy, but I dare say it is better than this extension.</p>
    </div>`;

let _activeAnnouncementPromise = null;
let _autoTriggeredThisSession = false;

export function hasSeenStandaloneAnnouncement() {
    try {
        if (localStorage.getItem(STANDALONE_ANNOUNCEMENT_SEEN_KEY) === '1') return true;
    } catch (_) { /* storage unavailable */ }
    try {
        return getSettings().standaloneAnnouncementSeen === true;
    } catch (_) {
        return false;
    }
}

export function markStandaloneAnnouncementSeen() {
    try {
        localStorage.setItem(STANDALONE_ANNOUNCEMENT_SEEN_KEY, '1');
    } catch (_) { /* storage unavailable */ }
    try {
        const settings = getSettings();
        if (settings && typeof settings === 'object') {
            const changed = settings.standaloneAnnouncementSeen !== true;
            settings.standaloneAnnouncementSeen = true;
            writeCriticalSettingsBackup(settings);
            if (changed) saveSettings(true);
        }
    } catch (_) { /* init race */ }
}

export function getActiveStandaloneAnnouncementPromise() {
    return _activeAnnouncementPromise;
}

export function showStandaloneAnnouncement() {
    if (_activeAnnouncementPromise) return _activeAnnouncementPromise;
    const ctx = globalThis.SillyTavern?.getContext?.();
    if (typeof ctx?.callGenericPopup !== 'function') return Promise.resolve(null);

    let popupCall;
    try {
        popupCall = ctx.callGenericPopup(STANDALONE_ANNOUNCEMENT_HTML, ctx.POPUP_TYPE?.TEXT ?? 1, '', {
            okButton: 'Close',
            leftAlign: true,
            allowVerticalScrolling: true,
            onOpen: ({ dlg }) => dlg?.setAttribute?.('aria-labelledby', 'rt-onboarding-announcement-title'),
        });
    } catch (err) {
        console.warn('[RPG Tracker] Standalone announcement popup failed:', err);
        return Promise.resolve(null);
    }

    markStandaloneAnnouncementSeen();
    const promise = Promise.resolve(popupCall).finally(() => {
        if (_activeAnnouncementPromise === promise) _activeAnnouncementPromise = null;
    });
    _activeAnnouncementPromise = promise;
    return promise;
}

export function maybeShowStandaloneAnnouncement() {
    if (_autoTriggeredThisSession || hasSeenStandaloneAnnouncement()) return null;
    if (typeof document !== 'undefined' && document.getElementById('rt-api-setup-gate')) return null;
    const ctx = globalThis.SillyTavern?.getContext?.();
    if (typeof ctx?.callGenericPopup !== 'function') return null;

    _autoTriggeredThisSession = true;
    return showStandaloneAnnouncement();
}

export function installStandaloneAnnouncement() {
    const ctx = globalThis.SillyTavern?.getContext?.();
    const eventSource = ctx?.eventSource;
    const appReadyEvent = ctx?.eventTypes?.APP_READY || ctx?.event_types?.APP_READY;
    const run = () => {
        void maybeShowStandaloneAnnouncement();
    };
    if (eventSource?.once && appReadyEvent) {
        eventSource.once(appReadyEvent, run);
    } else {
        run();
    }
}

export function resetStandaloneAnnouncementSessionStateForTests() {
    _activeAnnouncementPromise = null;
    _autoTriggeredThisSession = false;
}
