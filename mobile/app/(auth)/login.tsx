import * as React from 'react';
import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Modal,
  ScrollView,
  Image,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Stop, Rect, Path, Circle } from 'react-native-svg';
import { useRouter } from 'expo-router';
import { apiRequest } from '../../src/services/api.client';
import { useAuthStore } from '../../src/store/authStore';
import { ERP_COLORS, ERP_RADIUS, ERP_SHADOWS } from '../../src/constants/theme';
import { getFriendlyErrorMessage } from '../../src/utils/errorMessages';
import { ErpIcon } from '../../src/components/ErpIcon';

function UserInputIcon({ color = '#6D28D9' }: { color?: string }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="8" r="4" fill={color} />
      <Path d="M4 20c0-3.5 3.6-6 8-6s8 2.5 8 6" fill={color} />
    </Svg>
  );
}

function LockInputIcon({ color = '#6D28D9' }: { color?: string }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Rect x="4" y="10" width="16" height="11" rx="3" stroke={color} strokeWidth={2} />
      <Path d="M8 10V7a4 4 0 1 1 8 0v3" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Circle cx="12" cy="15.5" r="1.4" fill={color} />
    </Svg>
  );
}

function EyeToggleIcon({ visible, color = '#64748B' }: { visible: boolean; color?: string }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Path
        d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx="12" cy="12" r="2.8" stroke={color} strokeWidth={1.8} />
      {visible ? (
        <Path d="M4 4l16 16" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      ) : null}
    </Svg>
  );
}

export default function LoginScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const setAuth = useAuthStore((state) => state.setAuth);

  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [availableLibraries, setAvailableLibraries] = useState<any[]>([]);
  const [libraryModalVisible, setLibraryModalVisible] = useState(false);

  const handleLogin = async (selectedLibId?: string) => {
    setErrorMsg(null);
    if (!phone.trim() || !password) {
      setErrorMsg('Please enter both your phone number or email and password.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          phone: phone.trim(),
          password,
          selectedLibraryId: selectedLibId,
        }),
      });

      if (res.success && res.data) {
        if (res.data.requiresLibrarySelection) {
          setAvailableLibraries(res.data.availableLibraries || []);
          setLibraryModalVisible(true);
          setLoading(false);
          return;
        }

        setLibraryModalVisible(false);
        const { user, accessToken, refreshToken } = res.data;
        const chosenLib = selectedLibId
          ? availableLibraries.find((l) => l.libraryId === selectedLibId)
          : undefined;
        await setAuth(
          {
            ...user,
            libraryName: user.libraryName || chosenLib?.libraryName,
          },
          accessToken,
          refreshToken,
          availableLibraries.length > 0 ? availableLibraries : undefined
        );

        if (user.role === 'STUDENT') {
          router.replace('/(student)');
        } else if (user.role === 'SUPER_ADMIN') {
          router.replace('/(super-admin)/libraries');
        } else {
          router.replace('/(admin)/dashboard');
        }
      } else {
        setErrorMsg(getFriendlyErrorMessage(res.error, 'login'));
      }
    } catch (err: any) {
      setErrorMsg(getFriendlyErrorMessage(err, 'login'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex1}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingTop: Math.max(insets.top, 20),
              paddingBottom: Math.max(insets.bottom, 24),
            },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <View style={styles.centerGroup}>
            {/* Brand Header */}
            <View style={styles.heroContent}>
              <View style={styles.logoFrame}>
                <Image
                  source={require('../../assets/nextlib-logo.png')}
                  style={styles.logoImage}
                  resizeMode="contain"
                  accessibilityLabel="NextLib logo"
                />
              </View>
              <Text style={styles.welcomeTitle}>Welcome</Text>
              <Text style={styles.welcomeSubtitle}>Sign in to Manage Your Account</Text>
            </View>

            {/* Login Form Area */}
            <View style={styles.formArea}>
              {errorMsg ? (
                <View style={styles.errorBanner}>
                  <View style={{ marginTop: 1 }}>
                    <ErpIcon name="alert" size={17} color={ERP_COLORS.danger} />
                  </View>
                  <Text style={styles.errorText}>{errorMsg}</Text>
                </View>
              ) : null}

              <View style={styles.inputBox}>
                <UserInputIcon color={ERP_COLORS.primary} />
                <TextInput
                  style={styles.inputField}
                  placeholder="Email or Phone"
                  placeholderTextColor={ERP_COLORS.textSubtle}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  value={phone}
                  onChangeText={(val) => {
                    setPhone(val);
                    if (errorMsg) setErrorMsg(null);
                  }}
                />
              </View>

              <View style={styles.inputBox}>
                <LockInputIcon color={ERP_COLORS.primary} />
                <TextInput
                  style={styles.inputField}
                  placeholder="Password"
                  placeholderTextColor={ERP_COLORS.textSubtle}
                  secureTextEntry={!showPassword}
                  value={password}
                  onChangeText={(val) => {
                    setPassword(val);
                    if (errorMsg) setErrorMsg(null);
                  }}
                />
                <TouchableOpacity
                  style={styles.eyeBtn}
                  onPress={() => setShowPassword((prev) => !prev)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  accessibilityRole="button"
                  accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                >
                  <EyeToggleIcon visible={showPassword} color={ERP_COLORS.textMuted} />
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={[styles.loginBtn, loading && styles.buttonDisabled]}
                onPress={() => handleLogin()}
                disabled={loading}
                activeOpacity={0.88}
              >
                <Svg
                  width="100%"
                  height="100%"
                  viewBox="0 0 320 52"
                  preserveAspectRatio="none"
                  style={StyleSheet.absoluteFill}
                >
                  <Defs>
                    <LinearGradient id="btnGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                      <Stop offset="0%" stopColor={ERP_COLORS.primary} />
                      <Stop offset="100%" stopColor={ERP_COLORS.primaryDark} />
                    </LinearGradient>
                  </Defs>
                  <Rect x="0" y="0" width="320" height="52" fill="url(#btnGrad)" />
                </Svg>
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.loginBtnText}>Login</Text>
                )}
              </TouchableOpacity>

              <View style={styles.brandFooter}>
                <View style={styles.footerDividerRow}>
                  <View style={styles.footerLine} />
                  <Text style={styles.footerBrandTag}>Login Portal</Text>
                  <View style={styles.footerLine} />
                </View>
                <Text style={styles.footerSubText}>Manage Your Reading Room</Text>
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* MULTI-LIBRARY SELECTION MODAL */}
      <Modal
        animationType="fade"
        transparent
        visible={libraryModalVisible}
        onRequestClose={() => setLibraryModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Select Study Centre</Text>
            <Text style={styles.modalSubtitle}>
              Your account is linked to multiple study centres. Choose where to sign in:
            </Text>

            {availableLibraries.map((lib) => (
              <TouchableOpacity
                key={lib.libraryId}
                style={styles.libraryOption}
                onPress={() => handleLogin(lib.libraryId)}
                activeOpacity={0.8}
              >
                <View style={{ flex: 1, marginRight: 10 }}>
                  <Text style={styles.libraryName}>{lib.libraryName}</Text>
                  <Text style={styles.libraryMeta}>
                    {lib.city ? `${lib.city} • ` : ''}Code: {lib.code}
                  </Text>
                </View>
                <View style={styles.selectPill}>
                  <Text style={styles.selectPillText}>Select</Text>
                </View>
              </TouchableOpacity>
            ))}

            <TouchableOpacity
              style={styles.modalCancelBtn}
              onPress={() => setLibraryModalVisible(false)}
            >
              <Text style={styles.modalCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  flex1: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: ERP_COLORS.surfaceSubtle,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
    backgroundColor: ERP_COLORS.surfaceSubtle,
  },
  centerGroup: {
    width: '100%',
    maxWidth: 420,
    alignItems: 'center',
  },
  heroContent: {
    alignItems: 'center',
    marginBottom: 26,
  },
  logoFrame: {
    width: 68,
    height: 68,
    borderRadius: 18,
    backgroundColor: ERP_COLORS.surface,
    padding: 6,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    borderWidth: 1,
    borderColor: ERP_COLORS.primaryBorder,
    ...ERP_SHADOWS.elevated,
  },
  logoImage: {
    width: '100%',
    height: '100%',
    borderRadius: 12,
  },
  welcomeTitle: {
    fontSize: 30,
    fontWeight: '800',
    color: ERP_COLORS.textPrimary,
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  welcomeSubtitle: {
    fontSize: 14.5,
    fontWeight: '500',
    color: ERP_COLORS.textSecondary,
    marginTop: 4,
    textAlign: 'center',
  },
  formArea: {
    width: '100%',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: ERP_COLORS.dangerSoft,
    borderWidth: 1,
    borderColor: ERP_COLORS.dangerBorder,
    borderRadius: ERP_RADIUS.md,
    padding: 12,
    marginBottom: 16,
  },
  errorText: {
    flex: 1,
    color: ERP_COLORS.dangerText,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: ERP_COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: ERP_COLORS.primaryBorder,
    paddingHorizontal: 15,
    height: 54,
    marginBottom: 16,
    ...ERP_SHADOWS.card,
  },
  inputField: {
    flex: 1,
    fontSize: 15,
    color: ERP_COLORS.textPrimary,
    fontWeight: '500',
    paddingVertical: 8,
  },
  eyeBtn: {
    padding: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loginBtn: {
    height: 52,
    borderRadius: 14,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
    backgroundColor: ERP_COLORS.primary,
    shadowColor: ERP_COLORS.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 4,
  },
  buttonDisabled: {
    opacity: 0.65,
  },
  loginBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  brandFooter: {
    marginTop: 28,
    alignItems: 'center',
  },
  footerDividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    width: '100%',
    marginBottom: 6,
  },
  footerLine: {
    flex: 1,
    height: 1,
    backgroundColor: ERP_COLORS.primaryBorder,
  },
  footerBrandTag: {
    fontSize: 12.5,
    fontWeight: '700',
    color: ERP_COLORS.textSecondary,
  },
  footerSubText: {
    fontSize: 12,
    color: ERP_COLORS.textMuted,
    fontWeight: '500',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: ERP_COLORS.overlayScrim,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    backgroundColor: ERP_COLORS.surface,
    borderRadius: ERP_RADIUS.lg,
    padding: 20,
    borderWidth: 1,
    borderColor: ERP_COLORS.border,
    ...ERP_SHADOWS.elevated,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: ERP_COLORS.textPrimary,
    textAlign: 'center',
    marginBottom: 6,
  },
  modalSubtitle: {
    fontSize: 13,
    color: ERP_COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
  },
  libraryOption: {
    backgroundColor: ERP_COLORS.background,
    borderWidth: 1,
    borderColor: ERP_COLORS.borderStrong,
    borderRadius: ERP_RADIUS.md,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  libraryName: {
    fontSize: 15,
    fontWeight: '700',
    color: ERP_COLORS.textPrimary,
  },
  libraryMeta: {
    fontSize: 12,
    color: ERP_COLORS.textMuted,
    marginTop: 2,
  },
  selectPill: {
    backgroundColor: ERP_COLORS.primarySoft,
    borderWidth: 1,
    borderColor: ERP_COLORS.primaryBorder,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: ERP_RADIUS.pill,
  },
  selectPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: ERP_COLORS.primary,
  },
  modalCancelBtn: {
    backgroundColor: ERP_COLORS.surfaceMuted,
    paddingVertical: 12,
    borderRadius: ERP_RADIUS.md,
    marginTop: 6,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: ERP_COLORS.border,
  },
  modalCancelText: {
    color: ERP_COLORS.textSecondary,
    fontWeight: '700',
    fontSize: 14,
  },
});
