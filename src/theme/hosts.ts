import type { ComponentType } from 'react';

/**
 * Views a component needs mounted once, at the root of the app (an alert's window on Android), which `LucentProvider`
 * renders after the app. A component registers its own as its module loads: the theme knows none of them.
 */
const hosts: { key: string; Host: ComponentType }[] = [];

export const registerHost = (key: string, Host: ComponentType) => {
  if (!hosts.some((host) => host.key === key)) hosts.push({ key, Host });
};

export const registeredHosts = () => hosts;
