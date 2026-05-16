// The full window.api type is defined in src/renderer/src/types.ts
// This file just ensures TypeScript doesn't complain about the global window.api

declare global {
  interface Window {
    api: import('../renderer/src/types').Window['api']
  }
}

export {}
