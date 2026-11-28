import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
  TextInput,
  TouchableOpacity,
  Image,
  Modal,
  Alert,
} from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { apiRequest } from '../../src/services/api.client';
import { getFullImageUrl } from '../../src/constants/config';
import { HamburgerMenu } from '../../src/components/HamburgerMenu';
import { LOCAL_ADMIN_MENU } from '../../src/constants/menuItems';
import { formatDate } from '../../src/utils/dates';

export default function ActiveLogsScreen() {
  const queryClient = useQueryClient();
  const [selectedDate, setSelectedDate] = useState(formatDate(new Date()));
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'IN' | 'OUT'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [checkingOutId, setCheckingOutId] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const { data, isLoading, isRefetching, refetch } = useQuery({
    queryKey: ['active-attendance-logs', selectedDate],
    queryFn: async () => {
      const res = await apiRequest(`/attendance/active-logs?date=${encodeURIComponent(selectedDate)}`);
      if (!res.success) throw new Error(res.error?.message || 'Failed to fetch logs');
      return res.data;
    },
  });

  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch])
  );

  const activeSessions = useMemo(() => {
    const raw: any[] = data?.activeSessions || [];
    if (!searchQuery.trim()) return raw;
    const q = searchQuery.toLowerCase().trim();
    return raw.filter((sess) => {
      const name = sess.studentId?.userId?.fullName || '';
      const phone = sess.studentId?.userId?.phone || '';
      const card = sess.studentId?.studentIdCardNo || '';
      const seat = sess.studentId?.currentSeatId?.seatNumber || '';
      return (
        name.toLowerCase().includes(q) ||
        phone.includes(q) ||
        card.toLowerCase().includes(q) ||
        String(seat).toLowerCase().includes(q)
      );
    });
  }, [data, searchQuery]);

  const recentHistory = useMemo(() => {
    const raw: any[] = data?.recentHistory || [];
    if (!searchQuery.trim()) return raw;
    const q = searchQuery.toLowerCase().trim();
    return raw.filter((sess) => {
      const name = sess.studentId?.userId?.fullName || '';
      const phone = sess.studentId?.userId?.phone || '';
      const card = sess.studentId?.studentIdCardNo || '';
      const seat = sess.studentId?.currentSeatId?.seatNumber || '';
      return (
        name.toLowerCase().includes(q) ||
        phone.includes(q) ||
        card.toLowerCase().includes(q) ||
        String(seat).toLowerCase().includes(q)
      );
    });
  }, [data, searchQuery]);

  const handleForceCheckout = (sess: any) => {
    const name = sess.studentId?.userId?.fullName || 'Student';
    Alert.alert(
      'Force Check-Out',
      `Mark "${name}" as checked out right now?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Check Out Now',
          style: 'destructive',
          onPress: async () => {
            setCheckingOutId(sess._id);
            try {
              const res = await apiRequest(`/attendance/sessions/${sess._id}/checkout`, 'POST');
              if (res.success) {
                Alert.alert('Checked Out ✅', `${name} has been checked out.`);
                refetch();
                queryClient.invalidateQueries({ queryKey: ['admin-metrics'] });
              } else {
                Alert.alert('Checkout Failed', res.error?.message || 'Unable to check out session.');
              }
            } catch (e: any) {
              Alert.alert('Error', e?.message || 'Checkout failed.');
            } finally {
              setCheckingOutId(null);
            }
          },
        },
      ]
    );
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#38BDF8" />
      </View>
    );
  }

  const activeCount = data?.activeCount || 0;

  return (
    <View style={styles.container}>
      <HamburgerMenu title="Active Entry/Exit Logs" role="LIBRARY_ADMIN" items={LOCAL_ADMIN_MENU} />

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { refetch(); }} tintColor="#38BDF8" />}
      >
        <Text style={styles.headerTitle}>Entry / Exit Logs</Text>
        <Text style={styles.subTitle}>Active check-ins & completed check-outs by date</Text>

        <View style={styles.activeCounterCard}>
          <Text style={styles.counterLabel}>STUDENTS CURRENTLY INSIDE</Text>
          <Text style={styles.counterValue}>🟢 {activeCount}</Text>
        </View>

        {/* Search & Date Controls */}
        <TextInput
          style={styles.searchInput}
          placeholder="🔍 Search by name, phone, ID card, or seat..."
          placeholderTextColor="#64748B"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />

        <View style={styles.dateRow}>
          <Text style={styles.dateLabel}>Date:</Text>
          <TextInput
            style={styles.dateInput}
            value={selectedDate}
            onChangeText={setSelectedDate}
            placeholder="YYYY-MM-DD"
            placeholderTextColor="#64748B"
          />
          <TouchableOpacity
            style={styles.todayBtn}
            onPress={() => setSelectedDate(formatDate(new Date()))}
          >
            <Text style={styles.todayBtnText}>Today</Text>
          </TouchableOpacity>
        </View>

        {/* Filter Chips */}
        <View style={styles.filterRow}>
          {(['ALL', 'IN', 'OUT'] as const).map((f) => (
            <TouchableOpacity
              key={f}
              style={[styles.filterChip, statusFilter === f && styles.filterChipActive]}
              onPress={() => setStatusFilter(f)}
            >
              <Text style={[styles.filterText, statusFilter === f && styles.filterTextActive]}>
                {f === 'ALL'
                  ? `All (${activeSessions.length + recentHistory.length})`
                  : f === 'IN'
                  ? `Inside (${activeSessions.length})`
                  : `Exited (${recentHistory.length})`}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {statusFilter !== 'OUT' && (
          <>
            <Text style={styles.sectionHeader}>Active Check-Ins ({activeSessions.length})</Text>
            {activeSessions.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>No active check-ins matching filters.</Text>
              </View>
            ) : (
              activeSessions.map((sess: any) => {
                const name = sess.studentId?.userId?.fullName || 'Student';
                const phone = sess.studentId?.userId?.phone || '';
                const seatNo = sess.studentId?.currentSeatId?.seatNumber;
                const photoUrl = getFullImageUrl(sess.studentId?.profilePicture);

                return (
                  <View key={sess._id} style={styles.logCard}>
                    <TouchableOpacity
                      disabled={!photoUrl}
                      onPress={() => photoUrl && setLightboxUrl(photoUrl)}
                    >
                      {photoUrl ? (
                        <Image source={{ uri: photoUrl }} style={styles.avatar} />
                      ) : (
                        <View style={[styles.avatar, styles.avatarPlaceholder]}>
                          <Text style={styles.avatarInitial}>{name.charAt(0).toUpperCase()}</Text>
                        </View>
                      )}
                    </TouchableOpacity>

                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <Text style={styles.studentName}>{name}</Text>
                      <Text style={styles.timeText}>
                        In: {new Date(sess.checkInAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        {seatNo ? ` • 🪑 Seat ${seatNo}` : ''}
                      </Text>
                      {phone ? <Text style={styles.phoneText}>📞 {phone}</Text> : null}
                    </View>

                    <View style={{ alignItems: 'flex-end', gap: 6 }}>
                      <View style={styles.badgeActive}>
                        <Text style={styles.badgeText}>INSIDE</Text>
                      </View>
                      <TouchableOpacity
                        style={styles.checkoutBtn}
                        onPress={() => handleForceCheckout(sess)}
                        disabled={checkingOutId === sess._id}
                      >
                        <Text style={styles.checkoutBtnText}>
                          {checkingOutId === sess._id ? 'Wait...' : 'Check Out'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            )}
          </>
        )}

        {statusFilter !== 'IN' && (
          <>
            <Text style={styles.sectionHeader}>Completed Checkouts ({recentHistory.length})</Text>
            {recentHistory.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>No completed checkouts found for this date.</Text>
              </View>
            ) : (
              recentHistory.map((sess: any) => {
                const name = sess.studentId?.userId?.fullName || 'Student';
                const seatNo = sess.studentId?.currentSeatId?.seatNumber;
                const photoUrl = getFullImageUrl(sess.studentId?.profilePicture);

                return (
                  <View key={sess._id} style={styles.logCard}>
                    <TouchableOpacity
                      disabled={!photoUrl}
                      onPress={() => photoUrl && setLightboxUrl(photoUrl)}
                    >
                      {photoUrl ? (
                        <Image source={{ uri: photoUrl }} style={styles.avatar} />
                      ) : (
                        <View style={[styles.avatar, styles.avatarPlaceholder]}>
                          <Text style={styles.avatarInitial}>{name.charAt(0).toUpperCase()}</Text>
                        </View>
                      )}
                    </TouchableOpacity>

                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <Text style={styles.studentName}>{name}</Text>
                      <Text style={styles.timeText}>
                        Duration: {sess.durationMinutes || 0} mins{seatNo ? ` • 🪑 Seat ${seatNo}` : ''}
                      </Text>
                    </View>

                    <View style={styles.badgeCompleted}>
                      <Text style={[styles.badgeText, { color: '#475569' }]}>EXITED</Text>
                    </View>
                  </View>
                );
              })
            )}
          </>
        )}
      </ScrollView>

      <Modal visible={!!lightboxUrl} transparent animationType="fade" onRequestClose={() => setLightboxUrl(null)}>
        <View style={styles.lightboxOverlay}>
          <TouchableOpacity style={styles.lightboxClose} onPress={() => setLightboxUrl(null)}>
            <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>✕ Close</Text>
          </TouchableOpacity>
          {lightboxUrl ? <Image source={{ uri: lightboxUrl }} style={styles.lightboxImg} resizeMode="contain" /> : null}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16, paddingBottom: 40 },
  loadingContainer: { flex: 1, backgroundColor: '#F8FAFC', justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 22, fontWeight: '800', color: '#0F172A' },
  subTitle: { fontSize: 13.5, color: '#64748B', marginTop: 4, marginBottom: 16 },
  activeCounterCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 2,
    borderColor: '#16A34A',
  },
  counterLabel: { color: '#64748B', fontSize: 12, fontWeight: '800', letterSpacing: 1 },
  counterValue: { color: '#16A34A', fontSize: 30, fontWeight: '900', marginTop: 4 },
  searchInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
    marginBottom: 10,
  },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  dateLabel: { fontSize: 13, fontWeight: '700', color: '#334155' },
  dateInput: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 13,
    color: '#0F172A',
  },
  todayBtn: { backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  todayBtnText: { fontSize: 12, fontWeight: '800', color: '#2563EB' },
  filterRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  filterChip: { flex: 1, paddingVertical: 8, borderRadius: 8, backgroundColor: '#E2E8F0', alignItems: 'center' },
  filterChipActive: { backgroundColor: '#2563EB' },
  filterText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  filterTextActive: { color: '#FFFFFF' },
  sectionHeader: { fontSize: 15, fontWeight: '800', color: '#0F172A', marginBottom: 10, marginTop: 4 },
  emptyCard: { backgroundColor: '#FFFFFF', padding: 18, borderRadius: 12, alignItems: 'center', marginBottom: 16, borderWidth: 1, borderColor: '#E2E8F0' },
  emptyText: { color: '#64748B', fontSize: 13 },
  logCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#E2E8F0' },
  avatarPlaceholder: { backgroundColor: '#EFF6FF', justifyContent: 'center', alignItems: 'center' },
  avatarInitial: { fontSize: 16, fontWeight: '800', color: '#2563EB' },
  studentName: { color: '#0F172A', fontWeight: '700', fontSize: 14.5 },
  timeText: { color: '#475569', fontSize: 12, marginTop: 2 },
  phoneText: { color: '#64748B', fontSize: 11, marginTop: 1 },
  badgeActive: { backgroundColor: '#DCFCE7', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeCompleted: { backgroundColor: '#F1F5F9', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeText: { color: '#15803D', fontWeight: '800', fontSize: 10.5 },
  checkoutBtn: { backgroundColor: '#FEE2E2', borderWidth: 1, borderColor: '#FCA5A5', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  checkoutBtnText: { fontSize: 11, fontWeight: '800', color: '#DC2626' },
  lightboxOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  lightboxClose: { alignSelf: 'flex-end', backgroundColor: '#DC2626', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, marginBottom: 12 },
  lightboxImg: { width: '100%', height: 360, borderRadius: 12 },
});
