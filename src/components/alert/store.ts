import type { AlertButton, AlertOptions, AlertType } from 'react-native';

/** An alert asked for, as `Alert.alert` or `Alert.prompt` describes it. */
export interface AlertRequest {
  id: number;
  title?: string | null;
  message?: string | null;
  buttons: AlertButton[];
  options?: AlertOptions;
  // A prompt's fields, and what they start with.
  prompt?: { type: AlertType; defaultValue?: string; keyboardType?: string };
}

type Listener = (queue: AlertRequest[]) => void;

let queue: AlertRequest[] = [];
let nextId = 1;
const listeners = new Set<Listener>();
// How many hosts are mounted (LucentProvider mounts one); with none, alerts go to Android's own dialog.
let hosts = 0;

const emit = () => listeners.forEach((listener) => listener(queue));

export const alertStore = {
  hasHost: () => hosts > 0,
  /** Shown after any already up, one at a time, as UIKit queues them. */
  push: (request: Omit<AlertRequest, 'id'>) => {
    queue = [...queue, { ...request, id: nextId++ }];
    emit();
  },
  remove: (id: number) => {
    queue = queue.filter((request) => request.id !== id);
    emit();
  },
  subscribe: (listener: Listener) => {
    hosts += 1;
    listeners.add(listener);
    listener(queue);
    return () => {
      hosts -= 1;
      listeners.delete(listener);
    };
  },
};
