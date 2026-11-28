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

export default function AdminComplaintsScreen() {
  const queryClient = useQueryClient();
  const [selectedTicket, setSelectedTicket] = useState<any>(null);
  const [selectedStatus, setSelectedStatus] = useState<'OPEN' | 'IN_PROGRESS' | 'RESOLVED'>('IN_PROGRESS');
  const [resolutionText, setResolutionText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'OPEN' | 'IN_PROGRESS' | 'RESOLVED'>('ALL');

  const { data: complaints = [], isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['admin-library-complaints'],
    queryFn: async () => {
      const res = await apiRequest('/complaints/library-complaints');
      return res.data || [];
    },
  });

  const filteredComplaints = useMemo(() => {
    return (complaints || []).filter((t: any) => {
      if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase().trim();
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
  }, [complaints, statusFilter, searchQuery]);

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status, adminResponse }: { id: string; status: string; adminResponse?: string }) => {
      const res = await apiRequest(`/complaints/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, adminResponse }),
      });
      if (!res.success) throw new Error(res.error?.message || 'Update failed');
      return res.data;
    },
    onSuccess: () => {
      Alert.alert('Updated', 'Complaint status and resolution note saved.');
      setSelectedTicket(null);
      setResolutionText('');
      queryClient.invalidateQueries({ queryKey: ['admin-library-complaints'] });
    },
    onError: (err: any) => {
      Alert.alert('Error', err.message);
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
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { refetch(); }} />}
    >
      <Text style={styles.headerTitle}>Reading Room Complaint Tickets</Text>
      <Text style={styles.subtitle}>Review and resolve issues reported by your students.</Text>

      <TextInput
        style={{
          backgroundColor: '#1E293B',
          borderWidth: 1,
          borderColor: '#334155',
          borderRadius: 10,
          paddingHorizontal: 12,
          paddingVertical: 10,
          color: '#F8FAFC',
          fontSize: 14,
          marginBottom: 10,
        }}
        placeholder="🔍 Search complaints by student, title, category..."
        placeholderTextColor="#94A3B8"
        value={searchQuery}
        onChangeText={setSearchQuery}
      />

      <View style={{ flexDirection: 'row', gap: 6, marginBottom: 14 }}>
        {(['ALL', 'OPEN', 'IN_PROGRESS', 'RESOLVED'] as const).map((st) => (
          <TouchableOpacity
            key={st}
            onPress={() => setStatusFilter(st)}
            style={{
              flex: 1,
              paddingVertical: 7,
              borderRadius: 8,
              backgroundColor: statusFilter === st ? '#2563EB' : '#1E293B',
              alignItems: 'center',
              borderWidth: 1,
              borderColor: statusFilter === st ? '#3B82F6' : '#334155',
            }}
          >
            <Text style={{ color: '#F8FAFC', fontSize: 10.5, fontWeight: '800' }}>
              {st.replace('_', ' ')}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {isLoading ? (
        <ActivityIndicator size="large" color="#38BDF8" style={{ marginTop: 40 }} />
      ) : filteredComplaints?.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>🎉 No matching complaint tickets!</Text>
        </View>
      ) : (
        filteredComplaints?.map((ticket: any) => (
          <View key={ticket._id} style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.ticketCat}>[{ticket.category}] {ticket.title}</Text>
              <Text style={[styles.statusTag, getTagColor(ticket.status)]}>{ticket.status}</Text>
            </View>

            <Text style={styles.studentInfo}>
              👤 Student: {ticket.studentId?.userId?.fullName || 'Student'} ({ticket.studentId?.userId?.phone})
            </Text>
            <Text style={styles.ticketDesc}>{ticket.description}</Text>

            {ticket.adminResponse ? (
              <View style={styles.existingNote}>
                <Text style={styles.noteTitle}>Current Note:</Text>
                <Text style={styles.noteBody}>{ticket.adminResponse}</Text>
              </View>
            ) : null}

            {/* Action Buttons */}
            <View style={styles.actionRow}>
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: '#2563EB' }]}
                onPress={() => handleOpenModal(ticket)}
              >
                <Text style={styles.btnText}>✏️ Reply & Update</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: '#059669' }]}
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
        ))
      )}

      <Modal visible={!!selectedTicket} transparent animationType="slide" onRequestClose={() => setSelectedTicket(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'center', padding: 18 }}>
          <View style={{ backgroundColor: '#1E293B', borderRadius: 16, padding: 18, borderWidth: 1, borderColor: '#334155' }}>
            <Text style={{ color: '#F8FAFC', fontSize: 17, fontWeight: '800' }}>Update Ticket Status & Reply</Text>
            <Text style={{ color: '#94A3B8', fontSize: 12.5, marginTop: 4, marginBottom: 12 }}>
              {selectedTicket?.title}
            </Text>

            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
              {(['OPEN', 'IN_PROGRESS', 'RESOLVED'] as const).map((st) => (
                <TouchableOpacity
                  key={st}
                  onPress={() => setSelectedStatus(st)}
                  style={{
                    flex: 1,
                    paddingVertical: 8,
                    borderRadius: 8,
                    backgroundColor: selectedStatus === st ? '#2563EB' : '#0F172A',
                    borderWidth: 1,
                    borderColor: selectedStatus === st ? '#60A5FA' : '#334155',
                    alignItems: 'center',
                  }}
                >
                  <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>{st.replace('_', ' ')}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <TextInput
              style={{
                backgroundColor: '#0F172A',
                borderWidth: 1,
                borderColor: '#334155',
                borderRadius: 10,
                padding: 12,
                color: '#F8FAFC',
                fontSize: 14,
                minHeight: 80,
                textAlignVertical: 'top',
                marginBottom: 14,
              }}
              multiline
              placeholder="Write official admin resolution note..."
              placeholderTextColor="#64748B"
              value={resolutionText}
              onChangeText={setResolutionText}
            />

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity
                style={{ flex: 1, backgroundColor: '#334155', paddingVertical: 12, borderRadius: 10, alignItems: 'center' }}
                onPress={() => setSelectedTicket(null)}
              >
                <Text style={{ color: '#F8FAFC', fontWeight: '700' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{ flex: 1, backgroundColor: '#059669', paddingVertical: 12, borderRadius: 10, alignItems: 'center' }}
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
                <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>
                  {updateStatusMutation.isPending ? 'Saving...' : 'Save Update'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

function getTagColor(status: string) {
  switch (status) {
    case 'RESOLVED':
      return { backgroundColor: '#065F46', color: '#6EE7B7' };
    case 'IN_PROGRESS':
      return { backgroundColor: '#78350F', color: '#FCD34D' };
    default:
      return { backgroundColor: '#1E293B', color: '#94A3B8' };
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  content: {
    padding: 16,
  },
  headerTitle: {
    color: '#F8FAFC',
    fontSize: 20,
    fontWeight: '800',
  },
  subtitle: {
    color: '#94A3B8',
    fontSize: 13,
    marginTop: 4,
    marginBottom: 16,
  },
  emptyBox: {
    backgroundColor: '#1E293B',
    padding: 30,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 20,
  },
  emptyText: {
    color: '#34D399',
    fontWeight: '700',
    fontSize: 15,
  },
  card: {
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#334155',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  ticketCat: {
    color: '#38BDF8',
    fontWeight: '800',
    fontSize: 14,
    flex: 1,
  },
  statusTag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    fontWeight: '800',
    fontSize: 11,
    overflow: 'hidden',
  },
  studentInfo: {
    color: '#F8FAFC',
    fontWeight: '700',
    fontSize: 13,
    marginBottom: 6,
  },
  ticketDesc: {
    color: '#CBD5E1',
    fontSize: 13,
    marginBottom: 10,
  },
  existingNote: {
    backgroundColor: '#0F172A',
    padding: 10,
    borderRadius: 8,
    marginBottom: 10,
    borderLeftWidth: 3,
    borderLeftColor: '#38BDF8',
  },
  noteTitle: {
    color: '#38BDF8',
    fontWeight: '700',
    fontSize: 11,
  },
  noteBody: {
    color: '#F8FAFC',
    fontSize: 12,
    marginTop: 2,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  actionBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 6,
  },
  btnText: {
    color: '#FFF',
    fontWeight: '800',
    fontSize: 12,
  },
});
