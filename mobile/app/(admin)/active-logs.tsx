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
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { apiRequest } from '../../src/services/api.client';
import { getFullImageUrl } from '../../src/constants/config';
import { HamburgerMenu } from '../../src/components/HamburgerMenu';
import { LOCAL_ADMIN_MENU } from '../../src/constants/menuItems';
import { formatDate, formatDateDDMMMYYYY } from '../../src/utils/dates';
import { getFriendlyErrorMessage } from '../../src/utils/errorMessages';
import { formatStudentDisplayName } from '../../src/utils/formatting';
import { useDebounce } from '../../src/hooks/useDebounce';

function resolveStudentPhotoUrl(studentObj: any): string | null {
  if (!studentObj) return null;
  const candidate = studentObj.profilePictureUrl || studentObj.profilePicture;
  return getFullImageUrl(candidate);
}

export default function ActiveLogsScreen() {
  const queryClient = useQueryClient();
  const [todayDate, setTodayDate] = useState(() => formatDate(new Date()));
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'IN' | 'OUT'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearchQuery = useDebounce(searchQuery, 250);
  const [checkingOutId, setCheckingOutId] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [lightboxLoading, setLightboxLoading] = useState(false);
  const [lightboxError, setLightboxError] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const { data, isLoading, isRefetching, refetch } = useQuery({
    queryKey: ['active-attendance-logs', todayDate],
    queryFn: async ({ signal }) => {
      const currentLocalToday = formatDate(new Date());
      const res = await apiRequest(
        `/attendance/active-logs?date=${encodeURIComponent(currentLocalToday)}`,
        { signal }
      );
      if (!res.success) throw new Error(getFriendlyErrorMessage(res.error, 'load'));
      return res.data;
    },
    staleTime: 15 * 1000,
  });

  useFocusEffect(
    useCallback(() => {
      const currentLocalToday = formatDate(new Date());
      if (currentLocalToday !== todayDate) {
        setTodayDate(currentLocalToday);
      } else {
        refetch();
      }
    }, [todayDate, refetch])
  );

  const activeSessions = useMemo(() => {
    const raw: any[] = data?.activeSessions || [];
    if (!debouncedSearchQuery.trim()) return raw;
    const q = debouncedSearchQuery.toLowerCase().trim();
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
  }, [data, debouncedSearchQuery]);

  const recentHistory = useMemo(() => {
    const raw: any[] = data?.recentHistory || [];
    if (!debouncedSearchQuery.trim()) return raw;
    const q = debouncedSearchQuery.toLowerCase().trim();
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
  }, [data, debouncedSearchQuery]);

  const handleOpenPhoto = useCallback((photoUrl: string) => {
    setLightboxError(false);
    setLightboxLoading(true);
    setLightboxUrl(photoUrl);
  }, []);

  const handleMarkImageFailed = useCallback((key: string) => {
    setFailedImages((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  }, []);

  const handleForceCheckout = (sess: any) => {
    const sName = formatStudentDisplayName(sess.studentId?.userId?.fullName);
    Alert.alert(
      'Force Check-Out',
      `Mark "${sName}" as checked out right now?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Check Out Now',
          style: 'destructive',
          onPress: async () => {
            setCheckingOutId(sess._id);
            try {
              const res = await apiRequest(`/attendance/${sess._id}/force-checkout`, 'POST');
              if (res.success) {
                Alert.alert('Checked Out ✅', `${sName} marked as checked out.`);
                refetch();
                queryClient.invalidateQueries({ queryKey: ['admin-metrics'] });
                queryClient.invalidateQueries({ queryKey: ['admin-dashboard-active-logs'] });
                queryClient.invalidateQueries({ queryKey: ['admin-students'] });
              } else {
                Alert.alert('Error', res.error?.message || 'Failed to force check-out');
              }
            } catch (e: any) {
              Alert.alert('Error', e?.message || 'Error checking out student');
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
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    );
  }

  const activeCount = data?.activeCount || 0;

  const renderAvatar = (sess: any, name: string) => {
    const photoUrl = resolveStudentPhotoUrl(sess.studentId);
    const cacheKey = `${sess._id}:${photoUrl || ''}`;
    const canShowImage = !!photoUrl && !failedImages[cacheKey];

    return (
      <TouchableOpacity
        disabled={!canShowImage}
        onPress={() => canShowImage && handleOpenPhoto(photoUrl!)}
        activeOpacity={0.75}
        accessibilityRole={canShowImage ? 'button' : undefined}
        accessibilityLabel={canShowImage ? `View profile photo for ${name}` : undefined}
      >
        {canShowImage ? (
          <Image
            source={{ uri: photoUrl! }}
            style={styles.avatar}
            onError={() => handleMarkImageFailed(cacheKey)}
          />
        ) : (
          <View style={[styles.avatar, styles.avatarPlaceholder]}>
            <Text style={styles.avatarInitial}>{name.charAt(0).toUpperCase()}</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <HamburgerMenu title="Active Entry/Exit Logs" role="LIBRARY_ADMIN" items={LOCAL_ADMIN_MENU} />

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { refetch(); }} tintColor="#2563EB" />}
      >
        <View style={styles.activeCounterCard}>
          <Text style={styles.counterLabel}>STUDENTS CURRENTLY INSIDE</Text>
          <Text style={styles.counterValue}>🟢 {activeCount}</Text>
          <Text style={styles.todayTag}>Today • {formatDateDDMMMYYYY(todayDate)}</Text>
        </View>

        {/* Search Control */}
        <TextInput
          style={styles.searchInput}
          placeholder="🔍 Search by name, phone, ID card, or seat..."
          placeholderTextColor="#64748B"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />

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
                const name = formatStudentDisplayName(sess.studentId?.userId?.fullName);
                const phone = sess.studentId?.userId?.phone || '';
                const seatNo = sess.studentId?.currentSeatId?.seatNumber;

                return (
                  <View key={sess._id} style={styles.logCard}>
                    {renderAvatar(sess, name)}

                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <Text style={styles.studentName} numberOfLines={2}>{name}</Text>
                      <Text style={styles.timeText}>
                        In: {new Date(sess.checkInAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        {seatNo ? ` • 🪑 Seat ${seatNo}` : ''}
                      </Text>
                      {phone ? <Text style={styles.phoneText}>📞 {phone}</Text> : null}
                    </View>

                    <View style={{ alignItems: 'flex-end', gap: 6 }}>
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
                <Text style={styles.emptyText}>No completed checkouts found for today.</Text>
              </View>
            ) : (
              recentHistory.map((sess: any) => {
                const name = formatStudentDisplayName(sess.studentId?.userId?.fullName);
                const seatNo = sess.studentId?.currentSeatId?.seatNumber;

                return (
                  <View key={sess._id} style={styles.logCard}>
                    {renderAvatar(sess, name)}

                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <Text style={styles.studentName} numberOfLines={2}>{name}</Text>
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

      <Modal
        visible={!!lightboxUrl}
        transparent
        statusBarTranslucent
        animationType="fade"
        onRequestClose={() => setLightboxUrl(null)}
      >
        <View style={styles.lightboxOverlay}>
          <SafeAreaView style={styles.lightboxSafeArea} edges={['top', 'bottom', 'left', 'right']}>
            <View style={styles.lightboxTopBar}>
              <TouchableOpacity
                style={styles.lightboxClose}
                onPress={() => setLightboxUrl(null)}
                accessibilityRole="button"
                accessibilityLabel="Close full-screen image preview"
              >
                <Text style={styles.lightboxCloseText}>✕ Close</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.lightboxBody}>
              {lightboxLoading && !lightboxError ? (
                <ActivityIndicator size="large" color="#FFFFFF" style={styles.lightboxSpinner} />
              ) : null}
              {lightboxError ? (
                <Text style={styles.lightboxErrorText}>Unable to load image. It may no longer be available.</Text>
              ) : lightboxUrl ? (
                <Image
                  source={{ uri: lightboxUrl }}
                  style={styles.lightboxImg}
                  resizeMode="contain"
                  onLoadEnd={() => setLightboxLoading(false)}
                  onError={() => {
                    setLightboxLoading(false);
                    setLightboxError(true);
                  }}
                />
              ) : null}
            </View>
          </SafeAreaView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16, paddingBottom: 40 },
  loadingContainer: { flex: 1, backgroundColor: '#F8FAFC', justifyContent: 'center', alignItems: 'center' },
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
  todayTag: {
    marginTop: 6,
    fontSize: 12,
    fontWeight: '700',
    color: '#1E40AF',
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  searchInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
    marginBottom: 12,
  },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  filterChip: { flexGrow: 1, minWidth: 88, paddingVertical: 8, paddingHorizontal: 8, borderRadius: 8, backgroundColor: '#E2E8F0', alignItems: 'center' },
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
  studentName: { color: '#0F172A', fontWeight: '700', fontSize: 14.5, flexShrink: 1 },
  timeText: { color: '#475569', fontSize: 12, marginTop: 2 },
  phoneText: { color: '#64748B', fontSize: 11, marginTop: 1 },
  badgeActive: { backgroundColor: '#DCFCE7', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeCompleted: { backgroundColor: '#F1F5F9', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeText: { color: '#15803D', fontWeight: '800', fontSize: 10.5 },
  checkoutBtn: { backgroundColor: '#FEE2E2', borderWidth: 1, borderColor: '#FCA5A5', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  checkoutBtnText: { fontSize: 11, fontWeight: '800', color: '#DC2626' },
  lightboxOverlay: { flex: 1, backgroundColor: 'rgba(10, 15, 28, 0.96)' },
  lightboxSafeArea: { flex: 1, justifyContent: 'space-between' },
  lightboxTopBar: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 16, paddingTop: 10, paddingBottom: 8 },
  lightboxClose: {
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  lightboxCloseText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  lightboxBody: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 24 },
  lightboxSpinner: { position: 'absolute' },
  lightboxErrorText: { color: '#E2E8F0', fontSize: 14, textAlign: 'center', paddingHorizontal: 20 },
  lightboxImg: { width: '100%', height: '100%' },
});
