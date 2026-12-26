import React, { useState, useRef, useMemo } from 'react';
import {
  View,
  Text,
  Modal,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Share,
  Alert,
  Image,
  ActivityIndicator,
  Platform,
} from 'react-native';
import ViewShot, { type ViewShotRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import * as MediaLibrary from 'expo-media-library';
import * as Clipboard from 'expo-clipboard';
import { formatDateDMY, formatShiftTiming } from '../utils/dates';
import { getFullImageUrl } from '../constants/config';
import { formatStudentDisplayName } from '../utils/formatting';

export interface IReceiptData {
  receiptId: string;
  studentName: string;
  phone: string;
  email?: string;
  password?: string;
  studentIdCardNo?: string;
  aadharNumber?: string;
  enrolledDate: string | Date;
  fromDate: string | Date;
  toDate: string | Date;
  fromTime?: string;
  toTime?: string;
  shiftHours?: number;
  monthsCount?: number;
  durationLabel?: string;
  seatNumber?: string;
  lockerNumber?: string;
  baseFee?: number;
  seatFee?: number;
  lockerFee?: number;
  discountAmount?: number;
  totalAmount: number;
  outstandingBalance?: number;
  paymentMode: string;
  paymentStatus?: string;
  transactionId?: string;
  libraryName: string;
  libraryCode?: string;
  libraryAddress?: string;
  libraryPhone?: string;
  libraryLogoUrl?: string;
}

interface ReceiptModalProps {
  visible: boolean;
  onClose: () => void;
  receiptData: IReceiptData | null;
  onNavigateToReceipts?: () => void;
  onViewCredentials?: () => void;
}

function cleanOptionalText(val?: string | null): string | undefined {
  if (!val) return undefined;
  const trimmed = String(val).trim();
  if (!trimmed) return undefined;
  const lower = trimmed.toLowerCase();
  if (
    lower === 'n/a' ||
    lower === 'na' ||
    lower === 'null' ||
    lower === 'undefined' ||
    lower === 'none' ||
    lower === 'not provided'
  ) {
    return undefined;
  }
  return trimmed;
}

function cleanAssignedFacility(val?: string | null): string | undefined {
  const cleaned = cleanOptionalText(val);
  if (!cleaned) return undefined;
  const lower = cleaned.toLowerCase();
  if (lower === 'unreserved' || lower === 'flexible' || lower === 'assigned') {
    return undefined;
  }
  return cleaned;
}

export function formatReceiptNumber(rawId?: string | null): string {
  const cleaned = cleanOptionalText(rawId);
  if (!cleaned) return 'NL-RCPT';

  const enrollMatch = cleaned.match(/^ENROLL-([a-zA-Z0-9]+)-(\d+)$/);
  if (enrollMatch) {
    const profileTail = enrollMatch[1].slice(-4).toUpperCase();
    const tsTail = enrollMatch[2].slice(-6);
    return `NL-${profileTail}-${tsTail}`;
  }

  if (cleaned.startsWith('REC-') || cleaned.startsWith('RCP-') || cleaned.startsWith('NL-')) {
    return cleaned.toUpperCase();
  }

  const stripped = cleaned.replace(/^-+/, '').replace(/[^a-zA-Z0-9-]/g, '');
  if (!stripped) return 'NL-RCPT';
  if (stripped.length <= 14) return stripped.toUpperCase();
  return `NL-${stripped.slice(-10).toUpperCase()}`;
}

function formatPaymentStatusLabel(rawStatus?: string): string {
  const s = cleanOptionalText(rawStatus)?.toUpperCase();
  if (!s || s === 'APPROVED' || s === 'COMPLETED' || s === 'PAID') return 'PAID';
  return s.replace(/_/g, ' ');
}

export function ReceiptModal({
  visible,
  onClose,
  receiptData,
  onNavigateToReceipts,
  onViewCredentials,
}: ReceiptModalProps) {
  const viewShotRef = useRef<ViewShotRef | null>(null);
  const [copiedText, setCopiedText] = useState(false);
  const [exportAction, setExportAction] = useState<'download' | 'share' | null>(null);

  const sanitized = useMemo(() => {
    if (!receiptData) return null;

    const studentName = formatStudentDisplayName(cleanOptionalText(receiptData.studentName));
    const phone = cleanOptionalText(receiptData.phone);
    const aadharNumber = cleanOptionalText(receiptData.aadharNumber);

    const libraryName = cleanOptionalText(receiptData.libraryName) || 'NextLib Study Centre';
    const libraryCode = cleanOptionalText(receiptData.libraryCode);
    const libraryAddress = cleanOptionalText(receiptData.libraryAddress);
    const libraryPhone = cleanOptionalText(receiptData.libraryPhone);
    const logoRaw = cleanOptionalText(receiptData.libraryLogoUrl);
    const libraryLogoUrl = logoRaw ? getFullImageUrl(logoRaw) : undefined;

    const seatNumber = cleanAssignedFacility(receiptData.seatNumber);
    const lockerNumber = cleanAssignedFacility(receiptData.lockerNumber);
    const receiptNo = formatReceiptNumber(receiptData.receiptId);
    const paymentStatus = formatPaymentStatusLabel(receiptData.paymentStatus);
    const paymentMethod = (cleanOptionalText(receiptData.paymentMode) || 'CASH').replace(/_/g, ' ');
    const rawTxn = cleanOptionalText(receiptData.transactionId);
    const transactionId =
      rawTxn && formatReceiptNumber(rawTxn) !== receiptNo && !rawTxn.startsWith('ENROLL-')
        ? rawTxn
        : undefined;

    const baseFee = typeof receiptData.baseFee === 'number' && receiptData.baseFee > 0 ? receiptData.baseFee : 0;
    const seatFee = typeof receiptData.seatFee === 'number' && receiptData.seatFee > 0 ? receiptData.seatFee : 0;
    const lockerFee = typeof receiptData.lockerFee === 'number' && receiptData.lockerFee > 0 ? receiptData.lockerFee : 0;
    const discountAmount =
      typeof receiptData.discountAmount === 'number' && receiptData.discountAmount > 0
        ? receiptData.discountAmount
        : 0;
    const hasLineBreakdown = baseFee > 0 || seatFee > 0 || lockerFee > 0 || discountAmount > 0;
    const totalAmount = Number(receiptData.totalAmount) || 0;
    const outstandingBalance =
      typeof receiptData.outstandingBalance === 'number' && receiptData.outstandingBalance > 0
        ? receiptData.outstandingBalance
        : undefined;

    const shiftTiming =
      receiptData.fromTime && receiptData.toTime
        ? formatShiftTiming(receiptData.fromTime, receiptData.toTime)
        : undefined;
    const durationText =
      cleanOptionalText(receiptData.durationLabel) ||
      (receiptData.monthsCount ? `${receiptData.monthsCount} Month(s)` : undefined);

    return {
      studentName,
      phone,
      aadharNumber,
      libraryName,
      libraryCode,
      libraryAddress,
      libraryPhone,
      libraryLogoUrl,
      seatNumber,
      lockerNumber,
      receiptNo,
      paymentStatus,
      paymentMethod,
      transactionId,
      baseFee,
      seatFee,
      lockerFee,
      discountAmount,
      hasLineBreakdown,
      totalAmount,
      outstandingBalance,
      shiftTiming,
      durationText,
    };
  }, [receiptData]);

  if (!receiptData || !sanitized) return null;

  const buildPlainReceiptText = () => {
    const lines = [
      `${sanitized.libraryName} — Official Fee Receipt`,
      `Receipt No: ${sanitized.receiptNo}`,
      `Payment Date: ${formatDateDMY(receiptData.enrolledDate)}`,
      `Status: ${sanitized.paymentStatus}`,
      '',
      'Student Details:',
      `• Name: ${sanitized.studentName}`,
      sanitized.phone ? `• Phone: ${sanitized.phone}` : '',
      sanitized.aadharNumber ? `• Aadhar No: ${sanitized.aadharNumber}` : '',
      '',
      'Payment & Plan Details:',
      `• Membership Period: ${formatDateDMY(receiptData.fromDate)} to ${formatDateDMY(receiptData.toDate)}`,
      sanitized.shiftTiming ? `• Daily Shift: ${sanitized.shiftTiming}` : '',
      sanitized.durationText ? `• Duration: ${sanitized.durationText}` : '',
      sanitized.seatNumber ? `• Reserved Seat: Seat ${sanitized.seatNumber}` : '',
      sanitized.lockerNumber ? `• Assigned Locker: Locker ${sanitized.lockerNumber}` : '',
      sanitized.transactionId ? `• Reference ID: ${sanitized.transactionId}` : '',
      `• Total Amount Paid: Rs. ${sanitized.totalAmount.toLocaleString('en-IN')}`,
      sanitized.outstandingBalance
        ? `• Outstanding Balance: Rs. ${sanitized.outstandingBalance.toLocaleString('en-IN')}`
        : '',
    ];
    return lines.filter((l) => l !== '').join('\n');
  };

  const captureReceiptImage = async (): Promise<string> => {
    const shot = viewShotRef.current;
    if (!shot || typeof shot.capture !== 'function') {
      throw new Error('Receipt view is still preparing. Please try again.');
    }
    const uri = await shot.capture();
    if (!uri) {
      throw new Error('Unable to generate receipt image.');
    }
    return uri;
  };

  const handleDownloadPng = async () => {
    if (exportAction) return;
    setExportAction('download');
    try {
      const imageUri = await captureReceiptImage();

      if (Platform.OS === 'web') {
        if (typeof document !== 'undefined') {
          const link = document.createElement('a');
          link.href = imageUri;
          link.download = `Fee-Receipt-${sanitized.receiptNo}.png`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          Alert.alert('Downloaded', 'Fee receipt PNG downloaded.');
          return;
        }
      }

      const permission = await MediaLibrary.requestPermissionsAsync(true);
      if (permission.granted || permission.accessPrivileges === 'limited') {
        await MediaLibrary.saveToLibraryAsync(imageUri);
        Alert.alert('Receipt Saved', 'Fee receipt PNG has been saved to your device gallery.');
        return;
      }

      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        Alert.alert(
          'Gallery Access Needed',
          'Gallery permission was not granted. Opening save & share sheet so you can save the PNG file directly.',
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Save / Share PNG',
              onPress: () => {
                Sharing.shareAsync(imageUri, {
                  mimeType: 'image/png',
                  dialogTitle: `Save Fee Receipt (${sanitized.receiptNo})`,
                  UTI: 'public.png',
                }).catch(() => {});
              },
            },
          ]
        );
      } else {
        Alert.alert(
          'Permission Needed',
          'Please allow Photos/Media access in your device settings to save the receipt PNG.'
        );
      }
    } catch (err: any) {
      // Fallback: if Expo Go / Android media library throws permission restriction, offer native file share
      try {
        const imageUri = await captureReceiptImage();
        const canShare = await Sharing.isAvailableAsync();
        if (canShare) {
          await Sharing.shareAsync(imageUri, {
            mimeType: 'image/png',
            dialogTitle: `Save Fee Receipt (${sanitized.receiptNo})`,
            UTI: 'public.png',
          });
          return;
        }
      } catch {
        // Ignore secondary failure and display friendly message below
      }
      Alert.alert('Save Failed', err?.message || 'Unable to export the receipt image right now.');
    } finally {
      setExportAction(null);
    }
  };

  const handleShareImage = async () => {
    if (exportAction) return;
    setExportAction('share');
    try {
      const sharingAvailable = await Sharing.isAvailableAsync();
      if (sharingAvailable) {
        const imageUri = await captureReceiptImage();
        await Sharing.shareAsync(imageUri, {
          mimeType: 'image/png',
          dialogTitle: `Fee Receipt - ${sanitized.studentName}`,
          UTI: 'public.png',
        });
        return;
      }

      await Share.share({
        title: `Fee Receipt - ${sanitized.studentName}`,
        message: buildPlainReceiptText(),
      });
    } catch {
      try {
        await Share.share({
          title: `Fee Receipt - ${sanitized.studentName}`,
          message: buildPlainReceiptText(),
        });
      } catch {
        Alert.alert('Share Unavailable', 'Unable to share the receipt on this device right now.');
      }
    } finally {
      setExportAction(null);
    }
  };

  const handleCopyText = async () => {
    try {
      await Clipboard.setStringAsync(buildPlainReceiptText());
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 2000);
    } catch {
      Alert.alert('Copy Failed', 'Unable to copy receipt summary right now.');
    }
  };

  return (
    <Modal animationType="fade" transparent visible={visible} onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.modalShell}>
          {/* Top bar outside capture area */}
          <View style={styles.modalTopBar}>
            <View style={{ flex: 1 }}>
              <Text style={styles.modalTitle}>Official Fee Receipt</Text>
              <Text style={styles.modalSubtitle}>Review, download PNG, or share with student</Text>
            </View>
            <TouchableOpacity style={styles.closeIconBtn} onPress={onClose} accessibilityLabel="Close receipt">
              <Text style={styles.closeIconText}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.scrollBody}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={true}
          >
            {/* Full-height ViewShot container with clean margin & opaque background for PNG capture */}
            <ViewShot
              ref={viewShotRef}
              options={{ format: 'png', quality: 1, result: 'tmpfile' }}
            >
              <View style={styles.captureBackdrop}>
                <View style={styles.receiptPaper}>
                  <View style={styles.accentBar} />

                  <View style={styles.receiptBody}>
                    {/* INSTITUTION INFORMATION */}
                    <View style={styles.institutionHeader}>
                      <View style={styles.institutionIdentity}>
                        {sanitized.libraryLogoUrl ? (
                          <Image source={{ uri: sanitized.libraryLogoUrl }} style={styles.institutionLogo} />
                        ) : null}
                        <View style={{ flex: 1 }}>
                          <View style={styles.docBadgeRow}>
                            <Text style={styles.docTypeBadge}>FEE RECEIPT</Text>
                            <View style={styles.statusPill}>
                              <Text style={styles.statusPillText}>{sanitized.paymentStatus}</Text>
                            </View>
                          </View>
                        </View>
                      </View>
                    </View>

                    {/* RECEIPT METADATA */}
                    <View style={styles.metaStrip}>
                      <View style={styles.metaCell}>
                        <Text style={styles.metaLabel}>RECEIPT NO.</Text>
                        <Text style={styles.metaValue} selectable>{sanitized.receiptNo}</Text>
                      </View>
                      <View style={[styles.metaCell, styles.metaCellRight]}>
                        <Text style={styles.metaLabel}>PAYMENT DATE</Text>
                        <Text style={styles.metaDateValue}>{formatDateDMY(receiptData.enrolledDate)}</Text>
                      </View>
                    </View>

                    {/* STUDENT INFORMATION (Strictly enrollment-form fields that are populated) */}
                    <View style={styles.sectionBlock}>
                      <Text style={styles.sectionTitle}>STUDENT INFORMATION</Text>
                      <View style={styles.detailsCard}>
                        <View style={styles.detailRow}>
                          <Text style={styles.detailLabel}>Full Name</Text>
                          <Text style={styles.detailValue}>{sanitized.studentName}</Text>
                        </View>
                        {sanitized.phone ? (
                          <View style={[styles.detailRow, styles.detailRowBorder]}>
                            <Text style={styles.detailLabel}>Phone Number</Text>
                            <Text style={styles.detailValue}>{sanitized.phone}</Text>
                          </View>
                        ) : null}
                        {sanitized.aadharNumber ? (
                          <View style={[styles.detailRow, styles.detailRowBorder]}>
                            <Text style={styles.detailLabel}>Aadhar Number</Text>
                            <Text style={styles.detailValue}>{sanitized.aadharNumber}</Text>
                          </View>
                        ) : null}
                      </View>
                    </View>

                    {/* PAYMENT & ENROLLMENT DETAILS */}
                    <View style={styles.sectionBlock}>
                      <Text style={styles.sectionTitle}>PAYMENT DETAILS</Text>
                      <View style={styles.detailsCard}>
                        <View style={styles.detailRow}>
                          <Text style={styles.detailLabel}>Fee Period</Text>
                          <Text style={styles.detailValue}>
                            {formatDateDMY(receiptData.fromDate)} → {formatDateDMY(receiptData.toDate)}
                          </Text>
                        </View>
                        {sanitized.durationText ? (
                          <View style={[styles.detailRow, styles.detailRowBorder]}>
                            <Text style={styles.detailLabel}>Duration</Text>
                            <Text style={styles.detailValue}>{sanitized.durationText}</Text>
                          </View>
                        ) : null}
                        {sanitized.shiftTiming ? (
                          <View style={[styles.detailRow, styles.detailRowBorder]}>
                            <Text style={styles.detailLabel}>Study Slot</Text>
                            <Text style={styles.detailValue}>{sanitized.shiftTiming}</Text>
                          </View>
                        ) : null}
                        {sanitized.seatNumber ? (
                          <View style={[styles.detailRow, styles.detailRowBorder]}>
                            <Text style={styles.detailLabel}>Reserved Seat</Text>
                            <Text style={[styles.detailValue, styles.positiveText]}>
                              Seat {sanitized.seatNumber}
                            </Text>
                          </View>
                        ) : null}
                        {sanitized.lockerNumber ? (
                          <View style={[styles.detailRow, styles.detailRowBorder]}>
                            <Text style={styles.detailLabel}>Assigned Locker</Text>
                            <Text style={[styles.detailValue, styles.positiveText]}>
                              Locker {sanitized.lockerNumber}
                            </Text>
                          </View>
                        ) : null}
                        {sanitized.outstandingBalance ? (
                          <View style={[styles.detailRow, styles.detailRowBorder]}>
                            <Text style={styles.detailLabel}>Outstanding Balance</Text>
                            <Text style={[styles.detailValue, { color: '#D97706' }]}>
                              ₹{sanitized.outstandingBalance.toLocaleString('en-IN')}
                            </Text>
                          </View>
                        ) : null}
                      </View>

                      {/* FEE ITEMIZATION */}
                      <View style={styles.feeTable}>
                        <View style={styles.feeTableHead}>
                          <Text style={styles.feeHeadText}>DESCRIPTION</Text>
                          <Text style={styles.feeHeadText}>AMOUNT</Text>
                        </View>

                        {sanitized.hasLineBreakdown ? (
                          <>
                            {sanitized.baseFee > 0 ? (
                              <View style={styles.feeRow}>
                                <Text style={styles.feeLabel}>Study Centre Membership Fee</Text>
                                <Text style={styles.feeVal}>₹{sanitized.baseFee.toLocaleString('en-IN')}</Text>
                              </View>
                            ) : null}
                            {sanitized.seatFee > 0 ? (
                              <View style={styles.feeRow}>
                                <Text style={styles.feeLabel}>Reserved Seat Fee</Text>
                                <Text style={styles.feeVal}>₹{sanitized.seatFee.toLocaleString('en-IN')}</Text>
                              </View>
                            ) : null}
                            {sanitized.lockerFee > 0 ? (
                              <View style={styles.feeRow}>
                                <Text style={styles.feeLabel}>Locker Rental Fee</Text>
                                <Text style={styles.feeVal}>₹{sanitized.lockerFee.toLocaleString('en-IN')}</Text>
                              </View>
                            ) : null}
                            {sanitized.discountAmount > 0 ? (
                              <View style={styles.feeRow}>
                                <Text style={[styles.feeLabel, { color: '#15803D' }]}>Referral Discount</Text>
                                <Text style={[styles.feeVal, { color: '#15803D' }]}>
                                  -₹{sanitized.discountAmount.toLocaleString('en-IN')}
                                </Text>
                              </View>
                            ) : null}
                          </>
                        ) : (
                          <View style={styles.feeRow}>
                            <Text style={styles.feeLabel}>Enrollment & Membership Fee</Text>
                            <Text style={styles.feeVal}>₹{sanitized.totalAmount.toLocaleString('en-IN')}</Text>
                          </View>
                        )}

                        {/* TOTAL SUMMARY */}
                        <View style={styles.totalRow}>
                          <Text style={styles.totalLabel}>Total Amount Paid</Text>
                          <Text style={styles.totalVal}>₹{sanitized.totalAmount.toLocaleString('en-IN')}</Text>
                        </View>
                      </View>
                    </View>
                  </View>
                </View>
              </View>
            </ViewShot>
          </ScrollView>

          {/* ACTION CONTROLS (Excluded from PNG capture) */}
          <View style={styles.actionsContainer}>
            <View style={styles.btnGrid}>
              <TouchableOpacity
                style={[styles.primaryBtn, exportAction !== null && styles.btnDisabled]}
                onPress={handleShareImage}
                disabled={exportAction !== null}
              >
                {exportAction === 'share' ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.primaryBtnText}>Share Receipt</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 20,
  },
  modalShell: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    maxHeight: '92%',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  modalTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  modalTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  modalSubtitle: { fontSize: 12, color: '#64748B', marginTop: 2 },
  closeIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeIconText: { fontSize: 15, fontWeight: '700', color: '#475569' },

  scrollBody: { flexShrink: 1, backgroundColor: '#F1F5F9' },
  scrollContent: { flexGrow: 1 },

  captureBackdrop: {
    backgroundColor: '#F1F5F9',
    padding: 12,
  },
  receiptPaper: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    overflow: 'hidden',
  },
  accentBar: {
    height: 5,
    backgroundColor: '#1E40AF',
    width: '100%',
  },
  receiptBody: {
    padding: 16,
  },

  institutionHeader: {
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  institutionIdentity: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  institutionLogo: {
    width: 42,
    height: 42,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  docBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  docTypeBadge: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: '#1E40AF',
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  statusPill: {
    backgroundColor: '#DCFCE7',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#166534',
    letterSpacing: 0.4,
  },
  institutionName: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    lineHeight: 22,
  },
  institutionMeta: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 2,
    lineHeight: 16,
  },

  metaStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    padding: 10,
    marginTop: 12,
  },
  metaCell: { flex: 1 },
  metaCellRight: { alignItems: 'flex-end' },
  metaLabel: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 0.5,
  },
  metaValue: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 2,
  },
  metaDateValue: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#1E40AF',
    marginTop: 2,
  },

  sectionBlock: { marginTop: 14 },
  sectionTitle: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#475569',
    letterSpacing: 0.7,
    marginBottom: 6,
  },
  detailsCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  detailRowBorder: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  detailLabel: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
    flexShrink: 0,
  },
  detailValue: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
    flex: 1,
    textAlign: 'right',
  },
  positiveText: { color: '#15803D' },

  feeTable: {
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    overflow: 'hidden',
  },
  feeTableHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  feeHeadText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.5,
  },
  feeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  feeLabel: { fontSize: 12, color: '#334155', flex: 1 },
  feeVal: { fontSize: 12, fontWeight: '700', color: '#0F172A', flexShrink: 0 },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  totalLabel: { fontSize: 13, fontWeight: '800', color: '#1E3A8A' },
  totalVal: { fontSize: 17, fontWeight: '900', color: '#1E3A8A' },

  confirmationBox: {
    marginTop: 14,
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 8,
    padding: 10,
  },
  confirmationTitle: { fontSize: 11.5, fontWeight: '800', color: '#166534' },
  confirmationSub: { fontSize: 11, color: '#15803D', marginTop: 2, lineHeight: 15 },

  actionsContainer: {
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    gap: 8,
  },
  btnGrid: { flexDirection: 'row', gap: 8 },
  primaryBtn: {
    flex: 1,
    backgroundColor: '#2563EB',
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  downloadBtn: {
    flex: 1,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  downloadBtnText: { color: '#1D4ED8', fontWeight: '800', fontSize: 13 },
  btnDisabled: { opacity: 0.6 },
  footerBtns: { flexDirection: 'row', gap: 8 },
  secondaryBtn: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: { color: '#334155', fontWeight: '700', fontSize: 12 },
  closeBtn: {
    paddingHorizontal: 18,
    backgroundColor: '#E2E8F0',
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: { color: '#0F172A', fontWeight: '800', fontSize: 12 },
});
