import {
  FieldGroup,
  GlassBackdrop,
  GlassContainer,
  GlassView,
  List,
  ListItem,
  useLucentTheme,
  type GlassFallback,
} from 'expo-lucent';
import { Stack } from 'expo-lucent/navigation';
import { useLocalSearchParams } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { Image, Platform, StyleSheet, Text, View } from 'react-native';

import {
  defaultGlassParams,
  glassCode,
  glassKeysFor,
  glassPropsOf,
  glassSettings,
  glassShapeOf,
  type GlassParams,
  type GlassSettingKey,
} from '@/components/glass';
import { useSettings } from '@/components/settings';
import { usePalette } from '@/components/ui';

// What the glass sits on: glass is mostly what's behind it.
const behinds = [
  { key: 'photo', label: 'Photo' },
  { key: 'white', label: 'White' },
  { key: 'black', label: 'Black' },
  { key: 'grey', label: 'Grey, 50%' },
  { key: 'stripes', label: 'Stripes, 16pt' },
  { key: 'ramp', label: 'Ramp, black to white' },
  { key: 'colours', label: 'Colours' },
  { key: 'text', label: 'Text' },
  { key: 'page', label: 'The page' },
] as const;
const photo = require('@/assets/backdrop.jpg');
const rampSteps = 220;
const colours = ['#34C759', '#FFCC00', '#FF9500', '#FF3B30', '#AF52DE', '#007AFF'];

const about =
  "Expo's GlassView and GlassContainer: UIKit's Liquid Glass on iOS, Lucent's recreation on Android. Tap a row to change it; the glass above changes with it. With isInteractive on, press and drag the glass.";

const prose =
  'Glass is mostly what’s behind it. This paragraph runs under the glass so its blur, its edge and the way it bends what’s behind it can be read against text. ';

// `w`, `h` and `r` give the shape any size and corner radius, for measuring how the glass changes with size.
type Link = Partial<GlassParams> & {
  behind?: string;
  glass?: string;
  fallback?: GlassFallback;
  w?: string;
  h?: string;
  r?: string;
};

// A link can set any setting and what's behind (for measuring). Each link opens the page afresh.
export default function GlassScreen() {
  const link = useLocalSearchParams<Link>();
  return <GlassPage key={JSON.stringify(link)} link={link} />;
}

const GlassPage = ({ link }: { link: Link }) => {
  const palette = usePalette();
  const { color } = useLucentTheme();
  const headerHeight = useHeaderHeight();
  const [params, setParams] = useState<GlassParams>(() => ({
    ...defaultGlassParams,
    ...Object.fromEntries(Object.entries(link).filter(([key]) => key in glassSettings)),
  }));
  const [behind, setBehind] = useState(() =>
    Math.max(
      0,
      behinds.findIndex((entry) => entry.key === link.behind),
    ),
  );
  // `glass` sets the playground's glass level (0 Clear, 0.5 Default, 1 Tinted) and `fallback` the glass fallback.
  const { set } = useSettings();
  useEffect(() => {
    if (link.glass !== undefined) set({ glassOpacity: Number(link.glass) });
    if (link.fallback !== undefined) set({ glassFallback: link.fallback });
    // Once, as the page opens: each link opens it afresh (see GlassScreen).
  }, []);
  const shown = behinds[behind].key;
  const cycle = (key: GlassSettingKey) =>
    setParams((now) => {
      const values = glassSettings[key].values as readonly { key: string }[];
      const at = values.findIndex((value) => value.key === now[key]);
      const step = key === 'glassEffectStyle' && now.styleStep === 'back' ? values.length - 1 : 1;
      return { ...now, [key]: values[(at + step) % values.length].key };
    });
  const labelOf = (key: GlassSettingKey) =>
    (glassSettings[key].values as readonly { key: string; label: string }[]).find((value) => value.key === params[key])
      ?.label;

  const sized =
    link.w || link.h || link.r
      ? {
          ...(link.w ? { width: Number(link.w) } : null),
          ...(link.h ? { height: Number(link.h) } : null),
          ...(link.r ? { borderRadius: Number(link.r) } : null),
        }
      : null;
  const glass = (key?: string) => (
    <GlassView key={key} {...glassPropsOf(params)} style={[glassShapeOf(params), sized, styles.glass]}>
      {params.content === 'label' ? <Text style={[styles.label, { color: color.text }]}>Liquid Glass</Text> : null}
    </GlassView>
  );
  const shapes =
    params.component === 'container' ? (
      <GlassContainer spacing={Number(params.spacing)} style={[styles.row, { gap: Number(params.gap) }]}>
        {glass('a')}
        {glass('b')}
      </GlassContainer>
    ) : (
      glass()
    );
  const backdrop = (
    <>
      {shown === 'page' ? null : shown === 'photo' ? (
        <Image source={photo} resizeMode="cover" style={StyleSheet.absoluteFill} />
      ) : shown === 'stripes' ? (
        <View style={[StyleSheet.absoluteFill, styles.row, { backgroundColor: '#FFFFFF' }]}>
          {Array.from({ length: 40 }, (_, i) => (
            <View key={i} style={styles.stripe} />
          ))}
        </View>
      ) : shown === 'ramp' ? (
        // 2pt steps from black at the left to white at the right: how bright a point reads gives where it came from.
        <View style={[StyleSheet.absoluteFill, styles.row]}>
          {Array.from({ length: rampSteps }, (_, i) => (
            <View
              key={i}
              style={{
                flex: 1,
                backgroundColor: `rgb(${Math.round((i * 255) / (rampSteps - 1)).toString()}, ${Math.round((i * 255) / (rampSteps - 1)).toString()}, ${Math.round((i * 255) / (rampSteps - 1)).toString()})`,
              }}
            />
          ))}
        </View>
      ) : shown === 'colours' ? (
        <View style={[StyleSheet.absoluteFill, styles.row]}>
          {colours.map((fill) => (
            <View key={fill} style={[styles.band, { backgroundColor: fill }]} />
          ))}
        </View>
      ) : shown === 'text' ? (
        <View style={[StyleSheet.absoluteFill, styles.prose, { backgroundColor: palette.surface }]}>
          <Text style={[styles.proseText, { color: palette.text }]}>{prose.repeat(5)}</Text>
        </View>
      ) : (
        <View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: shown === 'white' ? '#FFFFFF' : shown === 'grey' ? '#808080' : '#000000' },
          ]}
        />
      )}
    </>
  );
  const stage: ReactNode =
    params.backdrop === 'wrapped' ? (
      <GlassBackdrop style={StyleSheet.absoluteFill}>{backdrop}</GlassBackdrop>
    ) : (
      backdrop
    );

  return (
    // The glass stays in view over the settings, as the Switches page's switch does.
    <View style={[styles.page, ios && { paddingTop: headerHeight }]}>
      <Stack.Screen options={{ title: 'Glass', headerLargeTitle: false }} />
      <View
        style={[
          styles.stage,
          { backgroundColor: palette.background },
          !ios && { position: 'absolute', top: headerHeight, left: 0, right: 0, zIndex: 1 },
        ]}>
        {stage}
        {shapes}
      </View>
      <View style={[styles.list, !ios && { marginTop: stageHeight }]}>
        <List>
          <FieldGroup.Section>
            <ListItem detail={behinds[behind].label} onPress={() => setBehind((at) => (at + 1) % behinds.length)}>
              Behind the glass
            </ListItem>
          </FieldGroup.Section>
          <FieldGroup.Section title="Glass">
            {glassKeysFor(params).map((key) => (
              <ListItem key={key} detail={labelOf(key)} onPress={() => cycle(key)}>
                {glassSettings[key].label}
              </ListItem>
            ))}
            <FieldGroup.SectionFooter>{about}</FieldGroup.SectionFooter>
          </FieldGroup.Section>
          <FieldGroup.Section title="Code">
            <FieldGroup.SectionFooter>{glassCode(params)}</FieldGroup.SectionFooter>
          </FieldGroup.Section>
        </List>
      </View>
    </View>
  );
};

const ios = Platform.OS === 'ios';
const stageHeight = 260;

const styles = StyleSheet.create({
  page: { flex: 1 },
  // The glass, centred, with room for the panel and for a container's two shapes.
  stage: {
    height: stageHeight,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    overflow: 'hidden',
  },
  row: { flexDirection: 'row' },
  glass: { alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 17, fontWeight: '600' },
  stripe: { width: 8, marginRight: 8, backgroundColor: '#000000' },
  band: { flex: 1 },
  prose: { padding: 16 },
  proseText: { fontSize: 15, lineHeight: 20 },
  list: { flex: 1 },
});
