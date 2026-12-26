import * as React from 'react';
import { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../src/services/api.client';
import { HamburgerMenu } from '../../src/components/HamburgerMenu';
import { STUDENT_MENU } from '../../src/constants/menuItems';
import { ERP_COLORS, ERP_RADIUS, ERP_SHADOWS } from '../../src/constants/theme';
import { getFriendlyErrorMessage } from '../../src/utils/errorMessages';
import { ErrorStateCard, EmptyStateCard } from '../../src/components/FeedbackStates';

export default function StudentComplaintsScreen() {
  const queryClient = useQueryClient();
  const [category, setCategory] = useState('AC / Ventilation');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');

  const { data: complaints = [], isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ['my-complaints'],
    queryFn: async () => {
      const res = await apiRequest('/complaints/my-complaints');
      if (!res.success) throw new Error(getFriendlyErrorMessage(res.error, 'load'));
      return res.data || [];
    },
  });

  const submitMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('/complaints', {
        method: 'POST',
        body: JSON.stringify({ category, title: title.trim(), description: description.trim() }),
      });
      if (!res.success) throw new Error(getFriendlyErrorMessage(res.error, 'submit'));
      return res.data;
    },
    onSuccess: () => {
      Alert.alert('Ticket Submitted', 'Your complaint has been sent to your Study Centre team.');
      setTitle('');
      setDescription('');
      queryClient.invalidateQueries({ queryKey: ['my-complaints'] });
    },
    onError: (err: any) => {
      Alert.alert('Unable to Submit', getFriendlyErrorMessage(err, 'submit'));
    },
  });

  const handleSubmit = () => {
    if (!title.trim() || !description.trim()) {
      Alert.alert('Missing Details', 'Please enter both an issue summary and a detailed description.');
      return;
    }
    submitMutation.mutate();
  };

  return (
    <View style={styles.container}>
      <HamburgerMenu title="Support & Complaints" role="STUDENT" items={STUDENT_MENU} />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { refetch(); }} />}
        >
          <View style={styles.formCard}>
            <Text style={styles.formTitle}>New Support Ticket</Text>

            <Text style={styles.label}>Category</Text>
            <View style={styles.categoryRow}>
              {['AC / Ventilation', 'Seat / Desk', 'Wi-Fi / Noise', 'Cleanliness'].map((cat) => {
                const active = category === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    style={[styles.catChip, active && styles.catChipActive]}
                    onPress={() => setCategory(cat)}
                  >
                    <Text style={[styles.catText, active && styles.catTextActive]}>{cat}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.label}>Issue Summary</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. AC cooling low in Row B"
              placeholderTextColor={ERP_COLORS.textSubtle}
              value={title}
              onChangeText={setTitle}
            />

            <Text style={styles.label}>Detailed Description</Text>
            <TextInput
              style={[styles.input, { height: 88, textAlignVertical: 'top' }]}
              placeholder="Describe the issue clearly..."
              placeholderTextColor={ERP_COLORS.textSubtle}
              multiline
              value={description}
              onChangeText={setDescription}
            />

            <TouchableOpacity
              style={[styles.submitBtn, submitMutation.isPending && { opacity: 0.65 }]}
              onPress={handleSubmit}
              disabled={submitMutation.isPending}
            >
              {submitMutation.isPending ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.submitBtnText}>Submit Ticket</Text>
              )}
            </TouchableOpacity>
          </View>

          <Text style={styles.historyTitle}>Your Ticket History ({complaints?.length || 0})</Text>

          {isError ? (
            <ErrorStateCard
              message={getFriendlyErrorMessage(error, 'load')}
              onRetry={() => { refetch(); }}
            />
          ) : undefined}

          {isLoading ? (
            <ActivityIndicator size="large" color={ERP_COLORS.primary} style={{ marginTop: 20 }} />
          ) : complaints?.length === 0 ? (
            <EmptyStateCard
              icon="support-agent"
              title="No tickets submitted yet"
              subtitle="Any complaints or maintenance requests you submit will appear here."
            />
          ) : (
            complaints?.map((item: any) => {
              const badge = getStatusStyle(item.status);
              return (
                <View key={item._id} style={styles.ticketCard}>
                  <View style={styles.ticketHeader}>
                    <Text style={styles.ticketCategory}>[{item.category}] {item.title}</Text>
                    <View style={[styles.statusBadge, { backgroundColor: badge.backgroundColor, borderColor: badge.borderColor }]}>
                      <Text style={[styles.statusText, { color: badge.color }]}>
                        {String(item.status || '').replace('_', ' ')}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.ticketDesc}>{item.description}</Text>
                  {item.adminResponse ? (
                    <View style={styles.responseBox}>
                      <Text style={styles.responseTitle}>Management Response</Text>
                      <Text style={styles.responseText}>{item.adminResponse}</Text>
                    </View>
                  ) : undefined}
                  <Text style={styles.dateText}>{new Date(item.createdAt).toLocaleDateString()}</Text>
                </View>
              );
            })
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function getStatusStyle(status: string) {
  switch (status) {
    case 'RESOLVED':
    case 'CLOSED':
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
    marginBottom: 16,
  },
  formCard: {
    backgroundColor: ERP_COLORS.surface,
    borderRadius: ERP_RADIUS.lg,
    padding: 16,
    marginBottom: 22,
    borderWidth: 1,
    borderColor: ERP_COLORS.border,
    ...ERP_SHADOWS.card,
  },
  formTitle: {
    color: ERP_COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 10,
  },
  label: {
    color: ERP_COLORS.textSecondary,
    fontSize: 12.5,
    fontWeight: '600',
    marginTop: 10,
    marginBottom: 6,
  },
  categoryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: ERP_RADIUS.pill,
    backgroundColor: ERP_COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: ERP_COLORS.border,
  },
  catChipActive: {
    backgroundColor: ERP_COLORS.primary,
    borderColor: ERP_COLORS.primary,
  },
  catText: {
    color: ERP_COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  catTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  input: {
    backgroundColor: ERP_COLORS.background,
    borderRadius: ERP_RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: ERP_COLORS.textPrimary,
    fontSize: 14,
    borderWidth: 1,
    borderColor: ERP_COLORS.borderStrong,
  },
  submitBtn: {
    backgroundColor: ERP_COLORS.primary,
    borderRadius: ERP_RADIUS.md,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 16,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  historyTitle: {
    color: ERP_COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 12,
  },
  ticketCard: {
    backgroundColor: ERP_COLORS.surface,
    borderRadius: ERP_RADIUS.lg,
    padding: 15,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: ERP_COLORS.border,
    ...ERP_SHADOWS.card,
  },
  ticketHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 6,
  },
  ticketCategory: {
    color: ERP_COLORS.textPrimary,
    fontWeight: '700',
    fontSize: 14.5,
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: ERP_RADIUS.pill,
    borderWidth: 1,
  },
  statusText: {
    fontWeight: '700',
    fontSize: 10.5,
  },
  ticketDesc: {
    color: ERP_COLORS.textSecondary,
    fontSize: 13.5,
    lineHeight: 19,
    marginTop: 2,
  },
  responseBox: {
    backgroundColor: ERP_COLORS.successSoft,
    borderRadius: ERP_RADIUS.sm,
    padding: 10,
    marginTop: 10,
    borderLeftWidth: 3,
    borderLeftColor: ERP_COLORS.success,
  },
  responseTitle: {
    color: ERP_COLORS.successText,
    fontWeight: '700',
    fontSize: 12,
  },
  responseText: {
    color: ERP_COLORS.textPrimary,
    fontSize: 13,
    marginTop: 2,
  },
  dateText: {
    color: ERP_COLORS.textMuted,
    fontSize: 11.5,
    marginTop: 8,
  },
});
