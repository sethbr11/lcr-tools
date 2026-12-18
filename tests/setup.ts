import '@testing-library/jest-dom';
import { vi } from 'vitest';

// Process Attendance waits generously for live LCR and paces its clicks; shrink those timings so
// tests (including "not found" and retry paths) run fast.
vi.mock('@/actions/processAttendance/constants', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/actions/processAttendance/constants')>();
  return {
    ...mod,
    Constants: {
      ...mod.Constants,
      ATTENDANCE_ROLL_LOAD_TIMEOUT_MS: 300,
      TAB_SWITCH_TIMEOUT_MS: 300,
      DROPDOWN_SETTLE_TIMEOUT_MS: 300,
      SUNDAY_BUTTON_TIMEOUT_MS: 300,
      SUNDAY_RECLICK_MS: 50,
      MARK_CLICK_GAP_MS: 0,
      MARK_VERIFY_SETTLE_MS: 300,
      MARK_ABORT_SETTLE_MS: 300,
    },
  };
});

// Text columns wait out LCR's staged table loading; shrink those timings for tests.
vi.mock('@/types/constants', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/types/constants')>();
  return { ...mod, Constants: { ...mod.Constants, TEXTING_LAYOUT_GRACE_MS: 400 } };
});
vi.mock('@/actions/tithingDeclarationText/constants', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/actions/tithingDeclarationText/constants')>();
  return { ...mod, Constants: { ...mod.Constants, TITHING_STATE_POLL_MS: 100 } };
});

// Provide Chrome / WebExtension mock environment for Node jsdom testing
interface MockChrome {
  runtime: {
    id: string;
    getURL: (path: string) => string;
    onMessage: { addListener: () => void };
    sendMessage: () => Promise<void>;
    getManifest?: () => { version: string };
  };
  tabs: {
    query: () => Promise<Array<{ id: number; url: string }>>;
    create: (opts: Record<string, unknown>) => Promise<{ id: number } & Record<string, unknown>>;
  };
  storage: {
    local: {
      get: () => Promise<Record<string, unknown>>;
      set: () => Promise<void>;
      remove: () => Promise<void>;
    };
    session?: {
      get: (keys?: unknown) => Promise<Record<string, unknown>>;
      set: (items: Record<string, unknown>) => Promise<void>;
      remove: (keys: unknown) => Promise<void>;
    };
  };
  scripting: {
    executeScript: () => Promise<unknown[]>;
  };
}

const mockChrome: MockChrome = {
  runtime: {
    id: 'test-extension-id',
    getURL: (path: string) => `chrome-extension://test-extension-id/${path}`,
    onMessage: { addListener: () => {} },
    sendMessage: () => Promise.resolve(),
    getManifest: () => ({ version: '2.0.3' }),
  },
  tabs: {
    query: () =>
      Promise.resolve([
        { id: 101, url: 'https://lcr.churchofjesuschrist.org/mlt/records/member-list' },
      ]),
    create: (opts: Record<string, unknown>) => Promise.resolve({ id: 102, ...opts }),
  },
  storage: {
    local: {
      get: () => Promise.resolve({}),
      set: () => Promise.resolve(),
      remove: () => Promise.resolve(),
    },
    session: {
      get: () => Promise.resolve({}),
      set: () => Promise.resolve(),
      remove: () => Promise.resolve(),
    },
  },
  scripting: {
    executeScript: () => Promise.resolve([]),
  },
};

const g = globalThis as unknown as { chrome?: MockChrome; browser?: MockChrome };
if (typeof g.chrome === 'undefined') {
  g.chrome = mockChrome;
}
if (typeof g.browser === 'undefined') {
  g.browser = g.chrome;
}

// jsdom layout simulation for visibility checks
Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
  configurable: true,
  get(this: HTMLElement) {
    return this.style.display === 'none' ? 0 : 100;
  },
});
Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
  configurable: true,
  get(this: HTMLElement) {
    return this.style.display === 'none' ? 0 : 30;
  },
});
Object.defineProperty(HTMLElement.prototype, 'offsetParent', {
  configurable: true,
  get(this: HTMLElement) {
    return this.style.display === 'none' ? null : this.parentElement || document.body;
  },
});

// Mock URL object methods for jsdom
if (typeof URL.createObjectURL === 'undefined') {
  URL.createObjectURL = () => 'blob:mock-blob-url';
}
if (typeof URL.revokeObjectURL === 'undefined') {
  URL.revokeObjectURL = () => {};
}
