import type { ReactNode } from 'react';

/** iOS: UIKit's glass sees whatever is behind it, so the app needs no backdrop. */
export const RootBackdrop = ({ children }: { children: ReactNode }) => children;
