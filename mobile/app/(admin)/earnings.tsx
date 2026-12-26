import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../../src/services/api.client';
import { HamburgerMenu } from '../../src/components/HamburgerMenu';
import { LOCAL_ADMIN_MENU } from '../../src/constants/menuItems';
import { DatePickerModal } from '../../src/components/DatePickerModal';
import { formatDate, formatDisplayDate } from '../../src/utils/dates';
import { getFriendlyErrorMessage } from '../../src/utils/errorMessages';
import { ErrorStateCard } from '../../src/components/FeedbackStates';

export default function EarningsScreen() {
  const today = new Date();
  const [preset, setPreset] = useState<'THIS_MONTH' | 'LAST_30' | 'THIS_YEAR' | 'CUSTOM'>('THIS_MONTH');
  const [customFromDate, setCustomFromDate] = useState(
    formatDate(new Date(today.getFullYear(), today.getMonth(), 1))
  );
  const [customToDate, setCustomToDate] = useState(formatDate(today));
  const [datePickerTarget, setDatePickerTarget] = useState<'FROM' | 'TO' | null>(null);

  const getDateRange = () => {
    const now = new Date();
    const todayStr = formatDate(now);
    if (preset === 'CUSTOM') {
      const from = customFromDate || todayStr;
      const to = customToDate || todayStr;
      return from <= to ? { fromDate: from, toDate: to } : { fromDate: to, toDate: to };
    }
    if (preset === 'LAST_30') {
      const past30 = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      return { fromDate: formatDate(past30), toDate: todayStr };
    }
    if (preset === 'THIS_YEAR') {
      return { fromDate: formatDate(new Date(now.getFullYear(), 0, 1)), toDate: todayStr };
    }
    return { fromDate: formatDate(new Date(now.getFullYear(), now.getMonth(), 1)), toDate: todayStr };
  };

  const dateRange = getDateRange();

  const { data, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ['admin-earnings', preset, dateRange.fromDate, dateRange.toDate],
    queryFn: async () => {
      const res = await apiRequest(`/admin/earnings?fromDate=${dateRange.fromDate}&toDate=${dateRange.toDate}`);
      if (!res.success) throw new Error(getFriendlyErrorMessage(res.error, 'load'));
      return res.data;
    },
  });

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    );
  }

  if (isError) {
    return (
      <View style={styles.container}>
        <HamburgerMenu title="Financial Revenue Analytics" role="LIBRARY_ADMIN" items={LOCAL_ADMIN_MENU} />
        <View style={{ padding: 16 }}>
          <ErrorStateCard
            title="Unable to Load Revenue Analytics"
            message={getFriendlyErrorMessage(error, 'load')}
            onRetry={() => { refetch(); }}
          />
        </View>
      </View>
    );
  }

  const totalRev = data?.totalRevenue || 0;
  const membershipRev = data?.membershipRevenue || 0;
  const seatRev = data?.seatRevenue || 0;
  const lockerRev = data?.lockerRevenue || 0;

  const mPercent = totalRev > 0 ? Math.round((membershipRev / totalRev) * 100) : 0;
  const sPercent = totalRev > 0 ? Math.round((seatRev / totalRev) * 100) : 0;
  const lPercent = totalRev > 0 ? Math.round((lockerRev / totalRev) * 100) : 0;

  return (
    <View style={styles.container}>
      <HamburgerMenu title="Financial Revenue Analytics" role="LIBRARY_ADMIN" items={LOCAL_ADMIN_MENU} />

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { refetch(); }} />}
      >
        {/* PRESET FILTER BUTTONS */}
        <View style={[styles.filterRow, { flexWrap: 'wrap' }]}>
          <TouchableOpacity
            style={[styles.filterChip, preset === 'THIS_MONTH' && styles.filterChipActive]}
            onPress={() => setPreset('THIS_MONTH')}
          >
            <Text style={[styles.filterChipText, preset === 'THIS_MONTH' && styles.filterChipTextActive]}>This Month</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterChip, preset === 'LAST_30' && styles.filterChipActive]}
            onPress={() => setPreset('LAST_30')}
          >
            <Text style={[styles.filterChipText, preset === 'LAST_30' && styles.filterChipTextActive]}>30 Days</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterChip, preset === 'THIS_YEAR' && styles.filterChipActive]}
            onPress={() => setPreset('THIS_YEAR')}
          >
            <Text style={[styles.filterChipText, preset === 'THIS_YEAR' && styles.filterChipTextActive]}>This Year</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterChip, preset === 'CUSTOM' && styles.filterChipActive]}
            onPress={() => setPreset('CUSTOM')}
          >
            <Text style={[styles.filterChipText, preset === 'CUSTOM' && styles.filterChipTextActive]}>📅 Custom Range</Text>
          </TouchableOpacity>
        </View>

        {preset === 'CUSTOM' && (
          <View style={styles.customDateRow}>
            <TouchableOpacity
              style={styles.datePickerField}
              onPress={() => setDatePickerTarget('FROM')}
              activeOpacity={0.8}
            >
              <Text style={styles.dateFieldLabel}>From Date 📅</Text>
              <Text style={styles.dateFieldValue}>{formatDisplayDate(customFromDate)}</Text>
              <Text style={styles.dateFieldSub}>{customFromDate}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.datePickerField}
              onPress={() => setDatePickerTarget('TO')}
              activeOpacity={0.8}
            >
              <Text style={styles.dateFieldLabel}>To Date 📅</Text>
              <Text style={styles.dateFieldValue}>{formatDisplayDate(customToDate)}</Text>
              <Text style={styles.dateFieldSub}>{customToDate}</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* TOTAL REVENUE HERO CARD */}
        <View style={styles.heroCard}>
          <Text style={styles.heroLabel}>TOTAL REVENUE COLLECTED</Text>
          <Text style={styles.heroValue}>₹{totalRev.toLocaleString()}</Text>
          <Text style={styles.heroMeta}>{data?.transactionCount || 0} Transactions Approved</Text>
        </View>

        {/* REVENUE CATEGORY BREAKDOWN */}
        <Text style={styles.sectionHeader}>Earnings by Category</Text>

        {/* VISUAL PROPORTION BAR */}
        {totalRev > 0 && (
          <View style={styles.progressContainer}>
            <View style={[styles.progressBarSegment, { flex: Math.max(1, mPercent), backgroundColor: '#4F46E5' }]} />
            <View style={[styles.progressBarSegment, { flex: Math.max(1, sPercent), backgroundColor: '#10B981' }]} />
            <View style={[styles.progressBarSegment, { flex: Math.max(1, lPercent), backgroundColor: '#F59E0B' }]} />
          </View>
        )}

        <View style={styles.categoryCard}>
          <View style={styles.categoryRow}>
            <View style={styles.categoryInfo}>
              <View style={[styles.dot, { backgroundColor: '#4F46E5' }]} />
              <Text style={styles.categoryName}>Membership Fees</Text>
            </View>
            <Text style={styles.categoryAmount}>₹{membershipRev.toLocaleString()} <Text style={styles.categoryMeta}>({mPercent}%)</Text></Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.categoryRow}>
            <View style={styles.categoryInfo}>
              <View style={[styles.dot, { backgroundColor: '#10B981' }]} />
              <Text style={styles.categoryName}>Seat Assignments</Text>
            </View>
            <Text style={styles.categoryAmount}>₹{seatRev.toLocaleString()} <Text style={styles.categoryMeta}>({sPercent}%)</Text></Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.categoryRow}>
            <View style={styles.categoryInfo}>
              <View style={[styles.dot, { backgroundColor: '#F59E0B' }]} />
              <Text style={styles.categoryName}>Locker Assignments</Text>
            </View>
            <Text style={styles.categoryAmount}>₹{lockerRev.toLocaleString()} <Text style={styles.categoryMeta}>({lPercent}%)</Text></Text>
          </View>
        </View>
      </ScrollView>

      <DatePickerModal
        visible={datePickerTarget !== null}
        title={datePickerTarget === 'FROM' ? 'Select From Date' : 'Select To Date'}
        value={datePickerTarget === 'FROM' ? customFromDate : customToDate}
        minDate={datePickerTarget === 'TO' ? customFromDate : undefined}
        maxDate={datePickerTarget === 'FROM' ? customToDate : undefined}
        onSelect={(picked) => {
          if (datePickerTarget === 'FROM') {
            setCustomFromDate(picked);
            if (customToDate && picked > customToDate) {
              setCustomToDate(picked);
            }
          } else if (datePickerTarget === 'TO') {
            setCustomToDate(picked);
            if (customFromDate && picked < customFromDate) {
              setCustomFromDate(picked);
            }
          }
        }}
        onClose={() => setDatePickerTarget(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16, paddingBottom: 32 },
  loadingContainer: { flex: 1, backgroundColor: '#F8FAFC', justifyContent: 'center', alignItems: 'center' },
  filterRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  filterChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, backgroundColor: '#E2E8F0' },
  filterChipActive: { backgroundColor: '#4F46E5' },
  filterChipText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  filterChipTextActive: { color: '#FFFFFF' },
  customDateRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  datePickerField: {
    flex: 1,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  dateFieldLabel: { fontSize: 11, fontWeight: '700', color: '#1E40AF', marginBottom: 2 },
  dateFieldValue: { fontSize: 14.5, fontWeight: '800', color: '#1E3A8A' },
  dateFieldSub: { fontSize: 10.5, color: '#64748B', marginTop: 2 },
  heroCard: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 20, alignItems: 'center', marginBottom: 20, borderWidth: 2, borderColor: '#10B981' },
  heroLabel: { color: '#64748B', fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  heroValue: { color: '#059669', fontSize: 32, fontWeight: '900', marginTop: 6 },
  heroMeta: { color: '#64748B', fontSize: 12, marginTop: 4 },
  sectionHeader: { fontSize: 15, fontWeight: '800', color: '#0F172A', marginBottom: 10 },
  progressContainer: { flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', marginBottom: 12, backgroundColor: '#E2E8F0' },
  progressBarSegment: { height: '100%' },
  categoryCard: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#E2E8F0' },
  categoryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8 },
  categoryInfo: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  categoryName: { fontSize: 14, fontWeight: '600', color: '#334155' },
  categoryAmount: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  categoryMeta: { fontSize: 12, fontWeight: '600', color: '#64748B' },
  divider: { height: 1, backgroundColor: '#F1F5F9', marginVertical: 4 },
});
