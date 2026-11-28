import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../src/services/api.client';
import { HamburgerMenu } from '../../src/components/HamburgerMenu';
import { SUPER_ADMIN_MENU } from '../../src/constants/menuItems';
import { formatDateTime } from '../../src/utils/dates';

export default function SuperAdminNotificationsScreen() {
  const queryClient = useQueryClient();
  const [target, setTarget] = useState<'ALL' | 'SINGLE'>('ALL');
  const [selectedLibraryId, setSelectedLibraryId] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { data: libraries = [], isFetching: fetchingLibs } = useQuery({
    queryKey: ['super-admin-libraries-summary'],
    queryFn: async () => {
      const res = await apiRequest('/super-admin/libraries/summary');
      return res.data || [];
    },
  });

  const {
    data: history = [],
    isLoading: loadingHistory,
    refetch: refetchHistory,
    isRefetching,
  } = useQuery({
    queryKey: ['super-admin-notifications'],
    queryFn: async () => {
      const res = await apiRequest('/super-admin/notifications');
      return res.data || [];
    },
  });

  const handleBroadcast = async () => {
    if (!title.trim() || !body.trim()) {
      Alert.alert('Validation Error', 'Please enter a title and message body.');
      return;
    }

    if (target === 'SINGLE' && !selectedLibraryId) {
      Alert.alert('Validation Error', 'Please select a target library.');
      return;
    }

    setSubmitting(true);
    try {
      const targetLibId = target === 'ALL' ? 'ALL' : selectedLibraryId;
      const res = await apiRequest('/super-admin/broadcast-notification', 'POST', {
        targetLibraryId: targetLibId,
        title: title.trim(),
        body: body.trim(),
      });

      if (res.success) {
        Alert.alert(
          'Broadcast Sent!',
          target === 'ALL'
            ? 'Super Admin announcement sent to all local library admins.'
            : 'Announcement dispatched to the selected library.'
        );
        setTitle('');
        setBody('');
        queryClient.invalidateQueries({ queryKey: ['super-admin-notifications'] });
      } else {
        Alert.alert('Error', res.error?.message || 'Failed to send broadcast');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to send broadcast');
    } finally {
      setSubmitting(false);
    }
  };

  const handleHideNotification = (notificationId: string) => {
    Alert.alert(
      'Hide Notification',
      'Are you sure you want to hide/reset this announcement?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Hide / Reset',
          style: 'destructive',
          onPress: async () => {
            try {
              const res = await apiRequest(`/super-admin/notifications/${notificationId}/hide`, 'PATCH');
              if (res.success) {
                queryClient.invalidateQueries({ queryKey: ['super-admin-notifications'] });
              } else {
                Alert.alert('Error', res.error?.message || 'Failed to hide notification');
              }
            } catch (e: any) {
              Alert.alert('Error', e?.message || 'Failed to hide notification');
            }
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <HamburgerMenu title="Super Admin Broadcast" role="SUPER_ADMIN" items={SUPER_ADMIN_MENU} />

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { refetchHistory(); }} />}
      >
        <Text style={styles.headerTitle}>Global Broadcast System</Text>
        <Text style={styles.subTitle}>
          Publish system announcements to all libraries or a specific library tenant
        </Text>

        <View style={styles.card}>
          <Text style={styles.label}>Target Scope *</Text>
          <View style={styles.scopeRow}>
            <TouchableOpacity
              style={[styles.scopeBtn, target === 'ALL' && styles.scopeBtnActive]}
              onPress={() => setTarget('ALL')}
            >
              <Text style={[styles.scopeBtnText, target === 'ALL' && styles.scopeBtnTextActive]}>
                🌐 All Libraries
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.scopeBtn, target === 'SINGLE' && styles.scopeBtnActive]}
              onPress={() => setTarget('SINGLE')}
            >
              <Text style={[styles.scopeBtnText, target === 'SINGLE' && styles.scopeBtnTextActive]}>
                🏛️ Specific Library
              </Text>
            </TouchableOpacity>
          </View>

          {target === 'SINGLE' && (
            <View style={{ marginBottom: 14 }}>
              <Text style={styles.label}>Select Target Library *</Text>
              {fetchingLibs ? (
                <ActivityIndicator size="small" color="#2563EB" style={{ marginVertical: 8 }} />
              ) : (
                <ScrollView style={styles.libPickerList} nestedScrollEnabled>
                  {libraries.map((lib: any) => {
                    const isSelected = selectedLibraryId === lib.libraryId;
                    return (
                      <TouchableOpacity
                        key={lib.libraryId}
                        style={[styles.libPickerItem, isSelected && styles.libPickerItemActive]}
                        onPress={() => setSelectedLibraryId(lib.libraryId)}
                      >
                        <Text style={[styles.libPickerName, isSelected && styles.libPickerNameActive]}>
                          {lib.name} ({lib.code})
                        </Text>
                        <Text style={styles.libPickerMeta}>
                          👤 {lib.adminName || 'Admin'}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              )}
            </View>
          )}

          <Text style={styles.label}>Broadcast Title *</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. Platform Maintenance / Policy Update"
            placeholderTextColor="#64748B"
            value={title}
            onChangeText={setTitle}
          />

          <Text style={styles.label}>Broadcast Message *</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Write announcement body..."
            placeholderTextColor="#64748B"
            multiline
            numberOfLines={4}
            value={body}
            onChangeText={setBody}
          />

          <TouchableOpacity
            style={[styles.sendBtn, submitting && styles.btnDisabled]}
            onPress={handleBroadcast}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.sendText}>
                {target === 'ALL' ? 'Send Global Broadcast to All Libraries' : 'Send Broadcast to Selected Library'}
              </Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Active Broadcast History */}
        <View style={styles.historySection}>
          <Text style={styles.historyHeading}>📜 Sent Platform Announcements ({history.length})</Text>
          {loadingHistory ? (
            <ActivityIndicator color="#2563EB" style={{ marginTop: 16 }} />
          ) : history.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>No active announcements found.</Text>
            </View>
          ) : (
            history.map((n: any) => {
              const targetLibObj = n.targetLibraryId && typeof n.targetLibraryId === 'object' ? n.targetLibraryId : null;
              return (
                <View key={n._id} style={styles.historyCard}>
                  <View style={styles.historyHeader}>
                    <View style={styles.targetBadge}>
                      <Text style={styles.targetBadgeText}>
                        {n.targetScope === 'ALL_LIBRARIES'
                          ? '🌐 ALL LIBRARIES'
                          : `🏛️ ${targetLibObj?.name || 'SINGLE LIBRARY'}`}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.hideBtn}
                      onPress={() => handleHideNotification(n._id)}
                    >
                      <Text style={styles.hideBtnText}>🗑️ Reset / Hide</Text>
                    </TouchableOpacity>
                  </View>

                  <Text style={styles.historyTitle}>{n.title}</Text>
                  <Text style={styles.historyBody}>{n.body}</Text>
                  <Text style={styles.historyDate}>Sent: {formatDateTime(n.createdAt)}</Text>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16, paddingBottom: 40 },
  headerTitle: { fontSize: 22, fontWeight: '800', color: '#0F172A' },
  subTitle: { fontSize: 14, color: '#64748B', marginTop: 4, marginBottom: 16 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#64748B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  label: { color: '#334155', fontSize: 13, fontWeight: '700', marginBottom: 6 },
  scopeRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  scopeBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
  },
  scopeBtnActive: { backgroundColor: '#EFF6FF', borderColor: '#2563EB' },
  scopeBtnText: { fontSize: 13, fontWeight: '700', color: '#475569' },
  scopeBtnTextActive: { color: '#1D4ED8', fontWeight: '800' },
  libPickerList: {
    maxHeight: 150,
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    padding: 6,
  },
  libPickerItem: {
    padding: 10,
    borderRadius: 8,
    marginBottom: 4,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  libPickerItemActive: { backgroundColor: '#EFF6FF', borderColor: '#2563EB' },
  libPickerName: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  libPickerNameActive: { color: '#1D4ED8' },
  libPickerMeta: { fontSize: 11, color: '#64748B', marginTop: 2 },
  input: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#0F172A',
    fontSize: 15,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    marginBottom: 14,
  },
  textArea: { height: 100, textAlignVertical: 'top' },
  sendBtn: { backgroundColor: '#2563EB', borderRadius: 10, paddingVertical: 14, alignItems: 'center', marginTop: 4 },
  btnDisabled: { opacity: 0.6 },
  sendText: { color: '#FFFFFF', fontWeight: '900', fontSize: 14 },
  historySection: { marginTop: 24 },
  historyHeading: { fontSize: 16, fontWeight: '800', color: '#0F172A', marginBottom: 12 },
  emptyBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyText: { color: '#64748B', fontSize: 13 },
  historyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  historyHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  targetBadge: { backgroundColor: '#EEF2FF', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  targetBadgeText: { fontSize: 10.5, fontWeight: '800', color: '#4338CA' },
  hideBtn: { backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  hideBtnText: { fontSize: 11, fontWeight: '700', color: '#DC2626' },
  historyTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  historyBody: { fontSize: 13, color: '#475569', marginTop: 4, lineHeight: 18 },
  historyDate: { fontSize: 11, color: '#94A3B8', marginTop: 8 },
});
