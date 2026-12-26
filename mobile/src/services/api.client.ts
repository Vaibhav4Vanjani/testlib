import { API_BASE_URL } from '../constants/config';
import { getAccessToken, getRefreshToken, saveTokens } from '../utils/secureStore';
import { useAuthStore } from '../store/authStore';
import { getFriendlyErrorMessage } from '../utils/errorMessages';
import { router } from 'expo-router';
import { Alert, Platform } from 'react-native';

export interface IApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  error?: {
    code: string;
    message: string;
  };
}

let isSessionExpiredAlertShowing = false;

function handleSessionExpiredAlert() {
  if (isSessionExpiredAlertShowing) return;
  isSessionExpiredAlertShowing = true;

  Alert.alert(
    'Session Expired',
    'Your session has expired. Please log in again.',
    [
      {
        text: 'Log In',
        onPress: () => {
          isSessionExpiredAlertShowing = false;
          router.replace('/(auth)/login');
        },
      },
    ],
    { cancelable: false }
  );

  setTimeout(() => {
    isSessionExpiredAlertShowing = false;
    router.replace('/(auth)/login');
  }, 4000);
}

function isFormDataBody(body: unknown): body is FormData {
  return (
    typeof FormData !== 'undefined' &&
    body != null &&
    (body instanceof FormData || typeof (body as any).getParts === 'function')
  );
}

function sendFormDataXhr(
  url: string,
  method: string,
  headers: Record<string, string>,
  formData: FormData,
  timeoutMs: number,
  externalSignal?: AbortSignal | null
): Promise<{ status: number; responseText: string }> {
  return new Promise((resolve, reject) => {
    if (externalSignal?.aborted) {
      const err = new Error('The operation was aborted.');
      err.name = 'AbortError';
      reject(err);
      return;
    }

    const xhr = new XMLHttpRequest();
    xhr.open(method || 'POST', url);
    xhr.timeout = timeoutMs;

    Object.entries(headers).forEach(([key, val]) => {
      // Let native XHR generate the multipart/form-data boundary header automatically.
      if (key.toLowerCase() !== 'content-type' && val !== undefined) {
        xhr.setRequestHeader(key, val);
      }
    });

    let settled = false;
    const cleanup = () => {
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }
    };

    const onExternalAbort = () => {
      if (settled) return;
      settled = true;
      cleanup();
      xhr.abort();
      const err = new Error('The operation was aborted.');
      err.name = 'AbortError';
      reject(err);
    };

    if (externalSignal) {
      externalSignal.addEventListener('abort', onExternalAbort);
    }

    xhr.onload = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve({
        status: xhr.status,
        responseText: typeof xhr.responseText === 'string' ? xhr.responseText : '',
      });
    };

    xhr.onerror = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('Network request failed'));
    };

    xhr.ontimeout = () => {
      if (settled) return;
      settled = true;
      cleanup();
      const err = new Error('Request timed out');
      err.name = 'AbortError';
      reject(err);
    };

    xhr.send(formData as any);
  });
}

async function performTransport(
  url: string,
  options: RequestInit,
  headers: Record<string, string>,
  timeoutMs: number
): Promise<{ status: number; rawText: string }> {
  const externalSignal = options.signal;

  // On native, React Native's FormData parts ({ uri, name, type } and strings) must go
  // through XMLHttpRequest because Expo SDK 58's fetch polyfill rejects RN FormDataPart objects.
  if (Platform.OS !== 'web' && isFormDataBody(options.body)) {
    const { status, responseText } = await sendFormDataXhr(
      url,
      options.method || 'POST',
      headers,
      options.body,
      timeoutMs,
      externalSignal
    );
    return { status, rawText: responseText };
  }

  const controller = new AbortController();
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort);
    }
  }

  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      ...options,
      headers,
      signal: controller.signal,
    });
    const rawText = await response.text();
    return { status: response.status, rawText };
  } finally {
    clearTimeout(timeoutId);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

export async function apiRequest<T = any>(
  endpoint: string,
  optionsOrMethod?: RequestInit | string,
  bodyData?: any,
  timeoutMs = 25000
): Promise<IApiResponse<T>> {
  let options: RequestInit = {};

  if (typeof optionsOrMethod === 'string') {
    const isFormData = isFormDataBody(bodyData);
    options = {
      method: optionsOrMethod,
      ...(bodyData !== undefined ? { body: isFormData ? bodyData : JSON.stringify(bodyData) } : {}),
    };
  } else if (optionsOrMethod) {
    options = optionsOrMethod;
  }

  const token = await getAccessToken();

  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };

  if (!isFormDataBody(options.body)) {
    headers['Content-Type'] = 'application/json';
  }

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const url = `${API_BASE_URL}${endpoint}`;

  try {
    let { status, rawText } = await performTransport(url, options, headers, timeoutMs);
    const isAuthCredentialEndpoint =
      endpoint.startsWith('/auth/login') || endpoint.startsWith('/auth/refresh-token');

    // Token Expiration -> Attempt Refresh Rotation (never for login credentials 401)
    if (status === 401 && !isAuthCredentialEndpoint) {
      const refreshToken = await getRefreshToken();
      let refreshedSuccessfully = false;

      if (refreshToken) {
        try {
          const refreshController = new AbortController();
          const refreshTimeoutId = setTimeout(() => refreshController.abort(), 6000);

          const refreshResponse = await fetch(`${API_BASE_URL}/auth/refresh-token`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ refreshToken }),
            signal: refreshController.signal,
          });

          clearTimeout(refreshTimeoutId);

          const refreshData: IApiResponse = await refreshResponse.json();
          if (refreshData.success && refreshData.data) {
            await saveTokens(refreshData.data.accessToken, refreshData.data.refreshToken);
            headers['Authorization'] = `Bearer ${refreshData.data.accessToken}`;

            const retried = await performTransport(url, options, headers, timeoutMs);
            status = retried.status;
            rawText = retried.rawText;

            if (status !== 401) {
              refreshedSuccessfully = true;
            }
          }
        } catch {
          // Token refresh failed due to network error or expired refresh token
        }
      }

      if (!refreshedSuccessfully && status === 401) {
        await useAuthStore.getState().logout();
        handleSessionExpiredAlert();

        return {
          success: false,
          error: {
            code: 'SESSION_EXPIRED',
            message: 'Your session has expired. Please log in again.',
          },
        };
      }
    }

    let data: IApiResponse<T> | null = null;
    if (rawText) {
      try {
        data = JSON.parse(rawText) as IApiResponse<T>;
      } catch {
        data = null;
      }
    }

    if (!data) {
      return {
        success: false,
        error: {
          code: status >= 500 ? 'SERVER_ERROR' : 'INVALID_RESPONSE',
          message:
            status >= 500
              ? "We're unable to process your request right now. Please try again shortly."
              : 'Something went wrong. Please try again.',
        },
      };
    }

    if (!data.success && (data.error?.code === 'TOKEN_EXPIRED' || data.error?.code === 'UNAUTHORIZED')) {
      if (!endpoint.startsWith('/auth/login')) {
        await useAuthStore.getState().logout();
        handleSessionExpiredAlert();
        return {
          ...data,
          error: {
            code: data.error.code,
            message: 'Your session has expired. Please log in again.',
          },
        };
      }
    }

    if (!data.success && data.error) {
      const errorCtx = endpoint.startsWith('/auth/login') ? 'login' : 'generic';
      data = {
        ...data,
        error: {
          ...data.error,
          message: getFriendlyErrorMessage(
            { status, message: data.error.message },
            errorCtx
          ),
        },
      };
    }

    return data;
  } catch (error: any) {
    const rawMsg = typeof error?.message === 'string' ? error.message : '';
    const isCancelledOrTimeout =
      error?.name === 'AbortError' ||
      /abort|canceled|cancelled|timed?\s*out/i.test(rawMsg);

    if (isCancelledOrTimeout) {
      return {
        success: false,
        error: {
          code: 'TIMEOUT_ERROR',
          message: 'Unable to connect. Please check your internet connection and try again.',
        },
      };
    }

    return {
      success: false,
      error: {
        code: 'NETWORK_ERROR',
        message: getFriendlyErrorMessage(error, endpoint.startsWith('/auth/login') ? 'login' : 'generic'),
      },
    };
  }
}
