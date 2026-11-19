import { Alert as NativeAlert, type AlertButton, type AlertOptions, type AlertType } from 'react-native';

import { alertStore } from './store';

/**
 * React Native's `Alert`, drawn as iOS 27's alert: the same calls show Lucent's alert, in a window above the app, from
 * the host `LucentProvider` mounts. Any number of buttons, as on iOS, and `Alert.prompt`, which React Native has only
 * on iOS. Without a `LucentProvider`, the calls go to Android's own dialog.
 */
export const Alert = {
  alert(
    title: string | null | undefined,
    message?: string | null,
    buttons?: AlertButton[],
    options?: AlertOptions,
  ): void {
    if (!alertStore.hasHost()) {
      NativeAlert.alert(title, message, buttons, options);
      return;
    }
    alertStore.push({ title, message, buttons: buttons?.length ? buttons : [{ text: 'OK' }], options });
  },

  prompt(
    title: string | null | undefined,
    message?: string | null,
    callbackOrButtons?: ((text: string) => void) | AlertButton[] | null,
    type: AlertType | null = 'plain-text',
    defaultValue?: string,
    keyboardType?: string,
    options?: AlertOptions,
  ): void {
    if (!alertStore.hasHost()) return;
    // A callback alone gets UIKit's Cancel and OK, OK handing it the text.
    const buttons: AlertButton[] =
      typeof callbackOrButtons === 'function'
        ? [
            { text: 'Cancel', style: 'cancel' },
            { text: 'OK', onPress: callbackOrButtons },
          ]
        : callbackOrButtons?.length
          ? callbackOrButtons
          : [{ text: 'Cancel', style: 'cancel' }, { text: 'OK' }];
    alertStore.push({
      title,
      message,
      buttons,
      options,
      prompt: { type: type ?? 'plain-text', defaultValue, keyboardType },
    });
  },
};
