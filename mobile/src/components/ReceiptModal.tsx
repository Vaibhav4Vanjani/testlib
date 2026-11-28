import React, { useState } from 'react';
import {
  View,
  Text,
  Modal,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Share,
  Alert,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { formatDateDMY, formatShiftTiming } from '../utils/dates';

export interface IReceiptData {
  receiptId: string;
  studentName: string;
  phone: string;
  email?: string;
  password?: string;
  studentIdCardNo: string;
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
  paymentMode: string;
  libraryName: string;
  libraryCode?: string;
  libraryAddress?: string;
  libraryPhone?: string;
}

interface ReceiptModalProps {
  visible: boolean;
  onClose: () => void;
  receiptData: IReceiptData | null;
  onNavigateToReceipts?: () => void;
}

export function ReceiptModal({
  visible,
  onClose,
  receiptData,
  onNavigateToReceipts,
}: ReceiptModalProps) {
  const [copiedKey, setCopiedKey] = useState<'all' | 'pass' | null>(null);

  if (!receiptData) return null;

  const buildPlainReceiptText = () => {
    const lines = [
      `=== ${receiptData.libraryName || 'NextLib'} — Official Enrollment Fee Receipt ===`,
      `Receipt No: ${receiptData.receiptId}`,
      `Enrolled Date: ${formatDateDMY(receiptData.enrolledDate)}`,
      '',
      `Student Name: ${receiptData.studentName}`,
      `Phone: ${receiptData.phone}`,
      `Student ID: ${receiptData.studentIdCardNo || 'N/A'}`,
      receiptData.email ? `Login Email: ${receiptData.email}` : '',
      receiptData.password ? `Initial Password: ${receiptData.password}` : '',
      receiptData.aadharNumber ? `Aadhar No: ${receiptData.aadharNumber}` : '',
      '',
      `Membership Dates: ${formatDateDMY(receiptData.fromDate)} to ${formatDateDMY(receiptData.toDate)}`,
      `Daily Shift: ${formatShiftTiming(receiptData.fromTime, receiptData.toTime)}`,
      `Duration: ${receiptData.durationLabel || `${receiptData.monthsCount || 1} Month(s)`}`,
      `Seat: ${receiptData.seatNumber && receiptData.seatNumber !== 'None' ? `Seat ${receiptData.seatNumber}` : 'Unreserved'}`,
      `Locker: ${receiptData.lockerNumber && receiptData.lockerNumber !== 'None' ? `Locker ${receiptData.lockerNumber}` : 'None'}`,
      '',
      `Total Paid (${(receiptData.paymentMode || 'CASH').replace(/_/g, ' ')}): Rs. ${(receiptData.totalAmount || 0).toLocaleString()}`,
      'Status: PAID & ACTIVE',
    ];
    return lines.filter((l) => l !== '').join('\n');
  };

  const handleCopyAll = async () => {
    await Clipboard.setStringAsync(buildPlainReceiptText());
    setCopiedKey('all');
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleCopyPassword = async () => {
    if (!receiptData.password) return;
    await Clipboard.setStringAsync(receiptData.password);
    setCopiedKey('pass');
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleShare = async () => {
    try {
      await Share.share({
        title: `Enrollment Receipt - ${receiptData.studentName}`,
        message: buildPlainReceiptText(),
      });
    } catch (e: any) {
      Alert.alert('Share Error', e?.message || 'Unable to share receipt');
    }
  };

  return (
    <Modal animationType="fade" transparent visible={visible} onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.headerBanner}>
            <Text style={styles.bannerTitle}>🎉 Enrollment & Fee Receipt</Text>
            <Text style={styles.bannerSub}>Official fee receipt generated. Copy or share with student.</Text>
          </View>

          <ScrollView style={styles.scrollBody} showsVerticalScrollIndicator={false}>
            {/* Library & Receipt Header */}
            <View style={styles.libBox}>
              <View style={{ flex: 1 }}>
                <Text style={styles.verifiedTag}>NEXTLIB VERIFIED RECEIPT</Text>
                <Text style={styles.libName}>{receiptData.libraryName || 'NextLib Study Center'}</Text>
                {receiptData.libraryCode ? <Text style={styles.libMeta}>Code: {receiptData.libraryCode}</Text> : null}
                {receiptData.libraryAddress && receiptData.libraryAddress !== 'N/A' ? (
                  <Text style={styles.libMeta}>{receiptData.libraryAddress}</Text>
                ) : null}
                {receiptData.libraryPhone && receiptData.libraryPhone !== 'N/A' ? (
                  <Text style={styles.libMeta}>📞 {receiptData.libraryPhone}</Text>
                ) : null}
              </View>
              <View style={styles.receiptNoBox}>
                <Text style={styles.smallLabel}>RECEIPT NO</Text>
                <Text style={styles.receiptNoVal} numberOfLines={1}>
                  {String(receiptData.receiptId).slice(-14)}
                </Text>
                <Text style={[styles.smallLabel, { marginTop: 6 }]}>ENROLLED DATE</Text>
                <Text style={styles.enrolledDateVal}>📅 {formatDateDMY(receiptData.enrolledDate)}</Text>
              </View>
            </View>

            {/* 1. Student Details */}
            <Text style={styles.sectionHeader}>1. STUDENT DETAILS</Text>
            <View style={styles.infoBox}>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Full Name</Text>
                <Text style={styles.infoVal}>{receiptData.studentName}</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Phone</Text>
                <Text style={styles.infoVal}>📞 {receiptData.phone}</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Student ID Card</Text>
                <Text style={[styles.infoVal, { color: '#4F46E5' }]}>{receiptData.studentIdCardNo || 'N/A'}</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Aadhar Card</Text>
                <Text style={styles.infoVal}>{receiptData.aadharNumber || 'N/A'}</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Login Email / ID</Text>
                <Text style={styles.infoVal}>{receiptData.email || `${receiptData.phone}@nextlib.com`}</Text>
              </View>
              {receiptData.password ? (
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Initial Password</Text>
                  <TouchableOpacity onPress={handleCopyPassword} style={styles.passBadge}>
                    <Text style={styles.passText}>
                      {receiptData.password} {copiedKey === 'pass' ? '✓' : '📋'}
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </View>

            {/* 2. Shift & Reservations */}
            <Text style={styles.sectionHeader}>2. SHIFT TIMING & RESERVATIONS</Text>
            <View style={styles.infoBox}>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Membership Dates</Text>
                <Text style={styles.infoVal}>
                  {formatDateDMY(receiptData.fromDate)} → {formatDateDMY(receiptData.toDate)}
                </Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Daily Shift</Text>
                <Text style={styles.infoVal}>⏰ {formatShiftTiming(receiptData.fromTime, receiptData.toTime)}</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Duration</Text>
                <Text style={styles.infoVal}>
                  {receiptData.durationLabel || `${receiptData.monthsCount || 1} Month(s)`}
                </Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Assigned Seat</Text>
                <Text
                  style={[
                    styles.infoVal,
                    { color: receiptData.seatNumber && receiptData.seatNumber !== 'None' ? '#16A34A' : '#64748B' },
                  ]}
                >
                  🪑 {receiptData.seatNumber && receiptData.seatNumber !== 'None' ? `Seat ${receiptData.seatNumber}` : 'Unreserved'}
                </Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Assigned Locker</Text>
                <Text
                  style={[
                    styles.infoVal,
                    { color: receiptData.lockerNumber && receiptData.lockerNumber !== 'None' ? '#16A34A' : '#64748B' },
                  ]}
                >
                  🔒 {receiptData.lockerNumber && receiptData.lockerNumber !== 'None' ? `Locker ${receiptData.lockerNumber}` : 'None'}
                </Text>
              </View>
            </View>

            {/* 3. Fee Breakdown */}
            <Text style={styles.sectionHeader}>3. FEE BREAKDOWN & PAYMENT</Text>
            <View style={styles.feeBox}>
              {receiptData.baseFee !== undefined && receiptData.baseFee > 0 ? (
                <View style={styles.feeRow}>
                  <Text style={styles.feeLabel}>Base Library Shift Fee</Text>
                  <Text style={styles.feeVal}>₹{receiptData.baseFee.toLocaleString()}</Text>
                </View>
              ) : null}
              {receiptData.seatFee !== undefined && receiptData.seatFee > 0 ? (
                <View style={styles.feeRow}>
                  <Text style={styles.feeLabel}>Seat Reservation Surcharge</Text>
                  <Text style={styles.feeVal}>₹{receiptData.seatFee.toLocaleString()}</Text>
                </View>
              ) : null}
              {receiptData.lockerFee !== undefined && receiptData.lockerFee > 0 ? (
                <View style={styles.feeRow}>
                  <Text style={styles.feeLabel}>Locker Rental Surcharge</Text>
                  <Text style={styles.feeVal}>₹{receiptData.lockerFee.toLocaleString()}</Text>
                </View>
              ) : null}
              {receiptData.discountAmount !== undefined && receiptData.discountAmount > 0 ? (
                <View style={styles.feeRow}>
                  <Text style={[styles.feeLabel, { color: '#DC2626' }]}>Referral Coupon Discount</Text>
                  <Text style={[styles.feeVal, { color: '#DC2626' }]}>-₹{receiptData.discountAmount.toLocaleString()}</Text>
                </View>
              ) : null}
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>
                  TOTAL PAID ({(receiptData.paymentMode || 'CASH').replace(/_/g, ' ')})
                </Text>
                <Text style={styles.totalVal}>₹{(receiptData.totalAmount || 0).toLocaleString()}</Text>
              </View>
            </View>
          </ScrollView>

          <View style={styles.btnGrid}>
            <TouchableOpacity style={styles.primaryBtn} onPress={handleShare}>
              <Text style={styles.primaryBtnText}>📤 Share Receipt</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.copyBtn} onPress={handleCopyAll}>
              <Text style={styles.copyBtnText}>{copiedKey === 'all' ? '✓ Copied!' : '📋 Copy Receipt'}</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.footerBtns}>
            {onNavigateToReceipts ? (
              <TouchableOpacity style={styles.secondaryBtn} onPress={onNavigateToReceipts}>
                <Text style={styles.secondaryBtnText}>📄 View All Receipts</Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
              <Text style={styles.closeBtnText}>Done / Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.78)', justifyContent: 'center', padding: 14 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    maxHeight: '90%',
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  headerBanner: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    marginBottom: 12,
  },
  bannerTitle: { fontSize: 16, fontWeight: '900', color: '#166534' },
  bannerSub: { fontSize: 11.5, color: '#475569', textAlign: 'center', marginTop: 2 },
  scrollBody: { maxHeight: 420 },
  libBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    paddingBottom: 12,
    borderBottomWidth: 1.5,
    borderBottomColor: '#F1F5F9',
  },
  verifiedTag: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#4F46E5',
    backgroundColor: '#EEF2FF',
    alignSelf: 'flex-start',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginBottom: 4,
  },
  libName: { fontSize: 15, fontWeight: '900', color: '#0F172A' },
  libMeta: { fontSize: 11, color: '#64748B', marginTop: 1 },
  receiptNoBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    padding: 8,
    alignItems: 'flex-end',
    maxWidth: 145,
  },
  smallLabel: { fontSize: 9, fontWeight: '700', color: '#64748B' },
  receiptNoVal: { fontSize: 11, fontWeight: '800', color: '#0F172A', marginTop: 1 },
  enrolledDateVal: { fontSize: 11.5, fontWeight: '900', color: '#4F46E5', marginTop: 1 },
  sectionHeader: { fontSize: 11, fontWeight: '800', color: '#4F46E5', marginTop: 12, marginBottom: 6 },
  infoBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    padding: 10,
    gap: 6,
  },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  infoLabel: { fontSize: 11.5, color: '#64748B', fontWeight: '600' },
  infoVal: { fontSize: 12, fontWeight: '700', color: '#0F172A', flexShrink: 1, textAlign: 'right' },
  passBadge: { backgroundColor: '#EEF2FF', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  passText: { fontSize: 12.5, fontWeight: '800', color: '#4F46E5' },
  feeBox: { borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 10, overflow: 'hidden', marginBottom: 6 },
  feeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  feeLabel: { fontSize: 12, color: '#475569' },
  feeVal: { fontSize: 12, fontWeight: '700', color: '#0F172A' },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  totalLabel: { fontSize: 12, fontWeight: '800', color: '#4338CA' },
  totalVal: { fontSize: 16, fontWeight: '900', color: '#4338CA' },
  btnGrid: { flexDirection: 'row', gap: 8, marginTop: 12 },
  primaryBtn: { flex: 1, backgroundColor: '#2563EB', paddingVertical: 11, borderRadius: 10, alignItems: 'center' },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  copyBtn: { flex: 1, backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE', paddingVertical: 11, borderRadius: 10, alignItems: 'center' },
  copyBtnText: { color: '#1D4ED8', fontWeight: '800', fontSize: 13 },
  footerBtns: { flexDirection: 'row', gap: 8, marginTop: 8 },
  secondaryBtn: { flex: 1, backgroundColor: '#F1F5F9', paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
  secondaryBtnText: { color: '#334155', fontWeight: '700', fontSize: 12.5 },
  closeBtn: { flex: 1, backgroundColor: '#E2E8F0', paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
  closeBtnText: { color: '#0F172A', fontWeight: '800', fontSize: 12.5 },
});
