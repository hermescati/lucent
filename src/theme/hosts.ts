import { createElement, type ComponentType, type ReactNode } from 'react';

/**
 * Views a component needs mounted once, at the root of the app (an alert's window on Android), which `LucentProvider`
 * renders after the app. A component registers its own as its module loads: the theme knows none of them.
 */
const hosts: { key: string; Host: ComponentType }[] = [];

export const registerHost = (key: string, Host: ComponentType) => {
  if (!hosts.some((host) => host.key === key)) hosts.push({ key, Host });
};

export const registeredHosts = () => hosts;

/**
 * What wraps the whole app inside `LucentProvider` (on Android, the backdrop glass sees), registered by its component's
 * module as hosts are.
 */
let root: ComponentType<{ children: ReactNode }> | null = null;

export const registerRoot = (Root: ComponentType<{ children: ReactNode }>) => {
  root = Root;
};

/** The registered root around `children`, or `children` alone when none is. */
export const RegisteredRoot = ({ children }: { children: ReactNode }) =>
  root ? createElement(root, null, children) : children;
