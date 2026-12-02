import { requireNativeView } from 'expo';
import { useEffect, useRef, useState, type Ref } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput as NativeTextInput,
  View,
  processColor,
  useWindowDimensions,
  type AlertButton,
  type GestureResponderEvent,
  type KeyboardTypeOptions,
  type TextInputInstance,
  type ViewProps,
} from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { alertStore, type AlertRequest } from './store';
import { alert, alertColors, alertSolidColors, alertVibrancy } from './tokens';
import { InsideGlassBackdrop } from '../../core/glass/BackdropContext';
import { NativeGlassBackdrop, NativeGlassView } from '../../core/glass/NativeGlass';
import { useGlassMaterial } from '../../core/glass/material';
import { bodyType, lineHeightFor, textCategory } from '../../core/textSize';
import { LucentSchemeOverride, useFontResolver, useLucentTheme } from '../../theme/LucentProvider';
import type { LucentFontStyle } from '../../theme/typography';

// The alert's own glass group: in the default one, the app's glass (the tab bar) would take the alert's backdrop as
// its own and see the alert's dimmed copy of the app.
const glassGroup = 'lucent-alert';

// The copy's average colour in cells, row by row, with where the window sits (dp).
type Backdrop = { cols: number; rows: number; width: number; height: number; x: number; y: number; grid: number[] };
const WindowCopy = requireNativeView<ViewProps & { onReady?: (event: { nativeEvent: Backdrop }) => void }>(
  'Lucent',
  'LucentWindowCopyView',
);
// The keyboard in the alert's own window, as it starts to move: the height it's going to and how long it takes.
type KeyboardEvent = { nativeEvent: { height: number; duration: number } };
const WindowKeyboard = requireNativeView<ViewProps & { onKeyboard?: (event: KeyboardEvent) => void }>(
  'Lucent',
  'LucentWindowKeyboardView',
);

/**
 * Where Lucent's alerts show on Android, one at a time: in a window above the app (a `Modal`), over a still copy of the
 * app's window that its glass sees through, as UIKit's alert covers everything under it. `LucentProvider` mounts it.
 */
export const AlertHost = () => {
  const [queue, setQueue] = useState<AlertRequest[]>([]);
  useEffect(() => alertStore.subscribe(setQueue), []);
  const request = queue[0];
  if (!request) return null;
  const style = request.options?.userInterfaceStyle;
  return (
    <LucentSchemeOverride colorScheme={style === 'light' || style === 'dark' ? style : undefined}>
      <AlertWindow key={request.id} request={request} />
    </LucentSchemeOverride>
  );
};

// UIKit's order: stacked, a cancel button goes last; two side by side keep the call's order.
const ordered = (buttons: AlertButton[], stacked: boolean) =>
  stacked
    ? [
        ...buttons.filter((button) => button.style !== 'cancel'),
        ...buttons.filter((button) => button.style === 'cancel'),
      ]
    : buttons;

// The preferred button's accent moved this much a channel, lighter or darker (alert.preferred).
const lifted = (color: string, by: number) => {
  const argb = processColor(color);
  if (typeof argb !== 'number') return color;
  const channel = (shift: number) => Math.round(Math.max(0, Math.min(255, ((argb >>> shift) & 0xff) + by)));
  return `rgba(${channel(16)}, ${channel(8)}, ${channel(0)}, ${((argb >>> 24) & 0xff) / 255})`;
};

// The card's tint at a glass level: Clear (0), Default (0.5) and Tinted (1) measured, the levels between blended.
const tintLevels = (levels: number[][], level: number) => {
  const at = Math.min(1, Math.max(0, level)) * 2;
  const low = levels[Math.min(1, Math.floor(at))];
  const high = levels[Math.min(2, Math.floor(at) + 1)];
  const t = at - Math.min(1, Math.floor(at));
  return low.map((value, i) => value + (high[i] - value) * t);
};
const tintAt = (levels: number[][], level: number) => {
  const mix = tintLevels(levels, level);
  return `rgba(${mix[0]}, ${mix[1]}, ${mix[2]}, ${mix[3]})`;
};

// The backdrop's mean colour under a frame (dp, in the alert's window), cells weighted by how much of each it covers.
const meanUnder = (backdrop: Backdrop, frame: { x: number; y: number; width: number; height: number }) => {
  const cellW = backdrop.width / backdrop.cols;
  const cellH = backdrop.height / backdrop.rows;
  const sum = [0, 0, 0];
  let total = 0;
  for (let row = 0; row < backdrop.rows; row++) {
    for (let col = 0; col < backdrop.cols; col++) {
      const left = backdrop.x + col * cellW;
      const top = backdrop.y + row * cellH;
      const w = Math.min(left + cellW, frame.x + frame.width) - Math.max(left, frame.x);
      const h = Math.min(top + cellH, frame.y + frame.height) - Math.max(top, frame.y);
      if (w <= 0 || h <= 0) continue;
      const at = (row * backdrop.cols + col) * 3;
      for (let c = 0; c < 3; c++) sum[c] += backdrop.grid[at + c] * w * h;
      total += w * h;
    }
  }
  return total > 0 ? sum.map((value) => value / total) : null;
};

// The card's colour as the glass draws it over a backdrop of that mean: the dimming over it, the saturation, then the
// level's tint.
const cardOver = (mean: number[], dim: number, saturation: number, tint: number[]) => {
  const dimmed = mean.map((value) => value * (1 - dim));
  const luma = 0.2126 * dimmed[0] + 0.7152 * dimmed[1] + 0.0722 * dimmed[2];
  const saturated = dimmed.map((value) => luma + (value - luma) * saturation);
  return saturated.map((value, i) => tint[i] * tint[3] + value * (1 - tint[3]));
};

// iOS's vibrant colours: the card's own, a fixed amount darker (plus-darker, light) or lighter (plus-lighter, dark).
const offsetFrom = (card: number[], by: number) => {
  const [r, g, b] = card.map((value) => Math.round(Math.min(255, Math.max(0, value + by))));
  return `rgb(${r}, ${g}, ${b})`;
};

// The alert's type and spacing at the iOS text size nearest Android's font scale (never below Large): sizes from
// UIKit's tables, spacing from iOS 27.2's alert, laid out by line boxes (a line's baseline sits a third of the size
// below its middle, within 0.3pt of iOS at Large).
const typeAt = (fontScale: number, screenWidth: number) => {
  const category = Math.max(3, textCategory(fontScale));
  const at = Math.min(6, category - 3);
  const { sizes } = alert;
  const [titleSize, titleLine] = bodyType[Math.min(category, 9)];
  const messageSize = sizes.message[at];
  const messageLine = lineHeightFor(messageSize);
  const above = (size: number, line: number) => line / 2 + 0.33 * size;
  const below = (size: number, line: number) => line - above(size, line);
  const accessible = at >= 4;
  return {
    titleSize,
    titleLine,
    messageSize,
    messageLine,
    textTop: sizes.titleBaseline[at] - above(titleSize, titleLine),
    messageGap: sizes.titleToMessage[at] - below(titleSize, titleLine) - above(messageSize, messageLine),
    afterMessage: sizes.toButtons[at] - below(messageSize, messageLine),
    afterTitle: sizes.toButtons[at] - below(titleSize, titleLine),
    buttonHeight: sizes.buttonHeight[at],
    width: accessible
      ? Math.min(sizes.accessibleWidth, screenWidth - 2 * sizes.accessibleMargin)
      : Math.min(alert.width, screenWidth - 2 * alert.sideMargin),
  };
};
type AlertType = ReturnType<typeof typeAt> & { labelFont: LucentFontStyle };

const AlertWindow = ({ request }: { request: AlertRequest }) => {
  const theme = useLucentTheme();
  const colors = alertColors[theme.scheme];
  // Drawn solid (below Android 13, with high-contrast text, or setGlassFallback('solid')): One UI's raised fills and
  // ink on the solid card, presses shading rather than growing.
  const solid = theme.solid;
  const solidColors = alertSolidColors[theme.scheme];
  // What's behind, from the window's copy, and where the card sits: iOS's vibrant colours come from the card over it.
  const [backdrop, setBackdrop] = useState<Backdrop | null>(null);
  const [cardFrame, setCardFrame] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  // On glass, the message, the fills and the pressed fills are iOS's vibrant ones: the card's colour (from the backdrop
  // under it) a fixed amount darker in light, lighter in dark. Until both are known, the translucent fits.
  const mean = backdrop && cardFrame ? meanUnder(backdrop, cardFrame) : null;
  const card = mean
    ? cardOver(
        mean,
        alert.dim[theme.scheme],
        alert.saturation[theme.scheme],
        tintLevels(colors.tint, theme.glassOpacity),
      )
    : null;
  const vibrancy = alertVibrancy[theme.scheme];
  const vibrant = !solid && card ? card : null;
  const fillColor = solid ? solidColors.fill : vibrant ? offsetFrom(vibrant, vibrancy.fill) : colors.fill;
  // Pressed, the fill sits on the card lightened as it's held.
  const pressedColor = vibrant
    ? offsetFrom(
        vibrant.map((value) => value + (255 - value) * alert.cardLift),
        vibrancy.pressed,
      )
    : undefined;
  const messageColor = solid ? solidColors.message : vibrant ? offsetFrom(vibrant, vibrancy.message) : colors.message;
  const separatorColor = vibrant ? offsetFrom(vibrant, vibrancy.fill + vibrancy.separator) : colors.separator;
  // The preferred button's accent follows the card, as iOS's does: darker over a darker card in light mode, lighter over a
  // lighter one in dark (alert.preferred). Held, it fades toward the card.
  const preferredFit = alert.preferred[theme.scheme];
  const cardLevel = vibrant ? (vibrant[0] + vibrant[1] + vibrant[2]) / 3 : preferredFit.at;
  const preferred = solid
    ? theme.color.tint
    : lifted(
        theme.color.tint,
        preferredFit.lift +
          preferredFit.per *
            (theme.scheme === 'dark' ? cardLevel - preferredFit.at : -Math.max(0, preferredFit.at - cardLevel)),
      );
  const heldCard = vibrant
    ? `rgb(${vibrant.map((value) => Math.round(value + (255 - value) * alert.cardLift)).join(', ')})`
    : undefined;
  const material = useGlassMaterial('regular');
  const insets = useSafeAreaInsets();
  const { width: screenWidth, height: screenHeight, fontScale } = useWindowDimensions();
  const font = useFontResolver();
  const sized = typeAt(fontScale, screenWidth);
  // In the theme's typeface: Inter by default, tracked as SF is at each size.
  const type = {
    ...sized,
    titleFont: font(sized.titleSize, alert.title.weight),
    messageFont: font(sized.messageSize, alert.message.weight),
    singleFont: font(sized.titleSize, alert.single.weight),
    labelFont: font(sized.titleSize, alert.button.labelWeight),
  };
  const { width } = type;
  const [ready, setReady] = useState(false);
  // Each label's own width, to see whether two fit side by side.
  const [labels, setLabels] = useState<Record<number, number>>({});
  const { buttons, prompt } = request;
  const measured = buttons.every((_, at) => labels[at] !== undefined);
  const half = (width - 2 * alert.padding - alert.button.gap) / 2 - 2 * alert.button.paddingX;
  const stacked = buttons.length > 2 || (buttons.length === 2 && buttons.some((_, at) => (labels[at] ?? 0) > half));
  const shown = ordered(buttons, stacked);

  const login = prompt?.type === 'login-password';
  const firstField = useRef<TextInputInstance>(null);
  const [first, setFirst] = useState(prompt?.defaultValue ?? '');
  const [second, setSecond] = useState('');

  // Motion (iOS 27.2, the alert's motion in tokens): one spring, `appear` in once the copy and the labels are there,
  // `leave` out; the card and the dimming follow both, the card's scale only `appear` (and not with Reduce Motion).
  const { motion } = alert;
  const reduceMotion = useReducedMotion();
  const appear = useSharedValue(0);
  const leave = useSharedValue(0);
  // While a finger is down on the card, a button or not, the whole card grows and lightens, as iOS's does: on iOS's
  // bouncy spring each way (overshooting a tenth and settling), the lightening full within a third of it, brightest in a
  // glow where the finger went down, which fades as the finger travels. It follows the touch: dragged off a button, the
  // card stays so until the finger lifts. The growing, and the card stretching after a dragged finger, are the glass's
  // own press (pressGrow, pressPull) on the same spring; the lightening is drawn here. With Reduce Motion it only
  // lightens; drawn solid, neither.
  const held = useSharedValue(0);
  const glowX = useSharedValue(0);
  const glowY = useSharedValue(0);
  const glowLeft = useSharedValue(1);
  const touchStart = useRef({ x: 0, y: 0 });
  const hold = (on: boolean) => {
    if (solid) return;
    // A spring, as iOS's: from wherever the card is, keeping its speed when the finger lifts mid-bounce.
    held.set(withSpring(on ? 1 : 0, holdSpring));
  };
  const touchDown = (event: GestureResponderEvent) => {
    const { pageX, pageY } = event.nativeEvent;
    touchStart.current = { x: pageX, y: pageY };
    glowX.set(pageX - (cardFrame?.x ?? 0));
    glowY.set(pageY - (cardFrame?.y ?? 0));
    glowLeft.set(1);
    hold(true);
  };
  const touchMove = (event: GestureResponderEvent) => {
    const { pageX, pageY } = event.nativeEvent;
    const travel = Math.hypot(pageX - touchStart.current.x, pageY - touchStart.current.y);
    glowLeft.set(Math.max(0, 1 - travel / motion.glowTravel));
  };
  const started = ready && measured;
  useEffect(() => {
    if (!started) return;
    appear.set(withTiming(1, { duration: motion.duration, easing: alertSpring, ...always }));
    // A prompt's first field takes the keyboard as the alert appears, as iOS's does: once the alert's window is up.
    const timer = setTimeout(() => firstField.current?.focus(), 50);
    return () => clearTimeout(timer);
  }, [started, appear, motion]);

  const closing = useRef(false);
  // The handler runs once the alert has gone, as UIKit calls it after dismissing.
  const finish = (button?: AlertButton) => {
    alertStore.remove(request.id);
    if (button) {
      const value = prompt ? (login ? { login: first, password: second } : first) : undefined;
      (button.onPress as ((value?: unknown) => void) | undefined)?.(value);
    } else {
      request.options?.onDismiss?.();
    }
  };
  const close = (button?: AlertButton) => {
    if (closing.current) return;
    closing.current = true;
    // The alert goes, and its handler runs, once the spring has.
    leave.set(
      withTiming(1, { duration: motion.duration, easing: alertSpring, ...always }, (done) => {
        if (done) scheduleOnRN(finish, button);
      }),
    );
  };
  const liftStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, held.get() * 3) }));
  const glowStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, held.get() * 3) * glowLeft.get(),
    transform: [{ translateX: glowX.get() - motion.glowRadius }, { translateY: glowY.get() - motion.glowRadius }],
  }));
  const dimStyle = useAnimatedStyle(() => ({ opacity: appear.get() * (1 - leave.get()) }));
  const cardStyle = useAnimatedStyle(() => {
    const shown = appear.get();
    return {
      opacity: shown * (1 - leave.get()),
      transform: [
        {
          scale: reduceMotion ? 1 : 1 + (motion.fromScale - 1) * (1 - shown),
        },
      ],
    };
  });
  // Back is the cancel button, as Escape is on iOS; with none, it closes a cancelable alert.
  const back = () => {
    const cancel = buttons.find((button) => button.style === 'cancel');
    if (cancel) close(cancel);
    else if (request.options?.cancelable) close();
  };

  const title = request.title || undefined;
  const message = request.message || undefined;
  const single = (title === undefined) !== (message === undefined);

  // Centred in the safe area, as UIKit's is; with the keyboard up (a prompt), in the room above it.
  const centreShift = (insets.top - insets.bottom) / 2;
  // With the keyboard, the card moves into the room above it, starting as the keyboard does and over its time, on
  // Android's keyboard curve, as UIKit's alert moves with its keyboard. The dialog window isn't told the keyboard's
  // timing (duration -1): it's the system's own then.
  const keyboard = useSharedValue(0);
  const onKeyboard = ({ nativeEvent: { height, duration } }: KeyboardEvent) => {
    const time = duration < 0 ? motion.keyboard : duration;
    keyboard.set(time > 0 ? withTiming(height, { duration: time, easing: keyboardCurve, ...always }) : height);
  };
  const centreStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: centreShift - Math.max(0, keyboard.get() - insets.bottom) / 2 }],
  }));

  return (
    <Modal transparent visible statusBarTranslucent navigationBarTranslucent animationType="none" onRequestClose={back}>
      <InsideGlassBackdrop.Provider value>
        <NativeGlassBackdrop group={glassGroup} style={StyleSheet.absoluteFill}>
          <WindowCopy
            style={StyleSheet.absoluteFill}
            onReady={(event) => {
              setBackdrop(event.nativeEvent);
              setReady(true);
            }}
          />
          {prompt ? <WindowKeyboard style={styles.none} onKeyboard={onKeyboard} /> : null}
          <AnimatedPressable
            style={[StyleSheet.absoluteFill, { backgroundColor: colors.dim }, dimStyle]}
            onPress={request.options?.cancelable ? () => close() : undefined}
            android_disableSound
            accessible={false}
          />
          <Animated.View
            // Untouchable until it shows: a tap mustn't press a button not yet drawn.
            pointerEvents={started ? 'box-none' : 'none'}
            style={[styles.centre, { height: screenHeight }, centreStyle]}>
            {/* iOS's soft shadow under the card (0, 8, blur 48, 25%), outside it only. */}
            <Animated.View
              style={[styles.shadow, { width }, cardStyle]}
              onLayout={(event) => {
                const { x, y, width: w, height: h } = event.nativeEvent.layout;
                setCardFrame({ x, y: y + centreShift, width: w, height: h });
              }}
              onTouchStart={touchDown}
              onTouchMove={touchMove}
              onTouchEnd={() => hold(false)}
              onTouchCancel={() => hold(false)}>
              <NativeGlassView
                {...material}
                // Drawn over what the backdrop records rather than in it, as a sheet's glass is.
                lift
                group={glassGroup}
                blurRadius={alert.blurRadius}
                saturation={alert.saturation[theme.scheme]}
                haze={0}
                toneOn={0}
                tonePre={false}
                levelClear={0}
                levelFrostClear={0}
                levelLean={0}
                tint={tintAt(colors.tint, theme.glassOpacity)}
                cornerRadius={alert.radius}
                // Apple's continuous corner, as UIKit's alert card has.
                continuous={1}
                // Pressed, the glass's own press: grown evenly, not leaning toward the finger, and stretched after it
                // as it's dragged, on iOS's alert spring.
                interactive={!solid && !reduceMotion}
                pressGrow={motion.cardGrow * Math.max(width, cardFrame?.height ?? 0)}
                pressLean={0}
                pressPull={[motion.pull.stretch, motion.pull.shift]}
                pressSpring={[motion.holdRate, motion.holdDamping, motion.holdRate, motion.holdDamping]}
                accessibilityViewIsModal
                style={[styles.card, { width }]}>
                <View pointerEvents="none" style={styles.liftClip}>
                  <Animated.View style={[styles.lift, liftStyle]} />
                  <Animated.View style={[styles.glow, glowStyle]} />
                </View>
                {title !== undefined || message !== undefined ? (
                  <View
                    style={{
                      paddingTop: type.textTop - alert.padding,
                      paddingHorizontal: alert.textInset - alert.padding,
                      marginBottom: single && title !== undefined ? type.afterTitle : type.afterMessage,
                    }}>
                    {single ? (
                      <Text
                        allowFontScaling={false}
                        textBreakStrategy="simple"
                        style={[
                          styles.single,
                          type.singleFont,
                          { fontSize: type.titleSize, lineHeight: type.titleLine, color: colors.title },
                        ]}>
                        {title ?? message}
                      </Text>
                    ) : (
                      <>
                        <Text
                          allowFontScaling={false}
                          textBreakStrategy="simple"
                          style={[
                            styles.title,
                            type.titleFont,
                            { fontSize: type.titleSize, lineHeight: type.titleLine, color: colors.title },
                          ]}>
                          {title}
                        </Text>
                        <Text
                          allowFontScaling={false}
                          textBreakStrategy="simple"
                          style={[
                            styles.message,
                            type.messageFont,
                            {
                              marginTop: type.messageGap,
                              fontSize: type.messageSize,
                              lineHeight: type.messageLine,
                              color: messageColor,
                            },
                          ]}>
                          {message}
                        </Text>
                      </>
                    )}
                  </View>
                ) : null}
                {prompt ? (
                  <View style={[styles.fields, login ? { backgroundColor: fillColor } : null]}>
                    <Field
                      value={first}
                      onChangeText={setFirst}
                      placeholder={login ? 'Login' : undefined}
                      secure={prompt.type === 'secure-text'}
                      keyboardType={prompt.keyboardType as KeyboardTypeOptions | undefined}
                      inputRef={firstField}
                      fill={login ? undefined : fillColor}
                      colors={colors}
                      accent={theme.color.tint}
                    />
                    {login ? (
                      <>
                        <View style={[styles.separator, { backgroundColor: separatorColor }]} />
                        <Field
                          value={second}
                          onChangeText={setSecond}
                          placeholder="Password"
                          secure
                          colors={colors}
                          accent={theme.color.tint}
                        />
                      </>
                    ) : null}
                  </View>
                ) : null}
                <View style={stacked ? styles.stack : styles.row}>
                  {shown.map((button, at) => (
                    <AlertButtonView
                      key={`${at}-${button.text}`}
                      button={button}
                      stacked={stacked}
                      fill={button.isPreferred ? preferred : fillColor}
                      pressedFill={
                        solid
                          ? 1
                          : button.isPreferred
                            ? heldCard
                              ? preferredFit.press
                              : 1
                            : pressedColor
                              ? 0
                              : colors.pressedFill
                      }
                      pressedColor={button.isPreferred ? heldCard : pressedColor}
                      highlight={
                        solid ? solidColors.pressed : button.isPreferred && !heldCard ? colors.pressed : undefined
                      }
                      type={type}
                      color={
                        button.isPreferred
                          ? '#FFFFFF'
                          : button.style === 'destructive'
                            ? colors.destructive
                            : colors.label
                      }
                      onPress={() => close(button)}
                    />
                  ))}
                </View>
              </NativeGlassView>
            </Animated.View>
          </Animated.View>
          {/* Each label at its own width, unseen, to lay two side by side only when both fit. */}
          <View style={styles.measure} pointerEvents="none">
            {buttons.map((button, at) => (
              <Text
                key={at}
                allowFontScaling={false}
                textBreakStrategy="simple"
                style={[styles.label, type.labelFont, { fontSize: type.titleSize, lineHeight: type.titleLine }]}
                onLayout={(event) => {
                  const measuredWidth = event.nativeEvent.layout.width;
                  setLabels((now) => (now[at] === measuredWidth ? now : { ...now, [at]: measuredWidth }));
                }}>
                {button.text}
              </Text>
            ))}
          </View>
        </NativeGlassBackdrop>
      </InsideGlassBackdrop.Provider>
    </Modal>
  );
};

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// iOS 27.2's alert spring: critically damped, ω 23, its first frame already a frame in; run over `motion.duration` (by
// then 99.7% of the way).
const alertSpring = (x: number) => {
  'worklet';
  const t = (x * alert.motion.duration) / 1000 + alert.motion.lead;
  return 1 - (1 + alert.motion.rate * t) * Math.exp(-alert.motion.rate * t);
};

const always = { reduceMotion: ReduceMotion.Never };

// The card's press: iOS 27.2's spring, damping 0.6 at ω 19 (fitted to the press and the release within 0.14pt), as
// physics so it's interrupted from where it is, at the speed it's moving.
const holdSpring = {
  mass: 1,
  stiffness: alert.motion.holdRate * alert.motion.holdRate,
  damping: 2 * alert.motion.holdDamping * alert.motion.holdRate,
  overshootClamping: false,
  ...always,
};

// Android's keyboard: the system's insets curve (InsetsController's SYNC_IME_INTERPOLATOR), as the IME slides.
const keyboardCurve = Easing.bezier(0.2, 0, 0, 1);

/**
 * A button as iOS 27.2's is pressed: its fill fades toward the card (to `pressedFill` of itself) within ≈70ms, and
 * the whole card grows with any touch on it; the button itself keeps its size. Off it again, the fill settles back.
 * Drawn solid, it shades instead, as One UI's surfaces do (`highlight`). The preferred button fades toward the card
 * too, less far (alert.preferred).
 */
const AlertButtonView = ({
  button,
  stacked,
  fill,
  pressedFill,
  pressedColor,
  highlight,
  color,
  onPress,
  type,
}: {
  button: AlertButton;
  stacked: boolean;
  fill: string;
  pressedFill: number;
  pressedColor?: string;
  highlight?: string;
  color: string;
  onPress: () => void;
  type: AlertType;
}) => {
  const press = useSharedValue(0);
  const { pressLift, pressTime } = alert.motion;
  const to = (value: number) =>
    press.set(withTiming(value, { duration: pressTime, easing: Easing.out(Easing.quad), ...always }));
  const fillStyle = useAnimatedStyle(() => ({
    opacity: 1 - (1 - pressedFill) * Math.min(1, press.get() * pressLift),
  }));
  const lightStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, press.get() * pressLift) }));
  return (
    <AnimatedPressable
      accessibilityRole="button"
      // iOS's alert buttons make no sound (Android's click also held this emulator's display for ≈470ms).
      android_disableSound
      onPressIn={() => to(1)}
      onPressOut={() => to(0)}
      onPress={onPress}
      style={[styles.button, { height: type.buttonHeight }, stacked ? null : styles.half]}>
      {/* Round ends, not continuous: iOS 27.2's alert buttons trace as semicircles. */}
      {pressedColor ? (
        <View
          pointerEvents="none"
          style={[styles.layer, { borderRadius: type.buttonHeight / 2, backgroundColor: pressedColor }]}
        />
      ) : null}
      <Animated.View
        pointerEvents="none"
        style={[styles.layer, { borderRadius: type.buttonHeight / 2, backgroundColor: fill }, fillStyle]}
      />
      {highlight ? (
        <Animated.View
          pointerEvents="none"
          style={[styles.layer, { borderRadius: type.buttonHeight / 2, backgroundColor: highlight }, lightStyle]}
        />
      ) : null}
      <Text
        numberOfLines={1}
        allowFontScaling={false}
        textBreakStrategy="simple"
        style={[styles.label, type.labelFont, { fontSize: type.titleSize, lineHeight: type.titleLine, color }]}>
        {button.text}
      </Text>
    </AnimatedPressable>
  );
};

const Field = ({
  value,
  onChangeText,
  placeholder,
  secure,
  keyboardType,
  inputRef,
  fill,
  colors,
  accent,
}: {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  secure?: boolean;
  keyboardType?: KeyboardTypeOptions;
  inputRef?: Ref<TextInputInstance>;
  fill?: string;
  colors: (typeof alertColors)['light'];
  accent: string;
}) => {
  const font = useFontResolver()(alert.field.size, '400');
  return (
    <View style={[styles.field, fill ? { backgroundColor: fill, borderRadius: alert.field.height / 2 } : null]}>
      <NativeTextInput
        ref={inputRef}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.placeholder}
        secureTextEntry={secure}
        keyboardType={keyboardType}
        cursorColor={accent}
        selectionColor={accent}
        allowFontScaling={false}
        textBreakStrategy="simple"
        style={[styles.input, font, { color: colors.label }]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  // Over the card, under what's on it: the lightening while it's held.
  liftClip: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: alert.radius,
    overflow: 'hidden',
  },
  lift: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: `rgba(255, 255, 255, ${alert.cardLift})`,
  },
  // Soft and round, its centre ≈+8 levels over the lift, half that ≈70 out, gone by its radius.
  glow: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: alert.motion.glowRadius * 2,
    height: alert.motion.glowRadius * 2,
    backgroundImage: `radial-gradient(circle closest-side, rgba(255, 255, 255, ${alert.glow}) 0%, rgba(255, 255, 255, ${
      alert.glow * 0.6
    }) 30%, rgba(255, 255, 255, ${alert.glow * 0.2}) 60%, rgba(255, 255, 255, 0) 100%)`,
  },
  none: { position: 'absolute', width: 0, height: 0 },
  centre: { position: 'absolute', left: 0, right: 0, top: 0, alignItems: 'center', justifyContent: 'center' },
  card: { padding: alert.padding },
  shadow: { borderRadius: alert.radius, boxShadow: alert.shadow },
  // 'left' is the leading edge: React Native swaps it right to left, as UIKit's natural alignment does.
  title: { textAlign: 'left' },
  message: { textAlign: 'left' },
  single: { textAlign: 'center' },
  fields: { borderRadius: alert.field.groupRadius, marginBottom: alert.field.toButtons, overflow: 'hidden' },
  field: { height: alert.field.height, justifyContent: 'center', paddingHorizontal: alert.field.paddingX },
  input: { padding: 0, margin: 0, fontSize: alert.field.size, includeFontPadding: false },
  separator: { height: StyleSheet.hairlineWidth, marginHorizontal: alert.field.paddingX },
  row: { flexDirection: 'row', gap: alert.button.gap },
  stack: { gap: alert.button.gap },
  button: {
    paddingHorizontal: alert.button.paddingX,
    alignItems: 'center',
    justifyContent: 'center',
  },
  half: { flex: 1 },
  layer: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  label: {},
  measure: { position: 'absolute', left: 0, top: 0, opacity: 0, alignItems: 'flex-start' },
});
