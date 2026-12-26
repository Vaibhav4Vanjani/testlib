import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Image,
  Modal,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { apiRequest } from '../../src/services/api.client';
import { HamburgerMenu } from '../../src/components/HamburgerMenu';
import { LOCAL_ADMIN_MENU } from '../../src/constants/menuItems';
import { sortItemsNaturally } from '../../src/utils/sorting';
import { useAuthStore } from '../../src/store/authStore';
import { getFriendlyErrorMessage } from '../../src/utils/errorMessages';
import { ReceiptModal, type IReceiptData } from '../../src/components/ReceiptModal';
import { DatePickerModal } from '../../src/components/DatePickerModal';
import {
  formatDate,
  formatDisplayDate,
  formatDateDDMMMYYYY,
  addMonths,
  calculateExactMonthsAndDays,
} from '../../src/utils/dates';
import { FULL_NAME_MAX_LENGTH } from '../../src/utils/formatting';
import * as Clipboard from 'expo-clipboard';

import {
  HOURLY_TIME_SLOTS,
  getTimeSlotLabel,
  calculateSlotDurationHours,
  calculateSlotPricing,
  getValidToTimeSlots,
  parseTimeToHourNum,
} from '../../src/utils/timeSlots';

interface IPaymentMaster {
  monthlyFee: number;
  quarterlyFee: number;
  halfYearlyFee: number;
  annualFee: number;
  seatMonthlyFee?: number;
  lockerMonthlyFee: number;
  referralRewardAmount: number;
  libraryHourlyRates?: number[];
  seatHourlyRates?: number[];
  lockerHourlyRates?: number[];
}

interface ISeatItem {
  _id: string;
  seatNumber: string;
  floor: number;
  status: string;
  priceMonthly?: number;
  isAvailableInSlot?: boolean;
}

interface ILockerItem {
  _id: string;
  lockerNumber: string;
  floor: number;
  status: string;
  priceMonthly?: number;
  isAvailableInSlot?: boolean;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const WEEKDAY_NAMES = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

export default function EnrollmentScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const today = useMemo(() => new Date(), []);
  const todayMidnight = useMemo(() => {
    return new Date(today.getFullYear(), today.getMonth(), today.getDate());
  }, [today]);

  const defaultToDate = useMemo(() => addMonths(today, 1), [today]);

  const [fullName, setFullName] = useState('');
  const [fullNameNotice, setFullNameNotice] = useState<string | null>(null);
  const [phone, setPhone] = useState('');
  const [aadharNumber, setAadharNumber] = useState('');

  // Date Pickers state (YYYY-MM-DD)
  const [fromDate, setFromDate] = useState(formatDate(today));
  const [toDate, setToDate] = useState(formatDate(defaultToDate));

  // Calendar Modal state
  const [showDatePickerModal, setShowDatePickerModal] = useState(false);
  const [datePickerTarget, setDatePickerTarget] = useState<'FROM' | 'TO'>('FROM');

  const [profileImage, setProfileImage] = useState<{
    uri: string;
    type?: string;
    fileName?: string;
    fileSize?: number;
  } | null>(null);

  // Time Slot selection states
  const [fromTime, setFromTime] = useState<string>('06:00');
  const [toTime, setToTime] = useState<string>('23:00');
  const [showFromTimeModal, setShowFromTimeModal] = useState(false);
  const [showToTimeModal, setShowToTimeModal] = useState(false);

  // Time Slot Capacity Data
  const [capacity, setCapacity] = useState<{
    totalSeats: number;
    occupiedSeatsCount: number;
    availableSeatsCount: number;
    totalLockers: number;
    occupiedLockersCount: number;
    availableLockersCount: number;
  } | null>(null);

  // Seat & Locker states
  const [selectedSeatId, setSelectedSeatId] = useState<string | null>(null);
  const [selectedLockerId, setSelectedLockerId] = useState<string | null>(null);

  // Collapse/Expand states — Available Seats and Lockers start collapsed by default
  const [seatsExpanded, setSeatsExpanded] = useState(false);
  const [lockersExpanded, setLockersExpanded] = useState(false);
  const [expandedSeatFloors, setExpandedSeatFloors] = useState<Record<number, boolean>>({});
  const [expandedLockerFloors, setExpandedLockerFloors] = useState<Record<number, boolean>>({});

  // Created Credentials Modal State
  const [createdCredentials, setCreatedCredentials] = useState<{
    email: string;
    password: string;
    phone: string;
    fullName: string;
    studentIdCardNo?: string;
  } | null>(null);
  const [showCredentialsModal, setShowCredentialsModal] = useState(false);
  const [copiedState, setCopiedState] = useState<'NONE' | 'ALL' | 'EMAIL' | 'PASSWORD'>('NONE');
  const [receiptData, setReceiptData] = useState<IReceiptData | null>(null);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [libraryInfo, setLibraryInfo] = useState<any>(null);

  const copyToClipboard = async (text: string): Promise<boolean> => {
    try {
      if (Clipboard && typeof Clipboard.setStringAsync === 'function') {
        await Clipboard.setStringAsync(text);
        return true;
      }
    } catch (err) {
      console.log('Clipboard.setStringAsync error:', err);
    }

    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (err) {
      console.log('navigator.clipboard error:', err);
    }

    try {
      if (typeof document !== 'undefined') {
        const textArea = document.createElement('textarea');
        textArea.value = text;
        textArea.style.position = 'fixed';
        textArea.style.left = '-999999px';
        textArea.style.top = '-999999px';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        const successful = document.execCommand('copy');
        document.body.removeChild(textArea);
        if (successful) return true;
      }
    } catch (err) {
      console.log('execCommand copy error:', err);
    }

    return false;
  };

  const handleCopyAction = async (target: 'ALL' | 'EMAIL' | 'PASSWORD', text: string) => {
    const success = await copyToClipboard(text);
    setCopiedState(target);
    setTimeout(() => {
      setCopiedState('NONE');
    }, 2500);

    if (!success) {
      Alert.alert('Student Credentials', text);
    }
  };

  // Payment method
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'CASH' | 'CARD'>('UPI');

  // Feature Flags loaded from backend
  const [featureFlags, setFeatureFlags] = useState<{
    enableReservedSeats?: boolean;
    enableLockers?: boolean;
    enableReferrals?: boolean;
  }>({ enableReservedSeats: true, enableLockers: true, enableReferrals: true });

  // Options loaded from backend
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [paymentMaster, setPaymentMaster] = useState<IPaymentMaster | null>(null);
  const [seats, setSeats] = useState<ISeatItem[]>([]);
  const [lockers, setLockers] = useState<ILockerItem[]>([]);

  // Referral Coupon State
  const [referredByCode, setReferredByCode] = useState('');
  const [appliedReferral, setAppliedReferral] = useState<{
    code: string;
    discountAmount: number;
    referrerName: string;
  } | null>(null);
  const [validatingReferral, setValidatingReferral] = useState(false);

  const handleApplyReferral = async () => {
    if (!referredByCode.trim()) {
      Alert.alert('Referral Code Required', 'Please enter a referral coupon code.');
      return;
    }
    setValidatingReferral(true);
    try {
      const res = await apiRequest(`/admin/validate-referral?code=${encodeURIComponent(referredByCode.trim())}`);
      if (res.success && res.data) {
        setAppliedReferral({
          code: res.data.referralCode,
          discountAmount: res.data.discountAmount,
          referrerName: res.data.referrerName,
        });
        Alert.alert('Referral Coupon Applied! 🎉', res.data.message || `₹${res.data.discountAmount} discount applied.`);
      } else {
        setAppliedReferral(null);
        Alert.alert('Invalid Referral Coupon', res.error?.message || 'Referral coupon is invalid for this library.');
      }
    } catch (err: any) {
      setAppliedReferral(null);
      Alert.alert('Referral Error', err.message || 'Failed to validate referral coupon.');
    } finally {
      setValidatingReferral(false);
    }
  };

  const handleRemoveReferral = () => {
    setAppliedReferral(null);
    setReferredByCode('');
  };

  const [submitting, setSubmitting] = useState(false);

  // Minimum allowed To Date (From Date + 1 month)
  const minAllowedToDate = useMemo(() => {
    const fromParts = fromDate.trim().split('-').map(Number);
    if (fromParts.length !== 3) return addMonths(todayMidnight, 1);
    const from = new Date(fromParts[0], fromParts[1] - 1, fromParts[2]);
    if (isNaN(from.getTime())) return addMonths(todayMidnight, 1);
    return addMonths(from, 1);
  }, [fromDate, todayMidnight]);

  // Duration & Validation Logic
  const { diffDays, monthsFactor, durationLabel, isDurationValid, durationErrorMsg } = useMemo(() => {
    const fromParts = fromDate.trim().split('-').map(Number);
    const toParts = toDate.trim().split('-').map(Number);

    if (fromParts.length !== 3 || toParts.length !== 3) {
      return { diffDays: 0, monthsFactor: 0, durationLabel: '0 Month(s)', isDurationValid: false, durationErrorMsg: 'Please select valid dates.' };
    }

    const from = new Date(fromParts[0], fromParts[1] - 1, fromParts[2]);
    const to = new Date(toParts[0], toParts[1] - 1, toParts[2]);

    if (isNaN(from.getTime()) || isNaN(to.getTime())) {
      return { diffDays: 0, monthsFactor: 0, durationLabel: '0 Month(s)', isDurationValid: false, durationErrorMsg: 'Please select valid From Date and To Date.' };
    }

    if (from < todayMidnight) {
      return { diffDays: 0, monthsFactor: 0, durationLabel: '0 Month(s)', isDurationValid: false, durationErrorMsg: 'From Date cannot be in the past.' };
    }

    if (to < minAllowedToDate) {
      return {
        diffDays: 0,
        monthsFactor: 0,
        durationLabel: '0 Month(s)',
        isDurationValid: false,
        durationErrorMsg: 'To Date must be at least 1 month after From Date.',
      };
    }

    const exact = calculateExactMonthsAndDays(fromDate, toDate);
    const timeDiff = Math.abs(to.getTime() - from.getTime());
    const days = Math.max(30, Math.ceil(timeDiff / (1000 * 60 * 60 * 24)));

    return {
      diffDays: days,
      monthsFactor: Number(exact.totalMonthFactor.toFixed(4)),
      durationLabel: exact.durationLabel,
      isDurationValid: true,
      durationErrorMsg: null,
    };
  }, [fromDate, toDate, todayMidnight, minAllowedToDate]);

  // Open Calendar Picker Modal
  const openDatePicker = (target: 'FROM' | 'TO') => {
    setDatePickerTarget(target);
    setShowDatePickerModal(true);
  };

  // Calendar Day Select Handler
  const handleSelectDateFromModal = (formatted: string) => {
    if (datePickerTarget === 'FROM') {
      setFromDate(formatted);
      const fromParts = formatted.trim().split('-').map(Number);
      const d = new Date(fromParts[0], fromParts[1] - 1, fromParts[2]);
      const newMinTo = addMonths(d, 1);

      const toParts = toDate.trim().split('-').map(Number);
      const currentTo = toParts.length === 3 ? new Date(toParts[0], toParts[1] - 1, toParts[2]) : newMinTo;
      if (currentTo < newMinTo) {
        setToDate(formatDate(newMinTo));
      }
    } else {
      setToDate(formatted);
    }
  };

  // Fetch enrollment options when dates or time slots change
  const fetchEnrollmentOptions = useCallback(async () => {
    setLoadingOptions(true);
    try {
      const query = `?fromDate=${encodeURIComponent(fromDate)}&toDate=${encodeURIComponent(toDate)}&fromTime=${encodeURIComponent(fromTime)}&toTime=${encodeURIComponent(toTime)}`;
      const res = await apiRequest(`/admin/enrollment-options${query}`);
      if (res.success && res.data) {
        if (res.data.featureFlags) {
          setFeatureFlags(res.data.featureFlags);
        }
        if (res.data.library) {
          setLibraryInfo(res.data.library);
        }
        setPaymentMaster(res.data.paymentMaster || null);
        setCapacity(res.data.capacity || null);
        const seatList: ISeatItem[] = res.data.seats || [];
        const lockerList: ILockerItem[] = res.data.lockers || [];
        setSeats(seatList);
        setLockers(lockerList);
      }
    } catch (err) {
      console.error('Failed to load enrollment options', err);
    } finally {
      setLoadingOptions(false);
    }
  }, [fromDate, toDate, fromTime, toTime]);

  useFocusEffect(
    useCallback(() => {
      fetchEnrollmentOptions();
    }, [fetchEnrollmentOptions])
  );

  useEffect(() => {
    fetchEnrollmentOptions();
  }, [fetchEnrollmentOptions]);

  const handlePickImage = async () => {
    try {
      if (typeof ImagePicker.requestMediaLibraryPermissionsAsync === 'function') {
        const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (permissionResult && !permissionResult.granted) {
          Alert.alert('Permission Denied', 'Permission to access gallery is required to upload profile pictures.');
          return;
        }
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];

        if (asset.fileSize && asset.fileSize > 5 * 1024 * 1024) {
          Alert.alert('File Too Large', 'Selected image exceeds maximum allowed size of 5MB.');
          return;
        }

        const ext = asset.uri.split('.').pop()?.toLowerCase();
        if (ext && !['jpg', 'jpeg', 'png', 'webp'].includes(ext)) {
          Alert.alert('Invalid Format', 'Only JPEG, PNG, and WEBP image formats are supported.');
          return;
        }

        setProfileImage({
          uri: asset.uri,
          type: asset.mimeType || `image/${ext || 'jpeg'}`,
          fileName: asset.fileName || `profile.${ext || 'jpg'}`,
          fileSize: asset.fileSize,
        });
      }
    } catch (err: any) {
      Alert.alert('Image Selection Error', err.message || 'Failed to pick image');
    }
  };

  // Available seats grouped by Floor
  const seatsByFloor = useMemo(() => {
    const map: Record<number, ISeatItem[]> = {};
    seats.filter((s) => s.status === 'AVAILABLE' && s.isAvailableInSlot !== false).forEach((s) => {
      const fl = s.floor || 1;
      if (!map[fl]) map[fl] = [];
      map[fl].push(s);
    });
    Object.keys(map).forEach((flKey) => {
      const fl = Number(flKey);
      map[fl] = sortItemsNaturally(map[fl], 'seatNumber');
    });
    return map;
  }, [seats]);

  const seatFloorNumbers = useMemo(() => {
    return Object.keys(seatsByFloor).map(Number).sort((a, b) => a - b);
  }, [seatsByFloor]);

  // Available lockers grouped by Floor
  const lockersByFloor = useMemo(() => {
    const map: Record<number, ILockerItem[]> = {};
    lockers.filter((l) => l.status === 'AVAILABLE' && l.isAvailableInSlot !== false).forEach((l) => {
      const fl = l.floor || 1;
      if (!map[fl]) map[fl] = [];
      map[fl].push(l);
    });
    Object.keys(map).forEach((flKey) => {
      const fl = Number(flKey);
      map[fl] = sortItemsNaturally(map[fl], 'lockerNumber');
    });
    return map;
  }, [lockers]);

  const lockerFloorNumbers = useMemo(() => {
    return Object.keys(lockersByFloor).map(Number).sort((a, b) => a - b);
  }, [lockers]);

  // Selected seat details
  const selectedSeatObj = useMemo(() => {
    return seats.find((s) => s._id === selectedSeatId) || null;
  }, [seats, selectedSeatId]);

  // Selected locker details
  const selectedLockerObj = useMemo(() => {
    return lockers.find((l) => l._id === selectedLockerId) || null;
  }, [lockers, selectedLockerId]);

  // Dynamic Pricing calculations using Payment & Pricing Master hour-based rates
  const calculatedHours = useMemo(() => {
    return calculateSlotDurationHours(fromTime, toTime);
  }, [fromTime, toTime]);

  const { libraryCharge: baseLibraryCharge, seatCharge, lockerCharge, subtotal: subtotalAmount } = useMemo(() => {
    return calculateSlotPricing(
      paymentMaster,
      calculatedHours,
      monthsFactor,
      !!selectedSeatObj,
      !!selectedLockerObj,
      selectedSeatObj?.priceMonthly,
      selectedLockerObj?.priceMonthly
    );
  }, [paymentMaster, calculatedHours, monthsFactor, selectedSeatObj, selectedLockerObj]);

  const referralDiscount = useMemo(() => {
    return appliedReferral ? appliedReferral.discountAmount : 0;
  }, [appliedReferral]);

  const finalPayableAmount = useMemo(() => {
    return Math.max(0, subtotalAmount - referralDiscount);
  }, [subtotalAmount, referralDiscount]);

  // Quick Preset Helper for Duration
  const setPresetMonths = (monthsToAdd: number) => {
    const fromParts = fromDate.trim().split('-').map(Number);
    const start = fromParts.length === 3 ? new Date(fromParts[0], fromParts[1] - 1, fromParts[2]) : new Date();
    const end = addMonths(start, monthsToAdd);
    setToDate(formatDate(end));
  };

  const toggleSeatFloorExpand = (fl: number) => {
    setExpandedSeatFloors((prev) => ({ ...prev, [fl]: !prev[fl] }));
  };

  const toggleLockerFloorExpand = (fl: number) => {
    setExpandedLockerFloors((prev) => ({ ...prev, [fl]: !prev[fl] }));
  };

  const formattedFromDate = useMemo(() => formatDateDDMMMYYYY(fromDate), [fromDate]);
  const formattedToDate = useMemo(() => formatDateDDMMMYYYY(toDate), [toDate]);

  const handleFullNameChange = useCallback((rawText: string) => {
    const normalized = rawText.replace(/[\r\n]+/g, ' ');
    if (normalized.length > FULL_NAME_MAX_LENGTH) {
      setFullName(normalized.slice(0, FULL_NAME_MAX_LENGTH));
      setFullNameNotice(`Full Name cannot exceed ${FULL_NAME_MAX_LENGTH} characters. Extra text was trimmed.`);
      return;
    }
    setFullName(normalized);
    if (fullNameNotice) {
      setFullNameNotice(null);
    }
  }, [fullNameNotice]);

  const handleEnroll = async () => {
    const trimmedFullName = fullName.trim();
    if (!trimmedFullName || trimmedFullName.length < 2) {
      Alert.alert('Validation Error', 'Please enter a valid full name (at least 2 characters).');
      return;
    }

    if (trimmedFullName.length > FULL_NAME_MAX_LENGTH || fullName.length > FULL_NAME_MAX_LENGTH) {
      setFullNameNotice(`Full Name cannot exceed ${FULL_NAME_MAX_LENGTH} characters.`);
      Alert.alert('Validation Error', `Full Name must be ${FULL_NAME_MAX_LENGTH} characters or fewer.`);
      return;
    }

    if (trimmedFullName !== fullName) {
      setFullName(trimmedFullName);
    }

    const phoneRegex = /^\d{10}$/;
    if (!phoneRegex.test(phone.trim())) {
      Alert.alert('Validation Error', 'Please enter a valid 10-digit phone number.');
      return;
    }

    const aadharRegex = /^\d{12}$/;
    if (aadharNumber.trim() && !aadharRegex.test(aadharNumber.trim())) {
      Alert.alert('Validation Error', 'Aadhar Card number must be exactly 12 numeric digits (or leave blank).');
      return;
    }

    if (!isDurationValid) {
      Alert.alert('Validation Error ⚠️', durationErrorMsg || 'To Date must be at least 1 month after From Date.');
      return;
    }

    setSubmitting(true);
    try {
      const refCodeValue = appliedReferral ? appliedReferral.code : referredByCode.trim().toUpperCase();
      let res: any;

      if (profileImage) {
        const formData = new FormData();
        formData.append('fullName', fullName.trim());
        formData.append('phone', phone.trim());
        if (aadharNumber.trim()) {
          formData.append('aadharNumber', aadharNumber.trim());
        }
        formData.append('fromDate', fromDate.trim());
        formData.append('toDate', toDate.trim());
        formData.append('fromTime', fromTime.trim());
        formData.append('toTime', toTime.trim());
        formData.append('months', String(monthsFactor));
        formData.append('paymentMethod', paymentMethod);
        formData.append('dailyHours', String(calculatedHours));
        formData.append('totalAmount', String(finalPayableAmount));
        formData.append('totalFee', String(finalPayableAmount));
        if (refCodeValue) formData.append('referredBy', refCodeValue);
        if (selectedSeatId) {
          formData.append('seatId', selectedSeatId);
          formData.append('assignedSeatId', selectedSeatId);
        }
        if (selectedLockerId) {
          formData.append('lockerId', selectedLockerId);
          formData.append('assignedLockerId', selectedLockerId);
        }

        const uriParts = profileImage.uri.split('.');
        const rawExt = (uriParts[uriParts.length - 1] || 'jpg').toLowerCase();
        const normalizedExt = rawExt === 'png' || rawExt === 'webp' ? rawExt : 'jpeg';
        const mimeType =
          profileImage.type && profileImage.type.startsWith('image/')
            ? profileImage.type
            : `image/${normalizedExt}`;

        formData.append('profilePicture', {
          uri: profileImage.uri,
          name: profileImage.fileName || `photo.${rawExt}`,
          type: mimeType,
        } as any);

        res = await apiRequest('/admin/enroll-student', {
          method: 'POST',
          body: formData,
        });
      } else {
        const jsonPayload: Record<string, any> = {
          fullName: fullName.trim(),
          phone: phone.trim(),
          fromDate: fromDate.trim(),
          toDate: toDate.trim(),
          fromTime: fromTime.trim(),
          toTime: toTime.trim(),
          months: monthsFactor,
          paymentMethod,
          dailyHours: calculatedHours,
          totalAmount: finalPayableAmount,
          totalFee: finalPayableAmount,
        };
        if (aadharNumber.trim()) jsonPayload.aadharNumber = aadharNumber.trim();
        if (refCodeValue) jsonPayload.referredBy = refCodeValue;
        if (selectedSeatId) {
          jsonPayload.seatId = selectedSeatId;
          jsonPayload.assignedSeatId = selectedSeatId;
        }
        if (selectedLockerId) {
          jsonPayload.lockerId = selectedLockerId;
          jsonPayload.assignedLockerId = selectedLockerId;
        }

        res = await apiRequest('/admin/enroll-student', 'POST', jsonPayload);
      }

      if (res.success && res.data) {
        const enrolledReceipt: IReceiptData = {
          receiptId: res.data.payment?.idempotencyKey || res.data.payment?._id || `NL-${Date.now().toString().slice(-6)}`,
          studentName: fullName.trim(),
          phone: phone.trim(),
          aadharNumber: aadharNumber.trim() || undefined,
          enrolledDate: res.data.profile?.enrolledDate || fromDate,
          fromDate,
          toDate,
          fromTime,
          toTime,
          shiftHours: calculatedHours,
          monthsCount: monthsFactor,
          durationLabel,
          seatNumber: selectedSeatObj?.seatNumber || undefined,
          lockerNumber: selectedLockerObj?.lockerNumber || undefined,
          baseFee: baseLibraryCharge,
          seatFee: seatCharge,
          lockerFee: lockerCharge,
          discountAmount: referralDiscount,
          totalAmount: res.data.payment?.amount ?? finalPayableAmount,
          paymentMode: paymentMethod,
          paymentStatus: res.data.payment?.status || 'APPROVED',
          transactionId: res.data.payment?.utrNumber || res.data.payment?._id,
          libraryName: libraryInfo?.name || user?.libraryName || 'NextLib Study Centre',
          libraryCode: libraryInfo?.code || undefined,
          libraryAddress: libraryInfo?.address || undefined,
          libraryPhone: libraryInfo?.contactPhone || undefined,
          libraryLogoUrl: libraryInfo?.logoUrl || libraryInfo?.logo || undefined,
        };
        if (res.data.credentials?.password || res.data.generatedPassword) {
          setCreatedCredentials({
            fullName: fullName.trim(),
            phone: phone.trim(),
            email: res.data.credentials?.email || res.data.user?.email || '',
            password: res.data.credentials?.password || res.data.generatedPassword,
            studentIdCardNo: res.data.profile?.studentIdCardNo,
          });
        }
        setReceiptData(enrolledReceipt);
        setShowReceiptModal(true);

        // Invalidate admin dashboard & management caches immediately so returning shows live data
        [
          'admin-metrics',
          'admin-active-payment-count',
          'admin-due-payments',
          'admin-earnings-overview',
          'admin-dashboard-active-logs',
          'admin-students',
          'admin-receipts',
          'seat-master-list',
          'locker-master-list',
          'active-students-list',
        ].forEach((key) => {
          queryClient.invalidateQueries({ queryKey: [key] });
        });

        // Reset form
        setFullName('');
        setFullNameNotice(null);
        setPhone('');
        setAadharNumber('');
        setProfileImage(null);
        setSelectedSeatId(null);
        setSelectedLockerId(null);
        setReferredByCode('');
        setAppliedReferral(null);
        setFromDate(formatDate(new Date()));
        setToDate(formatDate(addMonths(new Date(), 1)));
        fetchEnrollmentOptions();
      } else {
        Alert.alert('Enrollment Error', getFriendlyErrorMessage(res.error, 'submit'));
      }
    } catch (err: any) {
      Alert.alert('Enrollment Error', getFriendlyErrorMessage(err, 'submit'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      <HamburgerMenu title="Enroll Student" role="LIBRARY_ADMIN" items={LOCAL_ADMIN_MENU} />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={styles.formCard}>
            {/* Profile Picture Section (Centered) */}
            <View style={styles.avatarSectionWrapper}>
              <Text style={styles.avatarSectionTitle}>Profile Picture </Text>
              {profileImage ? (
                <Image source={{ uri: profileImage.uri }} style={styles.avatarPreview} />
              ) : (
                <View style={styles.avatarPlaceholder}>
                  <Text style={styles.avatarPlaceholderText}>
                    {fullName.trim() ? fullName.trim().charAt(0).toUpperCase() : '📷'}
                  </Text>
                </View>
              )}
              <View style={styles.avatarBtnRow}>
                <TouchableOpacity style={styles.pickImageBtn} onPress={handlePickImage}>
                  <Text style={styles.pickImageBtnText}>
                    {profileImage ? 'Change Photo' : 'Upload Photo'}
                  </Text>
                </TouchableOpacity>
                {profileImage && (
                  <TouchableOpacity style={styles.removeImageBtn} onPress={() => setProfileImage(null)}>
                    <Text style={styles.removeImageBtnText}>Remove</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {/* Full Name */}
            <View style={styles.labelRow}>
              <Text style={[styles.label, { marginBottom: 0 }]}>Full Name *</Text>
              <Text
                style={[
                  styles.charCounter,
                  fullName.length >= FULL_NAME_MAX_LENGTH
                    ? styles.charCounterLimit
                    : fullName.length >= 90
                      ? styles.charCounterWarn
                      : null,
                ]}
              >
                {fullName.length}/{FULL_NAME_MAX_LENGTH}
              </Text>
            </View>
            <TextInput
              style={[styles.input, fullNameNotice ? styles.inputWarning : null, fullNameNotice ? { marginBottom: 4 } : null]}
              placeholder="e.g. Rahul Sharma"
              placeholderTextColor="#64748B"
              value={fullName}
              onChangeText={handleFullNameChange}
              maxLength={FULL_NAME_MAX_LENGTH}
              multiline={false}
              numberOfLines={1}
              autoCapitalize="words"
            />
            {fullNameNotice ? (
              <Text style={styles.fieldValidationNote}>{fullNameNotice}</Text>
            ) : null}

            {/* Phone Number */}
            <Text style={styles.label}>Phone Number *</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. 9876543210"
              placeholderTextColor="#64748B"
              keyboardType="phone-pad"
              maxLength={10}
              value={phone}
              onChangeText={setPhone}
            />

            {/* Aadhar Card Number */}
            <Text style={styles.label}>Aadhar Card Number </Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. 123456789012"
              placeholderTextColor="#64748B"
              keyboardType="number-pad"
              maxLength={12}
              value={aadharNumber}
              onChangeText={setAadharNumber}
            />

            {/* DATES & TIME SLOTS PICKER SECTION */}
            <View style={styles.sectionDivider} />
            <Text style={styles.sectionTitle}>Pick Time Slots</Text>

            {/* From Time & To Time Pickers */}
            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 12, fontWeight: '600', color: '#64748B', marginBottom: 4 }}>From Time 🕒</Text>
                <TouchableOpacity
                  style={{
                    borderWidth: 1,
                    borderColor: '#CBD5E1',
                    borderRadius: 10,
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    backgroundColor: '#FFFFFF',
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                  onPress={() => setShowFromTimeModal(true)}
                >
                  <Text style={{ fontSize: 14, fontWeight: '700', color: '#0F172A' }}>
                    {getTimeSlotLabel(fromTime)}
                  </Text>
                  <Text style={{ fontSize: 12, color: '#64748B' }}>▼</Text>
                </TouchableOpacity>
              </View>

              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 12, fontWeight: '600', color: '#64748B', marginBottom: 4 }}>To Time 🕒</Text>
                <TouchableOpacity
                  style={{
                    borderWidth: 1,
                    borderColor: '#CBD5E1',
                    borderRadius: 10,
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    backgroundColor: '#FFFFFF',
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                  onPress={() => setShowToTimeModal(true)}
                >
                  <Text style={{ fontSize: 14, fontWeight: '700', color: '#0F172A' }}>
                    {getTimeSlotLabel(toTime)}
                  </Text>
                  <Text style={{ fontSize: 12, color: '#64748B' }}>▼</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Quick Preset Buttons */}
            <Text style={styles.subLabel}>Quick Duration Presets:</Text>
            <View style={styles.monthPresetsRow}>
              {[1, 2, 3, 6, 12].map((m) => (
                <TouchableOpacity
                  key={m}
                  style={styles.monthChip}
                  onPress={() => setPresetMonths(m)}
                >
                  <Text style={styles.monthChipText}>
                    +{m} {m === 1 ? 'Month' : 'Months'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Interactive Date Selector Cards */}
            <View style={styles.datePickerRow}>
              <TouchableOpacity style={styles.dateSelectorCard} onPress={() => openDatePicker('FROM')}>
                <Text style={styles.dateSelectorLabel}>From Date 📅</Text>
                <Text style={styles.dateSelectorVal}>{formatDisplayDate(fromDate)}</Text>
                <Text style={styles.dateSubText}>{fromDate}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.dateSelectorCard, !isDurationValid && styles.dateSelectorCardError]}
                onPress={() => openDatePicker('TO')}
              >
                <Text style={styles.dateSelectorLabel}>To Date 📅</Text>
                <Text style={styles.dateSelectorVal}>{formatDisplayDate(toDate)}</Text>
                <Text style={styles.dateSubText}>{toDate}</Text>
              </TouchableOpacity>
            </View>

            {/* Duration Status / Error Banner */}
            {!isDurationValid ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorBannerText}>⚠️ {durationErrorMsg}</Text>
              </View>
            ) : (
              <View style={styles.successBanner}>
                <Text style={styles.successBannerText}>
                  ✅ Membership Duration: <Text style={styles.boldText}>{diffDays} days</Text> ({monthsFactor.toFixed(1)} month equivalent)
                </Text>
              </View>
            )}

            {/* --- AVAILABLE SEATS (COLLAPSED BY DEFAULT) --- */}
            {featureFlags.enableReservedSeats !== false && (
              <>
                <View style={styles.sectionDivider} />
                <TouchableOpacity
                  style={styles.collapsibleSectionHeader}
                  onPress={() => setSeatsExpanded((prev) => !prev)}
                  activeOpacity={0.75}
                >
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={styles.sectionTitle}>
                      Available Seats ({seats.filter((s) => s.status === 'AVAILABLE' && s.isAvailableInSlot !== false).length})
                    </Text>
                    <Text style={styles.collapsibleSubText}>
                      {selectedSeatObj
                        ? `Selected: Seat ${selectedSeatObj.seatNumber} (Floor ${selectedSeatObj.floor || 1})`
                        : 'Optional — Tap to expand & pick a seat'}
                    </Text>
                  </View>
                  <Text style={styles.floorExpandIcon}>
                    {seatsExpanded ? '▲ Hide' : '▼ Show Seats'}
                  </Text>
                </TouchableOpacity>

                {selectedSeatObj && (
                  <TouchableOpacity onPress={() => setSelectedSeatId(null)} style={{ alignSelf: 'flex-start', marginBottom: 8 }}>
                    <Text style={styles.clearSelectionText}>✕ Clear Seat Selection</Text>
                  </TouchableOpacity>
                )}

                {seatsExpanded && (
                  loadingOptions ? (
                    <ActivityIndicator size="small" color="#2563EB" style={{ marginVertical: 8 }} />
                  ) : seatFloorNumbers.length === 0 ? (
                    <Text style={styles.noItemsText}>No available seats in this time slot.</Text>
                  ) : (
                    seatFloorNumbers.map((fl) => {
                      const floorSeats = seatsByFloor[fl] || [];
                      const isFloorExpanded =
                        seatFloorNumbers.length === 1
                          ? expandedSeatFloors[fl] !== false
                          : !!expandedSeatFloors[fl];

                      return (
                        <View key={`seat-floor-${fl}`} style={styles.floorGroupCard}>
                          <TouchableOpacity style={styles.floorHeaderRow} onPress={() => toggleSeatFloorExpand(fl)}>
                            <Text style={styles.floorHeaderTitle}>Floor {fl} ({floorSeats.length} Available)</Text>
                            <Text style={styles.floorExpandIcon}>{isFloorExpanded ? '▲ Collapse' : '▼ View Seats'}</Text>
                          </TouchableOpacity>

                          {isFloorExpanded && (
                            <View style={styles.compactItemsGrid}>
                              {floorSeats.map((s) => {
                                const isSelected = selectedSeatId === s._id;
                                return (
                                  <TouchableOpacity
                                    key={s._id}
                                    style={[styles.compactPill, isSelected && styles.compactPillSelected]}
                                    onPress={() => setSelectedSeatId(isSelected ? null : s._id)}
                                  >
                                    <Text style={[styles.compactPillText, isSelected && styles.compactPillTextSelected]}>
                                      {s.seatNumber}
                                    </Text>
                                  </TouchableOpacity>
                                );
                              })}
                            </View>
                          )}
                        </View>
                      );
                    })
                  )
                )}
              </>
            )}

            {/* --- AVAILABLE LOCKERS (COLLAPSED BY DEFAULT) --- */}
            {featureFlags.enableLockers !== false && (
              <>
                <View style={styles.sectionDivider} />
                <TouchableOpacity
                  style={styles.collapsibleSectionHeader}
                  onPress={() => setLockersExpanded((prev) => !prev)}
                  activeOpacity={0.75}
                >
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={styles.sectionTitle}>
                      Available Lockers ({lockers.filter((l) => l.status === 'AVAILABLE' && l.isAvailableInSlot !== false).length})
                    </Text>
                    <Text style={styles.collapsibleSubText}>
                      {selectedLockerObj
                        ? `Selected: Locker ${selectedLockerObj.lockerNumber} (Floor ${selectedLockerObj.floor || 1})`
                        : 'Optional — Tap to expand & pick a locker'}
                    </Text>
                  </View>
                  <Text style={styles.floorExpandIcon}>
                    {lockersExpanded ? '▲ Hide' : '▼ Show Lockers'}
                  </Text>
                </TouchableOpacity>

                {selectedLockerObj && (
                  <TouchableOpacity onPress={() => setSelectedLockerId(null)} style={{ alignSelf: 'flex-start', marginBottom: 8 }}>
                    <Text style={styles.clearSelectionText}>✕ Clear Locker Selection</Text>
                  </TouchableOpacity>
                )}

                {lockersExpanded && (
                  loadingOptions ? (
                    <ActivityIndicator size="small" color="#2563EB" style={{ marginVertical: 8 }} />
                  ) : lockerFloorNumbers.length === 0 ? (
                    <Text style={styles.noItemsText}>No available lockers in this time slot.</Text>
                  ) : (
                    lockerFloorNumbers.map((fl) => {
                      const floorLockers = lockersByFloor[fl] || [];
                      const isFloorExpanded =
                        lockerFloorNumbers.length === 1
                          ? expandedLockerFloors[fl] !== false
                          : !!expandedLockerFloors[fl];

                      return (
                        <View key={`locker-floor-${fl}`} style={styles.floorGroupCard}>
                          <TouchableOpacity style={styles.floorHeaderRow} onPress={() => toggleLockerFloorExpand(fl)}>
                            <Text style={styles.floorHeaderTitle}>Floor {fl} ({floorLockers.length} Available)</Text>
                            <Text style={styles.floorExpandIcon}>{isFloorExpanded ? '▲ Collapse' : '▼ View Lockers'}</Text>
                          </TouchableOpacity>

                          {isFloorExpanded && (
                            <View style={styles.compactItemsGrid}>
                              {floorLockers.map((l) => {
                                const isSelected = selectedLockerId === l._id;
                                return (
                                  <TouchableOpacity
                                    key={l._id}
                                    style={[styles.compactPill, isSelected && styles.compactPillSelected]}
                                    onPress={() => setSelectedLockerId(isSelected ? null : l._id)}
                                  >
                                    <Text style={[styles.compactPillText, isSelected && styles.compactPillTextSelected]}>
                                      {l.lockerNumber}
                                    </Text>
                                  </TouchableOpacity>
                                );
                              })}
                            </View>
                          )}
                        </View>
                      );
                    })
                  )
                )}
              </>
            )}

            {/* --- REFERRAL COUPON  --- */}
            {featureFlags.enableReferrals !== false && (
              <>
                <View style={styles.sectionDivider} />
                <Text style={styles.sectionTitle}>Referred By</Text>

                {appliedReferral ? (
                  <View style={styles.referralAppliedBanner}>
                    <View style={styles.referralAppliedTextContainer}>
                      <Text style={styles.referralAppliedTitle}>Coupon {appliedReferral.code} Applied!</Text>
                      <Text style={styles.referralAppliedSub}>
                        ₹{appliedReferral.discountAmount} discount applied via referral from {appliedReferral.referrerName}.
                      </Text>
                    </View>
                    <TouchableOpacity style={styles.removeReferralBtn} onPress={handleRemoveReferral}>
                      <Text style={styles.removeReferralBtnText}>Remove</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={styles.referralInputRow}>
                    <TextInput
                      style={[styles.input, styles.referralInput]}
                      placeholder="e.g. REF-A1B2C3"
                      placeholderTextColor="#64748B"
                      value={referredByCode}
                      onChangeText={setReferredByCode}
                      autoCapitalize="characters"
                    />
                    <TouchableOpacity
                      style={[styles.applyReferralBtn, validatingReferral && styles.btnDisabled]}
                      onPress={handleApplyReferral}
                      disabled={validatingReferral}
                    >
                      {validatingReferral ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Text style={styles.applyReferralBtnText}>Apply Code</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                )}
              </>
            )}

            {/* --- PAYMENT METHOD --- */}
            <View style={styles.sectionDivider} />
            <Text style={styles.sectionTitle}> Payment Method</Text>
            <View style={styles.monthPresetsRow}>
              {(['UPI', 'CASH'] as const).map((method) => (
                <TouchableOpacity
                  key={method}
                  style={[styles.paymentChip, paymentMethod === method && styles.paymentChipActive]}
                  onPress={() => setPaymentMethod(method)}
                >
                  <Text style={[styles.paymentChipText, paymentMethod === method && styles.paymentChipTextActive]}>
                    {method === 'UPI' ? 'UPI' : method === 'CASH' ? 'Cash' : 'Card'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* --- TOTAL AMOUNT SUMMARY --- */}
            <View style={styles.summaryCard}>
              <Text style={styles.summaryTitle}>Fee Summary</Text>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>From Date:</Text>
                <Text style={styles.summaryVal}>{formattedFromDate}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>To Date:</Text>
                <Text style={styles.summaryVal}>{formattedToDate}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Time Slot:</Text>
                <Text style={styles.summaryVal}>{getTimeSlotLabel(fromTime)} → {getTimeSlotLabel(toTime)}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Main Library Fee:</Text>
                <Text style={styles.summaryVal}>₹{baseLibraryCharge}</Text>
              </View>

              {selectedSeatObj && (
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Seat {selectedSeatObj.seatNumber} (Floor {selectedSeatObj.floor}):</Text>
                  <Text style={styles.summaryVal}>+ ₹{seatCharge}</Text>
                </View>
              )}

              {selectedLockerObj && (
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Locker {selectedLockerObj.lockerNumber} (Floor {selectedLockerObj.floor}):</Text>
                  <Text style={styles.summaryVal}>+ ₹{lockerCharge}</Text>
                </View>
              )}

              {referralDiscount > 0 && (
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabelGreen}>Referral Discount ({appliedReferral?.code}):</Text>
                  <Text style={styles.summaryValGreen}>- ₹{referralDiscount}</Text>
                </View>
              )}

              <View style={styles.summaryDivider} />

              <Text style={styles.totalSectionHeading}>Total</Text>
              <View style={styles.summaryRow}>
                <Text style={styles.totalLabel}>Total Payable Amount:</Text>
                <Text style={styles.totalVal}>₹{finalPayableAmount}</Text>
              </View>
              <View style={styles.totalDatesRow}>
                <View style={styles.totalDatePill}>
                  <Text style={styles.totalDateLabel}>From: </Text>
                  <Text style={styles.totalDateValue}>{formattedFromDate}</Text>
                </View>
                <View style={styles.totalDatePill}>
                  <Text style={styles.totalDateLabel}>To: </Text>
                  <Text style={styles.totalDateValue}>{formattedToDate}</Text>
                </View>
              </View>
            </View>

            {/* Submit Button */}
            <TouchableOpacity
              style={[styles.submitBtn, (submitting || !isDurationValid) && styles.submitBtnDisabled]}
              onPress={handleEnroll}
              disabled={submitting || !isDurationValid}
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.submitBtnText}>Enroll & Receive Payment (₹{finalPayableAmount})</Text>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>

        {/* --- SHARED CALENDAR DATE PICKER MODAL --- */}
        <DatePickerModal
          visible={showDatePickerModal}
          title={datePickerTarget === 'FROM' ? 'Select From Date' : 'Select To Date'}
          value={datePickerTarget === 'FROM' ? fromDate : toDate}
          minDate={datePickerTarget === 'FROM' ? formatDate(todayMidnight) : formatDate(minAllowedToDate)}
          onSelect={handleSelectDateFromModal}
          onClose={() => setShowDatePickerModal(false)}
        />

        {/* --- SUCCESS CREATED CREDENTIALS MODAL --- */}
        <Modal visible={showCredentialsModal} transparent animationType="fade" statusBarTranslucent>
          <ScrollView
            style={styles.credModalOverlay}
            contentContainerStyle={styles.credModalScrollContent}
            bounces={false}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.credentialsCard}>
              <Text style={styles.credTitle}>🎉 Student Successfully Enrolled!</Text>
              <Text style={styles.credSub}>Generated Account Credentials for Walk-in Student:</Text>

              {createdCredentials && (
                <View style={styles.credDetailsBox}>
                  <Text style={styles.credName}>{createdCredentials.fullName}</Text>

                  {/* Email Row */}
                  <View style={styles.credRow}>
                    <View style={styles.credRowHeader}>
                      <Text style={styles.credLabel}>📧 LOGIN EMAIL:</Text>
                      <TouchableOpacity
                        style={[styles.smallCopyBtn, copiedState === 'EMAIL' && styles.smallCopyBtnSuccess]}
                        onPress={() => handleCopyAction('EMAIL', createdCredentials.email)}
                      >
                        <Text style={[styles.smallCopyBtnText, copiedState === 'EMAIL' && styles.smallCopyBtnTextSuccess]}>
                          {copiedState === 'EMAIL' ? 'Copied! ✅' : 'Copy'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                    <View style={styles.valueBox}>
                      <Text style={styles.credEmailVal} selectable>{createdCredentials.email}</Text>
                    </View>
                  </View>

                  {/* Password Row */}
                  <View style={styles.credRow}>
                    <View style={styles.credRowHeader}>
                      <Text style={styles.credLabel}>🔑 SECURE PASSWORD:</Text>
                      <TouchableOpacity
                        style={[styles.smallCopyBtn, copiedState === 'PASSWORD' && styles.smallCopyBtnSuccess]}
                        onPress={() => handleCopyAction('PASSWORD', createdCredentials.password)}
                      >
                        <Text style={[styles.smallCopyBtnText, copiedState === 'PASSWORD' && styles.smallCopyBtnTextSuccess]}>
                          {copiedState === 'PASSWORD' ? 'Copied! ✅' : 'Copy'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                    <View style={styles.passwordPill}>
                      <Text style={styles.credPasswordVal} selectable>{createdCredentials.password}</Text>
                    </View>
                  </View>

                  {/* Phone Row */}
                  <View style={styles.credRow}>
                    <Text style={styles.credLabel}>📱 REGISTERED PHONE:</Text>
                    <View style={styles.valueBox}>
                      <Text style={styles.credPhoneVal} selectable>{createdCredentials.phone}</Text>
                    </View>
                  </View>
                </View>
              )}

              <TouchableOpacity
                style={[styles.mainCopyBtn, copiedState === 'ALL' && styles.mainCopyBtnSuccess]}
                onPress={() => {
                  if (createdCredentials) {
                    const textToCopy = `Student Name: ${createdCredentials.fullName}\nEmail: ${createdCredentials.email}\nPassword: ${createdCredentials.password}\nPhone: ${createdCredentials.phone}`;
                    handleCopyAction('ALL', textToCopy);
                  }
                }}
              >
                <Text style={styles.mainCopyBtnText}>
                  {copiedState === 'ALL' ? '✅ All Credentials Copied!' : '📋 Copy All Credentials'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.doneBtn}
                onPress={() => {
                  setShowCredentialsModal(false);
                  setCreatedCredentials(null);
                  setCopiedState('NONE');
                }}
              >
                <Text style={styles.doneBtnText}>Done / Close</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </Modal>

        {/* Post-Enrollment Official Fee Receipt Modal */}
        <ReceiptModal
          visible={showReceiptModal}
          onClose={() => {
            setShowReceiptModal(false);
            setReceiptData(null);
          }}
          receiptData={receiptData}
          onNavigateToReceipts={() => {
            setShowReceiptModal(false);
            router.push('/(admin)/receipts');
          }}
          onViewCredentials={
            createdCredentials
              ? () => {
                  setShowReceiptModal(false);
                  setShowCredentialsModal(true);
                }
              : undefined
          }
        />

        {/* From Time Dropdown Modal */}
        <Modal animationType="fade" transparent visible={showFromTimeModal} onRequestClose={() => setShowFromTimeModal(false)}>
          <TouchableOpacity style={{ flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.5)', justifyContent: 'center', alignItems: 'center' }} activeOpacity={1} onPress={() => setShowFromTimeModal(false)}>
            <View style={{ width: '85%', maxHeight: '60%', backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16 }}>
              <Text style={{ fontSize: 16, fontWeight: '800', color: '#0F172A', marginBottom: 12 }}>Select From Time 🕒</Text>
              <ScrollView showsVerticalScrollIndicator={true}>
                {HOURLY_TIME_SLOTS.slice(0, HOURLY_TIME_SLOTS.length - 1).map((slot) => (
                  <TouchableOpacity
                    key={`from-${slot.value}`}
                    style={{
                      paddingVertical: 12,
                      paddingHorizontal: 16,
                      borderRadius: 8,
                      backgroundColor: fromTime === slot.value ? '#EFF6FF' : 'transparent',
                      borderBottomWidth: 1,
                      borderBottomColor: '#F1F5F9',
                    }}
                    onPress={() => {
                      setFromTime(slot.value);
                      setShowFromTimeModal(false);
                      const fNum = parseTimeToHourNum(slot.value);
                      const tNum = parseTimeToHourNum(toTime);
                      if (tNum <= fNum) {
                        const validTo = getValidToTimeSlots(slot.value);
                        if (validTo.length > 0) {
                          setToTime(validTo[0].value);
                        }
                      }
                    }}
                  >
                    <Text style={{ fontSize: 15, fontWeight: fromTime === slot.value ? '800' : '600', color: fromTime === slot.value ? '#2563EB' : '#1E293B' }}>
                      {slot.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          </TouchableOpacity>
        </Modal>

        {/* To Time Dropdown Modal */}
        <Modal animationType="fade" transparent visible={showToTimeModal} onRequestClose={() => setShowToTimeModal(false)}>
          <TouchableOpacity style={{ flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.5)', justifyContent: 'center', alignItems: 'center' }} activeOpacity={1} onPress={() => setShowToTimeModal(false)}>
            <View style={{ width: '85%', maxHeight: '60%', backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16 }}>
              <Text style={{ fontSize: 16, fontWeight: '800', color: '#0F172A', marginBottom: 12 }}>Select To Time 🕒 (Must be {'>'} From Time)</Text>
              <ScrollView showsVerticalScrollIndicator={true}>
                {getValidToTimeSlots(fromTime).map((slot) => (
                  <TouchableOpacity
                    key={`to-${slot.value}`}
                    style={{
                      paddingVertical: 12,
                      paddingHorizontal: 16,
                      borderRadius: 8,
                      backgroundColor: toTime === slot.value ? '#EFF6FF' : 'transparent',
                      borderBottomWidth: 1,
                      borderBottomColor: '#F1F5F9',
                    }}
                    onPress={() => {
                      setToTime(slot.value);
                      setShowToTimeModal(false);
                    }}
                  >
                    <Text style={{ fontSize: 15, fontWeight: toTime === slot.value ? '800' : '600', color: toTime === slot.value ? '#2563EB' : '#1E293B' }}>
                      {slot.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          </TouchableOpacity>
        </Modal>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16, paddingBottom: 40 },
  headerTitle: { fontSize: 22, fontWeight: '800', color: '#0F172A' },
  subTitle: { fontSize: 13, color: '#64748B', marginTop: 4, marginBottom: 16 },
  formCard: {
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
  label: { fontSize: 13, fontWeight: '700', color: '#334155', marginBottom: 6 },
  subLabel: { fontSize: 12, fontWeight: '600', color: '#64748B', marginBottom: 8, marginTop: 4 },
  input: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
    marginBottom: 14,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  charCounter: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#64748B',
  },
  charCounterWarn: {
    color: '#D97706',
  },
  charCounterLimit: {
    color: '#DC2626',
  },
  inputWarning: {
    borderColor: '#D97706',
  },
  fieldValidationNote: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#B45309',
    marginBottom: 12,
  },
  avatarSectionWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    marginBottom: 18,
  },
  avatarSectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 12,
    textAlign: 'center',
  },
  avatarPreview: {
    width: 84,
    height: 84,
    borderRadius: 42,
    borderWidth: 2,
    borderColor: '#CBD5E1',
  },
  avatarPlaceholder: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: '#F1F5F9',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarPlaceholderText: { fontSize: 28, fontWeight: '700', color: '#64748B' },
  avatarBtnRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
  },
  pickImageBtn: { backgroundColor: '#2563EB', paddingHorizontal: 16, paddingVertical: 9, borderRadius: 8 },
  pickImageBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  removeImageBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  removeImageBtnText: { color: '#DC2626', fontSize: 13, fontWeight: '700' },
  sectionDivider: { height: 1, backgroundColor: '#E2E8F0', marginVertical: 18 },
  sectionTitleRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 12 },
  collapsibleSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    marginBottom: 8,
  },
  collapsibleSubText: { fontSize: 12, color: '#64748B', marginTop: 2 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A', flexShrink: 1, marginBottom: 8 },
  clearSelectionText: { fontSize: 12, fontWeight: '700', color: '#DC2626' },
  monthPresetsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  monthChip: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  monthChipText: { fontSize: 12, fontWeight: '700', color: '#334155' },
  datePickerRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  dateSelectorCard: {
    flex: 1,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 10,
    padding: 12,
  },
  dateSelectorCardError: { backgroundColor: '#FEF2F2', borderColor: '#FCA5A5' },
  dateSelectorLabel: { fontSize: 11, fontWeight: '700', color: '#1E40AF', marginBottom: 2 },
  dateSelectorVal: { fontSize: 15, fontWeight: '800', color: '#1E3A8A' },
  dateSubText: { fontSize: 10, color: '#64748B', marginTop: 2 },
  errorBanner: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: 8,
    padding: 10,
    marginBottom: 14,
  },
  errorBannerText: { color: '#DC2626', fontSize: 12, fontWeight: '700' },
  successBanner: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#86EFAC',
    borderRadius: 8,
    padding: 10,
    marginBottom: 14,
  },
  successBannerText: { color: '#166534', fontSize: 12 },
  boldText: { fontWeight: '800' },

  /* HIGH-PERFORMANCE SPACE-EFFICIENT FLOOR & ITEM LAYOUT (OPTIMIZED FOR 100+ SEATS) */
  floorGroupCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 10,
    marginBottom: 10,
  },
  floorHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  floorHeaderTitle: { fontSize: 13, fontWeight: '800', color: '#0F172A', flex: 1, flexShrink: 1 },
  floorExpandIcon: { fontSize: 12, color: '#2563EB', fontWeight: '700', flexShrink: 0 },

  compactItemsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  compactPill: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 6,
    minWidth: 54,
    alignItems: 'center',
  },
  compactPillSelected: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  compactPillText: { fontSize: 12, fontWeight: '800', color: '#334155' },
  compactPillTextSelected: { color: '#FFFFFF' },

  noItemsText: { fontSize: 12, color: '#64748B', fontStyle: 'italic', marginBottom: 12 },
  paymentChip: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  paymentChipActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  paymentChipText: { fontSize: 13, fontWeight: '700', color: '#334155' },
  paymentChipTextActive: { color: '#FFFFFF' },
  summaryCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: 18,
    marginBottom: 18,
  },
  summaryTitle: { fontSize: 14, fontWeight: '800', color: '#0F172A', marginBottom: 10 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, marginBottom: 6 },
  summaryLabel: { fontSize: 13, color: '#475569', flexShrink: 1 },
  summaryVal: { fontSize: 13, fontWeight: '700', color: '#0F172A', flexShrink: 1, textAlign: 'right' },
  summaryLabelGreen: { fontSize: 13, color: '#15803D', fontWeight: '700' },
  summaryValGreen: { fontSize: 14, fontWeight: '800', color: '#166534' },
  summaryDivider: { height: 1, backgroundColor: '#CBD5E1', marginVertical: 10 },
  totalSectionHeading: {
    fontSize: 12,
    fontWeight: '800',
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  totalLabel: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  totalVal: { fontSize: 18, fontWeight: '900', color: '#2563EB' },
  totalDatesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 6,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  totalDatePill: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  totalDateLabel: { fontSize: 12, fontWeight: '600', color: '#475569' },
  totalDateValue: { fontSize: 12, fontWeight: '800', color: '#1E3A8A' },
  referralInputRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  referralInput: { flex: 1, marginBottom: 0, fontWeight: '800', letterSpacing: 1, color: '#1E3A8A' },
  applyReferralBtn: { backgroundColor: '#2563EB', borderRadius: 8, paddingHorizontal: 16, justifyContent: 'center', alignItems: 'center' },
  applyReferralBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  referralAppliedBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F0FDF4',
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    borderRadius: 10,
    padding: 12,
    marginBottom: 14,
  },
  referralAppliedTextContainer: { flex: 1, marginRight: 8 },
  referralAppliedTitle: { fontSize: 13, fontWeight: '900', color: '#166534' },
  referralAppliedSub: { fontSize: 11, color: '#15803D', marginTop: 2 },
  removeReferralBtn: { backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FCA5A5', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 },
  removeReferralBtnText: { color: '#991B1B', fontSize: 11, fontWeight: '800' },
  fieldDesc: { fontSize: 11, color: '#64748B', marginBottom: 6, marginTop: -4 },
  btnDisabled: { opacity: 0.6 },
  submitBtn: { backgroundColor: '#2563EB', paddingVertical: 14, borderRadius: 10, alignItems: 'center' },
  submitBtnDisabled: { opacity: 0.5 },
  submitBtnText: { color: '#FFFFFF', fontWeight: '900', fontSize: 15 },

  /* CALENDAR MODAL STYLES */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  calendarCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
  },
  calendarHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  calNavBtn: { paddingHorizontal: 12, paddingVertical: 6, backgroundColor: '#F1F5F9', borderRadius: 8 },
  calNavBtnDisabled: { opacity: 0.3 },
  calNavBtnText: { fontSize: 14, color: '#2563EB', fontWeight: '800' },
  calNavBtnTextDisabled: { color: '#94A3B8' },
  calMonthTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  calWeekdayRow: { flexDirection: 'row', justifyContent: 'flex-start', marginBottom: 8 },
  calWeekdayText: { width: '14.28%', textAlign: 'center', fontSize: 12, fontWeight: '700', color: '#64748B' },
  calDaysGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start' },
  calDayCellEmpty: { width: '14.28%', height: 36 },
  calDayCell: {
    width: '14.28%',
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
    marginVertical: 2,
  },
  calDayCellSelected: { backgroundColor: '#2563EB' },
  calDayCellDisabled: { backgroundColor: '#F1F5F9', opacity: 0.4 },
  calDayText: { fontSize: 13, fontWeight: '600', color: '#0F172A' },
  calDayTextSelected: { color: '#FFFFFF', fontWeight: '800' },
  calDayTextDisabled: { color: '#94A3B8', textDecorationLine: 'line-through' },
  calFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  calTodayBtn: { paddingHorizontal: 12, paddingVertical: 6 },
  calTodayBtnText: { fontSize: 13, fontWeight: '800', color: '#2563EB' },
  calCloseBtn: { paddingHorizontal: 14, paddingVertical: 6, backgroundColor: '#F1F5F9', borderRadius: 6 },
  calCloseBtnText: { fontSize: 13, fontWeight: '700', color: '#64748B' },

  /* CREDENTIALS MODAL STYLES (OPAQUE OVERLAY FIX) */
  credModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    zIndex: 9999,
  },
  credModalScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 16,
  },
  credentialsCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    elevation: 24,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    zIndex: 10000,
  },
  credTitle: { fontSize: 18, fontWeight: '900', color: '#065F46', textAlign: 'center', marginBottom: 4 },
  credSub: { fontSize: 12, color: '#475569', textAlign: 'center', marginBottom: 16, fontWeight: '600' },
  credDetailsBox: {
    width: '100%',
    backgroundColor: '#F0FDF4',
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
  },
  credName: { fontSize: 17, fontWeight: '900', color: '#0F172A' },
  credIdBadgeRow: { marginTop: 4, marginBottom: 10, alignSelf: 'flex-start' },
  credIdBadgeText: { fontSize: 11, fontWeight: '800', color: '#1E40AF', backgroundColor: '#DBEAFE', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  credRow: { marginVertical: 6 },
  credRowHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  credLabel: { fontSize: 11, color: '#334155', fontWeight: '800' },
  smallCopyBtn: { backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  smallCopyBtnSuccess: { backgroundColor: '#DCFCE7', borderColor: '#86EFAC' },
  smallCopyBtnText: { fontSize: 11, fontWeight: '800', color: '#2563EB' },
  smallCopyBtnTextSuccess: { color: '#166534' },
  valueBox: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginTop: 2,
  },
  credEmailVal: { fontSize: 13, fontWeight: '800', color: '#1E3A8A', flexWrap: 'wrap' },
  passwordPill: { backgroundColor: '#FEF2F2', borderWidth: 1.5, borderColor: '#FCA5A5', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 6, alignSelf: 'flex-start', marginTop: 2 },
  credPasswordVal: { fontSize: 16, fontWeight: '900', color: '#991B1B', letterSpacing: 1 },
  credPhoneVal: { fontSize: 13, fontWeight: '800', color: '#0F172A' },
  mainCopyBtn: {
    width: '100%',
    backgroundColor: '#2563EB',
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 10,
  },
  mainCopyBtnSuccess: { backgroundColor: '#16A34A' },
  mainCopyBtnText: { color: '#FFFFFF', fontWeight: '900', fontSize: 14 },
  doneBtn: { width: '100%', paddingVertical: 12, alignItems: 'center', borderRadius: 10, backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#CBD5E1' },
  doneBtnText: { color: '#334155', fontWeight: '800', fontSize: 13 },
});
