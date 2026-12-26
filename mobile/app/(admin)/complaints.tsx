import * as React from 'react';
import { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Modal,
  RefreshControl,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../src/services/api.client';
import { HamburgerMenu } from '../../src/components/HamburgerMenu';
import { LOCAL_ADMIN_MENU } from '../../src/constants/menuItems';
import { ERP_COLORS, ERP_RADIUS, ERP_SHADOWS } from '../../src/constants/theme';
import { getFriendlyErrorMessage } from '../../src/utils/errorMessages';
import { formatStudentDisplayName } from '../../src/utils/formatting';
import { ErrorStateCard, EmptyStateCard } from '../../src/components/FeedbackStates';
import { useDebounce } from '../../src/hooks/useDebounce';

export default function AdminComplaintsScreen() {
  const queryClient = useQueryClient();
  const [selectedTicket, setSelectedTicket] = useState<any>(null);
  const [selectedStatus, setSelectedStatus] = useState<'OPEN' | 'IN_PROGRESS' | 'RESOLVED'>('IN_PROGRESS');
  const [resolutionText, setResolutionText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 250);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'OPEN' | 'IN_PROGRESS' | 'RESOLVED'>('ALL');

  const { data: complaints = [], isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ['admin-library-complaints'],
    queryFn: async ({ signal }) => {
      const res = await apiRequest('/complaints/library-complaints', { signal });
      if (!res.success) throw new Error(getFriendlyErrorMessage(res.error, 'load'));
      return res.data || [];
    },
    staleTime: 20 * 1000,
  });

  const filteredComplaints = useMemo(() => {
    return (complaints || []).filter((t: any) => {
      if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
      if (!debouncedSearch.trim()) return true;
      const q = debouncedSearch.toLowerCase().trim();
      const sName = t.studentId?.userId?.fullName || '';
      const sPhone = t.studentId?.userId?.phone || '';
      return (
        t.title?.toLowerCase().includes(q) ||
        t.description?.toLowerCase().includes(q) ||
        t.category?.toLowerCase().includes(q) ||
        sName.toLowerCase().includes(q) ||
        sPhone.includes(q)
      );
    });
  }, [complaints, statusFilter, debouncedSearch]);

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status, adminResponse }: { id: string; status: string; adminResponse?: string }) => {
      const res = await apiRequest(`/complaints/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, adminResponse }),
      });
      if (!res.success) throw new Error(getFriendlyErrorMessage(res.error, 'submit'));
      return res.data;
    },
    onSuccess: () => {
      Alert.alert('Updated', 'Complaint status and resolution note saved.');
      setSelectedTicket(null);
      setResolutionText('');
      queryClient.invalidateQueries({ queryKey: ['admin-library-complaints'] });
    },
    onError: (err: any) => {
      Alert.alert('Unable to Update', getFriendlyErrorMessage(err, 'submit'));
    },
  });

  const handleOpenModal = (ticket: any) => {
    setSelectedTicket(ticket);
    setSelectedStatus(
      ticket.status === 'RESOLVED' ? 'RESOLVED' : ticket.status === 'IN_PROGRESS' ? 'IN_PROGRESS' : 'IN_PROGRESS'
    );
    setResolutionText(ticket.adminResponse || '');
  };

  return (
    <View style={styles.container}>
      <HamburgerMenu title="Student Complaints" role="LIBRARY_ADMIN" items={LOCAL_ADMIN_MENU} />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { refetch(); }} />}
      >
        <TextInput
          style={styles.searchInput}
          placeholder="Search by student, title, or category..."
          placeholderTextColor={ERP_COLORS.textSubtle}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />

        <View style={styles.filterRow}>
          {(['ALL', 'OPEN', 'IN_PROGRESS', 'RESOLVED'] as const).map((st) => {
            const active = statusFilter === st;
            return (
              <TouchableOpacity
                key={st}
                onPress={() => setStatusFilter(st)}
                style={[styles.filterChip, active && styles.filterChipActive]}
              >
                <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                  {st.replace('_', ' ')}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {isError ? (
          <ErrorStateCard
            message={getFriendlyErrorMessage(error, 'load')}
            onRetry={() => { refetch(); }}
          />
        ) : undefined}

        {isLoading ? (
          <ActivityIndicator size="large" color={ERP_COLORS.primary} style={{ marginTop: 40 }} />
        ) : filteredComplaints?.length === 0 ? (
          <EmptyStateCard
            icon="check-circle-outline"
            title="No matching complaint tickets"
            subtitle="Complaints reported by students will appear here."
          />
        ) : (
          filteredComplaints?.map((ticket: any) => {
            const tagColors = getTagColor(ticket.status);
            return (
              <View key={ticket._id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <Text style={styles.ticketCat}>[{ticket.category}] {ticket.title}</Text>
                  <View style={[styles.statusTag, { backgroundColor: tagColors.backgroundColor, borderColor: tagColors.borderColor }]}>
                    <Text style={[styles.statusTagText, { color: tagColors.color }]}>
                      {String(ticket.status || '').replace('_', ' ')}
                    </Text>
                  </View>
                </View>

                <Text style={styles.studentInfo}>
                  {formatStudentDisplayName(ticket.studentId?.userId?.fullName)} • {ticket.studentId?.userId?.phone || 'No phone'}
                </Text>
                <Text style={styles.ticketDesc}>{ticket.description}</Text>

                {ticket.adminResponse ? (
                  <View style={styles.existingNote}>
                    <Text style={styles.noteTitle}>Resolution Note</Text>
                    <Text style={styles.noteBody}>{ticket.adminResponse}</Text>
                  </View>
                ) : undefined}

                <View style={styles.actionRow}>
                  <TouchableOpacity
                    style={[styles.actionBtn, { backgroundColor: ERP_COLORS.primary }]}
                    onPress={() => handleOpenModal(ticket)}
                  >
                    <Text style={styles.btnText}>Reply & Update</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.actionBtn, { backgroundColor: ERP_COLORS.success }, updateStatusMutation.isPending && { opacity: 0.65 }]}
                    disabled={updateStatusMutation.isPending}
                    onPress={() =>
                      updateStatusMutation.mutate({
                        id: ticket._id,
                        status: 'RESOLVED',
                        adminResponse: ticket.adminResponse || 'Issue resolved by management team',
                      })
                    }
                  >
                    <Text style={styles.btnText}>Mark Resolved</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}

        <Modal visible={!!selectedTicket} transparent animationType="fade" onRequestClose={() => setSelectedTicket(null)}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Update Ticket Status & Reply</Text>
              <Text style={styles.modalSub}>{selectedTicket?.title}</Text>

              <View style={styles.statusSelectRow}>
                {(['OPEN', 'IN_PROGRESS', 'RESOLVED'] as const).map((st) => {
                  const active = selectedStatus === st;
                  return (
                    <TouchableOpacity
                      key={st}
                      onPress={() => setSelectedStatus(st)}
                      style={[styles.statusSelectBtn, active && styles.statusSelectBtnActive]}
                    >
                      <Text style={[styles.statusSelectText, active && styles.statusSelectTextActive]}>
                        {st.replace('_', ' ')}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.inputLabel}>Resolution Note / Reply</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="Write a helpful note for the student..."
                placeholderTextColor={ERP_COLORS.textSubtle}
                multiline
                value={resolutionText}
                onChangeText={setResolutionText}
              />

              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setSelectedTicket(null)}>
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modalSaveBtn, updateStatusMutation.isPending && { opacity: 0.65 }]}
                  disabled={updateStatusMutation.isPending}
                  onPress={() =>
                    selectedTicket &&
                    updateStatusMutation.mutate({
                      id: selectedTicket._id,
                      status: selectedStatus,
                      adminResponse: resolutionText.trim() || undefined,
                    })
                  }
                >
                  <Text style={styles.modalSaveText}>
                    {updateStatusMutation.isPending ? 'Saving...' : 'Save Update'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </ScrollView>
    </View>
  );
}

function getTagColor(status: string) {
  switch (status) {
    case 'RESOLVED':
      return { backgroundColor: ERP_COLORS.successSoft, borderColor: ERP_COLORS.successBorder, color: ERP_COLORS.successText };
    case 'IN_PROGRESS':
      return { backgroundColor: ERP_COLORS.warningSoft, borderColor: ERP_COLORS.warningBorder, color: ERP_COLORS.warningText };
    default:
      return { backgroundColor: ERP_COLORS.surfaceMuted, borderColor: ERP_COLORS.border, color: ERP_COLORS.textSecondary };
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ERP_COLORS.background,
  },
  content: {
    padding: 16,
    paddingBottom: 28,
  },
  headerTitle: {
    color: ERP_COLORS.textPrimary,
    fontSize: 20,
    fontWeight: '800',
  },
  subtitle: {
    color: ERP_COLORS.textMuted,
    fontSize: 13,
    marginTop: 4,
    marginBottom: 14,
  },
  searchInput: {
    backgroundColor: ERP_COLORS.surface,
    borderWidth: 1,
    borderColor: ERP_COLORS.borderStrong,
    borderRadius: ERP_RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: ERP_COLORS.textPrimary,
    fontSize: 14,
    marginBottom: 10,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 14,
  },
  filterChip: {
    flexGrow: 1,
    minWidth: 72,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: ERP_RADIUS.sm,
    backgroundColor: ERP_COLORS.surface,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: ERP_COLORS.border,
  },
  filterChipActive: {
    backgroundColor: ERP_COLORS.primary,
    borderColor: ERP_COLORS.primary,
  },
  filterChipText: {
    color: ERP_COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '700',
  },
  filterChipTextActive: {
    color: '#FFFFFF',
  },
  card: {
    backgroundColor: ERP_COLORS.surface,
    borderRadius: ERP_RADIUS.lg,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: ERP_COLORS.border,
    ...ERP_SHADOWS.card,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 6,
  },
  ticketCat: {
    color: ERP_COLORS.textPrimary,
    fontWeight: '700',
    fontSize: 15,
    flex: 1,
  },
  statusTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: ERP_RADIUS.pill,
    borderWidth: 1,
  },
  statusTagText: {
    fontWeight: '700',
    fontSize: 11,
  },
  studentInfo: {
    color: ERP_COLORS.primary,
    fontWeight: '600',
    fontSize: 12.5,
    marginBottom: 6,
  },
  ticketDesc: {
    color: ERP_COLORS.textSecondary,
    fontSize: 13.5,
    lineHeight: 19,
    marginBottom: 10,
  },
  existingNote: {
    backgroundColor: ERP_COLORS.primarySoft,
    padding: 10,
    borderRadius: ERP_RADIUS.sm,
    marginBottom: 10,
    borderLeftWidth: 3,
    borderLeftColor: ERP_COLORS.primary,
  },
  noteTitle: {
    color: ERP_COLORS.primaryDark,
    fontWeight: '700',
    fontSize: 11,
  },
  noteBody: {
    color: ERP_COLORS.textPrimary,
    fontSize: 12.5,
    marginTop: 2,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  actionBtn: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    borderRadius: ERP_RADIUS.sm,
  },
  btnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 12.5,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: ERP_COLORS.overlayScrim,
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: {
    backgroundColor: ERP_COLORS.surface,
    borderRadius: ERP_RADIUS.lg,
    padding: 18,
    borderWidth: 1,
    borderColor: ERP_COLORS.border,
    ...ERP_SHADOWS.elevated,
  },
  modalTitle: {
    color: ERP_COLORS.textPrimary,
    fontSize: 17,
    fontWeight: '800',
  },
  modalSub: {
    color: ERP_COLORS.textMuted,
    fontSize: 13,
    marginTop: 4,
    marginBottom: 12,
  },
  statusSelectRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  statusSelectBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: ERP_RADIUS.sm,
    backgroundColor: ERP_COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: ERP_COLORS.border,
    alignItems: 'center',
  },
  statusSelectBtnActive: {
    backgroundColor: ERP_COLORS.primary,
    borderColor: ERP_COLORS.primary,
  },
  statusSelectText: {
    color: ERP_COLORS.textSecondary,
    fontSize: 11.5,
    fontWeight: '700',
  },
  statusSelectTextActive: {
    color: '#FFFFFF',
  },
  inputLabel: {
    color: ERP_COLORS.textSecondary,
    fontSize: 12.5,
    fontWeight: '600',
    marginBottom: 6,
  },
  modalInput: {
    backgroundColor: ERP_COLORS.background,
    borderWidth: 1,
    borderColor: ERP_COLORS.borderStrong,
    borderRadius: ERP_RADIUS.md,
    padding: 12,
    color: ERP_COLORS.textPrimary,
    minHeight: 88,
    textAlignVertical: 'top',
    marginBottom: 14,
    fontSize: 14,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
  },
  modalCancelBtn: {
    flex: 1,
    backgroundColor: ERP_COLORS.surfaceMuted,
    paddingVertical: 12,
    borderRadius: ERP_RADIUS.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: ERP_COLORS.border,
  },
  modalCancelText: {
    color: ERP_COLORS.textSecondary,
    fontWeight: '700',
  },
  modalSaveBtn: {
    flex: 1,
    backgroundColor: ERP_COLORS.success,
    paddingVertical: 12,
    borderRadius: ERP_RADIUS.md,
    alignItems: 'center',
  },
  modalSaveText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
