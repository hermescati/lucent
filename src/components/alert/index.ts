import { AlertHost } from './AlertHost';
import { registerHost } from '../../theme/hosts';

export { Alert } from './Alert';
export type { AlertButton, AlertOptions, AlertType } from 'react-native';

// Lucent's alert shows from a host LucentProvider mounts (Android; iOS's is a no-op).
registerHost('alert', AlertHost);
