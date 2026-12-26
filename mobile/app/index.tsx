import { useEffect } from 'react';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuthStore } from '../src/store/authStore';
import { getAccessToken, getRefreshToken } from '../src/utils/secureStore';
import { apiRequest } from '../src/services/api.client';

export default function IndexScreen() {
  const router = useRouter();
  const { user, isAuthenticated, setAuth } = useAuthStore();

  useEffect(() => {
    async function checkAuth() {
      const token = await getAccessToken();
      if (!token) {
        router.replace('/(auth)/login');
        return;
      }

      const res = await apiRequest('/auth/me');
      if (res.success && res.data) {
        const userData = res.data;
        const role = userData.role;
        const libraryId = userData.studentProfile?.libraryId?._id || userData.adminProfile?.libraryId?._id;
        const libraryName = userData.studentProfile?.libraryId?.name || userData.adminProfile?.libraryId?.name;
        const studentProfileId = userData.studentProfile?._id;

        const refreshToken = await getRefreshToken();
        setAuth(
          {
            id: userData._id,
            fullName: userData.fullName,
            phone: userData.phone,
            email: userData.email,
            role,
            libraryId,
            libraryName,
            studentProfileId,
          },
          token,
          refreshToken || ''
        );

        if (role === 'STUDENT') {
          router.replace('/(student)');
        } else if (role === 'SUPER_ADMIN') {
          router.replace('/(super-admin)/libraries');
        } else {
          router.replace('/(admin)/dashboard');
        }
      } else {
        router.replace('/(auth)/login');
      }
    }

    checkAuth();
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.brand}>NextLib</Text>
      <Text style={styles.tagline}>Study Centre ERP</Text>
      <ActivityIndicator size="large" color="#2563EB" style={styles.spinner} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  brand: {
    fontSize: 30,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.5,
  },
  tagline: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 4,
  },
  spinner: {
    marginTop: 20,
  },
});
