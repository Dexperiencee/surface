import { act, renderHook } from '@testing-library/react';
import { useHotkey } from './useHotkey';

// Helpers ----------------------------------------------------------------

function fireKey(key: string) {
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
  });
}

function listenerCount() {
  // jsdom exposes getEventListeners only in some versions; we track add/remove
  // calls via spies instead.
  return (window.addEventListener as ReturnType<typeof vi.spyOn>).mock.calls.filter(
    ([type]: [string]) => type === 'keydown',
  ).length;
}

// Tests ------------------------------------------------------------------

describe('useHotkey', () => {
  let addSpy: ReturnType<typeof vi.spyOn>;
  let removeSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    addSpy = vi.spyOn(window, 'addEventListener');
    removeSpy = vi.spyOn(window, 'removeEventListener');
  });

  afterEach(() => {
    addSpy.mockRestore();
    removeSpy.mockRestore();
  });

  it('invokes the handler when the matching key is pressed', () => {
    const handler = vi.fn();
    renderHook(() => useHotkey('Enter', handler));
    fireKey('Enter');
    expect(handler).toHaveBeenCalledOnce();
  });

  it('does not invoke the handler for a different key', () => {
    const handler = vi.fn();
    renderHook(() => useHotkey('Enter', handler));
    fireKey('Escape');
    expect(handler).not.toHaveBeenCalled();
  });

  it('registers exactly one keydown listener on mount', () => {
    addSpy.mockClear();
    renderHook(() => useHotkey('k', vi.fn()));
    const keydownAdds = addSpy.mock.calls.filter(([type]) => type === 'keydown').length;
    expect(keydownAdds).toBe(1);
  });

  it('does not re-register the listener when the handler identity changes each render', () => {
    // Simulate an inline arrow function whose identity changes on every render.
    addSpy.mockClear();
    removeSpy.mockClear();

    const { rerender } = renderHook(() => useHotkey('k', () => {}));

    const addsAfterMount = addSpy.mock.calls.filter(([type]) => type === 'keydown').length;
    const removesAfterMount = removeSpy.mock.calls.filter(([type]) => type === 'keydown').length;

    // Trigger several re-renders with a new inline function each time.
    rerender();
    rerender();
    rerender();

    const addsAfterRerenders = addSpy.mock.calls.filter(([type]) => type === 'keydown').length;
    const removesAfterRerenders = removeSpy.mock.calls.filter(([type]) => type === 'keydown').length;

    // The ref pattern must absorb the new handler without touching the DOM.
    expect(addsAfterRerenders).toBe(addsAfterMount);
    expect(removesAfterRerenders).toBe(removesAfterMount);
  });

  it('re-registers when the key changes', () => {
    addSpy.mockClear();
    removeSpy.mockClear();

    const handler = vi.fn();
    const { rerender } = renderHook(({ k }: { k: string }) => useHotkey(k, handler), {
      initialProps: { k: 'a' },
    });

    rerender({ k: 'b' });

    // One remove (cleanup of 'a') + one add (registration of 'b')
    expect(removeSpy.mock.calls.filter(([type]) => type === 'keydown').length).toBeGreaterThan(0);
    expect(addSpy.mock.calls.filter(([type]) => type === 'keydown').length).toBe(2);
  });

  it('removes the listener when disabled', () => {
    removeSpy.mockClear();
    const handler = vi.fn();
    const { rerender } = renderHook(
      ({ enabled }: { enabled: boolean }) => useHotkey('k', handler, { enabled }),
      { initialProps: { enabled: true } },
    );

    rerender({ enabled: false });
    fireKey('k');
    expect(handler).not.toHaveBeenCalled();
  });

  it('removes the listener on unmount', () => {
    removeSpy.mockClear();
    const { unmount } = renderHook(() => useHotkey('k', vi.fn()));
    unmount();
    expect(removeSpy.mock.calls.filter(([type]) => type === 'keydown').length).toBeGreaterThan(0);
  });

  it('ignores the key while typing in an input by default', () => {
    const handler = vi.fn();
    renderHook(() => useHotkey('k', handler));

    const input = document.createElement('input');
    document.body.appendChild(input);
    input.focus();

    act(() => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', bubbles: true }));
    });

    expect(handler).not.toHaveBeenCalled();
    document.body.removeChild(input);
  });

  it('fires inside an input when allowInInputs is true', () => {
    const handler = vi.fn();
    renderHook(() => useHotkey('Escape', handler, { allowInInputs: true }));

    const input = document.createElement('input');
    document.body.appendChild(input);
    input.focus();

    act(() => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });

    expect(handler).toHaveBeenCalledOnce();
    document.body.removeChild(input);
  });
});
