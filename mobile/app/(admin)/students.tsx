import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
  Modal,
  ScrollView,
  Image,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
} from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as Clipboard from 'expo-clipboard';
import { apiRequest } from '../../src/services/api.client';
import { HamburgerMenu } from '../../src/components/HamburgerMenu';
import { LOCAL_ADMIN_MENU } from '../../src/constants/menuItems';
import { getFullImageUrl } from '../../src/constants/config';
import { useDebounce } from '../../src/hooks/useDebounce';
import {
  HOURLY_TIME_SLOTS,
  getTimeSlotLabel,
  getValidToTimeSlots,
  parseTimeToHourNum,
  calculateSlotDurationHours,
  calculateSlotPricing,
} from '../../src/utils/timeSlots';
import {
  formatDate as formatYMD,
  formatDisplayDate,
  addMonths,
  calculateExactMonthsAndDays,
  calculateMonthsBetween,
} from '../../src/utils/dates';

function formatDate(dateStr?: string | Date): string {
  if (!dateStr) return 'N/A';
  let year: number, monthIdx: number, day: number;
  if (typeof dateStr === 'string' && /^\d{4}-\d{2}-\d{2}/.test(dateStr)) {
    const parts = dateStr.split('T')[0].split('-');
    year = parseInt(parts[0], 10);
    monthIdx = parseInt(parts[1], 10) - 1;
    day = parseInt(parts[2], 10);
  } else {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return 'N/A';
    year = d.getFullYear();
    monthIdx = d.getMonth();
    day = d.getDate();
  }
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  const month = monthNames[monthIdx];
  if (!month || isNaN(day) || isNaN(year)) return 'N/A';
  const dayStr = String(day).padStart(2, '0');
  return `${dayStr}-${month}-${year}`;
}

export default function AdminStudentsScreen() {
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ status?: string }>();
  const initialStatus =
    params.status && ['ALL', 'ACTIVE', 'INACTIVE', 'EXPIRED'].includes(String(params.status).toUpperCase())
      ? (String(params.status).toUpperCase() as 'ALL' | 'ACTIVE' | 'INACTIVE' | 'EXPIRED')
      : 'ALL';

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE' | 'EXPIRED'>(initialStatus);
  const [selectedStudent, setSelectedStudent] = useState<any | null>(null);
  const [editingStudent, setEditingStudent] = useState<any | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [attendanceLoadingId, setAttendanceLoadingId] = useState<string | null>(null);

  // Extend Plan modal state
  const [extendTarget, setExtendTarget] = useState<any | null>(null);
  const [extendMonths, setExtendMonths] = useState('1');
  const [extendToDate, setExtendToDate] = useState('');
  const [currentSavedToDate, setCurrentSavedToDate] = useState('');
  const [extendingPlan, setExtendingPlan] = useState(false);

  // Quick Reset Password modal state
  const [passwordTarget, setPasswordTarget] = useState<any | null>(null);
  const [quickNewPassword, setQuickNewPassword] = useState('');
  const [resettingPwd, setResettingPwd] = useState(false);

  // Edit form state
  const [editFullName, setEditFullName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editAadharNumber, setEditAadharNumber] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editFromDate, setEditFromDate] = useState('');
  const [editToDate, setEditToDate] = useState('');
  const [editSelectedSeatId, setEditSelectedSeatId] = useState<string | null>(null);
  const [editSelectedLockerId, setEditSelectedLockerId] = useState<string | null>(null);
  const [availableSeatsForEdit, setAvailableSeatsForEdit] = useState<any[]>([]);
  const [availableLockersForEdit, setAvailableLockersForEdit] = useState<any[]>([]);
  const [loadingEditAmenities, setLoadingEditAmenities] = useState(false);
  const [recordExtensionPayment, setRecordExtensionPayment] = useState(true);
  const [editProfileImage, setEditProfileImage] = useState<{
    uri: string;
    type?: string;
    fileName?: string;
  } | null>(null);
  const [editFromTime, setEditFromTime] = useState('06:00');
  const [editToTime, setEditToTime] = useState('23:00');
  const [showFromTimeModal, setShowFromTimeModal] = useState(false);
  const [showToTimeModal, setShowToTimeModal] = useState(false);
  const [submittingEdit, setSubmittingEdit] = useState(false);

  // Temporary password visibility (10-minute timer per student ID)
  const [tempPasswordMap, setTempPasswordMap] = useState<
    Record<string, { password: string; expiresAt: number }>
  >({});
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const getTempPasswordInfo = (studentId?: string) => {
    if (!studentId || !tempPasswordMap[studentId]) return null;
    const info = tempPasswordMap[studentId];
    const remainingMs = info.expiresAt - now;
    if (remainingMs <= 0) return null;
    const totalSec = Math.floor(remainingMs / 1000);
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    const formattedTime = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    return { password: info.password, formattedTime };
  };

  const handleClearTempPassword = (studentId: string) => {
    setTempPasswordMap((prev) => {
      const copy = { ...prev };
      delete copy[studentId];
      return copy;
    });
  };

  const debouncedSearch = useDebounce(search, 350);
  const [page, setPage] = useState(1);
  const [studentList, setStudentList] = useState<any[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [isFetchingMore, setIsFetchingMore] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [viewingImageUri, setViewingImageUri] = useState<string | null>(null);

  const { data: dashboardMetricsData } = useQuery({
    queryKey: ['admin-dashboard-metrics-flags'],
    queryFn: async () => {
      const res = await apiRequest('/admin/dashboard-metrics');
      return res.data || null;
    },
  });
  const featureFlags = dashboardMetricsData?.featureFlags || { enableReservedSeats: true, enableLockers: true, enableReferrals: true };

  const { data: paymentMaster } = useQuery({
    queryKey: ['payment-master'],
    queryFn: async () => {
      const res = await apiRequest('/admin/payment-master');
      return res.data || null;
    },
  });

  // Reset page when search or filter changes
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, statusFilter]);

  const { isLoading, refetch } = useQuery({
    queryKey: ['admin-students', debouncedSearch, statusFilter, page],
    queryFn: async () => {
      const statusParam = statusFilter !== 'ALL' ? `&status=${encodeURIComponent(statusFilter)}` : '';
      const res = await apiRequest(
        `/admin/students?search=${encodeURIComponent(debouncedSearch)}${statusParam}&page=${page}&limit=20`
      );
      if (!res.success) throw new Error(res.error?.message || 'Failed to fetch students');

      const newStudents = res.data?.students || [];
      const pagination = res.data?.pagination || {};
      setHasMore(!!pagination.hasMore);

      if (page === 1) {
        setStudentList(newStudents);
      } else {
        setStudentList((prev) => {
          const existingIds = new Set(prev.map((s) => s._id));
          const filteredNew = newStudents.filter((s: any) => !existingIds.has(s._id));
          return [...prev, ...filteredNew];
        });
      }
      setIsFetchingMore(false);
      setIsRefreshing(false);
      return res.data;
    },
    placeholderData: (previousData) => previousData,
  });

  const handleLoadMore = () => {
    if (hasMore && !isLoading && !isFetchingMore) {
      setIsFetchingMore(true);
      setPage((prev) => prev + 1);
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    if (page === 1) {
      await refetch();
    } else {
      setPage(1);
    }
  };

  const handleToggleStatus = (student: any) => {
    const isCurrentlyActive = student.membershipStatus === 'ACTIVE';

    if (isCurrentlyActive) {
      Alert.alert(
        'Confirm Inactivation',
        'Student will no longer be part of your library. Continue?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Yes, Mark Inactive',
            style: 'destructive',
            onPress: () => updateStatus(student._id, 'INACTIVE'),
          },
        ]
      );
    } else {
      Alert.alert(
        'Reactivate Student',
        `Reactivate ${student.userId?.fullName || 'student'} into your library?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Reactivate',
            onPress: () => updateStatus(student._id, 'ACTIVE'),
          },
        ]
      );
    }
  };

  const updateStatus = async (studentProfileId: string, newStatus: 'ACTIVE' | 'INACTIVE') => {
    setUpdatingStatus(true);
    try {
      const res = await apiRequest(`/admin/students/${studentProfileId}/status`, 'PATCH', { status: newStatus });

      if (res.success) {
        Alert.alert(
          'Status Updated',
          newStatus === 'INACTIVE'
            ? 'Student marked as Inactive. Assigned seat and locker have been released. Record will auto-delete in 30 days.'
            : 'Student reactivated successfully.'
        );
        setSelectedStudent(null);
        refetch();
      } else {
        Alert.alert('Error', res.error?.message || 'Failed to update student status');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'An unexpected error occurred.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleReferToOtherLibrary = (student: any) => {
    Alert.prompt(
      'Refer to Partner Library',
      `Enter Target Library Code to refer ${student.userId?.fullName || 'student'}:`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Refer Student',
          onPress: async (targetCode?: string) => {
            if (!targetCode) return;
            try {
              const res = await apiRequest('/admin/refer-student', 'POST', {
                studentProfileId: student._id,
                targetLibraryId: targetCode.trim(),
              });
              if (res.success) {
                Alert.alert('Referral Success', res.data?.message || 'Student referred successfully.');
              } else {
                Alert.alert('Error', res.error?.message || 'Referral failed.');
              }
            } catch (err: any) {
              Alert.alert('Error', err.message);
            }
          },
        },
      ]
    );
  };

  const isStudentExpired = (student: any): boolean => {
    if (!student) return false;
    if (student.membershipStatus === 'EXPIRED') return true;
    const expiryDate = student.toDate || student.membershipExpiresAt || student.validTo;
    if (!expiryDate) return false;
    const exp = new Date(expiryDate);
    if (isNaN(exp.getTime())) return false;
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    return exp.getTime() < todayStart.getTime();
  };

  const fetchEditAmenities = useCallback(async (fDate: string, tDate: string, fTime: string, tTime: string) => {
    if (!fDate || !tDate || !fTime || !tTime) return;
    setLoadingEditAmenities(true);
    try {
      const qStr = `fromDate=${encodeURIComponent(fDate)}&toDate=${encodeURIComponent(tDate)}&fromTime=${encodeURIComponent(fTime)}&toTime=${encodeURIComponent(tTime)}`;
      const [sRes, lRes] = await Promise.all([
        apiRequest(`/admin/seat-master?${qStr}`),
        apiRequest(`/admin/locker-master?${qStr}`),
      ]);
      if (sRes.success) setAvailableSeatsForEdit(sRes.data?.seats || sRes.data || []);
      if (lRes.success) setAvailableLockersForEdit(lRes.data?.lockers || lRes.data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingEditAmenities(false);
    }
  }, []);

  const handleOpenExtendModal = (student: any) => {
    setExtendTarget(student);
    const expiry = student.toDate || student.membershipExpiresAt;
    const baseToDateStr = expiry
      ? (typeof expiry === 'string' ? expiry.split('T')[0] : formatYMD(new Date(expiry)))
      : formatYMD(new Date());
    setCurrentSavedToDate(baseToDateStr);
    setExtendMonths('1');
    setExtendToDate(formatYMD(addMonths(baseToDateStr, 1)));
  };

  const handleExtendMonthsChange = (val: string) => {
    const clean = val.replace(/[^0-9]/g, '');
    setExtendMonths(clean);
    const monthsNum = Math.max(1, parseInt(clean, 10) || 1);
    if (currentSavedToDate) {
      setExtendToDate(formatYMD(addMonths(currentSavedToDate, monthsNum)));
    }
  };

  const handleExtendToDateChange = (newDateStr: string) => {
    setExtendToDate(newDateStr);
    if (currentSavedToDate && /^\d{4}-\d{2}-\d{2}$/.test(newDateStr.trim())) {
      const monthsCount = calculateMonthsBetween(currentSavedToDate, newDateStr.trim());
      setExtendMonths(String(Math.max(1, monthsCount)));
    }
  };

  const extendDuration = useMemo(() => {
    if (!currentSavedToDate || !extendToDate) {
      return { months: 0, days: 0, totalMonthFactor: 0, durationLabel: '0 Month(s)' };
    }
    return calculateExactMonthsAndDays(currentSavedToDate, extendToDate);
  }, [currentSavedToDate, extendToDate]);

  const extensionPricing = useMemo(() => {
    if (!extendTarget || !paymentMaster || extendDuration.totalMonthFactor <= 0) {
      return { libraryCharge: 0, seatCharge: 0, lockerCharge: 0, subtotal: 0 };
    }
    const hours = calculateSlotDurationHours(extendTarget.fromTime || '06:00', extendTarget.toTime || '23:00');
    const seatObj = extendTarget.currentSeatId || extendTarget.assignedSeatId;
    const lockerObj = extendTarget.currentLockerId || extendTarget.assignedLockerId;
    return calculateSlotPricing(
      paymentMaster,
      hours,
      extendDuration.totalMonthFactor,
      !!seatObj,
      !!lockerObj,
      seatObj?.priceMonthly,
      lockerObj?.priceMonthly
    );
  }, [extendTarget, paymentMaster, extendDuration]);

  const handleConfirmExtend = async () => {
    if (!extendTarget) return;
    const monthsNum = parseInt(extendMonths, 10);
    if (isNaN(monthsNum) || monthsNum < 1 || monthsNum > 50) {
      Alert.alert('Validation Error', 'Months must be between 1 and 50.');
      return;
    }

    setExtendingPlan(true);
    try {
      const res = await apiRequest(`/admin/students/${extendTarget._id}/extend`, 'POST', {
        months: monthsNum,
        newToDate: extendToDate,
        baseDate: currentSavedToDate,
      });
      if (res.success && res.data) {
        const updatedStudent = res.data.student || {
          ...extendTarget,
          toDate: res.data.newToDate || extendToDate,
          membershipExpiresAt: res.data.newToDate || extendToDate,
          membershipStatus: 'ACTIVE',
        };
        Alert.alert(
          'Subscription Extended 🎉',
          res.message || res.data?.message || `Extended until ${formatDisplayDate(extendToDate)}!`
        );
        setExtendTarget(null);
        if (selectedStudent?._id === extendTarget._id) {
          setSelectedStudent(updatedStudent);
        }
        await refetch();
        queryClient.invalidateQueries({ queryKey: ['admin-metrics'] });
      } else {
        Alert.alert('Error', res.error?.message || 'Failed to extend subscription.');
      }
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Error extending subscription.');
    } finally {
      setExtendingPlan(false);
    }
  };

  const handleQuickResetPassword = async () => {
    if (!passwordTarget) return;
    if (!quickNewPassword.trim() || quickNewPassword.trim().length < 4) {
      Alert.alert('Validation Error', 'New password must be at least 4 characters.');
      return;
    }

    setResettingPwd(true);
    try {
      const res = await apiRequest(`/admin/students/${passwordTarget._id}`, 'PUT', {
        newPassword: quickNewPassword.trim(),
      });
      if (res.success) {
        setTempPasswordMap((prev) => ({
          ...prev,
          [passwordTarget._id]: {
            password: quickNewPassword.trim(),
            expiresAt: Date.now() + 10 * 60 * 1000,
          },
        }));
        Alert.alert(
          'Password Reset 🎉',
          `Password for ${passwordTarget.userId?.fullName || 'Student'} updated.`
        );
        setPasswordTarget(null);
        setQuickNewPassword('');
        await refetch();
      } else {
        Alert.alert('Error', res.error?.message || 'Failed to reset password.');
      }
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Failed to reset password.');
    } finally {
      setResettingPwd(false);
    }
  };

  const handleDirectCheckIn = async (studentProfileId: string) => {
    setAttendanceLoadingId(studentProfileId);
    try {
      const res = await apiRequest('/attendance/direct-checkin', 'POST', { studentProfileId });
      if (res.success) {
        Alert.alert('Checked In ✅', res.message || 'Student checked in successfully.');
        if (selectedStudent?._id === studentProfileId) {
          setSelectedStudent((prev: any) => ({
            ...prev,
            isCheckedIn: true,
            activeAttendanceSession: res.data?.session || { status: 'ACTIVE' },
          }));
        }
        await refetch();
        queryClient.invalidateQueries({ queryKey: ['active-attendance-logs'] });
      } else {
        Alert.alert('Check-In Failed', res.error?.message || 'Check-in failed.');
      }
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Check-in failed.');
    } finally {
      setAttendanceLoadingId(null);
    }
  };

  const handleDirectCheckOut = async (studentProfileId: string) => {
    setAttendanceLoadingId(studentProfileId);
    try {
      const res = await apiRequest('/attendance/direct-checkout', 'POST', { studentProfileId });
      if (res.success) {
        Alert.alert('Checked Out ✅', res.message || 'Student checked out successfully.');
        if (selectedStudent?._id === studentProfileId) {
          setSelectedStudent((prev: any) => ({
            ...prev,
            isCheckedIn: false,
            activeAttendanceSession: null,
            pendingAttendanceRequest: null,
          }));
        }
        await refetch();
        queryClient.invalidateQueries({ queryKey: ['active-attendance-logs'] });
      } else {
        Alert.alert('Check-Out Failed', res.error?.message || 'Check-out failed.');
      }
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Check-out failed.');
    } finally {
      setAttendanceLoadingId(null);
    }
  };

  const handleReleaseAmenity = (type: 'SEAT' | 'LOCKER', itemId: string, itemLabel: string, studentId: string) => {
    Alert.alert(
      `Release ${type === 'SEAT' ? 'Seat' : 'Locker'}`,
      `Release ${itemLabel} from this student? It will immediately become AVAILABLE.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Release Now',
          style: 'destructive',
          onPress: async () => {
            try {
              const endpoint = type === 'SEAT' ? '/admin/seat-master' : '/admin/locker-master';
              const res = await apiRequest(endpoint, 'POST', {
                action: 'UNASSIGN_STUDENT',
                [type === 'SEAT' ? 'seatId' : 'lockerId']: itemId,
                studentProfileId: studentId,
              });
              if (res.success) {
                Alert.alert('Released ✅', `${itemLabel} released successfully.`);
                setSelectedStudent(null);
                await refetch();
              } else {
                Alert.alert('Error', res.error?.message || `Failed to release ${type.toLowerCase()}.`);
              }
            } catch (e: any) {
              Alert.alert('Error', e?.message || 'Failed to release item.');
            }
          },
        },
      ]
    );
  };

  const handleStartEdit = (student: any) => {
    setEditingStudent(student);
    setEditFullName(student.userId?.fullName || '');
    setEditPhone(student.userId?.phone || '');
    setEditAadharNumber(student.aadharNumber || '');
    const fTime = student.fromTime || '06:00';
    const tTime = student.toTime || '23:00';
    setEditFromTime(fTime);
    setEditToTime(tTime);
    setEditPassword('');
    setEditProfileImage(null);
    setRecordExtensionPayment(true);

    const todayObj = new Date();
    const rawFromDate = student.fromDate || student.membershipStartedAt || student.createdAt;
    const fDate = rawFromDate
      ? (typeof rawFromDate === 'string' ? rawFromDate.split('T')[0] : formatYMD(new Date(rawFromDate)))
      : formatYMD(todayObj);
    const expiry = student.toDate || student.membershipExpiresAt;
    const tDate = expiry
      ? (typeof expiry === 'string' ? expiry.split('T')[0] : formatYMD(new Date(expiry)))
      : formatYMD(addMonths(todayObj, 1));

    setCurrentSavedToDate(tDate);
    setEditFromDate(fDate);
    setEditToDate(tDate);

    const currentSeatObj = student.currentSeatId || student.assignedSeatId;
    const currentLockerObj = student.currentLockerId || student.assignedLockerId;
    setEditSelectedSeatId(currentSeatObj?._id || currentSeatObj || null);
    setEditSelectedLockerId(currentLockerObj?._id || currentLockerObj || null);

    fetchEditAmenities(fDate, tDate, fTime, tTime);
  };

  const editExtensionDuration = useMemo(() => {
    if (!currentSavedToDate || !editToDate) {
      return { months: 0, days: 0, totalMonthFactor: 0, durationLabel: '0 Month(s)' };
    }
    return calculateExactMonthsAndDays(currentSavedToDate, editToDate);
  }, [currentSavedToDate, editToDate]);

  const editExtensionPricing = useMemo(() => {
    if (!editingStudent || !paymentMaster || editExtensionDuration.totalMonthFactor <= 0) {
      return { libraryCharge: 0, seatCharge: 0, lockerCharge: 0, subtotal: 0 };
    }
    const hours = calculateSlotDurationHours(editFromTime, editToTime);
    const seatObj = availableSeatsForEdit.find((s) => s._id === editSelectedSeatId) || editingStudent.currentSeatId;
    const lockerObj = availableLockersForEdit.find((l) => l._id === editSelectedLockerId) || editingStudent.currentLockerId;
    return calculateSlotPricing(
      paymentMaster,
      hours,
      editExtensionDuration.totalMonthFactor,
      !!editSelectedSeatId,
      !!editSelectedLockerId,
      seatObj?.priceMonthly,
      lockerObj?.priceMonthly
    );
  }, [editingStudent, paymentMaster, editExtensionDuration, editFromTime, editToTime, editSelectedSeatId, editSelectedLockerId, availableSeatsForEdit, availableLockersForEdit]);

  const handlePickEditImage = async () => {
    try {
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (permissionResult && !permissionResult.granted) {
        Alert.alert('Permission Denied', 'Permission to access gallery is required to upload profile photo.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        const ext = asset.uri.split('.').pop()?.toLowerCase() || 'jpg';

        setEditProfileImage({
          uri: asset.uri,
          type: asset.mimeType || `image/${ext}`,
          fileName: asset.fileName || `profile.${ext}`,
        });
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to pick profile picture');
    }
  };

  const handleSaveEdit = async () => {
    if (!editingStudent) return;

    if (!editFullName.trim() || editFullName.trim().length < 2) {
      Alert.alert('Validation Error', 'Full Name must be at least 2 characters.');
      return;
    }

    const phoneRegex = /^\d{10}$/;
    if (!phoneRegex.test(editPhone.trim())) {
      Alert.alert('Validation Error', 'Phone number must be exactly 10 numeric digits.');
      return;
    }

    if (editAadharNumber.trim() && !/^\d{12}$/.test(editAadharNumber.trim())) {
      Alert.alert('Validation Error', 'Aadhaar Card number must be exactly 12 numeric digits.');
      return;
    }

    if (editPassword.trim() && editPassword.trim().length < 4) {
      Alert.alert('Validation Error', 'New password must be at least 4 characters long.');
      return;
    }

    const fromNum = parseTimeToHourNum(editFromTime);
    const toNum = parseTimeToHourNum(editToTime);
    const effToNum = toNum > fromNum ? toNum : 24;
    if (effToNum <= fromNum) {
      Alert.alert('Validation Error', 'To Time must be after From Time.');
      return;
    }

    setSubmittingEdit(true);
    try {
      // 1. Handle Extension billing if ToDate extended beyond currentSavedToDate
      if (currentSavedToDate && editToDate && editToDate > currentSavedToDate) {
        const extendRes = await apiRequest(`/admin/students/${editingStudent._id}/extend`, 'POST', {
          newToDate: editToDate,
          baseDate: currentSavedToDate,
          recordPayment: recordExtensionPayment,
          fromTime: editFromTime,
          toTime: editToTime,
        });
        if (!extendRes.success) {
          throw new Error(extendRes.error?.message || 'Failed to process subscription extension');
        }
      }

      // 2. Save core student profile details
      const formData = new FormData();
      formData.append('fullName', editFullName.trim());
      formData.append('phone', editPhone.trim());
      if (editAadharNumber.trim()) {
        formData.append('aadharNumber', editAadharNumber.trim());
      }
      formData.append('fromTime', editFromTime);
      formData.append('toTime', editToTime);
      if (editFromDate) formData.append('fromDate', editFromDate);
      if (editToDate) formData.append('toDate', editToDate);

      if (editPassword.trim()) {
        formData.append('newPassword', editPassword.trim());
      }

      if (editProfileImage) {
        formData.append('profilePicture', {
          uri: editProfileImage.uri,
          name: editProfileImage.fileName || 'profile.jpg',
          type: editProfileImage.type || 'image/jpeg',
        } as any);
      }

      const res = await apiRequest(`/admin/students/${editingStudent._id}`, {
        method: 'PUT',
        body: formData,
      });

      if (!res.success || !res.data) {
        throw new Error(res.error?.message || 'Failed to update student profile.');
      }

      // 3. Handle Seat Assignment Changes
      const origSeatObj = editingStudent.currentSeatId || editingStudent.assignedSeatId;
      const originalSeatId = origSeatObj?._id || origSeatObj || null;
      const isSeatChanged = editSelectedSeatId !== originalSeatId;
      const isShiftChanged = editingStudent.fromTime !== editFromTime || editingStudent.toTime !== editToTime;

      if (isSeatChanged || (editSelectedSeatId && isShiftChanged)) {
        if (originalSeatId && isSeatChanged) {
          const unassignRes = await apiRequest('/admin/seat-master', 'POST', {
            action: 'UNASSIGN_STUDENT',
            seatId: originalSeatId,
            studentProfileId: editingStudent._id,
          });
          if (!unassignRes.success) {
            throw new Error(unassignRes.error?.message || 'Failed to release previous seat assignment');
          }
        }
        if (editSelectedSeatId) {
          const assignRes = await apiRequest('/admin/seat-master', 'POST', {
            action: 'ASSIGN_STUDENT',
            seatId: editSelectedSeatId,
            studentProfileId: editingStudent._id,
            fromTime: editFromTime,
            toTime: editToTime,
            fromDate: editFromDate,
            toDate: editToDate,
          });
          if (!assignRes.success) {
            throw new Error(assignRes.error?.message || 'Failed to assign selected seat');
          }
        }
      }

      // 4. Handle Locker Assignment Changes
      const origLockerObj = editingStudent.currentLockerId || editingStudent.assignedLockerId;
      const originalLockerId = origLockerObj?._id || origLockerObj || null;
      const isLockerChanged = editSelectedLockerId !== originalLockerId;

      if (isLockerChanged || (editSelectedLockerId && isShiftChanged)) {
        if (originalLockerId && isLockerChanged) {
          const unassignLockerRes = await apiRequest('/admin/locker-master', 'POST', {
            action: 'UNASSIGN_STUDENT',
            lockerId: originalLockerId,
            studentProfileId: editingStudent._id,
          });
          if (!unassignLockerRes.success) {
            throw new Error(unassignLockerRes.error?.message || 'Failed to release previous locker assignment');
          }
        }
        if (editSelectedLockerId) {
          const assignLockerRes = await apiRequest('/admin/locker-master', 'POST', {
            action: 'ASSIGN_STUDENT',
            lockerId: editSelectedLockerId,
            studentProfileId: editingStudent._id,
            fromTime: editFromTime,
            toTime: editToTime,
            fromDate: editFromDate,
            toDate: editToDate,
          });
          if (!assignLockerRes.success) {
            throw new Error(assignLockerRes.error?.message || 'Failed to assign selected locker');
          }
        }
      }

      Alert.alert('Student Profile Updated ✅', 'Student profile details updated successfully.');

      if (res.data.passwordUpdated && res.data.tempPassword) {
        setTempPasswordMap((prev) => ({
          ...prev,
          [editingStudent._id]: {
            password: res.data.tempPassword,
            expiresAt: Date.now() + 10 * 60 * 1000,
          },
        }));
      }

      setEditingStudent(null);
      setSelectedStudent(null);
      await refetch();
      queryClient.invalidateQueries({ queryKey: ['admin-metrics'] });
    } catch (err: any) {
      Alert.alert('Error', err.message || 'An unexpected error occurred while updating profile.');
    } finally {
      setSubmittingEdit(false);
    }
  };

  const handleCopyPassword = async (pwd: string) => {
    try {
      if (Clipboard && typeof Clipboard.setStringAsync === 'function') {
        await Clipboard.setStringAsync(pwd);
        Alert.alert('Copied! 📋', 'New password copied to clipboard.');
      } else {
        Alert.alert('New Password', pwd);
      }
    } catch {
      Alert.alert('New Password', pwd);
    }
  };

  const renderStudentItem = ({ item }: { item: any }) => {
    const expired = isStudentExpired(item);
    const isActive = item.membershipStatus === 'ACTIVE' && !expired;
    const isInactive = item.membershipStatus === 'INACTIVE';
    const isCheckedIn = item.isCheckedIn || !!item.activeAttendanceSession;
    const isAttPending = !!item.pendingAttendanceRequest;
    const imgUrl = getFullImageUrl(item.profilePictureUrl || item.profilePicture);

    return (
      <TouchableOpacity style={styles.studentCard} onPress={() => setSelectedStudent(item)} activeOpacity={0.7}>
        <View style={styles.studentHeader}>
          <View style={styles.studentHeaderLeft}>
            {imgUrl ? (
              <Image source={{ uri: imgUrl }} style={styles.cardAvatar} />
            ) : (
              <View style={styles.cardAvatarFallback}>
                <Text style={styles.cardAvatarText}>
                  {(item.userId?.fullName || 'S').slice(0, 2).toUpperCase()}
                </Text>
              </View>
            )}
            <View>
              <Text style={styles.studentName}>{item.userId?.fullName || 'Student'}</Text>
              <Text style={styles.cardSubText}>ID: {item.studentIdCardNo || 'N/A'}</Text>
            </View>
          </View>

          <View style={[styles.badge, isActive ? styles.bgActive : isInactive ? styles.bgInactive : styles.bgExpired]}>
            <Text style={[styles.badgeText, isActive ? styles.textActive : isInactive ? styles.textInactive : styles.textExpired]}>
              {expired ? 'EXPIRED' : item.membershipStatus}
            </Text>
          </View>
        </View>

        <Text style={styles.detailText}>📞 Phone: {item.userId?.phone || 'N/A'}</Text>
        <Text style={styles.detailText}>🪪 Aadhaar: {item.aadharNumber || 'N/A'}</Text>
        <Text style={styles.detailText}>
          🗓️ Plan: {item.monthsCount || 1} Month(s) ({formatDate(item.fromDate)} to {formatDate(item.toDate || item.membershipExpiresAt)})
        </Text>
        <Text style={[styles.detailText, { marginTop: 4, fontWeight: '700', color: isCheckedIn ? '#15803D' : isAttPending ? '#B45309' : '#64748B' }]}>
          {isCheckedIn ? '🟢 Checked In' : isAttPending ? '⏳ Attendance Pending' : '⚪ Checked Out'}
        </Text>

        {(featureFlags.enableReservedSeats !== false || featureFlags.enableLockers !== false) && (
          <View style={styles.miniMetaRow}>
            {featureFlags.enableReservedSeats !== false && (
              <Text style={styles.miniMetaText}>
                🪑 Seat: {item.currentSeatId ? `Floor ${item.currentSeatId.floor || 1} (S-${item.currentSeatId.seatNumber})` : 'None'}
              </Text>
            )}
            {featureFlags.enableLockers !== false && (
              <Text style={styles.miniMetaText}>
                🔒 Locker: {item.currentLockerId ? `Floor ${item.currentLockerId.floor || 1} (L-${item.currentLockerId.lockerNumber})` : 'None'}
              </Text>
            )}
          </View>
        )}

        {/* Quick Inline Actions */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
          {item.membershipStatus === 'ACTIVE' && !expired && (
            isCheckedIn ? (
              <TouchableOpacity
                style={{ backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FCA5A5', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 7 }}
                disabled={attendanceLoadingId === item._id}
                onPress={() => handleDirectCheckOut(item._id)}
              >
                <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#DC2626' }}>
                  {attendanceLoadingId === item._id ? '...' : '🚪 Check Out'}
                </Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={{ backgroundColor: '#DCFCE7', borderWidth: 1, borderColor: '#86EFAC', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 7 }}
                disabled={attendanceLoadingId === item._id}
                onPress={() => handleDirectCheckIn(item._id)}
              >
                <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#15803D' }}>
                  {attendanceLoadingId === item._id ? '...' : '🟢 Check In'}
                </Text>
              </TouchableOpacity>
            )
          )}
          <TouchableOpacity
            style={{ backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 7 }}
            onPress={() => handleOpenExtendModal(item)}
          >
            <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#1D4ED8' }}>⏳ Extend</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 7 }}
            onPress={() => {
              setPasswordTarget(item);
              setQuickNewPassword('');
            }}
          >
            <Text style={{ fontSize: 11.5, fontWeight: '700', color: '#334155' }}>🔑 Password</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.tapToViewHint}>Tap card for complete profile details ➔</Text>
      </TouchableOpacity>
    );
  };

  const tempPwdInfo = selectedStudent ? getTempPasswordInfo(selectedStudent._id) : null;
  const currentDetailsImgUrl = selectedStudent
    ? getFullImageUrl(selectedStudent.profilePictureUrl || selectedStudent.profilePicture)
    : null;

  return (
    <View style={styles.container}>
      <HamburgerMenu title="Search & Manage Students" role="LIBRARY_ADMIN" items={LOCAL_ADMIN_MENU} />

      <View style={styles.contentPadding}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search student by name, phone, or ID..."
          placeholderTextColor="#64748B"
          value={search}
          onChangeText={setSearch}
        />

        {/* Status Filter Chips */}
        <View style={{ flexDirection: 'row', gap: 6, marginBottom: 12 }}>
          {(['ALL', 'ACTIVE', 'EXPIRED', 'INACTIVE'] as const).map((st) => (
            <TouchableOpacity
              key={st}
              onPress={() => setStatusFilter(st)}
              style={{
                flex: 1,
                paddingVertical: 7,
                borderRadius: 8,
                backgroundColor: statusFilter === st ? '#2563EB' : '#E2E8F0',
                alignItems: 'center',
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: '800', color: statusFilter === st ? '#FFFFFF' : '#475569' }}>
                {st}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {isLoading && page === 1 && studentList.length === 0 ? (
          <ActivityIndicator size="large" color="#2563EB" style={{ marginTop: 40 }} />
        ) : (
          <FlatList
            data={studentList}
            keyExtractor={(item) => item._id}
            renderItem={renderStudentItem}
            contentContainerStyle={styles.list}
            keyboardShouldPersistTaps="handled"
            initialNumToRender={10}
            maxToRenderPerBatch={10}
            windowSize={5}
            removeClippedSubviews={Platform.OS !== 'web'}
            onEndReached={handleLoadMore}
            onEndReachedThreshold={0.5}
            refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} tintColor="#2563EB" />}
            ListEmptyComponent={<Text style={styles.emptyText}>No students found matching search criteria.</Text>}
            ListFooterComponent={
              isFetchingMore ? (
                <View style={{ paddingVertical: 16, alignItems: 'center' }}>
                  <ActivityIndicator size="small" color="#2563EB" />
                  <Text style={{ fontSize: 12, color: '#64748B', marginTop: 4 }}>Loading more students...</Text>
                </View>
              ) : undefined
            }
          />
        )}
      </View>

      {/* --- STUDENT DETAIL MODAL --- */}
      <Modal visible={!!selectedStudent} animationType="slide" transparent={true} onRequestClose={() => setSelectedStudent(null)}>
        {selectedStudent && (
          <View style={styles.modalOverlay}>
            <View style={styles.modalContainer}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Student Profile Details</Text>
                <TouchableOpacity onPress={() => setSelectedStudent(null)} style={styles.closeBtn}>
                  <Text style={styles.closeBtnText}>✕</Text>
                </TouchableOpacity>
              </View>

              <ScrollView contentContainerStyle={styles.modalBody}>
                {/* Profile Photo & Name Header */}
                <View style={styles.profileHeroCard}>
                  {currentDetailsImgUrl ? (
                    <Image source={{ uri: currentDetailsImgUrl }} style={styles.heroAvatar} />
                  ) : (
                    <View style={styles.heroAvatarFallback}>
                      <Text style={styles.heroAvatarText}>
                        {(selectedStudent.userId?.fullName || 'S').slice(0, 2).toUpperCase()}
                      </Text>
                    </View>
                  )}

                  <Text style={styles.profileName}>{selectedStudent.userId?.fullName || 'Student Name'}</Text>
                  <View
                    style={[
                      styles.badge,
                      selectedStudent.membershipStatus === 'ACTIVE'
                        ? styles.bgActive
                        : selectedStudent.membershipStatus === 'INACTIVE'
                          ? styles.bgInactive
                          : styles.bgExpired,
                      { marginTop: 6 },
                    ]}
                  >
                    <Text
                      style={[
                        styles.badgeText,
                        selectedStudent.membershipStatus === 'ACTIVE'
                          ? styles.textActive
                          : selectedStudent.membershipStatus === 'INACTIVE'
                            ? styles.textInactive
                            : styles.textExpired,
                      ]}
                    >
                      {selectedStudent.membershipStatus}
                    </Text>
                  </View>
                </View>

                {/* 10-MINUTE TEMPORARY PASSWORD BANNER */}
                {tempPwdInfo && (
                  <View style={styles.tempPwdBanner}>
                    <View style={styles.tempPwdHeader}>
                      <Text style={styles.tempPwdIcon}>🔑</Text>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.tempPwdTitle}>Newly Set Password</Text>
                        <Text style={styles.tempPwdSub}>
                          ⏱️ Visible for: <Text style={styles.boldTime}>{tempPwdInfo.formattedTime}</Text> (Auto-hides in 10 minutes)
                        </Text>
                      </View>
                      <TouchableOpacity style={styles.tempPwdCopyBtn} onPress={() => handleCopyPassword(tempPwdInfo.password)}>
                        <Text style={styles.tempPwdCopyText}>📋 Copy</Text>
                      </TouchableOpacity>
                    </View>
                    <View style={styles.tempPwdBox}>
                      <Text style={styles.tempPwdText} selectable={true}>
                        {tempPwdInfo.password}
                      </Text>
                    </View>
                    <TouchableOpacity style={styles.tempPwdHideBtn} onPress={() => handleClearTempPassword(selectedStudent._id)}>
                      <Text style={styles.tempPwdHideText}>Hide Password Now</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {/* Profile Information List */}
                <View style={styles.detailBox}>
                  <Text style={styles.fieldLabel}>Phone Number</Text>
                  <Text style={styles.fieldValue}>{selectedStudent.userId?.phone || 'N/A'}</Text>
                </View>

                <View style={styles.detailBox}>
                  <Text style={styles.fieldLabel}>Aadhaar Card Number</Text>
                  <Text style={styles.fieldValue}>{selectedStudent.aadharNumber || 'N/A'}</Text>
                </View>

                <View style={styles.detailBox}>
                  <Text style={styles.fieldLabel}>Payment Rejection Strikes</Text>
                  <Text style={[styles.fieldValue, selectedStudent.rejectionCount >= 2 ? styles.textDanger : null]}>
                    {selectedStudent.rejectionCount || 0} / 3 Strikes{' '}
                    {selectedStudent.rejectionCount >= 3
                      ? '(ACCOUNT INACTIVE)'
                      : selectedStudent.rejectionCount === 2
                        ? '(⚠️ 1 Strike Remaining)'
                        : ''}
                  </Text>
                </View>

                <View style={styles.detailBox}>
                  <Text style={styles.fieldLabel}>Months Enrolled</Text>
                  <Text style={styles.fieldValue}>{selectedStudent.monthsCount || 1} Month(s)</Text>
                </View>

                <View style={styles.detailBox}>
                  <Text style={styles.fieldLabel}>Coverage Dates (From / To)</Text>
                  <Text style={styles.fieldValue}>
                    {formatDate(selectedStudent.fromDate)} — {formatDate(selectedStudent.toDate || selectedStudent.membershipExpiresAt)}
                  </Text>
                </View>

                <View style={styles.detailBox}>
                  <Text style={styles.fieldLabel}>From Time</Text>
                  <Text style={styles.fieldValue}>
                    {selectedStudent.fromTime ? getTimeSlotLabel(selectedStudent.fromTime) : 'N/A'}
                  </Text>
                </View>

                <View style={styles.detailBox}>
                  <Text style={styles.fieldLabel}>To Time</Text>
                  <Text style={styles.fieldValue}>
                    {selectedStudent.toTime ? getTimeSlotLabel(selectedStudent.toTime) : 'N/A'}
                  </Text>
                </View>

                {/* Seat Reservation Details */}
                {featureFlags.enableReservedSeats !== false && (
                  <View style={styles.detailBox}>
                    <Text style={styles.fieldLabel}>Seat Reserved</Text>
                    {selectedStudent.currentSeatId ? (
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 2 }}>
                        <Text style={styles.fieldValueHighlight}>
                          Floor {selectedStudent.currentSeatId.floor || 1} • Seat {selectedStudent.currentSeatId.seatNumber}
                        </Text>
                        <TouchableOpacity
                          style={{ backgroundColor: '#FEE2E2', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 }}
                          onPress={() =>
                            handleReleaseAmenity(
                              'SEAT',
                              selectedStudent.currentSeatId._id,
                              `Seat ${selectedStudent.currentSeatId.seatNumber}`,
                              selectedStudent._id
                            )
                          }
                        >
                          <Text style={{ color: '#DC2626', fontSize: 11, fontWeight: '800' }}>Release Seat</Text>
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <Text style={styles.fieldValueMuted}>No seat reserved</Text>
                    )}
                  </View>
                )}

                {/* Locker Reservation Details */}
                {featureFlags.enableLockers !== false && (
                  <View style={styles.detailBox}>
                    <Text style={styles.fieldLabel}>Locker Reserved</Text>
                    {selectedStudent.currentLockerId ? (
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 2 }}>
                        <Text style={styles.fieldValueHighlight}>
                          Floor {selectedStudent.currentLockerId.floor || 1} • Locker {selectedStudent.currentLockerId.lockerNumber}
                        </Text>
                        <TouchableOpacity
                          style={{ backgroundColor: '#FEE2E2', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 }}
                          onPress={() =>
                            handleReleaseAmenity(
                              'LOCKER',
                              selectedStudent.currentLockerId._id,
                              `Locker ${selectedStudent.currentLockerId.lockerNumber}`,
                              selectedStudent._id
                            )
                          }
                        >
                          <Text style={{ color: '#DC2626', fontSize: 11, fontWeight: '800' }}>Release Locker</Text>
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <Text style={styles.fieldValueMuted}>No locker reserved</Text>
                    )}
                  </View>
                )}

                {/* Payment Amount & Method */}
                <View style={styles.detailBox}>
                  <Text style={styles.fieldLabel}>Latest Payment Info</Text>
                  {selectedStudent.latestPayment ? (
                    <Text style={styles.fieldValueSuccess}>
                      ₹{selectedStudent.latestPayment.amount} via {selectedStudent.latestPayment.paymentMethod || 'Cash'} (
                      {selectedStudent.latestPayment.paymentType})
                    </Text>
                  ) : (
                    <Text style={styles.fieldValueMuted}>No payment recorded</Text>
                  )}
                </View>

                {/* Complete Payment History */}
                <View style={{ marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: '#E2E8F0' }}>
                  <Text style={{ fontSize: 14, fontWeight: '800', color: '#0F172A', marginBottom: 8 }}>
                    💳 Payment History & Screenshots
                  </Text>
                  {selectedStudent.paymentsHistory && selectedStudent.paymentsHistory.length > 0 ? (
                    selectedStudent.paymentsHistory.map((pay: any, idx: number) => (
                      <View
                        key={pay._id || idx}
                        style={{
                          backgroundColor: '#F8FAFC',
                          borderRadius: 8,
                          padding: 10,
                          marginBottom: 8,
                          borderWidth: 1,
                          borderColor: '#E2E8F0',
                        }}
                      >
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Text style={{ fontSize: 14, fontWeight: '800', color: '#16A34A' }}>₹{pay.amount}</Text>
                          <Text
                            style={{
                              fontSize: 10,
                              fontWeight: '800',
                              paddingHorizontal: 8,
                              paddingVertical: 2,
                              borderRadius: 4,
                              overflow: 'hidden',
                              color: pay.status === 'APPROVED' ? '#16A34A' : pay.status === 'REJECTED' ? '#DC2626' : '#D97706',
                              backgroundColor: pay.status === 'APPROVED' ? '#DCFCE7' : pay.status === 'REJECTED' ? '#FEE2E2' : '#FEF3C7',
                            }}
                          >
                            {pay.status}
                          </Text>
                        </View>
                        <Text style={{ fontSize: 11, color: '#64748B', marginTop: 4 }}>
                          {pay.paymentMethod || 'Cash'} • {pay.paymentType} • {formatDate(pay.createdAt)}
                        </Text>
                        {pay.adminNotes ? (
                          <Text style={{ fontSize: 11, color: '#D97706', marginTop: 2, fontStyle: 'italic' }}>
                            Notes: {pay.adminNotes}
                          </Text>
                        ) : null}
                        {pay.proofImageUrl ? (
                          <TouchableOpacity
                            style={{
                              backgroundColor: '#EFF6FF',
                              borderWidth: 1,
                              borderColor: '#BFDBFE',
                              paddingVertical: 6,
                              paddingHorizontal: 10,
                              borderRadius: 6,
                              marginTop: 8,
                              alignItems: 'center',
                            }}
                            onPress={() => setViewingImageUri(pay.proofImageUrl)}
                          >
                            <Text style={{ color: '#2563EB', fontWeight: '800', fontSize: 12 }}>
                              👁️ View Payment Proof Screenshot
                            </Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    ))
                  ) : (
                    <Text style={styles.fieldValueMuted}>No payments recorded for this student.</Text>
                  )}
                </View>

                {/* Inactive Policy Warning */}
                {selectedStudent.membershipStatus === 'INACTIVE' && (
                  <View style={styles.inactiveWarningBox}>
                    <Text style={styles.inactiveWarningText}>
                      ⚠️ Student is inactive. Reserved seat and locker have been released. Inactive record will be permanently deleted 30 days after inactivation.
                    </Text>
                  </View>
                )}

                {/* Action Buttons */}
                <View style={styles.actionBtnContainer}>
                  {selectedStudent.membershipStatus === 'ACTIVE' && !isStudentExpired(selectedStudent) && (
                    <TouchableOpacity
                      style={{
                        backgroundColor: selectedStudent.isCheckedIn ? '#FEF2F2' : '#DCFCE7',
                        borderWidth: 1,
                        borderColor: selectedStudent.isCheckedIn ? '#FCA5A5' : '#86EFAC',
                        paddingVertical: 12,
                        borderRadius: 10,
                        alignItems: 'center',
                      }}
                      disabled={attendanceLoadingId === selectedStudent._id}
                      onPress={() =>
                        selectedStudent.isCheckedIn
                          ? handleDirectCheckOut(selectedStudent._id)
                          : handleDirectCheckIn(selectedStudent._id)
                      }
                    >
                      <Text
                        style={{
                          fontWeight: '800',
                          fontSize: 13.5,
                          color: selectedStudent.isCheckedIn ? '#DC2626' : '#15803D',
                        }}
                      >
                        {attendanceLoadingId === selectedStudent._id
                          ? 'Processing...'
                          : selectedStudent.isCheckedIn
                          ? '🚪 Direct Check-Out Student'
                          : '🟢 Direct Check-In Student'}
                      </Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity
                    style={{
                      backgroundColor: '#EFF6FF',
                      borderWidth: 1,
                      borderColor: '#BFDBFE',
                      paddingVertical: 12,
                      borderRadius: 10,
                      alignItems: 'center',
                    }}
                    onPress={() => handleOpenExtendModal(selectedStudent)}
                  >
                    <Text style={{ fontWeight: '800', fontSize: 13.5, color: '#1D4ED8' }}>
                      ⏳ Extend Subscription Plan
                    </Text>
                  </TouchableOpacity>

                  {/* EDIT PROFILE BUTTON */}
                  <TouchableOpacity style={styles.editProfileBtn} onPress={() => handleStartEdit(selectedStudent)}>
                    <Text style={styles.editProfileBtnText}>✏️ Edit Profile Details & Amenities</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.statusToggleBtn,
                      selectedStudent.membershipStatus === 'ACTIVE' ? styles.btnDanger : styles.btnSuccess,
                      updatingStatus && styles.btnDisabled,
                    ]}
                    onPress={() => handleToggleStatus(selectedStudent)}
                    disabled={updatingStatus}
                  >
                    {updatingStatus ? (
                      <ActivityIndicator color="#FFF" />
                    ) : (
                      <Text style={styles.statusToggleBtnText}>
                        {selectedStudent.membershipStatus === 'ACTIVE' ? '🚫 Mark as Inactive' : '✅ Reactivate Student'}
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>
              </ScrollView>
            </View>
          </View>
        )}
      </Modal>

      {/* --- EDIT STUDENT PROFILE MODAL --- */}
      <Modal visible={!!editingStudent} animationType="slide" transparent={true} onRequestClose={() => setEditingStudent(null)}>
        {editingStudent && (
          <View style={styles.modalOverlay}>
            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, justifyContent: 'center' }}>
              <View style={styles.modalContainer}>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>Edit Student Details</Text>
                  <TouchableOpacity onPress={() => setEditingStudent(null)} style={styles.closeBtn}>
                    <Text style={styles.closeBtnText}>✕</Text>
                  </TouchableOpacity>
                </View>

                <ScrollView contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled">
                  {/* Profile Picture Upload/Preview */}
                  <View style={styles.editAvatarContainer}>
                    {editProfileImage ? (
                      <Image source={{ uri: editProfileImage.uri }} style={styles.editAvatarImage} />
                    ) : editingStudent.profilePictureUrl || editingStudent.profilePicture ? (
                      <Image
                        source={{ uri: getFullImageUrl(editingStudent.profilePictureUrl || editingStudent.profilePicture)! }}
                        style={styles.editAvatarImage}
                      />
                    ) : (
                      <View style={styles.editAvatarFallback}>
                        <Text style={styles.editAvatarText}>📷</Text>
                      </View>
                    )}

                    <TouchableOpacity style={styles.pickPhotoBtn} onPress={handlePickEditImage}>
                      <Text style={styles.pickPhotoBtnText}>📸 Upload / Change Photo</Text>
                    </TouchableOpacity>
                  </View>

                  {/* Full Name */}
                  <Text style={styles.inputLabel}>Full Name *</Text>
                  <TextInput
                    style={styles.modalInput}
                    value={editFullName}
                    onChangeText={setEditFullName}
                    placeholder="e.g. Rahul Sharma"
                    placeholderTextColor="#94A3B8"
                  />

                  {/* Phone Number */}
                  <Text style={styles.inputLabel}>Phone Number *</Text>
                  <TextInput
                    style={styles.modalInput}
                    value={editPhone}
                    onChangeText={setEditPhone}
                    keyboardType="phone-pad"
                    maxLength={10}
                    placeholder="e.g. 9876543210"
                    placeholderTextColor="#94A3B8"
                  />

                  {/* Aadhaar Number */}
                  <Text style={styles.inputLabel}>Aadhaar Card Number</Text>
                  <TextInput
                    style={styles.modalInput}
                    value={editAadharNumber}
                    onChangeText={setEditAadharNumber}
                    keyboardType="number-pad"
                    maxLength={12}
                    placeholder="e.g. 123456789012"
                    placeholderTextColor="#94A3B8"
                  />

                  {/* From Time & To Time Pickers */}
                  <Text style={styles.inputLabel}>Daily Library Hours (From / To)</Text>
                  <View style={styles.timePickerRow}>
                    <TouchableOpacity style={styles.timeSlotBtn} onPress={() => setShowFromTimeModal(true)}>
                      <Text style={styles.timeSlotSubText}>From Time</Text>
                      <Text style={styles.timeSlotValueText}>{getTimeSlotLabel(editFromTime)} ▾</Text>
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.timeSlotBtn} onPress={() => setShowToTimeModal(true)}>
                      <Text style={styles.timeSlotSubText}>To Time</Text>
                      <Text style={styles.timeSlotValueText}>{getTimeSlotLabel(editToTime)} ▾</Text>
                    </TouchableOpacity>
                  </View>

                  {/* Membership From / To Dates */}
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.inputLabel}>From Date (YYYY-MM-DD)</Text>
                      <TextInput
                        style={styles.modalInput}
                        value={editFromDate}
                        onChangeText={(val: string) => {
                          setEditFromDate(val);
                          if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
                            fetchEditAmenities(val, editToDate, editFromTime, editToTime);
                          }
                        }}
                        placeholder="YYYY-MM-DD"
                        placeholderTextColor="#94A3B8"
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.inputLabel}>To Date (YYYY-MM-DD)</Text>
                      <TextInput
                        style={styles.modalInput}
                        value={editToDate}
                        onChangeText={(val: string) => {
                          setEditToDate(val);
                          if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
                            fetchEditAmenities(editFromDate, val, editFromTime, editToTime);
                          }
                        }}
                        placeholder="YYYY-MM-DD"
                        placeholderTextColor="#94A3B8"
                      />
                    </View>
                  </View>

                  {/* Extension Billing Decision when To Date > currentSavedToDate */}
                  {currentSavedToDate && editToDate && editToDate > currentSavedToDate && (
                    <View
                      style={{
                        backgroundColor: '#FFFBEB',
                        borderWidth: 1,
                        borderColor: '#FDE68A',
                        borderRadius: 10,
                        padding: 12,
                        marginBottom: 14,
                      }}
                    >
                      <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#92400E', marginBottom: 4 }}>
                        💰 Extension Fee Detected: ₹{editExtensionPricing.subtotal} ({editExtensionDuration.durationLabel})
                      </Text>
                      <Text style={{ fontSize: 11.5, color: '#78350F', marginBottom: 8 }}>
                        Record this extension payment in Today&apos;s Collection?
                      </Text>
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        <TouchableOpacity
                          onPress={() => setRecordExtensionPayment(true)}
                          style={{
                            flex: 1,
                            paddingVertical: 7,
                            borderRadius: 8,
                            borderWidth: 1,
                            borderColor: recordExtensionPayment ? '#16A34A' : '#CBD5E1',
                            backgroundColor: recordExtensionPayment ? '#DCFCE7' : '#FFFFFF',
                            alignItems: 'center',
                          }}
                        >
                          <Text style={{ fontSize: 11.5, fontWeight: '800', color: recordExtensionPayment ? '#15803D' : '#475569' }}>
                            ✓ Bill ₹{editExtensionPricing.subtotal}
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => setRecordExtensionPayment(false)}
                          style={{
                            flex: 1,
                            paddingVertical: 7,
                            borderRadius: 8,
                            borderWidth: 1,
                            borderColor: !recordExtensionPayment ? '#DC2626' : '#CBD5E1',
                            backgroundColor: !recordExtensionPayment ? '#FEE2E2' : '#FFFFFF',
                            alignItems: 'center',
                          }}
                        >
                          <Text style={{ fontSize: 11.5, fontWeight: '800', color: !recordExtensionPayment ? '#DC2626' : '#475569' }}>
                            Expiry Only (₹0)
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  )}

                  {/* Assign / Change Seat */}
                  {featureFlags.enableReservedSeats !== false && (
                    <View style={{ marginBottom: 12 }}>
                      <Text style={styles.inputLabel}>Assigned Seat {loadingEditAmenities ? '(Refreshing...)' : ''}</Text>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 4 }}>
                        <TouchableOpacity
                          onPress={() => setEditSelectedSeatId(null)}
                          style={{
                            paddingHorizontal: 12,
                            paddingVertical: 8,
                            borderRadius: 8,
                            borderWidth: 1,
                            borderColor: !editSelectedSeatId ? '#2563EB' : '#CBD5E1',
                            backgroundColor: !editSelectedSeatId ? '#EFF6FF' : '#F8FAFC',
                            marginRight: 8,
                          }}
                        >
                          <Text style={{ fontSize: 12, fontWeight: '700', color: !editSelectedSeatId ? '#1D4ED8' : '#475569' }}>
                            None
                          </Text>
                        </TouchableOpacity>
                        {availableSeatsForEdit
                          .filter((s: any) => s.status === 'AVAILABLE' || s.isAvailableInSlot !== false || s._id === (editingStudent.currentSeatId?._id || editingStudent.currentSeatId))
                          .map((s: any) => {
                            const isSel = editSelectedSeatId === s._id;
                            return (
                              <TouchableOpacity
                                key={s._id}
                                onPress={() => setEditSelectedSeatId(s._id)}
                                style={{
                                  paddingHorizontal: 12,
                                  paddingVertical: 8,
                                  borderRadius: 8,
                                  borderWidth: 1,
                                  borderColor: isSel ? '#2563EB' : '#CBD5E1',
                                  backgroundColor: isSel ? '#EFF6FF' : '#F8FAFC',
                                  marginRight: 8,
                                }}
                              >
                                <Text style={{ fontSize: 12, fontWeight: '700', color: isSel ? '#1D4ED8' : '#0F172A' }}>
                                  🪑 {s.seatNumber} (Fl {s.floor || 1})
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                      </ScrollView>
                    </View>
                  )}

                  {/* Assign / Change Locker */}
                  {featureFlags.enableLockers !== false && (
                    <View style={{ marginBottom: 12 }}>
                      <Text style={styles.inputLabel}>Assigned Locker</Text>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 4 }}>
                        <TouchableOpacity
                          onPress={() => setEditSelectedLockerId(null)}
                          style={{
                            paddingHorizontal: 12,
                            paddingVertical: 8,
                            borderRadius: 8,
                            borderWidth: 1,
                            borderColor: !editSelectedLockerId ? '#2563EB' : '#CBD5E1',
                            backgroundColor: !editSelectedLockerId ? '#EFF6FF' : '#F8FAFC',
                            marginRight: 8,
                          }}
                        >
                          <Text style={{ fontSize: 12, fontWeight: '700', color: !editSelectedLockerId ? '#1D4ED8' : '#475569' }}>
                            None
                          </Text>
                        </TouchableOpacity>
                        {availableLockersForEdit
                          .filter((l: any) => l.status === 'AVAILABLE' || l.isAvailableInSlot !== false || l._id === (editingStudent.currentLockerId?._id || editingStudent.currentLockerId))
                          .map((l: any) => {
                            const isSel = editSelectedLockerId === l._id;
                            return (
                              <TouchableOpacity
                                key={l._id}
                                onPress={() => setEditSelectedLockerId(l._id)}
                                style={{
                                  paddingHorizontal: 12,
                                  paddingVertical: 8,
                                  borderRadius: 8,
                                  borderWidth: 1,
                                  borderColor: isSel ? '#2563EB' : '#CBD5E1',
                                  backgroundColor: isSel ? '#EFF6FF' : '#F8FAFC',
                                  marginRight: 8,
                                }}
                              >
                                <Text style={{ fontSize: 12, fontWeight: '700', color: isSel ? '#1D4ED8' : '#0F172A' }}>
                                  🔒 {l.lockerNumber} (Fl {l.floor || 1})
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                      </ScrollView>
                    </View>
                  )}

                  {/* CHANGE PASSWORD SECTION */}
                  <View style={styles.passwordSectionBox}>
                    <Text style={styles.passwordSectionTitle}>🔒 Change Password</Text>
                    <Text style={styles.passwordSubText}>
                      Enter a new password to reset the student&apos;s credentials. Existing password is protected by hash and will never be displayed.
                    </Text>

                    <TextInput
                      style={styles.modalInput}
                      value={editPassword}
                      onChangeText={setEditPassword}
                      placeholder="Leave blank to keep existing password"
                      placeholderTextColor="#94A3B8"
                      secureTextEntry={false}
                    />
                  </View>

                  {/* Edit Actions */}
                  <View style={styles.editActionsRow}>
                    <TouchableOpacity style={styles.cancelEditBtn} onPress={() => setEditingStudent(null)}>
                      <Text style={styles.cancelEditText}>Cancel</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.saveEditBtn, submittingEdit && styles.btnDisabled]}
                      onPress={handleSaveEdit}
                      disabled={submittingEdit}
                    >
                      {submittingEdit ? <ActivityIndicator color="#FFF" /> : <Text style={styles.saveEditText}>Save Changes</Text>}
                    </TouchableOpacity>
                  </View>
                </ScrollView>
              </View>
            </KeyboardAvoidingView>
          </View>
        )}
      </Modal>
      {/* FROM TIME PICKER MODAL */}
      <Modal visible={showFromTimeModal} animationType="slide" transparent={true} onRequestClose={() => setShowFromTimeModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContainer, { maxHeight: '60%' }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select From Time</Text>
              <TouchableOpacity onPress={() => setShowFromTimeModal(false)} style={styles.closeBtn}>
                <Text style={styles.closeBtnText}>✕</Text>
              </TouchableOpacity>
            </View>
            <FlatList
              data={HOURLY_TIME_SLOTS.slice(0, -1)}
              keyExtractor={(item) => item.value}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[styles.slotPickerItem, editFromTime === item.value && styles.slotPickerItemSelected]}
                  onPress={() => {
                    setEditFromTime(item.value);
                    const validToSlots = getValidToTimeSlots(item.value);
                    if (validToSlots.length > 0) {
                      const curToNum = parseTimeToHourNum(editToTime);
                      const fromNum = item.hourNum;
                      if (curToNum <= fromNum) {
                        setEditToTime(validToSlots[validToSlots.length - 1].value);
                      }
                    }
                    setShowFromTimeModal(false);
                  }}
                >
                  <Text style={[styles.slotPickerText, editFromTime === item.value && styles.slotPickerTextSelected]}>
                    {item.label}
                  </Text>
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>

      {/* TO TIME PICKER MODAL */}
      <Modal visible={showToTimeModal} animationType="slide" transparent={true} onRequestClose={() => setShowToTimeModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContainer, { maxHeight: '60%' }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select To Time</Text>
              <TouchableOpacity onPress={() => setShowToTimeModal(false)} style={styles.closeBtn}>
                <Text style={styles.closeBtnText}>✕</Text>
              </TouchableOpacity>
            </View>
            <FlatList
              data={getValidToTimeSlots(editFromTime)}
              keyExtractor={(item) => item.value}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[styles.slotPickerItem, editToTime === item.value && styles.slotPickerItemSelected]}
                  onPress={() => {
                    setEditToTime(item.value);
                    setShowToTimeModal(false);
                  }}
                >
                  <Text style={[styles.slotPickerText, editToTime === item.value && styles.slotPickerTextSelected]}>
                    {item.label}
                  </Text>
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>
      {/* VIEW-ONLY FULL IMAGE PREVIEW MODAL */}
      <Modal animationType="fade" transparent visible={!!viewingImageUri} onRequestClose={() => setViewingImageUri(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.92)', justifyContent: 'center', alignItems: 'center', padding: 20 }}>
          <View style={{ width: '100%', maxHeight: '85%', backgroundColor: '#0F172A', borderRadius: 16, overflow: 'hidden', padding: 16, borderWidth: 1, borderColor: '#334155' }}>
            {viewingImageUri ? (
              <Image source={{ uri: viewingImageUri }} style={{ width: '100%', height: 380, backgroundColor: '#020617', borderRadius: 8 }} resizeMode="contain" />
            ) : null}
            <TouchableOpacity
              style={{ backgroundColor: '#EF4444', paddingVertical: 12, borderRadius: 10, marginTop: 16, alignItems: 'center' }}
              onPress={() => setViewingImageUri(null)}
            >
              <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 15 }}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* EXTEND PLAN MODAL */}
      <Modal animationType="slide" transparent visible={!!extendTarget} onRequestClose={() => setExtendTarget(null)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContainer, { padding: 20 }]}>
            <Text style={styles.modalTitle}>Extend Subscription Plan</Text>
            <Text style={{ fontSize: 13, color: '#64748B', marginTop: 4, marginBottom: 14 }}>
              {extendTarget?.userId?.fullName || 'Student'} • Current Expiry: {formatDisplayDate(currentSavedToDate)}
            </Text>

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>Months (1–50)</Text>
                <TextInput
                  style={styles.modalInput}
                  keyboardType="number-pad"
                  value={extendMonths}
                  onChangeText={handleExtendMonthsChange}
                  maxLength={2}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>New Expiry (YYYY-MM-DD)</Text>
                <TextInput
                  style={styles.modalInput}
                  value={extendToDate}
                  onChangeText={handleExtendToDateChange}
                  placeholder="YYYY-MM-DD"
                />
              </View>
            </View>

            <View
              style={{
                backgroundColor: '#F8FAFC',
                borderWidth: 1,
                borderColor: '#E2E8F0',
                borderRadius: 10,
                padding: 12,
                marginBottom: 14,
              }}
            >
              <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#4F46E5' }}>
                {formatDisplayDate(currentSavedToDate)} → {formatDisplayDate(extendToDate)} ({extendDuration.durationLabel})
              </Text>
              <Text style={{ fontSize: 12, color: '#475569', marginTop: 4 }}>
                Base Library: ₹{extensionPricing.libraryCharge}
                {extensionPricing.seatCharge > 0 ? ` • Seat: ₹${extensionPricing.seatCharge}` : ''}
                {extensionPricing.lockerCharge > 0 ? ` • Locker: ₹${extensionPricing.lockerCharge}` : ''}
              </Text>
              <Text style={{ fontSize: 15, fontWeight: '900', color: '#16A34A', marginTop: 6 }}>
                Extension Fee Total: ₹{extensionPricing.subtotal}
              </Text>
            </View>

            <View style={styles.editActionsRow}>
              <TouchableOpacity style={styles.cancelEditBtn} onPress={() => setExtendTarget(null)} disabled={extendingPlan}>
                <Text style={styles.cancelEditText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveEditBtn, extendingPlan && styles.btnDisabled]}
                onPress={handleConfirmExtend}
                disabled={extendingPlan}
              >
                {extendingPlan ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <Text style={styles.saveEditText}>Extend (₹{extensionPricing.subtotal})</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* QUICK RESET PASSWORD MODAL */}
      <Modal animationType="slide" transparent visible={!!passwordTarget} onRequestClose={() => setPasswordTarget(null)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContainer, { padding: 20 }]}>
            <Text style={styles.modalTitle}>Reset Student Password</Text>
            <Text style={{ fontSize: 13, color: '#64748B', marginTop: 4, marginBottom: 14 }}>
              Set a new login password for {passwordTarget?.userId?.fullName || 'Student'}:
            </Text>

            <Text style={styles.inputLabel}>New Password (min 4 characters) *</Text>
            <TextInput
              style={styles.modalInput}
              value={quickNewPassword}
              onChangeText={setQuickNewPassword}
              placeholder="Enter new password"
              placeholderTextColor="#94A3B8"
            />

            <View style={styles.editActionsRow}>
              <TouchableOpacity style={styles.cancelEditBtn} onPress={() => setPasswordTarget(null)} disabled={resettingPwd}>
                <Text style={styles.cancelEditText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveEditBtn, resettingPwd && styles.btnDisabled]}
                onPress={handleQuickResetPassword}
                disabled={resettingPwd}
              >
                {resettingPwd ? <ActivityIndicator color="#FFF" /> : <Text style={styles.saveEditText}>Reset Password</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  contentPadding: {
    flex: 1,
    padding: 16,
  },
  searchInput: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    color: '#0F172A',
    fontSize: 15,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    marginBottom: 16,
  },
  list: {
    gap: 12,
  },
  emptyText: {
    color: '#94A3B8',
    textAlign: 'center',
    marginTop: 40,
    fontSize: 14,
  },
  studentCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#64748B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  studentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  studentHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  cardAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  cardAvatarFallback: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardAvatarText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#2563EB',
  },
  studentName: {
    color: '#0F172A',
    fontSize: 16,
    fontWeight: '800',
  },
  cardSubText: {
    color: '#64748B',
    fontSize: 11,
    fontWeight: '600',
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  bgActive: { backgroundColor: '#DCFCE7' },
  bgInactive: { backgroundColor: '#FEE2E2' },
  bgExpired: { backgroundColor: '#FEF3C7' },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  textActive: { color: '#15803D' },
  textInactive: { color: '#B91C1C' },
  textExpired: { color: '#B45309' },
  detailText: {
    color: '#475569',
    fontSize: 13,
    marginTop: 3,
  },
  miniMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  miniMetaText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
  },
  tapToViewHint: {
    fontSize: 11,
    color: '#2563EB',
    fontWeight: '700',
    marginTop: 10,
    textAlign: 'right',
  },
  /* MODAL STYLES */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    padding: 16,
  },
  modalContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    maxHeight: '90%',
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  closeBtn: {
    padding: 4,
  },
  closeBtnText: {
    fontSize: 18,
    color: '#64748B',
    fontWeight: '800',
  },
  modalBody: {
    padding: 20,
  },
  profileHeroCard: {
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 16,
  },
  heroAvatar: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 2,
    borderColor: '#2563EB',
    marginBottom: 8,
  },
  heroAvatarFallback: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#EFF6FF',
    borderWidth: 2,
    borderColor: '#BFDBFE',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  heroAvatarText: {
    fontSize: 24,
    fontWeight: '800',
    color: '#2563EB',
  },
  profileName: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  profileIdText: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
    fontWeight: '600',
  },
  tempPwdBanner: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  tempPwdHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tempPwdIcon: { fontSize: 20 },
  tempPwdTitle: { fontSize: 13, fontWeight: '800', color: '#B45309' },
  tempPwdSub: { fontSize: 11, color: '#78350F' },
  boldTime: { fontWeight: '800', color: '#DC2626' },
  tempPwdCopyBtn: {
    backgroundColor: '#F59E0B',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  tempPwdCopyText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  tempPwdBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 8,
    marginTop: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FCD34D',
  },
  tempPwdText: { fontSize: 16, fontWeight: '800', color: '#0F172A', letterSpacing: 1 },
  tempPwdHideBtn: { marginTop: 6, alignItems: 'center' },
  tempPwdHideText: { fontSize: 11, color: '#B45309', fontWeight: '700', textDecorationLine: 'underline' },
  detailBox: {
    marginBottom: 12,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  fieldValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  textDanger: {
    color: '#DC2626',
    fontWeight: '800',
  },
  fieldValueHighlight: {
    fontSize: 14,
    fontWeight: '700',
    color: '#2563EB',
  },
  fieldValueSuccess: {
    fontSize: 14,
    fontWeight: '800',
    color: '#16A34A',
  },
  fieldValueMuted: {
    fontSize: 14,
    color: '#94A3B8',
    fontStyle: 'italic',
  },
  inactiveWarningBox: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: 10,
    padding: 12,
    marginVertical: 10,
  },
  inactiveWarningText: {
    fontSize: 12,
    color: '#991B1B',
    lineHeight: 16,
  },
  actionBtnContainer: {
    marginTop: 16,
    gap: 10,
  },
  editProfileBtn: {
    backgroundColor: '#2563EB',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  editProfileBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14,
  },
  statusToggleBtn: {
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  btnDanger: {
    backgroundColor: '#DC2626',
  },
  btnSuccess: {
    backgroundColor: '#16A34A',
  },
  btnDisabled: {
    opacity: 0.6,
  },
  statusToggleBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14,
  },
  referModalBtn: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#2563EB',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  referModalBtnText: {
    color: '#2563EB',
    fontWeight: '800',
    fontSize: 13,
  },
  /* EDIT MODAL STYLES */
  editAvatarContainer: {
    alignItems: 'center',
    marginBottom: 16,
  },
  editAvatarImage: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 2,
    borderColor: '#2563EB',
    marginBottom: 8,
  },
  editAvatarFallback: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    marginBottom: 8,
  },
  editAvatarText: { fontSize: 28 },
  pickPhotoBtn: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  pickPhotoBtnText: { fontSize: 12, fontWeight: '700', color: '#1D4ED8' },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 4,
    marginTop: 6,
  },
  modalInput: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#0F172A',
    fontSize: 14,
    fontWeight: '600',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    marginBottom: 10,
  },
  passwordSectionBox: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 12,
    padding: 12,
    marginVertical: 10,
  },
  passwordSectionTitle: { fontSize: 13, fontWeight: '800', color: '#B45309', marginBottom: 2 },
  passwordSubText: { fontSize: 11, color: '#78350F', marginBottom: 8, lineHeight: 15 },
  editActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  cancelEditBtn: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  cancelEditText: { color: '#475569', fontWeight: '800', fontSize: 14 },
  saveEditBtn: {
    flex: 1,
    backgroundColor: '#2563EB',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  saveEditText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 },
  timePickerRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 10,
  },
  timeSlotBtn: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  timeSlotSubText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
    marginBottom: 2,
    textTransform: 'uppercase',
  },
  timeSlotValueText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E293B',
  },
  slotPickerItem: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  slotPickerItemSelected: {
    backgroundColor: '#EFF6FF',
  },
  slotPickerText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#334155',
  },
  slotPickerTextSelected: {
    color: '#2563EB',
    fontWeight: '800',
  },
});
