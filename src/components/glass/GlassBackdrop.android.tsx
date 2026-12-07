import { useId } from 'react';
import type { ViewProps } from 'react-native';

import { InsideGlassBackdrop } from '../../core/glass/BackdropContext';
import { NativeGlassBackdrop } from '../../core/glass/NativeGlass';

// Glass inside it finds it as its nearest backdrop. In its own group, it doesn't stand in for the app's backdrop for
// glass drawn elsewhere (a tab bar beside the screens would otherwise see this backdrop's content in its place).
export const GlassBackdrop = (props: ViewProps) => {
  const group = `glass-backdrop-${useId()}`;
  return (
    <InsideGlassBackdrop.Provider value>
      <NativeGlassBackdrop group={group} {...props} />
    </InsideGlassBackdrop.Provider>
  );
};
