import { FieldGroup, List, ListItem } from 'expo-lucent';
import { Stack } from 'expo-lucent/navigation';
import { useRouter } from 'expo-router';

import { fieldHref, fieldKinds, type FieldKind } from '@/components/fields';

const about =
  "TextInput (SwiftUI's TextField, SecureField with secureTextEntry, growing with multiline) and TextEditor: Apple's own on iOS, Lucent's recreation on Android. Open one to try its options.";

export default function FieldsScreen() {
  const router = useRouter();
  return (
    <>
      <Stack.Screen options={{ title: 'Text Fields' }} />
      <List>
        <FieldGroup.Section>
          {(Object.keys(fieldKinds) as FieldKind[]).map((kind) => (
            <ListItem
              key={kind}
              supportingText={fieldKinds[kind].summary}
              accessory="disclosure"
              onPress={() => router.push(fieldHref(kind))}>
              {fieldKinds[kind].name}
            </ListItem>
          ))}
          <FieldGroup.SectionFooter>{about}</FieldGroup.SectionFooter>
        </FieldGroup.Section>
      </List>
    </>
  );
}
