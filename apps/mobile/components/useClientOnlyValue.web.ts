import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

/** Returns `server` while rendering on the server and during hydration, `client` afterwards. */
export function useClientOnlyValue<S, C>(server: S, client: C): S | C {
  return useSyncExternalStore<S | C>(
    subscribe,
    () => client,
    () => server,
  );
}
