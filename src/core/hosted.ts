import { createLucentContext } from '../theme/context';

/**
 * Inside a `List` or `FieldGroup` on iOS, which host their content in SwiftUI: a control there renders straight into the
 * list's SwiftUI, as one of its rows, rather than in a `Host` of its own.
 */
export const SwiftUIHostedContext = createLucentContext<boolean>('SwiftUIHosted', false);
