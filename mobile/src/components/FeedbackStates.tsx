import React from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { ERP_COLORS, ERP_RADIUS, ERP_SHADOWS } from '../constants/theme';
import { ErpIcon, type ErpIconName } from './ErpIcon';

interface ErrorStateCardProps {
  message: string;
  title?: string;
  onRetry?: () => void;
  retryLabel?: string;
  compact?: boolean;
}

export function ErrorStateCard({
  message,
  title = 'Unable to load',
  onRetry,
  retryLabel = 'Try Again',
  compact = false,
}: ErrorStateCardProps) {
  return (
    <View style={[styles.errorCard, compact && styles.errorCardCompact]}>
      <View style={styles.errorHeader}>
        <View style={styles.errorIconWrap}>
          <ErpIcon name="alert" size={18} color={ERP_COLORS.danger} />
        </View>
        <View style={styles.errorBody}>
          {!compact && <Text style={styles.errorTitle}>{title}</Text>}
          <Text style={styles.errorMessage}>{message}</Text>
        </View>
      </View>
      {onRetry && (
        <TouchableOpacity style={styles.retryButton} onPress={onRetry} activeOpacity={0.75}>
          <ErpIcon name="refresh" size={15} color={ERP_COLORS.primary} />
          <Text style={styles.retryText}>{retryLabel}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

interface LoadingStateCardProps {
  message?: string;
}

export function LoadingStateCard({ message = 'Loading data...' }: LoadingStateCardProps) {
  return (
    <View style={styles.centerBox}>
      <ActivityIndicator size="large" color={ERP_COLORS.primary} />
      <Text style={styles.loadingText}>{message}</Text>
    </View>
  );
}

const LEGACY_ICON_MAP: Record<string, ErpIconName> = {
  'check-circle-outline': 'check-circle',
  'support-agent': 'support',
  inbox: 'inbox',
};

interface EmptyStateCardProps {
  icon?: string;
  title: string;
  subtitle?: string;
}

export function EmptyStateCard({
  icon = 'inbox',
  title,
  subtitle,
}: EmptyStateCardProps) {
  const mappedName: ErpIconName = LEGACY_ICON_MAP[icon] || 'inbox';
  return (
    <View style={styles.emptyCard}>
      <View style={styles.emptyIconWrap}>
        <ErpIcon name={mappedName} size={24} color={ERP_COLORS.textSubtle} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      {subtitle ? <Text style={styles.emptySubtitle}>{subtitle}</Text> : undefined}
    </View>
  );
}

const styles = StyleSheet.create({
  errorCard: {
    backgroundColor: ERP_COLORS.dangerSoft,
    borderColor: ERP_COLORS.dangerBorder,
    borderWidth: 1,
    borderRadius: ERP_RADIUS.md,
    padding: 16,
    marginBottom: 14,
  },
  errorCardCompact: {
    padding: 12,
  },
  errorHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  errorIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FEE2E2',
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorBody: {
    flex: 1,
  },
  errorTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: ERP_COLORS.dangerText,
    marginBottom: 2,
  },
  errorMessage: {
    fontSize: 13,
    lineHeight: 19,
    color: ERP_COLORS.dangerText,
    fontWeight: '500',
  },
  retryButton: {
    marginTop: 12,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: ERP_COLORS.surface,
    borderColor: ERP_COLORS.primaryBorder,
    borderWidth: 1,
    borderRadius: ERP_RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  retryText: {
    color: ERP_COLORS.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  centerBox: {
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 13,
    color: ERP_COLORS.textMuted,
    fontWeight: '500',
  },
  emptyCard: {
    backgroundColor: ERP_COLORS.surface,
    borderRadius: ERP_RADIUS.lg,
    borderWidth: 1,
    borderColor: ERP_COLORS.border,
    padding: 28,
    alignItems: 'center',
    ...ERP_SHADOWS.card,
  },
  emptyIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: ERP_COLORS.surfaceMuted,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: ERP_COLORS.textPrimary,
    textAlign: 'center',
  },
  emptySubtitle: {
    marginTop: 4,
    fontSize: 13,
    color: ERP_COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 18,
  },
});
