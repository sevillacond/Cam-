import { create } from 'zustand';
import {
  DEMO_CAMERAS,
  DEMO_CAPABILITIES,
  DEMO_SERVER_PROFILE,
} from '../packages/lightnvr-sdk/fixtures';
import { detectClientCapabilities } from '../packages/lightnvr-sdk/capabilities';
import type {
  CameraStream,
  ClientCapabilities,
  DiagnosticCategory,
  DiagnosticEntry,
  DiagnosticLevel,
  FavoriteItem,
  MosaicLayout,
  ServerCapabilities,
  ServerProfile,
  SessionState,
  StreamQuality,
  UserPreferences,
} from '../packages/lightnvr-sdk/types';
import { sanitizeMessage } from '../packages/lightnvr-sdk/urlValidator';
import {
  loadDiagnostics,
  loadFavorites,
  loadPreferences,
  loadProfiles,
  saveDiagnostics,
  saveFavorites,
  savePreferences,
  saveProfiles,
} from '../packages/storage/localStore';

export type AppView =
  | 'live'
  | 'camera'
  | 'recordings'
  | 'events'
  | 'favorites'
  | 'settings'
  | 'diagnostics';

interface OctoCamStore {
  view: AppView;
  previousView: AppView;
  selectedCameraId: string | null;
  lastFocusedCameraId: string | null;
  pendingRecordingTarget: { recordingId?: string; streamName?: string } | null;

  profiles: ServerProfile[];
  activeServerId: string | null;
  session: SessionState | null;
  serverCapabilities: ServerCapabilities | null;
  clientCapabilities: ClientCapabilities;

  cameras: CameraStream[];
  cameraOrder: string[];
  mosaicLayout: MosaicLayout;
  activeGroup: string;
  searchQuery: string;
  rotationPage: number;
  rotationPaused: boolean;

  favorites: FavoriteItem[];
  preferences: UserPreferences;
  diagnostics: DiagnosticEntry[];

  setView: (view: AppView) => void;
  openCamera: (cameraId: string) => void;
  closeCamera: () => void;
  openRecording: (target: { recordingId?: string; streamName?: string }) => void;
  clearPendingRecording: () => void;

  addOrUpdateProfile: (profile: ServerProfile) => void;
  removeProfile: (serverId: string) => void;
  setActiveServer: (serverId: string | null) => void;
  setSession: (session: SessionState | null) => void;
  setServerCapabilities: (caps: ServerCapabilities | null) => void;
  setCameras: (cameras: CameraStream[]) => void;

  enterDemoMode: () => void;
  logout: () => void;

  setMosaicLayout: (layout: MosaicLayout) => void;
  setActiveGroup: (group: string) => void;
  setSearchQuery: (query: string) => void;
  setRotationPage: (page: number) => void;
  setRotationPaused: (paused: boolean) => void;
  moveCameraOrder: (cameraId: string, direction: 'up' | 'down') => void;

  toggleFavorite: (cameraId: string, group?: string) => void;
  updateFavoriteGroup: (cameraId: string, group: string) => void;
  updatePreferences: (patch: Partial<UserPreferences>) => void;
  setQuality: (quality: StreamQuality) => void;

  addDiagnostic: (
    category: DiagnosticCategory,
    level: DiagnosticLevel,
    code: string,
    message: string
  ) => void;
  clearDiagnostics: () => void;
}

const initialPrefs = loadPreferences();
if (typeof document !== 'undefined') {
  document.documentElement.classList.toggle('dark', initialPrefs.theme === 'dark');
}

export const useOctoCamStore = create<OctoCamStore>((set, get) => ({
  view: 'live',
  previousView: 'live',
  selectedCameraId: null,
  lastFocusedCameraId: null,
  pendingRecordingTarget: null,

  profiles: loadProfiles(),
  activeServerId: null,
  session: null,
  serverCapabilities: null,
  clientCapabilities: detectClientCapabilities(),

  cameras: [],
  cameraOrder: [],
  mosaicLayout: initialPrefs.defaultLayout,
  activeGroup: 'Todas',
  searchQuery: '',
  rotationPage: 0,
  rotationPaused: false,

  favorites: loadFavorites(),
  preferences: initialPrefs,
  diagnostics: loadDiagnostics(),

  setView: (view) =>
    set((state) => ({
      previousView: state.view !== 'camera' ? state.view : state.previousView,
      view,
      selectedCameraId: view === 'camera' ? state.selectedCameraId : null,
    })),

  openCamera: (cameraId) =>
    set((state) => ({
      previousView: state.view !== 'camera' ? state.view : state.previousView,
      selectedCameraId: cameraId,
      lastFocusedCameraId: cameraId,
      view: 'camera',
    })),

  closeCamera: () =>
    set((state) => ({
      view: state.previousView === 'camera' ? 'live' : state.previousView,
      selectedCameraId: null,
    })),

  openRecording: (target) =>
    set((state) => ({
      previousView: state.view !== 'camera' ? state.view : state.previousView,
      pendingRecordingTarget: target,
      view: 'recordings',
    })),

  clearPendingRecording: () => set({ pendingRecordingTarget: null }),

  addOrUpdateProfile: (profile) =>
    set((state) => {
      const exists = state.profiles.some((p) => p.id === profile.id);
      const next = exists
        ? state.profiles.map((p) => (p.id === profile.id ? profile : p))
        : [profile, ...state.profiles];
      saveProfiles(next);
      return { profiles: next };
    }),

  removeProfile: (serverId) =>
    set((state) => {
      const next = state.profiles.filter((p) => p.id !== serverId);
      saveProfiles(next);
      const isCurrent = state.activeServerId === serverId;
      return {
        profiles: next,
        activeServerId: isCurrent ? null : state.activeServerId,
        session: isCurrent ? null : state.session,
        cameras: isCurrent ? [] : state.cameras,
        serverCapabilities: isCurrent ? null : state.serverCapabilities,
      };
    }),

  setActiveServer: (serverId) => set({ activeServerId: serverId }),
  setSession: (session) => set({ session }),
  setServerCapabilities: (caps) => set({ serverCapabilities: caps }),

  setCameras: (cameras) =>
    set((state) => {
      const existingOrder = state.cameraOrder.filter((id) => cameras.some((c) => c.id === id));
      const newIds = cameras.map((c) => c.id).filter((id) => !existingOrder.includes(id));
      return { cameras, cameraOrder: [...existingOrder, ...newIds] };
    }),

  enterDemoMode: () => {
    const state = get();
    const exists = state.profiles.some((p) => p.id === DEMO_SERVER_PROFILE.id);
    const profiles = exists ? state.profiles : [...state.profiles, DEMO_SERVER_PROFILE];
    saveProfiles(profiles);

    const hasFavs = state.favorites.some((f) => f.serverId === DEMO_SERVER_PROFILE.id);
    const favorites = hasFavs
      ? state.favorites
      : [
          ...state.favorites,
          { serverId: DEMO_SERVER_PROFILE.id, username: 'demo', cameraId: 'portao_principal', position: 0, group: 'Acesso' },
          { serverId: DEMO_SERVER_PROFILE.id, username: 'demo', cameraId: 'garagem_coberta', position: 1, group: 'Garagem' },
        ];
    saveFavorites(favorites);

    set({
      profiles,
      favorites,
      activeServerId: DEMO_SERVER_PROFILE.id,
      session: {
        serverId: DEMO_SERVER_PROFILE.id,
        username: 'demo',
        role: 'operator',
        authMethod: 'demo',
        authenticatedAt: new Date().toISOString(),
      },
      serverCapabilities: DEMO_CAPABILITIES,
      cameras: DEMO_CAMERAS,
      cameraOrder: DEMO_CAMERAS.map((c) => c.id),
      view: 'live',
      activeGroup: 'Todas',
      rotationPage: 0,
    });

    get().addDiagnostic(
      'auth',
      'info',
      'DEMO_MODE_ACTIVE',
      'Modo Demonstração Local iniciado com fixtures de validação (nenhum dado real do NVR).'
    );
  },

  logout: () => {
    const active = get().activeServerId;
    if (active) {
      get().addDiagnostic('auth', 'info', 'SESSION_ENDED', 'Sessão encerrada pelo usuário.');
    }
    set({
      session: null,
      cameras: [],
      serverCapabilities: null,
      selectedCameraId: null,
      view: 'live',
      rotationPage: 0,
    });
  },

  setMosaicLayout: (layout) => set({ mosaicLayout: layout, rotationPage: 0 }),
  setActiveGroup: (group) => set({ activeGroup: group, rotationPage: 0 }),
  setSearchQuery: (query) => set({ searchQuery: query, rotationPage: 0 }),
  setRotationPage: (page) => set({ rotationPage: page }),
  setRotationPaused: (paused) => set({ rotationPaused: paused }),

  moveCameraOrder: (cameraId, direction) =>
    set((state) => {
      const order = [...state.cameraOrder];
      const idx = order.indexOf(cameraId);
      if (idx === -1) return {};
      const swap = direction === 'up' ? idx - 1 : idx + 1;
      if (swap < 0 || swap >= order.length) return {};
      [order[idx], order[swap]] = [order[swap], order[idx]];
      return { cameraOrder: order };
    }),

  toggleFavorite: (cameraId, group) =>
    set((state) => {
      const serverId = state.activeServerId;
      const username = state.session?.username;
      if (!serverId || !username) return {};

      const existing = state.favorites.find(
        (f) => f.serverId === serverId && f.username === username && f.cameraId === cameraId
      );
      let next: FavoriteItem[];
      if (existing) {
        next = state.favorites.filter(
          (f) => !(f.serverId === serverId && f.username === username && f.cameraId === cameraId)
        );
      } else {
        const cam = state.cameras.find((c) => c.id === cameraId);
        next = [
          ...state.favorites,
          {
            serverId,
            username,
            cameraId,
            position: state.favorites.length,
            group: group ?? cam?.group ?? 'Favoritas',
          },
        ];
      }
      saveFavorites(next);
      return { favorites: next };
    }),

  updateFavoriteGroup: (cameraId, group) =>
    set((state) => {
      const serverId = state.activeServerId;
      const username = state.session?.username;
      if (!serverId || !username) return {};
      const next = state.favorites.map((f) =>
        f.serverId === serverId && f.username === username && f.cameraId === cameraId
          ? { ...f, group }
          : f
      );
      saveFavorites(next);
      return { favorites: next };
    }),

  updatePreferences: (patch) =>
    set((state) => {
      const next = { ...state.preferences, ...patch };
      savePreferences(next);
      if (typeof document !== 'undefined') {
        document.documentElement.classList.toggle('dark', next.theme === 'dark');
      }
      return { preferences: next };
    }),

  setQuality: (quality) => {
    get().updatePreferences({ quality });
  },

  addDiagnostic: (category, level, code, message) =>
    set((state) => {
      const entry: DiagnosticEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: new Date().toISOString(),
        serverId: state.activeServerId ?? undefined,
        category,
        level,
        code,
        message: sanitizeMessage(message),
      };
      const next = [entry, ...state.diagnostics].slice(0, 120);
      saveDiagnostics(next);
      return { diagnostics: next };
    }),

  clearDiagnostics: () => {
    saveDiagnostics([]);
    set({ diagnostics: [] });
  },
}));
