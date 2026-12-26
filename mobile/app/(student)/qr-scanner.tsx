import * as React from 'react';
import { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../src/services/api.client';
import { getFriendlyErrorMessage } from '../../src/utils/errorMessages';
import { ERP_COLORS } from '../../src/constants/theme';

export default function QRScannerScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [loading, setLoading] = useState(false);

  const { data: sessionData, refetch: refetchSession, isRefetching } = useQuery({
    queryKey: ['student-current-session'],
    queryFn: async () => {
      const res = await apiRequest('/attendance/current-session');
      if (!res.success) throw new Error(getFriendlyErrorMessage(res.error, 'load'));
      return res.data;
    },
  });

  const isPending = sessionData?.state === 'PENDING';
  const isApproved = sessionData?.state === 'APPROVED';
  const isRejected = sessionData?.state === 'REJECTED';
  const rejectionReason =
    sessionData?.rejectedRequest?.rejectionReason ||
    sessionData?.rejectionReason ||
    'Rejected by Admin';

  if (!permission) {
    return <View style={styles.containerCenter} />;
  }

  if (!permission.granted) {
    return (
      <View style={styles.containerCenter}>
        <View style={styles.permissionCard}>
          <Text style={styles.permissionTitle}>Camera Access Needed</Text>
          <Text style={styles.permissionText}>
            Allow camera permission to scan the attendance QR code displayed at your study centre.
          </Text>
          <TouchableOpacity style={styles.button} onPress={requestPermission}>
            <Text style={styles.buttonText}>Grant Camera Permission</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
            <Text style={styles.backBtnText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const handleBarCodeScanned = async ({ data }: { data: string }) => {
    if (scanned || loading || isPending) return;
    setScanned(true);
    setLoading(true);

    try {
      let qrPayload: any;
      try {
        qrPayload = JSON.parse(data);
      } catch {
        throw new Error('Scanned code is not a valid NextLib attendance QR');
      }

      const res = await apiRequest('/attendance/scan-qr', {
        method: 'POST',
        body: JSON.stringify(qrPayload),
      });

      if (res.success) {
        // Invalidate queries so dashboard & stats update instantly
        queryClient.invalidateQueries({ queryKey: ['student-dashboard'] });
        queryClient.invalidateQueries({ queryKey: ['student-current-session'] });
        queryClient.invalidateQueries({ queryKey: ['student-attendance-history'] });
        queryClient.invalidateQueries({ queryKey: ['admin-metrics'] });
        queryClient.invalidateQueries({ queryKey: ['admin-attendance-requests'] });
        queryClient.invalidateQueries({ queryKey: ['admin-active-logs'] });

        Alert.alert('Attendance Status', res.message || 'Check-in/out successful', [
          { text: 'OK', onPress: () => router.replace('/(student)') },
        ]);
      } else {
        Alert.alert('Check-In Failed', getFriendlyErrorMessage(res.error, 'scan'), [
          { text: 'Try Again', onPress: () => setScanned(false) },
        ]);
      }
    } catch (err: any) {
      Alert.alert('Invalid QR Code', getFriendlyErrorMessage(err, 'scan', 'Scanned code is not valid. Please try again.'), [
        { text: 'Scan Again', onPress: () => setScanned(false) },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <CameraView
        style={StyleSheet.absoluteFill}
        onBarcodeScanned={(scanned || isPending || isApproved) ? undefined : handleBarCodeScanned}
        barcodeScannerSettings={{
          barcodeTypes: ['qr'],
        }}
      />

      <View style={styles.overlay}>
        {isPending ? (
          <View style={styles.pendingCard}>
            <Text style={styles.pendingBadge}>⏳ PENDING APPROVAL</Text>
            <Text style={styles.pendingTitle}>Attendance Request Sent</Text>
            <Text style={styles.pendingSub}>
              Your check-in request is awaiting approval from Local Admin. You cannot submit another QR scan until approved or rejected.
            </Text>

            <TouchableOpacity style={styles.refreshBtn} onPress={() => refetchSession()} disabled={isRefetching}>
              {isRefetching ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.refreshBtnText}>🔄 REFRESH STATUS</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity style={styles.backBtn} onPress={() => router.replace('/(student)')}>
              <Text style={styles.backBtnText}>◀ Back to Dashboard</Text>
            </TouchableOpacity>
          </View>
        ) : isApproved ? (
          <View style={styles.pendingCard}>
            <Text style={[styles.pendingBadge, { backgroundColor: '#DCFCE7', color: '#166534' }]}>
              🟢 ALREADY CHECKED IN
            </Text>
            <Text style={styles.pendingTitle}>Active Study Session</Text>
            <Text style={styles.pendingSub}>
              Checked in since{' '}
              {sessionData?.activeSession?.checkInAt
                ? new Date(sessionData.activeSession.checkInAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : 'N/A'}
              . You can check out from your Student Dashboard when done.
            </Text>

            <TouchableOpacity style={styles.refreshBtn} onPress={() => refetchSession()} disabled={isRefetching}>
              {isRefetching ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.refreshBtnText}>🔄 REFRESH STATUS</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity style={styles.backBtn} onPress={() => router.replace('/(student)')}>
              <Text style={styles.backBtnText}>◀ Return to Dashboard</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {isRejected && (
              <View
                style={{
                  backgroundColor: 'rgba(220, 38, 38, 0.92)',
                  padding: 12,
                  borderRadius: 12,
                  marginBottom: 16,
                  maxWidth: 320,
                  borderWidth: 1,
                  borderColor: '#FCA5A5',
                }}
              >
                <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 13, textAlign: 'center' }}>
                  ❌ PREVIOUS SCAN REJECTED
                </Text>
                <Text style={{ color: '#FEE2E2', fontSize: 12, textAlign: 'center', marginTop: 4 }}>
                  Reason: "{rejectionReason}". Please scan the QR code again.
                </Text>
              </View>
            )}
            <View style={styles.scanTarget} />
            <Text style={styles.instructionText}>
              Align the QR code displayed on your Study Centre screen within the frame
            </Text>
            {loading && (
              <View style={styles.loadingOverlay}>
                <ActivityIndicator size="large" color={ERP_COLORS.primary} />
                <Text style={styles.verifyingText}>Verifying...</Text>
              </View>
            )}
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  containerCenter: {
    flex: 1,
    backgroundColor: ERP_COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  permissionCard: {
    backgroundColor: ERP_COLORS.surface,
    borderRadius: 16,
    padding: 24,
    width: '100%',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: ERP_COLORS.border,
  },
  permissionTitle: {
    color: ERP_COLORS.textPrimary,
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 8,
    textAlign: 'center',
  },
  permissionText: {
    color: ERP_COLORS.textMuted,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 20,
  },
  button: {
    backgroundColor: ERP_COLORS.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 10,
    width: '100%',
    alignItems: 'center',
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scanTarget: {
    width: 250,
    height: 250,
    borderWidth: 3,
    borderColor: ERP_COLORS.primary,
    borderRadius: 16,
    backgroundColor: 'transparent',
  },
  instructionText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    marginTop: 24,
    textAlign: 'center',
    paddingHorizontal: 32,
  },
  loadingOverlay: {
    position: 'absolute',
    backgroundColor: ERP_COLORS.surface,
    padding: 24,
    borderRadius: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: ERP_COLORS.border,
  },
  verifyingText: {
    color: ERP_COLORS.textPrimary,
    marginTop: 12,
    fontWeight: '700',
  },
  pendingCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    width: '85%',
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
  },
  pendingBadge: {
    fontSize: 12,
    fontWeight: '800',
    color: '#D97706',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 12,
  },
  pendingTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 8,
  },
  pendingSub: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 20,
  },
  refreshBtn: {
    backgroundColor: '#4F46E5',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 24,
    alignItems: 'center',
    width: '100%',
    marginBottom: 10,
  },
  refreshBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14,
  },
  backBtn: {
    paddingVertical: 10,
    alignItems: 'center',
  },
  backBtnText: {
    color: '#64748B',
    fontWeight: '700',
    fontSize: 13,
  },
});
