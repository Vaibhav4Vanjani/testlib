import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  Alert,
  Share,
  RefreshControl,
} from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../src/services/api.client';
import { HamburgerMenu } from '../../src/components/HamburgerMenu';
import { LOCAL_ADMIN_MENU } from '../../src/constants/menuItems';
import { ReceiptModal, formatReceiptNumber, type IReceiptData } from '../../src/components/ReceiptModal';
import { DatePickerModal } from '../../src/components/DatePickerModal';
import { formatDateDMY, formatDisplayDate, formatShiftTiming } from '../../src/utils/dates';
import { useDebounce } from '../../src/hooks/useDebounce';
import { getFriendlyErrorMessage } from '../../src/utils/errorMessages';
import { formatStudentDisplayName } from '../../src/utils/formatting';

export default function AdminReceiptsScreen() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 250);

  // View Receipt Modal
  const [selectedReceipt, setSelectedReceipt] = useState<IReceiptData | null>(null);
  const [receiptModalVisible, setReceiptModalVisible] = useState(false);

  // Edit Enrolled Date Modal
  const [dateModalVisible, setDateModalVisible] = useState(false);
  const [showEnrolledDatePicker, setShowEnrolledDatePicker] = useState(false);
  const [selectedForDateEdit, setSelectedForDateEdit] = useState<any | null>(null);
  const [newEnrolledDate, setNewEnrolledDate] = useState('');
  const [updatingDate, setUpdatingDate] = useState(false);

  const {
    data: receipts = [],
    isLoading,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: ['admin-receipts'],
    queryFn: async ({ signal }) => {
      const res = await apiRequest('/admin/receipts', { signal });
      if (!res.success) throw new Error(getFriendlyErrorMessage(res.error, 'load'));
      return res.data || [];
    },
    staleTime: 20 * 1000,
  });

  const filteredReceipts = useMemo(() => {
    if (!debouncedSearch.trim()) return receipts;
    const q = debouncedSearch.toLowerCase().trim();
    return (receipts || []).filter(
      (r: any) =>
        r.studentName?.toLowerCase().includes(q) ||
        r.phone?.includes(q) ||
        r.studentIdCardNo?.toLowerCase().includes(q) ||
        String(r.receiptId || '').toLowerCase().includes(q)
    );
  }, [receipts, debouncedSearch]);

  const stats = useMemo(() => {
    const totalCount = receipts.length;
    const totalRevenue = receipts.reduce((acc: number, r: any) => acc + (Number(r.amount) || 0), 0);
    const withSeats = receipts.filter(
      (r: any) => r.seatNumber && r.seatNumber !== 'None' && r.seatNumber !== 'Unreserved'
    ).length;
    return { totalCount, totalRevenue, withSeats };
  }, [receipts]);

  const toReceiptData = (r: any): IReceiptData => ({
    receiptId: r.receiptId,
    studentName: r.studentName,
    phone: r.phone,
    aadharNumber: r.aadharNumber,
    enrolledDate: r.enrolledDate,
    fromDate: r.fromDate,
    toDate: r.toDate,
    fromTime: r.fromTime,
    toTime: r.toTime,
    shiftHours: r.shiftHours,
    monthsCount: r.monthsCount,
    seatNumber: r.seatNumber,
    lockerNumber: r.lockerNumber,
    totalAmount: Number(r.amount) || 0,
    paymentMode: r.paymentMethod || 'CASH',
    paymentStatus: r.paymentStatus || 'APPROVED',
    transactionId: r.paymentId ? String(r.paymentId) : undefined,
    libraryName: r.libraryName || 'NextLib Study Centre',
    libraryCode: r.libraryCode,
    libraryAddress: r.libraryAddress,
    libraryPhone: r.libraryPhone,
    libraryLogoUrl: r.libraryLogoUrl,
  });

  const handleOpenReceipt = (r: any) => {
    setSelectedReceipt(toReceiptData(r));
    setReceiptModalVisible(true);
  };

  const handleQuickShare = async (r: any) => {
    try {
      const seatTxt = r.seatNumber && !['None', 'Unreserved', 'N/A'].includes(r.seatNumber) ? `Seat ${r.seatNumber}` : '';
      const lockerTxt = r.lockerNumber && !['None', 'N/A'].includes(r.lockerNumber) ? `Locker ${r.lockerNumber}` : '';
      const msg = [
        `${r.libraryName || 'NextLib Study Centre'} — Official Fee Receipt`,
        `Receipt No: ${formatReceiptNumber(r.receiptId)}`,
        `Student: ${r.studentName}${r.phone && r.phone !== 'N/A' ? ` (${r.phone})` : ''}`,
        r.aadharNumber ? `Aadhar: ${r.aadharNumber}` : '',
        `Payment Date: ${formatDateDMY(r.enrolledDate)}`,
        `Membership: ${formatDateDMY(r.fromDate)} to ${formatDateDMY(r.toDate)}`,
        r.fromTime && r.toTime ? `Shift: ${formatShiftTiming(r.fromTime, r.toTime)}` : '',
        seatTxt ? `Seat: ${seatTxt}` : '',
        lockerTxt ? `Locker: ${lockerTxt}` : '',
        `Amount Paid (${(r.paymentMethod || 'CASH').replace(/_/g, ' ')}): Rs. ${(Number(r.amount) || 0).toLocaleString('en-IN')}`,
      ].filter(Boolean).join('\n');
      await Share.share({ title: `Receipt - ${r.studentName}`, message: msg });
    } catch (e: any) {
      Alert.alert('Share Error', e?.message || 'Unable to share receipt');
    }
  };

  const handleOpenEditDate = (r: any) => {
    setSelectedForDateEdit(r);
    const raw = r.enrolledDate || r.fromDate || r.createdAt;
    if (raw) {
      const d = new Date(raw);
      if (!isNaN(d.getTime())) {
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        setNewEnrolledDate(`${yyyy}-${mm}-${dd}`);
      } else {
        setNewEnrolledDate('');
      }
    } else {
      setNewEnrolledDate('');
    }
    setDateModalVisible(true);
  };

  const handleSaveEnrolledDate = async () => {
    if (!selectedForDateEdit || !newEnrolledDate.trim()) {
      Alert.alert('Validation Error', 'Please enter a valid enrollment date (YYYY-MM-DD or DD-MM-YYYY).');
      return;
    }

    setUpdatingDate(true);
    try {
      const res = await apiRequest(
        `/admin/students/${selectedForDateEdit.studentProfileId}/enrollment-date`,
        'PATCH',
        { enrolledDate: newEnrolledDate.trim() }
      );

      if (res.success) {
        Alert.alert('Updated! 🎉', `Enrollment date updated for ${selectedForDateEdit.studentName}.`);
        setDateModalVisible(false);
        setSelectedForDateEdit(null);
        queryClient.invalidateQueries({ queryKey: ['admin-receipts'] });
        queryClient.invalidateQueries({ queryKey: ['admin-students'] });
      } else {
        Alert.alert('Error', res.error?.message || 'Failed to update enrollment date');
      }
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Error updating date');
    } finally {
      setUpdatingDate(false);
    }
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <HamburgerMenu title="Enrollment Fee Receipts" role="LIBRARY_ADMIN" items={LOCAL_ADMIN_MENU} />

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { refetch(); }} />}
      >

        {/* Search Input */}
        <TextInput
          style={styles.searchInput}
          placeholder="🔍 Search by student name, phone, ID card, receipt no..."
          placeholderTextColor="#64748B"
          value={search}
          onChangeText={setSearch}
        />

        {filteredReceipts.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No enrollment receipts found.</Text>
          </View>
        ) : (
          filteredReceipts.map((r: any) => (
            <TouchableOpacity
              key={r.studentProfileId || r.receiptId}
              style={styles.card}
              onPress={() => handleOpenReceipt(r)}
              activeOpacity={0.8}
            >
              <View style={styles.cardHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.studentName} numberOfLines={2}>{formatStudentDisplayName(r.studentName)}</Text>
                  <Text style={styles.metaText}>
                    {r.phone}
                  </Text>
                </View>
                <View style={styles.amountBadge}>
                  <Text style={styles.amountText}>₹{(Number(r.amount) || 0).toLocaleString()}</Text>
                  <Text style={styles.methodText}>{r.paymentMethod || 'CASH'}</Text>
                </View>
              </View>

              <View style={styles.detailRow}>
                <Text style={styles.detailChip}>📅 Enrolled: {formatDateDMY(r.enrolledDate)}</Text>
                <Text style={styles.detailChip}>
                  📆 {formatDateDMY(r.fromDate)} → {formatDateDMY(r.toDate)}
                </Text>
              </View>

              <View style={styles.detailRow}>
                <Text style={styles.detailChip}>⏰ {formatShiftTiming(r.fromTime, r.toTime)}</Text>
                {r.seatNumber && r.seatNumber !== 'None' ? (
                  <Text style={[styles.detailChip, { color: '#16A34A', fontWeight: '700' }]}>
                    🪑 Seat {r.seatNumber}
                  </Text>
                ) : null}
                {r.lockerNumber && r.lockerNumber !== 'None' ? (
                  <Text style={[styles.detailChip, { color: '#4F46E5', fontWeight: '700' }]}>
                    🔒 {r.lockerNumber}
                  </Text>
                ) : null}
              </View>

              <View style={styles.actionRow}>
                <TouchableOpacity style={styles.viewBtn} onPress={() => handleOpenReceipt(r)}>
                  <Text style={styles.viewBtnText}>👁️ View Receipt</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.shareBtn} onPress={() => handleQuickShare(r)}>
                  <Text style={styles.shareBtnText}>📤 Share</Text>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      {/* Receipt Preview Modal */}
      <ReceiptModal
        visible={receiptModalVisible}
        onClose={() => setReceiptModalVisible(false)}
        receiptData={selectedReceipt}
      />

      {/* Update Enrolled Date Modal */}
      <Modal
        animationType="slide"
        transparent
        visible={dateModalVisible}
        onRequestClose={() => {
          if (showEnrolledDatePicker) {
            setShowEnrolledDatePicker(false);
          } else {
            setDateModalVisible(false);
          }
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Edit Student Enrolled Date</Text>
            <Text style={styles.modalSub}>
              {selectedForDateEdit?.studentName} ({selectedForDateEdit?.studentIdCardNo})
            </Text>

            <Text style={styles.inputLabel}>Enrolled Date *</Text>
            <TouchableOpacity
              style={[styles.input, { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE', paddingVertical: 12 }]}
              onPress={() => setShowEnrolledDatePicker(true)}
              activeOpacity={0.8}
            >
              <Text style={{ fontSize: 14, fontWeight: '800', color: '#1E3A8A' }}>
                📅 {newEnrolledDate ? formatDisplayDate(newEnrolledDate) : 'Select Enrolled Date'}
              </Text>
              {newEnrolledDate ? (
                <Text style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>{newEnrolledDate}</Text>
              ) : null}
            </TouchableOpacity>

            <View style={styles.modalBtnRow}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => {
                  setShowEnrolledDatePicker(false);
                  setDateModalVisible(false);
                }}
                disabled={updatingDate}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveBtn, updatingDate && { opacity: 0.6 }]}
                onPress={handleSaveEnrolledDate}
                disabled={updatingDate}
              >
                {updatingDate ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.saveBtnText}>Save Date</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
          <DatePickerModal
            inline
            visible={showEnrolledDatePicker}
            title="Select Enrolled Date"
            value={newEnrolledDate}
            onSelect={(picked) => setNewEnrolledDate(picked)}
            onClose={() => setShowEnrolledDatePicker(false)}
          />
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  loadingContainer: { flex: 1, backgroundColor: '#F8FAFC', justifyContent: 'center', alignItems: 'center' },
  content: { padding: 16, paddingBottom: 40 },
  headerTitle: { fontSize: 22, fontWeight: '800', color: '#0F172A' },
  subTitle: { fontSize: 13, color: '#64748B', marginTop: 2, marginBottom: 14 },
  statsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 },
  statCard: {
    flex: 1,
    minWidth: 96,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  statLabel: { fontSize: 11, color: '#64748B', fontWeight: '700' },
  statVal: { fontSize: 17, fontWeight: '900', marginTop: 4 },
  searchInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: '#0F172A',
    marginBottom: 14,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyText: { color: '#64748B', fontSize: 14 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  studentName: { fontSize: 16, fontWeight: '800', color: '#0F172A', flexShrink: 1 },
  metaText: { fontSize: 12, color: '#64748B', marginTop: 2, flexShrink: 1 },
  amountBadge: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignItems: 'flex-end',
  },
  amountText: { fontSize: 14, fontWeight: '900', color: '#16A34A' },
  methodText: { fontSize: 10, fontWeight: '700', color: '#15803D' },
  detailRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 8 },
  detailChip: { fontSize: 11.5, color: '#475569' },
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  viewBtn: { flex: 1, backgroundColor: '#EFF6FF', paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  viewBtnText: { fontSize: 12, fontWeight: '800', color: '#1D4ED8' },
  editDateBtn: { flex: 1, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  editDateBtnText: { fontSize: 12, fontWeight: '700', color: '#334155' },
  shareBtn: { backgroundColor: '#F1F5F9', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  shareBtnText: { fontSize: 12, fontWeight: '700', color: '#0F172A' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.7)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  modalSub: { fontSize: 13, color: '#64748B', marginTop: 2, marginBottom: 14 },
  inputLabel: { fontSize: 12.5, fontWeight: '700', color: '#334155', marginBottom: 6 },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: '#0F172A',
    marginBottom: 16,
  },
  modalBtnRow: { flexDirection: 'row', gap: 10 },
  cancelBtn: { flex: 1, backgroundColor: '#F1F5F9', paddingVertical: 12, borderRadius: 10, alignItems: 'center' },
  cancelBtnText: { color: '#475569', fontWeight: '700' },
  saveBtn: { flex: 1, backgroundColor: '#2563EB', paddingVertical: 12, borderRadius: 10, alignItems: 'center' },
  saveBtnText: { color: '#FFFFFF', fontWeight: '800' },
});
