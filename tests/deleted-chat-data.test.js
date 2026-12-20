import { beforeEach, describe, expect, it, vi } from 'vitest';
import { characterChatIds, listCharacterChatIds, existingChatIds, orphanedStoredChatIds, removeDeletedChatData, storedChatIds } from '../src/features/chat/deleted-chat-data.js';
import { COMPANION_BY_CHAT_KEY, MEMO_RECOVERY_KEY } from '../src/features/chat/local-chat-map.js';

describe('deleted chat data cleanup', () => {
    beforeEach(() => localStorage.clear());

    it('finds records across settings and browser-local maps', () => {
        localStorage.setItem(MEMO_RECOVERY_KEY, JSON.stringify({ Deleted: { currentMemo: 'memo' } }));
        const settings = {
            chatStates: { Active: { currentMemo: 'alive' } },
            routerHistory: [{ chatId: 'Deleted', bookSnapshots: {} }],
        };
        expect(storedChatIds(settings)).toEqual(['Active', 'Deleted']);
        expect(existingChatIds([{ file_name: 'Active.jsonl' }, { file_name: 'Group 1.jsonl' }]))
            .toEqual(new Set(['Active', 'Group 1']));
        expect(() => existingChatIds({ error: true })).toThrow();
        expect(orphanedStoredChatIds(settings, new Set(['Active']))).toEqual(['Deleted']);
        expect(() => orphanedStoredChatIds(settings, [])).toThrow();
    });

    it('accepts only a valid character chat list', () => {
        expect(() => characterChatIds({ error: true })).toThrow('Invalid character chat list');
        expect(characterChatIds([
            { file_id: '2026-01-01_chat' },
            { file_id: 'Group 1' },
            { file_name: 'missing-id.jsonl' },
        ])).toEqual(['2026-01-01_chat', 'Group 1']);
        expect(() => characterChatIds({ error: false })).toThrow('Invalid character chat list');
        expect(() => characterChatIds(null)).toThrow('Invalid character chat list');
    });

    it('leaves an existing empty directory alone', async () => {
        const post = vi.fn().mockResolvedValue([]);
        await expect(listCharacterChatIds(post, 'A.png')).resolves.toEqual([]);
        expect(post).toHaveBeenCalledTimes(1);
    });

    it('initializes a missing directory without a filename and verifies it is empty', async () => {
        const post = vi.fn().mockResolvedValueOnce({ error: true }).mockResolvedValueOnce({}).mockResolvedValueOnce([]);
        await expect(listCharacterChatIds(post, 'A.png')).resolves.toEqual([]);
        const list = ['/api/characters/chats', { avatar_url: 'A.png', simple: true }];
        expect(post.mock.calls).toEqual([list, ['/api/chats/get', { avatar_url: 'A.png' }], list]);
    });

    it('preserves chats found on retry', async () => {
        const post = vi.fn().mockResolvedValueOnce({ error: true }).mockResolvedValueOnce({}).mockResolvedValueOnce([{ file_id: 'Live' }]);
        await expect(listCharacterChatIds(post, 'A.png')).resolves.toEqual(['Live']);
    });

    it('aborts cleanup if the directory remains unreadable', async () => {
        const post = vi.fn().mockResolvedValueOnce({ error: true }).mockResolvedValueOnce({}).mockResolvedValue({ error: true });
        await expect(listCharacterChatIds(post, 'A.png')).rejects.toThrow('Invalid character chat list');
        expect(post).toHaveBeenCalledTimes(3);
    });

    it('removes only the deleted chat’s partition, snapshots and local records', () => {
        for (const key of [COMPANION_BY_CHAT_KEY, MEMO_RECOVERY_KEY]) {
            localStorage.setItem(key, JSON.stringify({ Deleted: { text: 'old' }, Active: { text: 'keep' } }));
        }
        const settings = {
            chatStates: {
                Deleted: { currentMemo: 'old', dungeonMapHistory: [{ rooms: 1 }] },
                Active: { currentMemo: 'keep' },
            },
            routerHistory: [{ chatId: 'Deleted' }, { chatId: 'Active' }],
            routerCampaignPrefixOverrideAnchorChatId: 'Deleted',
            routerCampaignPrefixOverride: 'Old_Chat',
        };
        expect(removeDeletedChatData(settings, 'Deleted')).toBe(true);
        expect(settings.chatStates).toEqual({ Active: { currentMemo: 'keep' } });
        expect(settings.routerHistory).toEqual([{ chatId: 'Active' }]);
        expect(settings.routerCampaignPrefixOverride).toBe('');
        for (const key of [COMPANION_BY_CHAT_KEY, MEMO_RECOVERY_KEY]) {
            expect(JSON.parse(localStorage.getItem(key))).toEqual({ Active: { text: 'keep' } });
        }
        expect(removeDeletedChatData(settings, 'Deleted')).toBe(false);
    });
});
