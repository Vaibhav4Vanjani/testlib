import * as React from 'react';
import { useState, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  RefreshControl,
  TextInput,
  Modal,
  ActivityIndicator,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter, useFocusEffect } from 'expo-router';
import { apiRequest } from '../../src/services/api.client';
import { getFullImageUrl } from '../../src/constants/config';
import { useAuthStore } from '../../src/store/authStore';
import { HamburgerMenu } from '../../src/components/HamburgerMenu';
import { LOCAL_ADMIN_MENU } from '../../src/constants/menuItems';
import { ERP_COLORS, ERP_RADIUS, ERP_SHADOWS } from '../../src/constants/theme';
import { getFriendlyErrorMessage } from '../../src/utils/errorMessages';
import { formatStudentDisplayName } from '../../src/utils/formatting';
import { ErrorStateCard, LoadingStateCard } from '../../src/components/FeedbackStates';
import { ErpIcon } from '../../src/components/ErpIcon';

export default function AdminDashboard() {
  const router = useRouter();
  const { logout } = useAuthStore();
  const queryClient = useQueryClient();

  const [selectedPayment, setSelectedPayment] = useState<any | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);

  const {
    data: metrics,
    isLoading: isLoadingMetrics,
    isError: isMetricsError,
    error: metricsError,
    refetch: refetchLocal,
    isRefetching: isRefetchingLocal,
  } = useQuery({
    queryKey: ['admin-metrics'],
    queryFn: async () => {
      const res = await apiRequest('/admin/dashboard-metrics');
      if (!res.success) throw new Error(getFriendlyErrorMessage(res.error, 'load'));
      return res.data;
    },
  });

  // Today's check-ins from active & completed attendance logs
  const { data: activeLogsData, refetch: refetchActiveLogs } = useQuery({
    queryKey: ['admin-dashboard-active-logs'],
    queryFn: async () => {
      const res = await apiRequest('/attendance/active-logs');
      return res.data || { activeCount: 0, activeSessions: [], recentHistory: [] };
    },
  });

  // Active payment students using existing backend subscription/payment business rules
  const { data: activePaymentTotal, refetch: refetchActivePayments } = useQuery({
    queryKey: ['admin-active-payment-count'],
    queryFn: async () => {
      const res = await apiRequest('/admin/students?status=ACTIVE&limit=1');
      if (!res.success) return null;
      return typeof res.data?.pagination?.total === 'number'
        ? res.data.pagination.total
        : null;
    },
  });

  const { data: pendingPayments = [], refetch: refetchPendingPayments } = useQuery({
    queryKey: ['admin-pending-payments'],
    queryFn: async () => {
      const res = await apiRequest('/payments/pending');
      return res.data || [];
    },
  });

  const { data: duePayments = [], refetch: refetchDuePayments } = useQuery({
    queryKey: ['admin-due-payments'],
    queryFn: async () => {
      const res = await apiRequest('/payments/due-payments');
      return res.data || [];
    },
  });

  const { data: currentPlan, refetch: refetchPaymentMaster } = useQuery({
    queryKey: ['payment-master'],
    queryFn: async () => {
      const res = await apiRequest('/admin/payment-master');
      return res.data || null;
    },
    staleTime: 0,
  });

  const { data: earningsData, refetch: refetchEarnings } = useQuery({
    queryKey: ['admin-earnings-overview'],
    queryFn: async () => {
      const res = await apiRequest('/admin/earnings');
      return res.data || null;
    },
  });

  useFocusEffect(
    useCallback(() => {
      queryClient.refetchQueries({
        predicate: (query) => {
          const key = String(query.queryKey[0] || '');
          return [
            'admin-metrics',
            'admin-dashboard-active-logs',
            'admin-active-payment-count',
            'admin-pending-payments',
            'admin-due-payments',
            'admin-earnings-overview',
            'payment-master',
          ].includes(key);
        },
        stale: true,
        type: 'active',
      });
    }, [queryClient])
  );

  const approveMutation = useMutation({
    mutationFn: async (paymentId: string) => {
      const res = await apiRequest(`/payments/${paymentId}/approve`, 'POST', {
        adminNotes: 'Verified via Local Admin Dashboard',
      });
      if (!res.success) throw new Error(getFriendlyErrorMessage(res.error, 'payment'));
      return res.data;
    },
    onSuccess: () => {
      Alert.alert('Approved', 'Payment approved and membership or facility updated.');
      setSelectedPayment(null);
      queryClient.invalidateQueries({ queryKey: ['admin-pending-payments'] });
      queryClient.invalidateQueries({ queryKey: ['admin-metrics'] });
      queryClient.invalidateQueries({ queryKey: ['admin-active-payment-count'] });
      queryClient.invalidateQueries({ queryKey: ['admin-due-payments'] });
    },
    onError: (err: any) => {
      Alert.alert('Approval Error', getFriendlyErrorMessage(err, 'payment'));
    },
  });

  const handleRejectPayment = async (pay: any) => {
    const studentRejectionCount = pay.studentId?.rejectionCount || 0;
    const isStrike3 = studentRejectionCount >= 2;

    const message = isStrike3
      ? 'Rejecting this payment will mark the 3rd strike. The student account will be set to INACTIVE and reservations released. Continue?'
      : 'Are you sure you want to reject this payment request?';

    Alert.alert('Reject Payment', message, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Confirm Reject',
        style: 'destructive',
        onPress: async () => {
          setRejecting(true);
          try {
            const res = await apiRequest(`/payments/${pay._id}/reject`, 'POST', {
              adminNotes: rejectReason.trim() || 'Payment proof or UTR unverified',
            });
            if (res.success) {
              const newCount = res.data?.rejectionCount || studentRejectionCount + 1;
              if (res.data?.isStudentInactive || newCount >= 3) {
                Alert.alert('Payment Rejected', 'Payment rejected. Student reached 3 strikes and is now INACTIVE.');
              } else {
                Alert.alert('Payment Rejected', `Payment request rejected (${newCount} strike(s) recorded).`);
              }
              setSelectedPayment(null);
              setRejectReason('');
              queryClient.invalidateQueries({ queryKey: ['admin-pending-payments'] });
              queryClient.invalidateQueries({ queryKey: ['admin-metrics'] });
              queryClient.invalidateQueries({ queryKey: ['admin-active-payment-count'] });
            } else {
              Alert.alert('Unable to Reject', getFriendlyErrorMessage(res.error, 'payment'));
            }
          } catch (err: any) {
            Alert.alert('Unable to Reject', getFriendlyErrorMessage(err, 'payment'));
          } finally {
            setRejecting(false);
          }
        },
      },
    ]);
  };

  const { todayCheckIns, currentlyInside } = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const activeSessions = Array.isArray(activeLogsData?.activeSessions) ? activeLogsData.activeSessions : [];
    const recentHistory = Array.isArray(activeLogsData?.recentHistory) ? activeLogsData.recentHistory : [];

    const studentIds = new Set<string>();
    for (const s of [...activeSessions, ...recentHistory]) {
      const checkIn = s?.checkInAt ? new Date(s.checkInAt) : null;
      if (checkIn && checkIn >= startOfToday) {
        const sid = typeof s.studentId === 'object' ? (s.studentId?._id || s.studentId?.id) : s.studentId;
        if (sid) studentIds.add(String(sid));
      }
    }

    return {
      todayCheckIns: studentIds.size,
      currentlyInside: Number(activeLogsData?.activeCount ?? activeSessions.length ?? 0),
    };
  }, [activeLogsData]);

  const activePaymentStudents =
    typeof activePaymentTotal === 'number' ? activePaymentTotal : (metrics?.activeStudents ?? 0);

  const totalRev = earningsData?.totalRevenue || (metrics?.monthlyEarnings || 0);
  const mRev = earningsData?.membershipRevenue || 0;
  const sRev = earningsData?.seatRevenue || 0;
  const lRev = earningsData?.lockerRevenue || 0;
  const mPct = totalRev > 0 ? Math.round((mRev / totalRev) * 100) : 0;
  const sPct = totalRev > 0 ? Math.round((sRev / totalRev) * 100) : 0;
  const lPct = totalRev > 0 ? Math.max(0, 100 - mPct - sPct) : 0;

  const seatTotal = metrics?.seatOccupancy?.total || 0;
  const seatOccupied = metrics?.seatOccupancy?.occupied || 0;
  const seatAvail = metrics?.seatOccupancy?.available || 0;
  const seatRate = metrics?.seatOccupancy?.occupancyRate || 0;

  const lockerTotal = metrics?.lockerOccupancy?.total || 0;
  const lockerOccupied = metrics?.lockerOccupancy?.occupied || 0;
  const lockerAvail = metrics?.lockerOccupancy?.available || 0;
  const lockerRate = metrics?.lockerOccupancy?.occupancyRate || 0;

  const handleRefreshAll = () => {
    refetchLocal();
    refetchActiveLogs();
    refetchActivePayments();
    refetchPaymentMaster();
    refetchEarnings();
    refetchPendingPayments();
    refetchDuePayments();
  };

  return (
    <View style={styles.container}>
      <HamburgerMenu title="Dashboard" role="LIBRARY_ADMIN" items={LOCAL_ADMIN_MENU} />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetchingLocal}
            onRefresh={handleRefreshAll}
            tintColor={ERP_COLORS.primary}
          />
        }
      >
        {/* Top Quick Actions: Student Directory & Enroll Student */}
        <View style={styles.topActionsRow}>
          <TouchableOpacity
            style={styles.topSecondaryBtn}
            onPress={() => router.push('/(admin)/students')}
            activeOpacity={0.8}
          >
            <ErpIcon name="search" size={19} color={ERP_COLORS.primary} />
            <Text style={styles.topSecondaryBtnText} numberOfLines={1}>
              Search Student
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.topPrimaryBtn}
            onPress={() => router.push('/(admin)/enrollment')}
            activeOpacity={0.8}
          >
            <ErpIcon name="person-add" size={19} color="#FFFFFF" />
            <Text style={styles.topPrimaryBtnText} numberOfLines={1}>
              Enroll Student
            </Text>
          </TouchableOpacity>
        </View>

        {isMetricsError ? (
          <ErrorStateCard
            title="Unable to load dashboard"
            message={getFriendlyErrorMessage(metricsError, 'load')}
            onRetry={handleRefreshAll}
          />
        ) : undefined}

        {isLoadingMetrics && !metrics ? (
          <LoadingStateCard message="Loading dashboard statistics..." />
        ) : (
          <>
            {/* Announcement Banner */}
            {metrics?.announcements && metrics.announcements.length > 0 && (
              <View style={styles.announcementCard}>
                <View style={styles.announcementBadge}>
                  <ErpIcon name="campaign" size={14} color={ERP_COLORS.primaryDark} />
                  <Text style={styles.announcementTag}>ANNOUNCEMENT</Text>
                </View>
                <Text style={styles.announcementTitle}>{metrics.announcements[0].title}</Text>
                {metrics.announcements[0].body ? (
                  <Text style={styles.announcementBody}>{metrics.announcements[0].body}</Text>
                ) : undefined}
              </View>
            )}

            {/* Key Institutional Metrics */}
            <Text style={styles.sectionTitle}>Key Institutional Metrics</Text>
            <View style={styles.kpiGrid}>
              <TouchableOpacity
                style={styles.kpiCard}
                onPress={() => router.push('/(admin)/students')}
                activeOpacity={0.8}
              >
                <View style={styles.kpiTopRow}>
                  <Text style={styles.kpiLabel}>Active Payment Students</Text>
                  <View style={[styles.kpiIconWrap, { backgroundColor: ERP_COLORS.successSoft }]}>
                    <ErpIcon name="verified" size={16} color={ERP_COLORS.success} />
                  </View>
                </View>
                <Text style={[styles.kpiValue, { color: ERP_COLORS.success }]}>
                  {activePaymentStudents}
                </Text>
                <Text style={styles.kpiSub}>
                  {duePayments.length > 0 ? `${duePayments.length} overdue` : 'Active fee plans'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.kpiCard}
                onPress={() => router.push('/(admin)/active-logs')}
                activeOpacity={0.8}
              >
                <View style={styles.kpiTopRow}>
                  <Text style={styles.kpiLabel}>Currently inside:</Text>
                  <View style={[styles.kpiIconWrap, { backgroundColor: ERP_COLORS.indigoSoft }]}>
                    <ErpIcon name="login" size={16} color={ERP_COLORS.indigo} />
                  </View>
                </View>
                <Text style={[styles.kpiValue, { color: ERP_COLORS.indigo }]}>{currentlyInside}</Text>
                <Text style={styles.kpiSub}>Check logs</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.kpiCard}
                onPress={() => router.push('/(admin)/pending-payments')}
                activeOpacity={0.8}
              >
                <View style={styles.kpiTopRow}>
                  <Text style={styles.kpiLabel}>Overdues</Text>
                  <View style={[styles.kpiIconWrap, { backgroundColor: ERP_COLORS.warningSoft }]}>
                    <ErpIcon name="schedule" size={16} color={ERP_COLORS.warning} />
                  </View>
                </View>
                <Text style={[styles.kpiValue, { color: ERP_COLORS.warning }]}>
                  {duePayments.length}
                </Text>
                <Text style={styles.kpiSub}>Overdue dues</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.kpiCard}
                onPress={() => router.push('/(admin)/receipts')}
                activeOpacity={0.8}
              >
                <View style={styles.kpiTopRow}>
                  <Text style={styles.kpiLabel}>Receipts</Text>
                  <View style={[styles.kpiIconWrap, { backgroundColor: ERP_COLORS.indigoSoft }]}>
                    <ErpIcon name="receipt" size={16} color={ERP_COLORS.indigo} />
                  </View>
                </View>
                <Text style={[styles.kpiValue, { color: ERP_COLORS.indigo }]}>PDF</Text>
                <Text style={styles.kpiSub}>Fee receipts</Text>
              </TouchableOpacity>
            </View>

            {/* Financial Revenue Overview */}
            <View style={styles.headerBetween}>
              <Text style={styles.sectionTitle}>Revenue Summary</Text>
              <TouchableOpacity onPress={() => router.push('/(admin)/earnings')}>
                <Text style={styles.linkText}>Analytics</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.surfaceCard}>
              <View style={styles.revenueRow}>
                <View style={styles.revenueCol}>
                  <Text style={styles.revenueLabel}>Today's Collection</Text>
                  <Text style={styles.revenueAmount}>₹{metrics?.todayEarnings || 0}</Text>
                </View>
                <View style={styles.verticalDivider} />
                <View style={styles.revenueCol}>
                  <Text style={styles.revenueLabel}>This Month</Text>
                  <Text style={[styles.revenueAmount, { color: ERP_COLORS.success }]}>
                    ₹{metrics?.monthlyEarnings || 0}
                  </Text>
                </View>
              </View>

              {totalRev > 0 && (
                <View style={styles.breakdownBox}>
                  <View style={styles.progressTrack}>
                    <View style={{ width: `${mPct}%`, backgroundColor: ERP_COLORS.primary }} />
                    <View style={{ width: `${sPct}%`, backgroundColor: ERP_COLORS.success }} />
                    <View style={{ width: `${lPct}%`, backgroundColor: ERP_COLORS.warning }} />
                  </View>
                  <View style={styles.legendRow}>
                    <Text style={[styles.legendItem, { color: ERP_COLORS.primary }]}>Membership: ₹{mRev}</Text>
                    <Text style={[styles.legendItem, { color: ERP_COLORS.success }]}>Seats: ₹{sRev}</Text>
                    <Text style={[styles.legendItem, { color: ERP_COLORS.warning }]}>Lockers: ₹{lRev}</Text>
                  </View>
                </View>
              )}
            </View>

            {/* Facility Occupancy */}
            {(metrics?.featureFlags?.enableReservedSeats !== false ||
              metrics?.featureFlags?.enableLockers !== false) && (
                <>
                  <Text style={styles.sectionTitle}>Facility Capacity</Text>
                  <View style={styles.gridRow}>
                    {metrics?.featureFlags?.enableReservedSeats !== false && (
                      <TouchableOpacity
                        style={styles.facilityCard}
                        onPress={() => router.push('/(admin)/seat-master')}
                        activeOpacity={0.8}
                      >
                        <View style={styles.facilityHeader}>
                          <Text style={styles.facilityLabel}>Seats</Text>
                          <Text style={styles.facilityPct}>{seatRate}% used</Text>
                        </View>
                        <Text style={styles.facilityValue}>{seatAvail} available</Text>
                        <Text style={styles.facilitySub}>{seatOccupied} / {seatTotal} occupied</Text>
                      </TouchableOpacity>
                    )}

                    {metrics?.featureFlags?.enableLockers !== false && (
                      <TouchableOpacity
                        style={styles.facilityCard}
                        onPress={() => router.push('/(admin)/locker-master')}
                        activeOpacity={0.8}
                      >
                        <View style={styles.facilityHeader}>
                          <Text style={styles.facilityLabel}>Lockers</Text>
                          <Text style={styles.facilityPct}>{lockerRate}% used</Text>
                        </View>
                        <Text style={styles.facilityValue}>{lockerAvail} available</Text>
                        <Text style={styles.facilitySub}>{lockerOccupied} / {lockerTotal} occupied</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </>
              )}

            {/* Compact Fee Schedule Summary */}
            <View style={styles.surfaceCard}>
              <View style={styles.cardHeaderRow}>
                <Text style={styles.cardTitle}>Fee Schedule</Text>
                <TouchableOpacity
                  style={styles.editRateBtn}
                  onPress={() => router.push('/(admin)/payment-master')}
                >
                  <Text style={styles.editRateText}>Configure Rates</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.rateSummaryGrid}>
                <View style={styles.ratePill}>
                  <Text style={styles.ratePillLabel}>Full-Day / mo</Text>
                  <Text style={styles.ratePillVal}>₹{currentPlan?.monthlyFee || 1200}</Text>
                </View>
                <View style={styles.ratePill}>
                  <Text style={styles.ratePillLabel}>Hourly Rate</Text>
                  <Text style={styles.ratePillVal}>₹{currentPlan?.hourlyMonthlyRate || 100}/hr</Text>
                </View>
                {currentPlan?.featureFlags?.enableReservedSeats !== false && (
                  <View style={styles.ratePill}>
                    <Text style={styles.ratePillLabel}>Seat / mo</Text>
                    <Text style={styles.ratePillVal}>₹{currentPlan?.seatMonthlyFee || 500}</Text>
                  </View>
                )}
              </View>
            </View>

            {/* Inline Pending Payment Proofs Preview */}
            {pendingPayments.length > 0 && (
              <View style={styles.surfaceCard}>
                <View style={styles.cardHeaderRow}>
                  <Text style={styles.cardTitle}>Pending Payment Proofs ({pendingPayments.length})</Text>
                  <TouchableOpacity onPress={() => router.push('/(admin)/payment-approvals')}>
                    <Text style={styles.linkText}>View All</Text>
                  </TouchableOpacity>
                </View>
                {pendingPayments.slice(0, 3).map((pay: any) => {
                  const sName = formatStudentDisplayName(
                    pay.studentId?.fullName || pay.studentId?.userId?.fullName || pay.studentName
                  );
                  return (
                    <TouchableOpacity
                      key={pay._id}
                      onPress={() => {
                        setRejectReason('');
                        setSelectedPayment(pay);
                      }}
                      style={styles.pendingRow}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={styles.pendingName} numberOfLines={1}>{sName}</Text>
                        <Text style={styles.pendingMeta}>
                          {pay.paymentType} • UTR: {pay.utrNumber || 'N/A'}
                        </Text>
                      </View>
                      <Text style={styles.pendingAmount}>₹{pay.amount}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

          </>
        )}

        {/* Sign Out */}
        <TouchableOpacity
          style={styles.logoutBtn}
          onPress={async () => {
            await logout();
            router.replace('/(auth)/login');
          }}
        >
          <Text style={styles.logoutText}>Sign Out</Text>
        </TouchableOpacity>

        {/* --- PAYMENT PROOF & DETAILS REVIEW MODAL --- */}
        <Modal
          visible={!!selectedPayment}
          animationType="slide"
          transparent
          onRequestClose={() => setSelectedPayment(null)}
        >
          {selectedPayment && (
            <View style={styles.reviewModalOverlay}>
              <SafeAreaView style={styles.reviewModalSafeArea}>
                <View style={styles.reviewModalCard}>
                  <View style={styles.reviewModalHeader}>
                    <Text style={styles.reviewModalTitle}>Review Payment Proof</Text>
                    <TouchableOpacity onPress={() => setSelectedPayment(null)} style={styles.closeBtn}>
                      <ErpIcon name="close" size={20} color={ERP_COLORS.textMuted} />
                    </TouchableOpacity>
                  </View>

                  <ScrollView contentContainerStyle={styles.reviewModalBody}>
                    <View style={styles.infoBox}>
                      <Text style={styles.infoName}>
                        {formatStudentDisplayName(
                          selectedPayment.studentId?.fullName ||
                            selectedPayment.studentId?.userId?.fullName ||
                            selectedPayment.studentName
                        )}
                      </Text>
                      <Text style={styles.infoMeta}>
                        Card: {selectedPayment.studentId?.studentIdCardNo || 'N/A'} •{' '}
                        {selectedPayment.studentId?.userId?.phone || 'N/A'}
                      </Text>
                    </View>

                    {(selectedPayment.studentId?.rejectionCount || 0) > 0 && (
                      <View style={styles.strikeWarnBox}>
                        <Text style={styles.strikeWarnText}>
                          Student has {selectedPayment.studentId?.rejectionCount} rejection strike(s). A 3rd strike sets the account INACTIVE.
                        </Text>
                      </View>
                    )}

                    {selectedPayment.targetSeatId ? (
                      <View style={styles.amenityBox}>
                        <Text style={styles.amenityLabel}>REQUESTED SEAT</Text>
                        <Text style={styles.amenityTitle}>
                          Seat {selectedPayment.targetSeatId.seatNumber} • Floor {selectedPayment.targetSeatId.floor || 1}
                        </Text>
                        <Text style={styles.amenitySub}>
                          Shift: {selectedPayment.shiftName || 'Full Day'} • ₹{selectedPayment.targetSeatId.priceMonthly || selectedPayment.amount}/mo
                        </Text>
                      </View>
                    ) : undefined}

                    {selectedPayment.targetLockerId ? (
                      <View style={styles.amenityBox}>
                        <Text style={styles.amenityLabel}>REQUESTED LOCKER</Text>
                        <Text style={styles.amenityTitle}>
                          Locker {selectedPayment.targetLockerId.lockerNumber} • Floor {selectedPayment.targetLockerId.floor || 1}
                        </Text>
                        <Text style={styles.amenitySub}>
                          Shift: {selectedPayment.shiftName || 'Full Day'} • ₹{selectedPayment.targetLockerId.priceMonthly || selectedPayment.amount}/mo
                        </Text>
                      </View>
                    ) : undefined}

                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Amount Paid:</Text>
                      <Text style={styles.amountValue}>
                        ₹{selectedPayment.amount} ({selectedPayment.paymentType})
                      </Text>
                    </View>

                    {selectedPayment.utrNumber ? (
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>UTR Reference:</Text>
                        <Text style={styles.utrValue}>{selectedPayment.utrNumber}</Text>
                      </View>
                    ) : undefined}

                    <Text style={styles.proofHeaderLabel}>Uploaded Payment Proof</Text>
                    {(() => {
                      const rawProof =
                        selectedPayment.proofUrl ||
                        (selectedPayment.proofObjectKey
                          ? `/uploads/${selectedPayment.proofObjectKey.replace(/^\/+/, '')}`
                          : null);
                      const fullProofUrl = getFullImageUrl(rawProof);

                      return fullProofUrl ? (
                        <TouchableOpacity
                          style={styles.proofContainer}
                          onPress={() => setPreviewImageUrl(fullProofUrl)}
                          activeOpacity={0.85}
                        >
                          <Image source={{ uri: fullProofUrl }} style={styles.proofImg} resizeMode="contain" />
                          <View style={styles.zoomHint}>
                            <Text style={styles.zoomHintText}>Tap to inspect full screenshot</Text>
                          </View>
                        </TouchableOpacity>
                      ) : (
                        <View style={styles.noProofBox}>
                          <Text style={styles.noProofText}>No payment proof image attached</Text>
                        </View>
                      );
                    })()}

                    <Text style={[styles.proofHeaderLabel, { marginTop: 12 }]}>Rejection Note (if rejecting)</Text>
                    <TextInput
                      style={styles.rejectInput}
                      placeholder="Optional note (e.g. Unclear screenshot / Wrong UTR)"
                      placeholderTextColor={ERP_COLORS.textSubtle}
                      value={rejectReason}
                      onChangeText={setRejectReason}
                    />

                    <View style={styles.reviewModalActions}>
                      <TouchableOpacity
                        style={[styles.modalActionBtn, styles.btnRejectModal, rejecting && styles.btnDisabled]}
                        disabled={rejecting}
                        onPress={() => handleRejectPayment(selectedPayment)}
                      >
                        <Text style={styles.btnTextModal}>{rejecting ? 'Rejecting...' : 'Reject'}</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.modalActionBtn, styles.btnApproveModal, approveMutation.isPending && styles.btnDisabled]}
                        disabled={approveMutation.isPending}
                        onPress={() => approveMutation.mutate(selectedPayment._id)}
                      >
                        {approveMutation.isPending ? (
                          <ActivityIndicator color="#FFFFFF" />
                        ) : (
                          <Text style={styles.btnTextModal}>Approve & Allocate</Text>
                        )}
                      </TouchableOpacity>
                    </View>
                  </ScrollView>
                </View>
              </SafeAreaView>
            </View>
          )}
        </Modal>

        {/* Full Image Zoom Modal */}
        <Modal visible={!!previewImageUrl} animationType="fade" transparent onRequestClose={() => setPreviewImageUrl(null)}>
          {previewImageUrl && (
            <View style={styles.fullImageOverlay}>
              <View style={styles.fullImageCard}>
                <View style={styles.fullImageHeader}>
                  <Text style={styles.fullImageTitle}>Payment Proof Screenshot</Text>
                  <TouchableOpacity onPress={() => setPreviewImageUrl(null)} style={styles.fullImageCloseBtn}>
                    <Text style={styles.fullImageCloseText}>Close</Text>
                  </TouchableOpacity>
                </View>
                <View style={styles.fullImageWrapper}>
                  <Image source={{ uri: previewImageUrl }} style={styles.fullImage} resizeMode="contain" />
                </View>
              </View>
            </View>
          )}
        </Modal>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: ERP_COLORS.background },
  content: { padding: 16, paddingBottom: 28 },
  topActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 16,
  },
  topPrimaryBtn: {
    flex: 1,
    minWidth: 135,
    backgroundColor: ERP_COLORS.primary,
    borderRadius: ERP_RADIUS.md,
    paddingVertical: 12,
    paddingHorizontal: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 7,
    ...ERP_SHADOWS.card,
  },
  topPrimaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13.5 },
  topSecondaryBtn: {
    flex: 1,
    minWidth: 135,
    backgroundColor: ERP_COLORS.surface,
    borderRadius: ERP_RADIUS.md,
    paddingVertical: 12,
    paddingHorizontal: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 7,
    borderWidth: 1,
    borderColor: ERP_COLORS.primaryBorder,
    ...ERP_SHADOWS.card,
  },
  topSecondaryBtnText: { color: ERP_COLORS.primary, fontWeight: '700', fontSize: 13.5 },

  announcementCard: {
    backgroundColor: ERP_COLORS.primarySoft,
    borderWidth: 1,
    borderColor: ERP_COLORS.primaryBorder,
    borderRadius: ERP_RADIUS.md,
    padding: 14,
    marginBottom: 16,
  },
  announcementBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 4 },
  announcementTag: { fontSize: 10.5, fontWeight: '800', color: ERP_COLORS.primaryDark, letterSpacing: 0.5 },
  announcementTitle: { fontSize: 14.5, fontWeight: '800', color: ERP_COLORS.textPrimary },
  announcementBody: { fontSize: 12.5, color: ERP_COLORS.textSecondary, marginTop: 4, lineHeight: 18 },

  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: ERP_COLORS.textPrimary,
    marginBottom: 10,
    marginTop: 4,
  },
  headerBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 10,
  },
  linkText: { color: ERP_COLORS.primary, fontWeight: '700', fontSize: 12.5 },

  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 16,
  },
  kpiCard: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: ERP_COLORS.surface,
    borderRadius: ERP_RADIUS.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: ERP_COLORS.border,
    ...ERP_SHADOWS.card,
  },
  kpiTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
  },
  kpiLabel: { fontSize: 12, fontWeight: '600', color: ERP_COLORS.textMuted, flex: 1 },
  kpiIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  kpiValue: {
    fontSize: 24,
    fontWeight: '800',
    color: ERP_COLORS.primary,
    marginTop: 8,
  },
  kpiSub: { fontSize: 11.5, color: ERP_COLORS.textMuted, marginTop: 2, fontWeight: '500' },

  surfaceCard: {
    backgroundColor: ERP_COLORS.surface,
    borderRadius: ERP_RADIUS.lg,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: ERP_COLORS.border,
    ...ERP_SHADOWS.card,
  },
  revenueRow: { flexDirection: 'row', alignItems: 'center' },
  revenueCol: { flex: 1 },
  verticalDivider: { width: 1, height: 38, backgroundColor: ERP_COLORS.border, marginHorizontal: 14 },
  revenueLabel: { fontSize: 12, color: ERP_COLORS.textMuted, fontWeight: '600' },
  revenueAmount: { fontSize: 20, fontWeight: '800', color: ERP_COLORS.textPrimary, marginTop: 4 },
  breakdownBox: { marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: ERP_COLORS.surfaceMuted },
  progressTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: ERP_COLORS.surfaceMuted,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  legendRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8, marginTop: 8 },
  legendItem: { fontSize: 11, fontWeight: '700' },

  gridRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16 },
  facilityCard: {
    flex: 1,
    minWidth: 140,
    backgroundColor: ERP_COLORS.surface,
    borderRadius: ERP_RADIUS.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: ERP_COLORS.border,
    ...ERP_SHADOWS.card,
  },
  facilityHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  facilityLabel: { fontSize: 12.5, fontWeight: '700', color: ERP_COLORS.textSecondary },
  facilityPct: { fontSize: 11, fontWeight: '700', color: ERP_COLORS.textMuted },
  facilityValue: { fontSize: 18, fontWeight: '800', color: ERP_COLORS.textPrimary, marginTop: 6 },
  facilitySub: { fontSize: 11.5, color: ERP_COLORS.textMuted, marginTop: 2 },

  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  cardTitle: { fontSize: 14.5, fontWeight: '800', color: ERP_COLORS.textPrimary },
  editRateBtn: {
    backgroundColor: ERP_COLORS.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: ERP_RADIUS.sm,
    borderWidth: 1,
    borderColor: ERP_COLORS.primaryBorder,
  },
  editRateText: { color: ERP_COLORS.primary, fontWeight: '700', fontSize: 11.5 },
  rateSummaryGrid: { flexDirection: 'row', gap: 8 },
  ratePill: {
    flex: 1,
    backgroundColor: ERP_COLORS.background,
    borderWidth: 1,
    borderColor: ERP_COLORS.border,
    borderRadius: ERP_RADIUS.sm,
    padding: 10,
  },
  ratePillLabel: { fontSize: 10.5, color: ERP_COLORS.textMuted, fontWeight: '600' },
  ratePillVal: { fontSize: 13.5, color: ERP_COLORS.textPrimary, fontWeight: '800', marginTop: 3 },

  pendingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: ERP_COLORS.surfaceMuted,
  },
  pendingName: { fontSize: 13.5, fontWeight: '700', color: ERP_COLORS.textPrimary },
  pendingMeta: { fontSize: 11.5, color: ERP_COLORS.textMuted, marginTop: 2 },
  pendingAmount: { fontSize: 14, fontWeight: '800', color: ERP_COLORS.success },

  logoutBtn: {
    paddingVertical: 13,
    alignItems: 'center',
    borderRadius: ERP_RADIUS.md,
    backgroundColor: ERP_COLORS.dangerSoft,
    borderWidth: 1,
    borderColor: ERP_COLORS.dangerBorder,
    marginTop: 4,
    marginBottom: 16,
  },
  logoutText: { color: ERP_COLORS.danger, fontWeight: '700', fontSize: 14 },

  reviewModalOverlay: { flex: 1, backgroundColor: ERP_COLORS.overlayScrim, justifyContent: 'center' },
  reviewModalSafeArea: { flex: 1, padding: 16 },
  reviewModalCard: { backgroundColor: ERP_COLORS.surface, borderRadius: ERP_RADIUS.xl, flex: 1, overflow: 'hidden' },
  reviewModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: ERP_COLORS.border,
  },
  reviewModalTitle: { fontSize: 17, fontWeight: '800', color: ERP_COLORS.textPrimary },
  closeBtn: { padding: 4 },
  reviewModalBody: { padding: 16 },
  infoBox: {
    backgroundColor: ERP_COLORS.background,
    padding: 12,
    borderRadius: ERP_RADIUS.md,
    borderWidth: 1,
    borderColor: ERP_COLORS.border,
    marginBottom: 12,
  },
  infoName: { fontSize: 16, fontWeight: '800', color: ERP_COLORS.textPrimary },
  infoMeta: { fontSize: 12, color: ERP_COLORS.textMuted, marginTop: 2 },
  strikeWarnBox: {
    backgroundColor: ERP_COLORS.dangerSoft,
    padding: 10,
    borderRadius: ERP_RADIUS.sm,
    borderWidth: 1,
    borderColor: ERP_COLORS.dangerBorder,
    marginBottom: 12,
  },
  strikeWarnText: { fontSize: 11.5, color: ERP_COLORS.dangerText, fontWeight: '700' },
  amenityBox: {
    backgroundColor: ERP_COLORS.primarySoft,
    borderWidth: 1,
    borderColor: ERP_COLORS.primaryBorder,
    borderRadius: ERP_RADIUS.md,
    padding: 12,
    marginBottom: 12,
  },
  amenityLabel: { fontSize: 10.5, fontWeight: '800', color: ERP_COLORS.primary },
  amenityTitle: { fontSize: 15, fontWeight: '800', color: ERP_COLORS.textPrimary, marginTop: 2 },
  amenitySub: { fontSize: 12, color: ERP_COLORS.textSecondary, marginTop: 2 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginVertical: 4 },
  detailLabel: { color: ERP_COLORS.textMuted, fontSize: 13, flexShrink: 1 },
  amountValue: { color: ERP_COLORS.success, fontSize: 15, fontWeight: '800', flexShrink: 1, textAlign: 'right' },
  utrValue: { color: ERP_COLORS.primary, fontSize: 13, fontWeight: '800', flexShrink: 1, textAlign: 'right' },
  proofHeaderLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: ERP_COLORS.textMuted,
    textTransform: 'uppercase',
    marginTop: 12,
    marginBottom: 4,
  },
  proofContainer: {
    backgroundColor: ERP_COLORS.background,
    borderRadius: ERP_RADIUS.md,
    overflow: 'hidden',
    marginVertical: 8,
    borderWidth: 1,
    borderColor: ERP_COLORS.border,
  },
  proofImg: { width: '100%', height: 220, backgroundColor: ERP_COLORS.background },
  zoomHint: { backgroundColor: ERP_COLORS.surfaceMuted, paddingVertical: 7, alignItems: 'center', borderTopWidth: 1, borderTopColor: ERP_COLORS.border },
  zoomHintText: { color: ERP_COLORS.primary, fontSize: 11.5, fontWeight: '700' },
  noProofBox: { backgroundColor: ERP_COLORS.surfaceMuted, padding: 12, borderRadius: ERP_RADIUS.sm, marginVertical: 8, alignItems: 'center' },
  noProofText: { fontSize: 12, color: ERP_COLORS.textMuted },
  rejectInput: {
    backgroundColor: ERP_COLORS.background,
    borderWidth: 1,
    borderColor: ERP_COLORS.borderStrong,
    borderRadius: ERP_RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: ERP_COLORS.textPrimary,
    marginBottom: 12,
  },
  reviewModalActions: { flexDirection: 'row', gap: 12, marginTop: 12, marginBottom: 10 },
  modalActionBtn: { flex: 1, paddingVertical: 13, borderRadius: ERP_RADIUS.md, alignItems: 'center' },
  btnRejectModal: { backgroundColor: ERP_COLORS.danger },
  btnApproveModal: { backgroundColor: ERP_COLORS.success },
  btnTextModal: { color: '#FFFFFF', fontWeight: '700', fontSize: 13.5 },
  btnDisabled: { opacity: 0.6 },
  fullImageOverlay: {
    flex: 1,
    backgroundColor: ERP_COLORS.overlayScrim,
    justifyContent: 'center',
    padding: 18,
  },
  fullImageCard: {
    backgroundColor: ERP_COLORS.surface,
    borderRadius: ERP_RADIUS.lg,
    padding: 16,
    maxHeight: '85%',
    borderWidth: 1,
    borderColor: ERP_COLORS.border,
  },
  fullImageHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: ERP_COLORS.border,
  },
  fullImageTitle: { color: ERP_COLORS.textPrimary, fontSize: 16, fontWeight: '800' },
  fullImageCloseBtn: { backgroundColor: ERP_COLORS.primary, paddingHorizontal: 14, paddingVertical: 7, borderRadius: ERP_RADIUS.sm },
  fullImageCloseText: { color: '#FFFFFF', fontWeight: '700', fontSize: 12.5 },
  fullImageWrapper: {
    height: 380,
    marginTop: 12,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: ERP_COLORS.background,
    borderRadius: ERP_RADIUS.md,
    borderWidth: 1,
    borderColor: ERP_COLORS.border,
    overflow: 'hidden',
  },
  fullImage: { width: '100%', height: '100%' },
});
