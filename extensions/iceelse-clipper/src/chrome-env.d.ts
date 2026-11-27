// Minimal ambient Chrome Extension MV3 type declarations so `tsc --noEmit` works
// cleanly in isolated worktrees without requiring `@types/chrome` inside extensions/.
declare namespace chrome {
  namespace runtime {
    interface MessageSender {
      tab?: tabs.Tab;
      frameId?: number;
      id?: string;
      url?: string;
      origin?: string;
    }
    interface LastError {
      message?: string;
    }
    const lastError: LastError | undefined;
    function getURL(path: string): string;
    function openOptionsPage(callback?: () => void): void;
    function sendMessage<T = unknown, R = unknown>(message: T): Promise<R>;
    function sendMessage<T = unknown, R = unknown>(
      message: T,
      callback: (response: R) => void,
    ): void;
    const onInstalled: {
      addListener(callback: (details: { reason: string; previousVersion?: string }) => void): void;
    };
    const onStartup: {
      addListener(callback: () => void): void;
    };
    const onMessage: {
      addListener(
        callback: (
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          message: any,
          sender: MessageSender,
          sendResponse: (response?: unknown) => void,
        ) => boolean | void,
      ): void;
    };
  }

  namespace storage {
    interface StorageArea {
      get(
        keys?: string | string[] | Record<string, unknown> | null,
      ): Promise<Record<string, unknown>>;
      set(items: Record<string, unknown>): Promise<void>;
      remove(keys: string | string[]): Promise<void>;
      clear(): Promise<void>;
    }
    const local: StorageArea;
  }

  namespace tabs {
    interface Tab {
      id?: number;
      url?: string;
      title?: string;
      windowId?: number;
      active?: boolean;
    }
    function query(queryInfo: { active?: boolean; currentWindow?: boolean; url?: string | string[] }): Promise<Tab[]>;
    function query(
      queryInfo: { active?: boolean; currentWindow?: boolean; url?: string | string[] },
      callback: (result: Tab[]) => void,
    ): void;
    function sendMessage<T = unknown, R = unknown>(tabId: number, message: T): Promise<R>;
  }

  namespace action {
    const onClicked: {
      addListener(callback: (tab: tabs.Tab) => void): void;
    };
  }

  namespace alarms {
    interface Alarm {
      name: string;
      scheduledTime: number;
      periodInMinutes?: number;
    }
    function create(
      name: string,
      alarmInfo: { delayInMinutes?: number; periodInMinutes?: number; when?: number },
    ): Promise<void> | void;
    const onAlarm: {
      addListener(callback: (alarm: Alarm) => void): void;
    };
  }

  namespace commands {
    const onCommand: {
      addListener(callback: (command: string, tab?: tabs.Tab) => void): void;
    };
  }

  namespace contextMenus {
    interface OnClickData {
      menuItemId: string | number;
      selectionText?: string;
      pageUrl?: string;
    }
    function removeAll(callback?: () => void): Promise<void> | void;
    function create(
      createProperties: {
        id?: string;
        title?: string;
        contexts?: string[];
      },
      callback?: () => void,
    ): string | number;
    const onClicked: {
      addListener(callback: (info: OnClickData, tab?: tabs.Tab) => void): void;
    };
  }

  namespace sidePanel {
    function open(options: { tabId?: number; windowId?: number }): Promise<void>;
    function setPanelBehavior(options: { openPanelOnActionClick?: boolean }): Promise<void>;
  }
}

declare module '*?raw' {
  const content: string;
  export default content;
}
