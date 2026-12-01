export const ENGINE_PACKAGE_NAME = '@ygo-gaia/engine';

export const ENGINE_SPIKE_STATUS = {
  target: 'ocgcore-wasm',
  workerIsolated: true,
  lazyLoadedOnly: true,
} as const;

export type EngineWorkerRequest =
  | {
      type: 'init';
      seed: number;
      main: number[];
      extra: number[];
    }
  | {
      type: 'step';
    }
  | {
      type: 'respond';
      value: number | Uint8Array;
    }
  | {
      type: 'dispose';
    };

export type EngineWorkerResponse =
  | {
      type: 'ready';
    }
  | {
      type: 'messages';
      payload: Uint8Array;
    }
  | {
      type: 'error';
      message: string;
    };
