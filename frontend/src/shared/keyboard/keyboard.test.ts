import { describe, it, expect, vi, beforeEach } from 'vitest';
import { KeyboardManager } from './keyboard';
import type { KeyboardShortcut } from './keyboard';

function shortcut(overrides: Partial<KeyboardShortcut> = {}): KeyboardShortcut {
  return {
    key: 'k',
    description: 'Test shortcut',
    action: vi.fn(),
    ...overrides,
  };
}

describe('KeyboardManager — register / getShortcuts', () => {
  let km: KeyboardManager;

  beforeEach(() => {
    km = new KeyboardManager();
  });

  it('starts with empty shortcut lists for all contexts', () => {
    expect(km.getShortcuts('global')).toHaveLength(0);
    expect(km.getShortcuts('board')).toHaveLength(0);
    expect(km.getShortcuts('modal')).toHaveLength(0);
  });

  it('registered shortcut appears in the correct context', () => {
    km.register('global', shortcut({ key: 'k', ctrl: true, description: 'Open palette' }));
    const shortcuts = km.getShortcuts('global');
    expect(shortcuts).toHaveLength(1);
    expect(shortcuts[0].key).toBe('k');
    expect(shortcuts[0].ctrl).toBe(true);
  });

  it('registering in one context does not pollute another', () => {
    km.register('board', shortcut({ key: 'n' }));
    expect(km.getShortcuts('board')).toHaveLength(1);
    expect(km.getShortcuts('global')).toHaveLength(0);
    expect(km.getShortcuts('modal')).toHaveLength(0);
  });

  it('re-registering the same key combination overwrites the previous entry', () => {
    const first = vi.fn();
    const second = vi.fn();
    km.register('global', shortcut({ key: 'x', action: first }));
    km.register('global', shortcut({ key: 'x', action: second }));
    expect(km.getShortcuts('global')).toHaveLength(1);
    expect(km.getShortcuts('global')[0].action).toBe(second);
  });
});

describe('KeyboardManager — unregister', () => {
  let km: KeyboardManager;

  beforeEach(() => {
    km = new KeyboardManager();
  });

  it('removes a shortcut that was registered', () => {
    km.register('global', shortcut({ key: 's', ctrl: true }));
    km.unregister('global', { key: 's', ctrl: true });
    expect(km.getShortcuts('global')).toHaveLength(0);
  });

  it('is a no-op for a shortcut that was never registered', () => {
    expect(() => km.unregister('global', { key: 'z' })).not.toThrow();
  });
});
