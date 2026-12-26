import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { formatDate } from '../utils/dates';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const WEEKDAY_NAMES = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function parseYMDLocal(ymd?: string | null): Date | null {
  if (!ymd || typeof ymd !== 'string') return null;
  const clean = ymd.trim().split('T')[0];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return null;
  const [y, m, d] = clean.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) {
    return null;
  }
  return dt;
}

export interface DatePickerModalProps {
  visible: boolean;
  value: string;
  minDate?: string;
  maxDate?: string;
  title?: string;
  inline?: boolean;
  onSelect: (dateStr: string) => void;
  onClose: () => void;
}

export function DatePickerModal({
  visible,
  value,
  minDate,
  maxDate,
  title,
  inline = false,
  onSelect,
  onClose,
}: DatePickerModalProps) {
  const today = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const parsedValue = useMemo(() => parseYMDLocal(value), [value]);
  const parsedMin = useMemo(() => parseYMDLocal(minDate), [minDate]);
  const parsedMax = useMemo(() => parseYMDLocal(maxDate), [maxDate]);

  const [calendarYear, setCalendarYear] = useState(
    parsedValue?.getFullYear() ?? today.getFullYear()
  );
  const [calendarMonth, setCalendarMonth] = useState(
    parsedValue?.getMonth() ?? today.getMonth()
  );

  useEffect(() => {
    if (!visible) return;
    const target = parsedValue || parsedMin || today;
    setCalendarYear(target.getFullYear());
    setCalendarMonth(target.getMonth());
  }, [visible, parsedValue, parsedMin, today]);

  const isDayDisabled = useCallback(
    (day: number) => {
      const cellDate = new Date(calendarYear, calendarMonth, day);
      if (parsedMin && cellDate < parsedMin) return true;
      if (parsedMax && cellDate > parsedMax) return true;
      return false;
    },
    [calendarYear, calendarMonth, parsedMin, parsedMax]
  );

  const canNavigatePrevMonth = useMemo(() => {
    if (!parsedMin) return true;
    const minY = parsedMin.getFullYear();
    const minM = parsedMin.getMonth();
    if (calendarYear < minY) return false;
    if (calendarYear === minY && calendarMonth <= minM) return false;
    return true;
  }, [calendarYear, calendarMonth, parsedMin]);

  const canNavigateNextMonth = useMemo(() => {
    if (!parsedMax) return true;
    const maxY = parsedMax.getFullYear();
    const maxM = parsedMax.getMonth();
    if (calendarYear > maxY) return false;
    if (calendarYear === maxY && calendarMonth >= maxM) return false;
    return true;
  }, [calendarYear, calendarMonth, parsedMax]);

  const isTodaySelectable = useMemo(() => {
    if (parsedMin && today < parsedMin) return false;
    if (parsedMax && today > parsedMax) return false;
    return true;
  }, [today, parsedMin, parsedMax]);

  const calendarDaysGrid = useMemo(() => {
    const firstDayOfWeek = new Date(calendarYear, calendarMonth, 1).getDay();
    const totalDaysInMonth = new Date(calendarYear, calendarMonth + 1, 0).getDate();

    const days: Array<{ day: number | null; key: string }> = [];
    for (let i = 0; i < firstDayOfWeek; i++) {
      days.push({ day: null, key: `empty-${i}` });
    }
    for (let d = 1; d <= totalDaysInMonth; d++) {
      days.push({ day: d, key: `day-${d}` });
    }
    return days;
  }, [calendarYear, calendarMonth]);

  const handleSelectDay = (day: number) => {
    if (isDayDisabled(day)) return;
    const d = new Date(calendarYear, calendarMonth, day);
    onSelect(formatDate(d));
    onClose();
  };

  if (!visible) return null;

  const content = (
    <View style={styles.modalOverlay} pointerEvents="auto">
      <View style={styles.calendarCard}>
        {title ? <Text style={styles.modalTitle}>{title}</Text> : null}

        <View style={styles.calendarHeaderRow}>
          <TouchableOpacity
            style={[styles.calNavBtn, !canNavigatePrevMonth && styles.calNavBtnDisabled]}
            disabled={!canNavigatePrevMonth}
            onPress={() => {
              if (!canNavigatePrevMonth) return;
              if (calendarMonth === 0) {
                setCalendarMonth(11);
                setCalendarYear((y) => y - 1);
              } else {
                setCalendarMonth((m) => m - 1);
              }
            }}
          >
            <Text style={[styles.calNavBtnText, !canNavigatePrevMonth && styles.calNavBtnTextDisabled]}>
              ◀
            </Text>
          </TouchableOpacity>

          <Text style={styles.calMonthTitle}>
            {MONTH_NAMES[calendarMonth]} {calendarYear}
          </Text>

          <TouchableOpacity
            style={[styles.calNavBtn, !canNavigateNextMonth && styles.calNavBtnDisabled]}
            disabled={!canNavigateNextMonth}
            onPress={() => {
              if (!canNavigateNextMonth) return;
              if (calendarMonth === 11) {
                setCalendarMonth(0);
                setCalendarYear((y) => y + 1);
              } else {
                setCalendarMonth((m) => m + 1);
              }
            }}
          >
            <Text style={[styles.calNavBtnText, !canNavigateNextMonth && styles.calNavBtnTextDisabled]}>
              ▶
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.calWeekdayRow}>
          {WEEKDAY_NAMES.map((w) => (
            <Text key={w} style={styles.calWeekdayText}>
              {w}
            </Text>
          ))}
        </View>

        <View style={styles.calDaysGrid}>
          {calendarDaysGrid.map(({ day, key }) => {
            if (!day) {
              return <View key={key} style={styles.calDayCellEmpty} />;
            }

            const isSelected =
              parsedValue !== null &&
              parsedValue.getFullYear() === calendarYear &&
              parsedValue.getMonth() === calendarMonth &&
              parsedValue.getDate() === day;
            const disabled = isDayDisabled(day);

            return (
              <TouchableOpacity
                key={key}
                style={[
                  styles.calDayCell,
                  isSelected && styles.calDayCellSelected,
                  disabled && styles.calDayCellDisabled,
                ]}
                disabled={disabled}
                onPress={() => handleSelectDay(day)}
              >
                <Text
                  style={[
                    styles.calDayText,
                    isSelected && styles.calDayTextSelected,
                    disabled && styles.calDayTextDisabled,
                  ]}
                >
                  {day}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.calFooterRow}>
          {isTodaySelectable ? (
            <TouchableOpacity
              style={styles.calTodayBtn}
              onPress={() => {
                onSelect(formatDate(today));
                onClose();
              }}
            >
              <Text style={styles.calTodayBtnText}>Select Today</Text>
            </TouchableOpacity>
          ) : (
            <View />
          )}

          <TouchableOpacity style={styles.calCloseBtn} onPress={onClose}>
            <Text style={styles.calCloseBtnText}>Close</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  if (inline) {
    return content;
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      {content}
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    zIndex: 9999,
  },
  calendarCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
  },
  modalTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#1E293B',
    textAlign: 'center',
    marginBottom: 10,
  },
  calendarHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  calNavBtn: { paddingHorizontal: 12, paddingVertical: 6, backgroundColor: '#F1F5F9', borderRadius: 8 },
  calNavBtnDisabled: { opacity: 0.3 },
  calNavBtnText: { fontSize: 14, color: '#2563EB', fontWeight: '800' },
  calNavBtnTextDisabled: { color: '#94A3B8' },
  calMonthTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  calWeekdayRow: { flexDirection: 'row', justifyContent: 'flex-start', marginBottom: 8 },
  calWeekdayText: { width: '14.28%', textAlign: 'center', fontSize: 12, fontWeight: '700', color: '#64748B' },
  calDaysGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start' },
  calDayCellEmpty: { width: '14.28%', height: 36 },
  calDayCell: {
    width: '14.28%',
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
    marginVertical: 2,
  },
  calDayCellSelected: { backgroundColor: '#2563EB' },
  calDayCellDisabled: { backgroundColor: '#F1F5F9', opacity: 0.4 },
  calDayText: { fontSize: 13, fontWeight: '600', color: '#0F172A' },
  calDayTextSelected: { color: '#FFFFFF', fontWeight: '800' },
  calDayTextDisabled: { color: '#94A3B8', textDecorationLine: 'line-through' },
  calFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  calTodayBtn: { paddingHorizontal: 12, paddingVertical: 6 },
  calTodayBtnText: { fontSize: 13, fontWeight: '800', color: '#2563EB' },
  calCloseBtn: { paddingHorizontal: 14, paddingVertical: 6, backgroundColor: '#F1F5F9', borderRadius: 6 },
  calCloseBtnText: { fontSize: 13, fontWeight: '700', color: '#64748B' },
});
