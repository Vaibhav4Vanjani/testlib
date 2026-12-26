import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Image,
  Modal,
  RefreshControl,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { apiRequest } from '../../src/services/api.client';
import { useAuthStore } from '../../src/store/authStore';
import { getFullImageUrl } from '../../src/constants/config';
import { HamburgerMenu } from '../../src/components/HamburgerMenu';
import { LOCAL_ADMIN_MENU } from '../../src/constants/menuItems';
import { getFriendlyErrorMessage } from '../../src/utils/errorMessages';
import { formatStudentDisplayName } from '../../src/utils/formatting';
import { ErrorStateCard } from '../../src/components/FeedbackStates';

export default function PendingPaymentsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const [inactivatingId, setInactivatingId] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const { data: dueStudents = [], isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ['admin-due-payments'],
    queryFn: async () => {
      const res = await apiRequest('/payments/due-payments');
      if (!res.success) throw new Error(getFriendlyErrorMessage(res.error, 'load'));
      return res.data || [];
    },
    retry: 1,
  });

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);

  // Strict Rule: Active/expired students whose Due Date < Today's Date
  const dueList = (Array.isArray(dueStudents) ? dueStudents : []).filter((s: any) => {
    if (s.membershipStatus === 'INACTIVE' || s.status === 'INACTIVE') return false;
    if (!s.dueDate) return false;
    const dueTime = new Date(s.dueDate).getTime();
    return dueTime < startOfToday.getTime();
  });

  const handleMarkInactive = (student: any) => {
    Alert.alert(
      'Mark Student Inactive',
      `Mark "${student.studentName}" INACTIVE due to overdue fees? This blocks student portal login and frees reserved seats/lockers.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Mark Inactive',
          style: 'destructive',
          onPress: async () => {
            setInactivatingId(student._id);
            try {
              const res = await apiRequest(`/admin/students/${student._id}/status`, 'PATCH', { status: 'INACTIVE' });
              if (res.success) {
                Alert.alert('Updated', `${student.studentName} marked as INACTIVE.`);
                queryClient.invalidateQueries({ queryKey: ['admin-due-payments'] });
                queryClient.invalidateQueries({ queryKey: ['admin-students'] });
                queryClient.invalidateQueries({ queryKey: ['admin-metrics'] });
              } else {
                Alert.alert('Unable to Update', getFriendlyErrorMessage(res.error, 'submit'));
              }
            } catch (e: any) {
              Alert.alert('Unable to Update', getFriendlyErrorMessage(e, 'submit'));
            } finally {
              setInactivatingId(null);
            }
          },
        },
      ]
    );
  };

  const formatPhoneForWhatsApp = (rawPhone?: string | null): string | null => {
    if (!rawPhone) return null;
    const digits = String(rawPhone).replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 15) return null;
    if (digits.length === 10) return `91${digits}`;
    if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
    return digits;
  };

  const formatPhoneForDialer = (rawPhone?: string | null): string | null => {
    if (!rawPhone) return null;
    const cleaned = String(rawPhone).trim().replace(/[^\d+]/g, '');
    const digits = cleaned.replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 15) return null;
    return cleaned.startsWith('+') ? cleaned : digits;
  };

  const handleOpenWhatsApp = async (student: any) => {
    const waPhone = formatPhoneForWhatsApp(student.studentPhone);
    if (!waPhone) {
      Alert.alert(
        'Phone Number Unavailable',
        'This student does not have a valid registered mobile number for WhatsApp.'
      );
      return;
    }

    const displayName = formatStudentDisplayName(student.studentName, 'Student');
    const cachedMetrics = queryClient.getQueryData<any>(['admin-metrics']);
    const libraryName = String(
      student.libraryName || user?.libraryName || cachedMetrics?.libraryName || ''
    ).trim();
    const rawAmount = Number(student.amount);
    const amountPart =
      !isNaN(rawAmount) && rawAmount > 0 ? ` of ₹${rawAmount.toLocaleString('en-IN')}` : '';
    const fromPart = libraryName ? ` from ${libraryName}` : '';
    const contactPart = libraryName || 'the institution';
    const message = `Hello ${displayName}, this is a friendly reminder${fromPart} that your payment${amountPart} is currently pending. Kindly complete the outstanding payment at your earliest convenience. For any queries, please contact ${contactPart}. Thank you.`;
    const encodedMsg = encodeURIComponent(message);
    const nativeUrl = `whatsapp://send?phone=${waPhone}&text=${encodedMsg}`;
    const webFallbackUrl = `https://wa.me/${waPhone}?text=${encodedMsg}`;

    try {
      await Linking.openURL(nativeUrl);
    } catch {
      try {
        await Linking.openURL(webFallbackUrl);
      } catch {
        Alert.alert(
          'WhatsApp Unavailable',
          'Unable to open WhatsApp or a web browser on this device.'
        );
      }
    }
  };

  const handleOpenDialer = async (student: any) => {
    const dialPhone = formatPhoneForDialer(student.studentPhone);
    if (!dialPhone) {
      Alert.alert(
        'Phone Number Unavailable',
        'This student does not have a valid registered mobile number to call.'
      );
      return;
    }

    try {
      await Linking.openURL(`tel:${dialPhone}`);
    } catch {
      Alert.alert('Dialer Unavailable', 'Unable to open the phone dialer on this device.');
    }
  };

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
        <HamburgerMenu title="Pending Payments" role="LIBRARY_ADMIN" items={LOCAL_ADMIN_MENU} />
        <View style={{ padding: 16 }}>
          <ErrorStateCard
            title="Unable to Load Due Payments"
            message={getFriendlyErrorMessage(error, 'load')}
            onRetry={() => { refetch(); }}
          />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <HamburgerMenu title="Pending Payments" role="LIBRARY_ADMIN" items={LOCAL_ADMIN_MENU} />

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { refetch(); }} />}
      >
        {dueList.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>🎉</Text>
            <Text style={styles.emptyTitle}>No Overdue Payments</Text>
            <Text style={styles.emptySub}>No students currently have a Due Date earlier than today.</Text>
          </View>
        ) : (
          dueList.map((student: any) => {
            const dueDateFormatted = student.dueDate
              ? new Date(student.dueDate).toLocaleDateString('en-IN', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                })
              : 'Immediate';
            const dueDayStart = student.dueDate ? new Date(student.dueDate) : null;
            if (dueDayStart) dueDayStart.setHours(0, 0, 0, 0);
            const daysOverdue = dueDayStart
              ? Math.max(0, Math.floor((startOfToday.getTime() - dueDayStart.getTime()) / (1000 * 60 * 60 * 24)))
              : 0;
            const photoUrl = getFullImageUrl(student.profilePictureUrl || student.profilePicture);
            const imgKey = `${student._id}:${photoUrl || ''}`;
            const canShowPhoto = !!photoUrl && !failedImages[imgKey];

            return (
              <View key={student._id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <TouchableOpacity
                    disabled={!canShowPhoto}
                    onPress={() => canShowPhoto && setLightboxUrl(photoUrl!)}
                    style={{ marginRight: 10 }}
                  >
                    {canShowPhoto ? (
                      <Image
                        source={{ uri: photoUrl! }}
                        style={{ width: 42, height: 42, borderRadius: 21 }}
                        onError={() =>
                          setFailedImages((prev) => (prev[imgKey] ? prev : { ...prev, [imgKey]: true }))
                        }
                      />
                    ) : (
                      <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: '#EFF6FF', justifyContent: 'center', alignItems: 'center' }}>
                        <Text style={{ fontWeight: '800', color: '#2563EB' }}>{(student.studentName || 'S').charAt(0).toUpperCase()}</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.studentName} numberOfLines={2}>{formatStudentDisplayName(student.studentName)}</Text>
                    <Text style={styles.studentMeta}>Card: {student.studentIdCardNo} • 📞 {student.studentPhone}</Text>
                  </View>
                  <View style={[styles.statusBadge, styles.badgeOverdue]}>
                    <Text style={[styles.statusText, styles.textOverdue]}>
                      OVERDUE ({daysOverdue}d)
                    </Text>
                  </View>
                </View>

                <View style={styles.divider} />

                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Plan Type:</Text>
                  <Text style={styles.detailValue}>{student.planType}</Text>
                </View>

                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Due Date:</Text>
                  <Text style={[styles.detailValue, { color: '#DC2626' }]}>{dueDateFormatted}</Text>
                </View>

                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Amount Due:</Text>
                  <Text style={styles.amountText}>₹{student.amount}</Text>
                </View>

                <View style={styles.actionColumn}>
                  <View style={styles.contactBtnRow}>
                    <TouchableOpacity
                      style={styles.whatsappBtn}
                      onPress={() => handleOpenWhatsApp(student)}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.whatsappBtnText}>💬 WhatsApp</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.callBtn}
                      onPress={() => handleOpenDialer(student)}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.callBtnText}>📞 Call</Text>
                    </TouchableOpacity>
                  </View>

                  <TouchableOpacity
                    style={[styles.inactivateBtn, inactivatingId === student._id && styles.btnDisabled]}
                    disabled={inactivatingId === student._id}
                    onPress={() => handleMarkInactive(student)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.inactivateBtnText}>
                      {inactivatingId === student._id ? 'Wait...' : '🚫 Mark Inactive'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      <Modal visible={!!lightboxUrl} transparent statusBarTranslucent animationType="fade" onRequestClose={() => setLightboxUrl(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(10, 15, 28, 0.96)' }}>
          <SafeAreaView style={{ flex: 1, justifyContent: 'space-between', padding: 16 }} edges={['top', 'bottom', 'left', 'right']}>
            <View style={{ alignItems: 'flex-end' }}>
              <TouchableOpacity
                onPress={() => setLightboxUrl(null)}
                style={{ backgroundColor: '#DC2626', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20 }}
              >
                <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>✕ Close</Text>
              </TouchableOpacity>
            </View>
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
              {lightboxUrl ? <Image source={{ uri: lightboxUrl }} style={{ width: '100%', height: '100%' }} resizeMode="contain" /> : null}
            </View>
          </SafeAreaView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
  },
  subTitle: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 4,
    marginBottom: 14,
  },
  switchBanner: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  switchBannerTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#1D4ED8',
  },
  switchBannerSub: {
    fontSize: 12,
    color: '#3B82F6',
    marginTop: 2,
  },
  switchBannerArrow: {
    fontSize: 18,
    fontWeight: '800',
    color: '#1D4ED8',
    marginLeft: 8,
  },
  tabRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
  },
  tabBtnActive: {
    backgroundColor: '#2563EB',
    borderColor: '#2563EB',
  },
  tabText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  tabTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyIcon: {
    fontSize: 40,
    marginBottom: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  emptySub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 4,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#64748B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  studentName: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  studentMeta: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  badgeOverdue: {
    backgroundColor: '#FEE2E2',
  },
  badgeDueSoon: {
    backgroundColor: '#FEF3C7',
  },
  statusText: {
    fontSize: 10,
    fontWeight: '800',
  },
  textOverdue: {
    color: '#991B1B',
  },
  textDueSoon: {
    color: '#92400E',
  },
  divider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 12,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  detailLabel: {
    fontSize: 13,
    color: '#64748B',
  },
  detailValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E293B',
  },
  amountText: {
    fontSize: 16,
    fontWeight: '900',
    color: '#16A34A',
  },
  actionColumn: {
    marginTop: 12,
    gap: 8,
  },
  contactBtnRow: {
    flexDirection: 'row',
    gap: 8,
  },
  whatsappBtn: {
    flex: 1,
    backgroundColor: '#16A34A',
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  whatsappBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
  },
  callBtn: {
    flex: 1,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  callBtnText: {
    color: '#1D4ED8',
    fontWeight: '800',
    fontSize: 13,
  },
  inactivateBtn: {
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inactivateBtnText: {
    color: '#DC2626',
    fontWeight: '800',
    fontSize: 12.5,
  },
  btnDisabled: {
    opacity: 0.6,
  },
  errorContainer: {
    padding: 24,
    alignItems: 'center',
  },
  errorTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#DC2626',
    marginBottom: 6,
  },
  errorText: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    marginBottom: 16,
  },
  retryBtn: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  },
  retryText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
});
