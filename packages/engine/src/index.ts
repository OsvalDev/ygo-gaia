export const ENGINE_PACKAGE_NAME = '@ygo-gaia/engine';

export const ENGINE_SPIKE_STATUS = {
  target: 'ocgcore-wasm',
  workerIsolated: true,
  lazyLoadedOnly: true,
} as const;

export * from './client.js';
export * from './protocol/binary.js';
export * from './protocol/constants.js';
export * from './protocol/encoder.js';
export * from './protocol/parser.js';
export * from './protocol/query.js';
export * from './protocol/types.js';
export * from './state/reducer.js';
export * from './state/types.js';
export * from './worker/assets.js';
export * from './worker/controller.js';
export {
  DuelWorkerHandler,
  type EngineWorkerRequest,
  type EngineWorkerResponse,
  type WorkerEndpoint,
} from './worker/duel.worker.js';
export * from './worker/runtime.js';
export * from './worker/wasm-runtime.js';
