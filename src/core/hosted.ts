import { createLucentContext } from '../theme/context';

/**
 * Inside a `List` or `FieldGroup` on iOS, which host their content in SwiftUI: a control there renders straight into the
 * list's SwiftUI, as one of its rows, rather than in a `Host` of its own.
 */
export const SwiftUIHostedContext = createLucentContext<boolean>('SwiftUIHosted', false);

/**
 * Android: the row a control sits in, inside a list's section, for controls that aren't `ListItem`s (a text field):
 * the row's side margin, whether it's the section's last (no separator under it), and its separator's colour and thickness.
 */
export interface FormRow {
  margin: number;
  last: boolean;
  separator: string;
  separatorWidth: number;
}

export const FormRowContext = createLucentContext<FormRow | null>('FormRow', null);
