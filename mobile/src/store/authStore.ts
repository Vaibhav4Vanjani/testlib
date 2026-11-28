import { create } from 'zustand';
import { clearTokens, saveTokens } from '../utils/secureStore';

export interface ILibraryOption {
  libraryId: string;
  libraryName: string;
  city: string;
  code: string;
  membershipStatus: string;
  expiresAt?: string;
  studentProfileId: string;
}

export interface IUser {
  id: string;
  fullName: string;
  phone: string;
  email?: string;
  role: 'STUDENT' | 'LIBRARY_ADMIN' | 'SUPER_ADMIN';
  libraryId?: string;
  libraryName?: string;
  studentProfileId?: string;
}

interface AuthState {
  user: IUser | null;
  availableLibraries: ILibraryOption[];
  isAuthenticated: boolean;
  isLoading: boolean;
  setAuth: (user: IUser, accessToken: string, refreshToken: string, availableLibraries?: ILibraryOption[]) => Promise<void>;
  setAvailableLibraries: (libs: ILibraryOption[]) => void;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  availableLibraries: [],
  isAuthenticated: false,
  isLoading: false,

  setAuth: async (user, accessToken, refreshToken, availableLibraries) => {
    await saveTokens(accessToken, refreshToken);
    set((state) => ({
      user,
      isAuthenticated: true,
      availableLibraries: availableLibraries ?? state.availableLibraries,
    }));
  },

  setAvailableLibraries: (availableLibraries) => set({ availableLibraries }),

  logout: async () => {
    await clearTokens();
    set({ user: null, availableLibraries: [], isAuthenticated: false });
  },
}));
