import { Ionicons } from '@expo/vector-icons';
import type { Shift } from '@kvnann/gastroflow-contracts';
import { isoWeekday } from '@kvnann/gastroflow-domain';
import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ScrollViewInstance,
} from 'react-native';
import Animated, {
  scrollTo,
  SlideInLeft,
  SlideInRight,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useSharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { Anchor } from '@/components/dropdown-menu';
import { TAB_BAR_CLEARANCE } from '@/components/floating-tab-bar';
import { useLocale } from '@/lib/use-locale';
import { usePullToRefresh } from '@/lib/use-pull-to-refresh';
import { colors, font, minTouchSize, radius, shadow, space } from '@/theme';
import { daySnapOffsets, emptyDayLabel, shiftsByDay } from './calendar-layout';
import { formatDayMonth, formatShiftTimes, formatWeekRange } from './format';
import { WeekPullIndicator } from './week-pull-indicator';
import type { ShiftTone } from './shift-row';

const DAYS = 7;
/** Narrowest readable day column; below this the week scrolls sideways. */
const MIN_COLUMN = 108;
const PADDING = space[2];
/** How far past the first or last day the week must be pulled to change it. */
const PULL = 90;
const SLIDE_MS = 300;

function tick(): void {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
}

export interface CalendarShiftLabel {
  /** Full name, read out by screen readers. */
  name: string;
  /** Shown on the card, e.g. the first name. */
  short: string;
  tone: ShiftTone;
  draft: boolean;
  /** Colour of the card's accent bar: the person's own colour. */
  color: string;
}

interface WeekCalendarProps {
  weekStart: string;
  today: string;
  shifts: readonly Shift[];
  /** Whether this week's plan is published; empty coming days of other weeks say so. */
  weekPublished: boolean;
  labelOf: (shift: Shift) => CalendarShiftLabel;
  onChangeWeek: (direction: -1 | 1) => void;
  onPressShift: (shift: Shift) => void;
  /** `anchor` is the pressed card, for a menu opening at it. */
  onLongPressShift: (shift: Shift, anchor: Anchor) => void;
}

/** A week as seven day columns of shift cards, earliest shift on top; no time axis. */
export function WeekCalendar({
  weekStart,
  today,
  shifts,
  weekPublished,
  labelOf,
  onChangeWeek,
  onPressShift,
  onLongPressShift,
}: WeekCalendarProps) {
  const { t } = useTranslation(['app', 'scheduling', 'shifts']);
  const locale = useLocale();
  const { width } = useWindowDimensions();
  const refresh = usePullToRefresh();
  const [height, setHeight] = useState(0);
  const column = Math.max(MIN_COLUMN, (width - PADDING * 2) / DAYS);
  const snaps = daySnapOffsets(column, PADDING, width);
  const days = useMemo(() => shiftsByDay(weekStart, shifts), [weekStart, shifts]);

  // Which way the last week change went, so the new week slides in from that side.
  const [shown, setShown] = useState({ week: weekStart, direction: 0 });
  if (shown.week !== weekStart) {
    setShown({ week: weekStart, direction: weekStart > shown.week ? 1 : -1 });
  }
  const slide =
    shown.direction === 0
      ? {}
      : { entering: (shown.direction > 0 ? SlideInRight : SlideInLeft).duration(SLIDE_MS) };

  const body = useAnimatedRef<ScrollViewInstance>();
  const strip = useAnimatedRef<ScrollViewInstance>();
  const todayIndex = days.findIndex((day) => day.date === today);
  const end = snaps?.at(-1) ?? 0;
  const endX = useSharedValue(end);
  const pull = useSharedValue(0);
  useEffect(() => {
    endX.set(end);
  }, [end, endX]);
  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      const x = event.contentOffset.x;
      // The date strip sits outside the vertical scroll, so it follows the columns here.
      scrollTo(strip, x, 0, false);
      const over = x < 0 ? x : Math.max(x - endX.value, 0);
      pull.value = Math.min(Math.max(over / PULL, -1), 1);
    },
    onEndDrag: () => {
      if (Math.abs(pull.value) >= 1) scheduleOnRN(onChangeWeek, pull.value > 0 ? 1 : -1);
    },
  });
  useAnimatedReaction(
    () => Math.abs(pull.value) >= 1,
    (full, before) => {
      if (full && before === false) scheduleOnRN(tick);
    },
  );
  useEffect(() => {
    // Today if it is in the week; otherwise the side the week was entered from.
    const x = todayIndex >= 0 ? Math.min(todayIndex * column, end) : shown.direction < 0 ? end : 0;
    body.current?.scrollTo({ x, animated: false });
    strip.current?.scrollTo({ x, animated: false });
    pull.set(0);
  }, [weekStart, todayIndex, column, end, body, strip, shown.direction, pull]);

  return (
    <View style={styles.root}>
      <View style={styles.bar}>
        <WeekArrow
          icon="chevron-back"
          label={t('shifts:grid.previousWeek')}
          onPress={() => {
            onChangeWeek(-1);
          }}
          testID="plan-previous"
        />
        <Animated.Text
          key={weekStart}
          {...slide}
          style={styles.range}
          numberOfLines={1}
          accessibilityRole="header"
          testID="plan-week"
        >
          {formatWeekRange(weekStart, locale)}
        </Animated.Text>
        <WeekArrow
          icon="chevron-forward"
          label={t('shifts:grid.nextWeek')}
          onPress={() => {
            onChangeWeek(1);
          }}
          testID="plan-next"
        />
      </View>
      <Animated.ScrollView
        ref={strip}
        horizontal
        scrollEnabled={false}
        showsHorizontalScrollIndicator={false}
        style={styles.stripScroll}
        contentContainerStyle={styles.padded}
      >
        <Animated.View key={weekStart} {...slide} style={styles.row}>
          {days.map(({ date }) => {
            const isToday = date === today;
            return (
              <View
                key={date}
                style={[styles.dayHead, { width: column }]}
                testID={`plan-day-${date}`}
              >
                <Text style={[styles.dayName, isToday && styles.today]}>
                  {t(`scheduling:weekdaysShort.${String(isoWeekday(date))}`).slice(0, 2)}
                </Text>
                <Text style={[styles.dayDate, isToday && styles.today]}>
                  {formatDayMonth(date, locale)}
                </Text>
              </View>
            );
          })}
        </Animated.View>
      </Animated.ScrollView>
      <View style={styles.flex}>
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.flexGrow}
          onLayout={(event) => {
            setHeight(event.nativeEvent.layout.height);
          }}
          {...refresh}
        >
          <Animated.ScrollView
            ref={body}
            horizontal
            showsHorizontalScrollIndicator={false}
            onScroll={onScroll}
            scrollEventThrottle={16}
            snapToOffsets={snaps}
            decelerationRate="fast"
            alwaysBounceHorizontal
            contentContainerStyle={styles.padded}
          >
            <Animated.View
              key={weekStart}
              {...slide}
              style={[styles.canvas, { minHeight: height }]}
            >
              {days.map(({ date, shifts: dayShifts }, index) => (
                <View
                  key={date}
                  style={[
                    styles.column,
                    { width: column },
                    index > 0 && styles.divider,
                    date === today && styles.todayColumn,
                  ]}
                >
                  {dayShifts.length === 0 ? (
                    <View style={styles.off}>
                      <Text style={styles.offText} testID={`plan-empty-${date}`}>
                        {t(`app:shifts.${emptyDayLabel(date, today, weekPublished)}`)}
                      </Text>
                    </View>
                  ) : (
                    dayShifts.map((shift) => (
                      <ShiftCard
                        key={shift.id}
                        shift={shift}
                        label={labelOf(shift)}
                        onPress={onPressShift}
                        onLongPress={onLongPressShift}
                      />
                    ))
                  )}
                </View>
              ))}
            </Animated.View>
          </Animated.ScrollView>
        </ScrollView>
        <WeekPullIndicator pull={pull} side={-1} distance={PULL} />
        <WeekPullIndicator pull={pull} side={1} distance={PULL} />
      </View>
    </View>
  );
}

function WeekArrow({
  icon,
  label,
  onPress,
  testID,
}: {
  icon: 'chevron-back' | 'chevron-forward';
  label: string;
  onPress: () => void;
  testID: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.arrow, pressed && styles.pressed]}
      testID={testID}
    >
      <Ionicons name={icon} size={28} color={colors.text} />
    </Pressable>
  );
}

function ShiftCard({
  shift,
  label,
  onPress,
  onLongPress,
}: {
  shift: Shift;
  label: CalendarShiftLabel;
  onPress: (shift: Shift) => void;
  onLongPress: (shift: Shift, anchor: Anchor) => void;
}) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const own = label.tone === 'own';
  return (
    <Pressable
      ref={ref}
      onPress={() => {
        onPress(shift);
      }}
      onLongPress={() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        ref.current?.measureInWindow((x, y, cardWidth, cardHeight) => {
          onLongPress(shift, { x, y, width: cardWidth, height: cardHeight });
        });
      }}
      delayLongPress={350}
      accessibilityRole="button"
      accessibilityLabel={`${label.name}, ${formatShiftTimes(shift)}`}
      testID={`plan-shift-${shift.id}`}
      style={({ pressed }) => [
        styles.card,
        own && styles.cardOwn,
        label.tone === 'open' && styles.cardOpen,
        label.draft && styles.cardDraft,
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.accent, { backgroundColor: label.color }]} />
      <Text style={[styles.cardName, own && styles.ownText]} numberOfLines={1}>
        {label.short}
      </Text>
      <Text style={[styles.cardTime, own && styles.ownText]} numberOfLines={1}>
        {formatShiftTimes(shift)}
      </Text>
      {shift.description === null ? null : (
        <Text style={[styles.cardNote, own && styles.ownMuted]} numberOfLines={1}>
          {shift.description}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  flexGrow: { flexGrow: 1 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space[2],
    paddingBottom: space[2],
  },
  arrow: {
    width: minTouchSize,
    height: minTouchSize,
    alignItems: 'center',
    justifyContent: 'center',
  },
  range: {
    flex: 1,
    textAlign: 'center',
    color: colors.text,
    fontSize: font.size.md,
    fontWeight: '600',
  },
  stripScroll: { flexGrow: 0 },
  row: { flexDirection: 'row' },
  padded: { paddingHorizontal: PADDING },
  dayHead: { alignItems: 'center', gap: 2, paddingBottom: space[2] },
  dayName: { color: colors.textMuted, fontSize: font.size.xs },
  dayDate: { color: colors.text, fontSize: font.size.sm, fontWeight: '600' },
  today: { color: colors.primary, fontWeight: '700' },
  canvas: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  column: {
    gap: space[2],
    paddingHorizontal: space[1],
    paddingTop: space[2],
    paddingBottom: TAB_BAR_CLEARANCE,
  },
  // The own-shift blue at low strength, so today's column reads without competing with the cards.
  todayColumn: { backgroundColor: 'rgba(46, 74, 158, 0.08)' },
  divider: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.border },
  off: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space[1] },
  offText: { color: colors.textMuted, fontSize: font.size.sm, textAlign: 'center' },
  card: {
    paddingVertical: space[2],
    paddingLeft: space[3],
    paddingRight: space[2],
    borderRadius: radius.md,
    backgroundColor: colors.bg,
    boxShadow: shadow.sm,
    gap: 2,
  },
  cardOwn: { backgroundColor: colors.ownShift },
  cardOpen: {
    backgroundColor: colors.openShift,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
  },
  cardDraft: { borderWidth: 1, borderStyle: 'dashed', borderColor: colors.borderStrong },
  pressed: { opacity: 0.7 },
  accent: {
    position: 'absolute',
    left: 4,
    top: space[2],
    bottom: space[2],
    width: 3,
    borderRadius: 2,
  },
  cardName: { color: colors.text, fontSize: font.size.sm, fontWeight: '600' },
  cardTime: { color: colors.text, fontSize: font.size.xs },
  cardNote: { color: colors.textMuted, fontSize: font.size.xs },
  ownText: { color: colors.ownShiftText },
  // Muted text on the navy card: the light text colour at reduced strength.
  ownMuted: { color: colors.ownShiftText, opacity: 0.8 },
});
