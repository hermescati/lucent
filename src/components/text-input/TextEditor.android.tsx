import { TextInput } from './TextInput';
import type { TextEditorProps } from './types';

/**
 * Stand-in for the story until the SwiftUI `TextEditor` wrapper is written (step 4): a multiline field reserving five
 * lines. Not iOS's TextEditor yet.
 */
export const TextEditor = ({ ref, ...props }: TextEditorProps) => (
  <TextInput {...props} ref={ref as never} multiline numberOfLines={5} />
);
