import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  TextInput,
  RefreshControl,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../../src/services/api.client';
import { HamburgerMenu } from '../../src/components/HamburgerMenu';
import { LOCAL_ADMIN_MENU } from '../../src/constants/menuItems';
import { formatDate, formatDisplayDate } from '../../src/utils/dates';

export default function EarningsScreen() {
  const today = new Date();
  const [preset, setPreset] = useState<'THIS_MONTH' | 'LAST_30' | 'THIS_YEAR' | 'CUSTOM'>('THIS_MONTH');
  const [customFromDate, setCustomFromDate] = useState(
    formatDate(new Date(today.getFullYear(), today.getMonth(), 1))
  );
  const [customToDate, setCustomToDate] = useState(formatDate(today));

  const getDateRange = () => {
    const now = new Date();
    const todayStr = formatDate(now);
    if (preset === 'CUSTOM') {
      return { fromDate: customFromDate.trim() || todayStr, toDate: customToDate.trim() || todayStr };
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
      if (!res.success) throw new Error(res.error?.message || 'Failed to fetch earnings');
      return res.data;
    },
  });

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#38BDF8" />
      </View>
    );
  }

  if (isError) {
    return (
      <View style={styles.container}>
        <HamburgerMenu title="Financial Revenue Analytics" role="LIBRARY_ADMIN" items={LOCAL_ADMIN_MENU} />
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 }}>
          <Text style={{ fontSize: 16, fontWeight: '800', color: '#DC2626', marginBottom: 6 }}>
            ⚠️ Failed to Load Revenue Analytics
          </Text>
          <Text style={{ fontSize: 13, color: '#64748B', textAlign: 'center', marginBottom: 16 }}>
            {(error as Error)?.message || 'Network error'}
          </Text>
          <TouchableOpacity
            onPress={() => refetch()}
            style={{ backgroundColor: '#2563EB', paddingHorizontal: 20, paddingVertical: 10, borderRadius: 10 }}
          >
            <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>🔄 Retry</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const totalRev = data?.totalRevenue || 0;
  const membershipRev = data?.membershipRevenue || 0;
  const seatRev = data?.seatRevenue || 0;
  const lockerRev = data?.lockerRevenue || 0;
  const trendData: any[] = data?.trendData || [];
  const maxTrendRev = Math.max(1, ...trendData.map((d: any) => Number(d.revenue) || 0));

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
        <Text style={styles.headerTitle}>Financial Earnings Overview</Text>
        <Text style={styles.subTitle}>Revenue breakdown by Membership, Seats & Lockers</Text>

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
          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 11, fontWeight: '700', color: '#475569', marginBottom: 4 }}>From Date (YYYY-MM-DD)</Text>
              <TextInput
                style={{ backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, fontSize: 13, color: '#0F172A' }}
                value={customFromDate}
                onChangeText={setCustomFromDate}
                placeholder="YYYY-MM-DD"
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 11, fontWeight: '700', color: '#475569', marginBottom: 4 }}>To Date (YYYY-MM-DD)</Text>
              <TextInput
                style={{ backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, fontSize: 13, color: '#0F172A' }}
                value={customToDate}
                onChangeText={setCustomToDate}
                placeholder="YYYY-MM-DD"
              />
            </View>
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

        {/* DAILY REVENUE TREND TIMELINE */}
        <Text style={[styles.sectionHeader, { marginTop: 20 }]}>Daily Revenue Trend Timeline</Text>
        {trendData.length === 0 ? (
          <View style={styles.categoryCard}>
            <Text style={{ color: '#64748B', fontSize: 13, textAlign: 'center', paddingVertical: 8 }}>
              No daily revenue records in this date range.
            </Text>
          </View>
        ) : (
          <View style={styles.categoryCard}>
            {trendData.map((d: any, idx: number) => {
              const rev = Number(d.revenue) || 0;
              const pct = Math.max(4, Math.round((rev / maxTrendRev) * 100));
              return (
                <View key={d.date || idx} style={{ marginBottom: idx === trendData.length - 1 ? 0 : 12 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: '#334155' }}>
                      {formatDisplayDate(d.date)}
                    </Text>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: '#059669' }}>
                      ₹{rev.toLocaleString()}
                    </Text>
                  </View>
                  <View style={{ height: 8, backgroundColor: '#F1F5F9', borderRadius: 4, overflow: 'hidden' }}>
                    <View style={{ width: `${pct}%`, height: '100%', backgroundColor: '#2563EB', borderRadius: 4 }} />
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16, paddingBottom: 32 },
  loadingContainer: { flex: 1, backgroundColor: '#F8FAFC', justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 20, fontWeight: '800', color: '#0F172A' },
  subTitle: { fontSize: 13, color: '#64748B', marginTop: 2, marginBottom: 14 },
  filterRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  filterChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, backgroundColor: '#E2E8F0' },
  filterChipActive: { backgroundColor: '#4F46E5' },
  filterChipText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  filterChipTextActive: { color: '#FFFFFF' },
  heroCard: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 20, alignItems: 'center', marginBottom: 20, borderWidth: 2, borderColor: '#10B981' },
  heroLabel: { color: '#64748B', fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  heroValue: { color: '#059669', fontSize: 32, fontWeight: '900', marginTop: 6 },
  heroMeta: { color: '#64748B', fontSize: 12, marginTop: 4 },
  sectionHeader: { fontSize: 15, fontWeight: '800', color: '#0F172A', marginBottom: 10 },
  progressContainer: { flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', marginBottom: 12, backgroundColor: '#E2E8F0' },
  progressBarSegment: { height: '100%' },
  categoryCard: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: '#E2E8F0' },
  categoryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 },
  categoryInfo: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  categoryName: { fontSize: 13, fontWeight: '600', color: '#334155' },
  categoryAmount: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  categoryMeta: { fontSize: 12, fontWeight: '500', color: '#64748B' },
  divider: { height: 1, backgroundColor: '#F1F5F9', marginVertical: 4 },
});
