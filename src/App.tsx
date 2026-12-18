import { X } from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppSplashScreen } from './components/AppSplashScreen';
import { BottomTabBar, type AuthUserSummary } from './components/BottomTabBar';
import { CaptureTab } from './components/CaptureTab';
import { DeckTab } from './components/DeckTab';
import { KnowledgeTab } from './components/KnowledgeTab';
import { LearningPathTab } from './components/LearningPathTab';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PitchSlideModal } from './components/PitchSlideModal';
import { ReviewTab } from './components/ReviewTab';
import { SavedWordsModal } from './components/SavedWordsModal';
import { SettingsTab } from './components/SettingsTab';
import { ToastBanner } from './components/ToastBanner';
import { VideoTab } from './components/VideoTab';
import { auth, signInWithGoogle, signOutUser } from './firebase';
import type {
  AppSettings,
  CapturePhase,
  CefrLevel,
  DailyReviewStats,
  DexHuntTarget,
  ExamResultRecord,
  IdentifiedCandidate,
  KnowledgeMode,
  LearningPathLesson,
  MistakeRecord,
  MockExamQuestion,
  ReviewMode,
  TabId,
  ToastMessage,
  UserProgress,
  VideoLesson,
  VocabCard,
  WordStorePack,
  Wordbook,
} from './types/card';
import {
  clearCreatedAtRegistry,
  deleteCardFromCloud,
  deleteMistakeFromCloud,
  subscribeUserCloudCollections,
  upsertCardToCloud,
  upsertExamResultToCloud,
  upsertMistakeToCloud,
  upsertUserProfileToCloud,
  upsertWordbookToCloud,
} from './utils/cloudSync';
import {
  addCardToDeck,
  isCardInDeck,
  removeCardWithUndo,
  restoreCardFromUndo,
} from './utils/deckLogic';
import { mergeMistakeIntoNotebook, resolveMistakeInNotebook } from './utils/examLogic';
import { createInitialFsrsState, getTodayReviewQueue } from './utils/fsrsLogic';
import { getTodayActivityCount, recordActivityProgress } from './utils/gamification';
import { playCelebrateSfx, playGemSfx } from './utils/sfx';
import {
  clearAllUserData,
  DEFAULT_PROGRESS,
  DEFAULT_SETTINGS,
  getTodayDateStr,
  loadCardsFromStorage,
  loadCustomVideosFromStorage,
  loadDailyReviewStats,
  loadExamResultsFromStorage,
  loadMistakesFromStorage,
  loadProgressFromStorage,
  loadSettingsFromStorage,
  loadWordbooksFromStorage,
  saveCardsToStorage,
  saveCustomVideosToStorage,
  saveDailyReviewStats,
  saveExamResultsToStorage,
  saveMistakesToStorage,
  saveProgressToStorage,
  saveSettingsToStorage,
  saveWordbooksToStorage,
} from './utils/storage';
import { buildCardsFromWordStorePack } from './utils/wordStoreLogic';
import { buildDefaultWordbooks } from './utils/wordbookLogic';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>(() => {
    if (typeof window === 'undefined') return 'capture';
    const params = new URLSearchParams(window.location.search);
    if (params.get('yt')) return 'video';
    const requested = params.get('tab');
    if (
      requested === 'capture' ||
      requested === 'video' ||
      requested === 'learn' ||
      requested === 'deck' ||
      requested === 'settings'
    ) {
      return requested;
    }
    if (requested === 'review') return 'deck';
    if (requested === 'knowledge') return 'learn';
    return 'capture';
  });
  const [deckSubView, setDeckSubView] = useState<'dex' | 'review'>(() => {
    if (typeof window === 'undefined') return 'dex';
    return new URLSearchParams(window.location.search).get('tab') === 'review' ? 'review' : 'dex';
  });
  const [selectedReviewWordbookId, setSelectedReviewWordbookId] = useState<string>('all');
  const [reviewInitialMode, setReviewInitialMode] = useState<ReviewMode | null>(null);
  const [selectedDeckCardId, setSelectedDeckCardId] = useState<string | null>(null);

  const [requestedVideoId, setRequestedVideoId] = useState<string | null>(null);
  const [requestedVideoSearch, setRequestedVideoSearch] = useState<string | null>(null);
  const [huntTarget, setHuntTarget] = useState<DexHuntTarget | null>(null);
  const [requestedYoutubeUrl, setRequestedYoutubeUrl] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const yt = new URLSearchParams(window.location.search).get('yt');
    return yt ? yt.trim() : null;
  });

  // Firebase Auth & Cloud Sync state
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);

  // Persistent cards, wordbooks, custom videos, exam results & mistakes
  const [cards, setCards] = useState<VocabCard[]>(() => loadCardsFromStorage().cards);
  const [wordbooks, setWordbooks] = useState<Wordbook[]>(() => loadWordbooksFromStorage());
  const [customVideos, setCustomVideos] = useState<VideoLesson[]>(() =>
    loadCustomVideosFromStorage(),
  );
  const [examResults, setExamResults] = useState<ExamResultRecord[]>(() =>
    loadExamResultsFromStorage(),
  );
  const [mistakes, setMistakes] = useState<MistakeRecord[]>(() => loadMistakesFromStorage());

  // Settings, daily stats & gamification progress
  const [settings, setSettings] = useState<AppSettings>(() => loadSettingsFromStorage());
  const [reviewStats, setReviewStats] = useState<DailyReviewStats>(() => loadDailyReviewStats());
  const [progress, setProgress] = useState<UserProgress>(() => loadProgressFromStorage());
  const [usageToday, setUsageToday] = useState(0);
  const [dailyLimit, setDailyLimit] = useState(20);

  // Capture flow state preserved across tab switches
  const [capturePhase, setCapturePhase] = useState<CapturePhase>('camera-loading');
  const [capturedImageUrl, setCapturedImageUrl] = useState<string | null>(null);
  const [identifiedCard, setIdentifiedCard] = useState<IdentifiedCandidate | null>(null);
  const [captureError, setCaptureError] = useState<string>('');

  // Knowledge drawer, Saved Words modal, Pitch Slide & Toast state
  const [knowledgeOpen, setKnowledgeOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('tab') === 'knowledge';
  });
  const [knowledgeInitialMode, setKnowledgeInitialMode] = useState<KnowledgeMode | null>(null);
  const [knowledgeLessonTool, setKnowledgeLessonTool] = useState<'home' | 'placement' | null>(null);
  const [savedWordsOpen, setSavedWordsOpen] = useState(false);
  const [focusedSavedCardId, setFocusedSavedCardId] = useState<string | null>(null);
  const [pitchSlideOpen, setPitchSlideOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('slide') === 'p-innovation';
  });
  const [splashOpen, setSplashOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    if (params.get('yt') || params.get('slide')) return false;
    try {
      if (window.sessionStorage.getItem('lingualens_splashed') === '1') {
        return false;
      }
      window.sessionStorage.setItem('lingualens_splashed', '1');
    } catch {
      // Ignore storage errors
    }
    return true;
  });
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const cloudSyncBootedUidRef = useRef<string | null>(null);
  const hydratingCloudRef = useRef(false);

  const authUserSummary: AuthUserSummary | null = useMemo(
    () =>
      firebaseUser
        ? {
            uid: firebaseUser.uid,
            displayName: firebaseUser.displayName,
            email: firebaseUser.email,
            photoURL: firebaseUser.photoURL,
          }
        : null,
    [firebaseUser],
  );

  // Sync theme mode with html.dark class + system preference listener
  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const shouldBeDark =
        settings.themeMode === 'dark' ||
        (settings.themeMode === 'system' && media.matches);
      root.classList.toggle('dark', shouldBeDark);
    };

    applyTheme();
    media.addEventListener('change', applyTheme);
    return () => media.removeEventListener('change', applyTheme);
  }, [settings.themeMode]);

  // Fetch initial server usage counter
  useEffect(() => {
    fetch('/api/usage')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.usageToday === 'number' && typeof data.dailyLimit === 'number') {
          setUsageToday(data.usageToday);
          setDailyLimit(data.dailyLimit);
        }
      })
      .catch(() => undefined);
  }, []);

  // Persist state
  useEffect(() => {
    saveCardsToStorage(cards);
  }, [cards]);

  useEffect(() => {
    saveWordbooksToStorage(wordbooks);
  }, [wordbooks]);

  useEffect(() => {
    saveCustomVideosToStorage(customVideos);
  }, [customVideos]);

  useEffect(() => {
    saveSettingsToStorage(settings);
  }, [settings]);

  useEffect(() => {
    saveDailyReviewStats(reviewStats);
  }, [reviewStats]);

  useEffect(() => {
    saveProgressToStorage(progress);
  }, [progress]);

  useEffect(() => {
    saveExamResultsToStorage(examResults);
  }, [examResults]);

  useEffect(() => {
    saveMistakesToStorage(mistakes);
  }, [mistakes]);

  const showToast = useCallback(
    (
      text: string,
      variant: ToastMessage['variant'],
      durationMs: number,
      actionLabel?: string,
      onAction?: () => void,
    ) => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      const id = Date.now();
      setToast({ id, text, variant, durationMs, actionLabel, onAction });
      toastTimerRef.current = window.setTimeout(() => {
        setToast((prev) => (prev?.id === id ? null : prev));
      }, durationMs);
    },
    [],
  );

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const handleSelectTab = useCallback((tab: TabId) => {
    if (
      tab === 'capture' ||
      tab === 'video' ||
      tab === 'learn' ||
      tab === 'deck' ||
      tab === 'settings'
    ) {
      setActiveTab(tab);
    } else if (tab === 'review') {
      setDeckSubView('review');
      setActiveTab('deck');
    } else if (tab === 'knowledge') {
      setActiveTab('learn');
      setKnowledgeOpen(true);
    } else {
      setActiveTab('capture');
    }
  }, []);

  // Subscribe to Firebase Auth state changes
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        cloudSyncBootedUidRef.current = null;
        clearCreatedAtRegistry();
      }
    });
    return () => unsub();
  }, []);

  // Clean URL parameters once consumed so reloads stay crisp
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.location.search.includes('yt=') || window.location.search.includes('tab=')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  // Bidirectional Firestore subscription when user signs in with verified Google account
  useEffect(() => {
    if (!authReady || !firebaseUser || !firebaseUser.emailVerified) return;
    const uid = firebaseUser.uid;

    if (cloudSyncBootedUidRef.current !== uid) {
      cloudSyncBootedUidRef.current = uid;
      void upsertUserProfileToCloud(firebaseUser, settings, progress, reviewStats);
      for (const wb of wordbooks) {
        void upsertWordbookToCloud(uid, wb);
      }
      for (const card of cards) {
        void upsertCardToCloud(uid, card);
      }
      for (const res of examResults) {
        void upsertExamResultToCloud(uid, res);
      }
      for (const mk of mistakes) {
        void upsertMistakeToCloud(uid, mk);
      }
    }

    const unsub = subscribeUserCloudCollections(uid, {
      onProfile: (cloudProfile) => {
        hydratingCloudRef.current = true;
        if (cloudProfile.progress) {
          setProgress((localProg) => {
            if (!cloudProfile.progress || cloudProfile.progress.xp <= localProg.xp) {
              return localProg;
            }
            const mergedLessons = Array.from(
              new Set([
                ...localProg.completedLessonIds,
                ...(cloudProfile.progress.completedLessonIds ?? []),
              ]),
            );
            const mergedVideos = Array.from(
              new Set([
                ...localProg.completedVideoIds,
                ...(cloudProfile.progress.completedVideoIds ?? []),
              ]),
            );
            return {
              ...localProg,
              ...cloudProfile.progress,
              completedLessonIds: mergedLessons,
              completedVideoIds: mergedVideos,
              hearts: cloudProfile.progress.hearts ?? localProg.hearts ?? 5,
              gems: cloudProfile.progress.gems ?? localProg.gems ?? 50,
              streakFreezes:
                cloudProfile.progress.streakFreezes ?? localProg.streakFreezes ?? 0,
            };
          });
        }
        window.setTimeout(() => {
          hydratingCloudRef.current = false;
        }, 50);
      },
      onWordbooks: (cloudWbs) => {
        if (cloudWbs.length === 0) return;
        setWordbooks((prev) => {
          const map = new Map(prev.map((w) => [w.id, w]));
          for (const cw of cloudWbs) {
            map.set(cw.id, cw);
          }
          return Array.from(map.values());
        });
      },
      onCards: (cloudCards) => {
        if (cloudCards.length === 0) return;
        setCards((prev) => {
          const byKey = new Map(prev.map((c) => [c.id, c]));
          for (const cc of cloudCards) {
            const existing = byKey.get(cc.id);
            byKey.set(cc.id, existing?.imageUrl && !cc.imageUrl ? { ...cc, imageUrl: existing.imageUrl } : cc);
          }
          return Array.from(byKey.values()).sort(
            (a, b) => new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime(),
          );
        });
      },
      onExamResults: (cloudResults) => {
        if (cloudResults.length === 0) return;
        setExamResults((prev) => {
          const map = new Map(prev.map((r) => [r.id, r]));
          for (const cr of cloudResults) {
            map.set(cr.id, cr);
          }
          return Array.from(map.values()).sort(
            (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime(),
          );
        });
      },
      onMistakes: (cloudMistakes) => {
        if (cloudMistakes.length === 0) return;
        setMistakes((prev) => {
          const map = new Map(prev.map((m) => [m.id, m]));
          for (const cm of cloudMistakes) {
            map.set(cm.id, cm);
          }
          return Array.from(map.values()).sort(
            (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
          );
        });
      },
    });

    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, firebaseUser?.uid, firebaseUser?.emailVerified]);

  // Debounced cloud profile sync when settings/progress/reviewStats change while authenticated
  useEffect(() => {
    if (!firebaseUser || !firebaseUser.emailVerified || hydratingCloudRef.current) return;
    const timer = window.setTimeout(() => {
      void upsertUserProfileToCloud(firebaseUser, settings, progress, reviewStats);
    }, 900);
    return () => window.clearTimeout(timer);
  }, [firebaseUser, progress, reviewStats, settings]);

  const handleSignInGoogle = useCallback(async () => {
    setAuthBusy(true);
    try {
      const user = await signInWithGoogle();
      showToast(`Chào mừng ${user.displayName || user.email || 'bạn'}! Đang đồng bộ Cloud.`, 'success', 2800);
    } catch (error) {
      const msg = error instanceof Error ? error.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        showToast('Không đăng nhập được Google lúc này. Thử lại nhé.', 'error', 3000);
      }
    } finally {
      setAuthBusy(false);
    }
  }, [showToast]);

  const handleSignOutGoogle = useCallback(async () => {
    try {
      await signOutUser();
      showToast('Đã đăng xuất tài khoản Google.', 'info', 2200);
    } catch {
      showToast('Chưa đăng xuất được lúc này.', 'error', 2200);
    }
  }, [showToast]);

  const createAndAddCard = useCallback(
    (candidate: IdentifiedCandidate) => {
      const now = new Date();
      const newCard: VocabCard = {
        id: `card-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        lang: candidate.lang,
        word: candidate.word,
        phonetic: candidate.phonetic,
        partOfSpeech: candidate.partOfSpeech,
        meaningVi: candidate.meaningVi,
        exampleEn: candidate.exampleEn,
        exampleVi: candidate.exampleVi,
        synonyms: candidate.synonyms,
        collocations: candidate.collocations,
        imageUrl: candidate.imageUrl,
        addedAt: now.toISOString(),
        confidence: candidate.confidence,
        originalWord: candidate.originalWord,
        originalMeaningVi: candidate.originalMeaningVi,
        wordbookId: candidate.wordbookId ?? 'wb-camera',
        sourceType: candidate.sourceType ?? 'camera',
        sourceTitle: candidate.sourceTitle,
        fsrs: createInitialFsrsState(now),
      };
      setCards((prev) => addCardToDeck(prev, newCard));
      setProgress((prev) => recordActivityProgress(prev, 15, 1));
      if (firebaseUser && firebaseUser.emailVerified) {
        void upsertCardToCloud(firebaseUser.uid, newCard);
      }
    },
    [firebaseUser],
  );

  const handleSaveCard = useCallback(
    (candidate: IdentifiedCandidate) => {
      createAndAddCard(candidate);
      showToast(`Đã lưu "${candidate.word}" vào LinguaDex`, 'success', 2400, 'Mở Sổ từ', () => {
        setSelectedDeckCardId(null);
        setDeckSubView('dex');
        setActiveTab('deck');
      });
    },
    [createAndAddCard, showToast],
  );

  const handleSaveLessonVocab = useCallback(
    (candidate: IdentifiedCandidate) => {
      createAndAddCard(candidate);
      showToast(`Đã lưu "${candidate.word}" vào Sổ từ`, 'success', 2400, 'Mở Sổ từ', () => {
        setSelectedDeckCardId(null);
        setDeckSubView('dex');
        setActiveTab('deck');
      });
    },
    [createAndAddCard, showToast],
  );

  const handleBatchSaveCards = useCallback(
    (candidates: IdentifiedCandidate[]) => {
      if (candidates.length === 0) {
        showToast('Các từ này đều đã được lưu.', 'info', 2400);
        return;
      }
      const now = new Date();
      const newCards: VocabCard[] = candidates.map((candidate, idx) => ({
        id: `card-${now.getTime()}-${idx}-${Math.floor(Math.random() * 1000)}`,
        lang: candidate.lang,
        word: candidate.word,
        phonetic: candidate.phonetic,
        partOfSpeech: candidate.partOfSpeech,
        meaningVi: candidate.meaningVi,
        exampleEn: candidate.exampleEn,
        exampleVi: candidate.exampleVi,
        collocations: candidate.collocations,
        synonyms: candidate.synonyms,
        imageUrl: candidate.imageUrl,
        addedAt: now.toISOString(),
        confidence: candidate.confidence,
        originalWord: candidate.originalWord,
        originalMeaningVi: candidate.originalMeaningVi,
        wordbookId: candidate.wordbookId ?? 'wb-camera',
        sourceType: candidate.sourceType ?? 'camera',
        sourceTitle: candidate.sourceTitle,
        fsrs: createInitialFsrsState(now),
      }));
      setCards((prev) => [...newCards, ...prev]);
      setProgress((prev) => recordActivityProgress(prev, newCards.length * 10, 1));
      if (firebaseUser && firebaseUser.emailVerified) {
        for (const nc of newCards) {
          void upsertCardToCloud(firebaseUser.uid, nc);
        }
      }
      showToast(
        `Đã lưu ${newCards.length} từ mới`,
        'success',
        2500,
        'Xem từ đã lưu',
        () => {
          setFocusedSavedCardId(null);
          setSavedWordsOpen(true);
        },
      );
    },
    [firebaseUser, showToast],
  );

  const handleAddCustomVideo = useCallback((video: VideoLesson) => {
    setCustomVideos((prev) => [
      video,
      ...prev.filter(
        (v) => v.id !== video.id && (!video.youtubeId || v.youtubeId !== video.youtubeId),
      ),
    ]);
  }, []);

  const handleRemoveCustomVideo = useCallback(
    (videoId: string) => {
      setCustomVideos((prev) => prev.filter((v) => v.id !== videoId));
      showToast('Đã xóa video khỏi thư viện', 'info', 2000);
    },
    [showToast],
  );

  const handleCompleteVideo = useCallback(
    (videoId: string) => {
      setProgress((prev) => {
        const next = recordActivityProgress(prev, 25, 1);
        const ids = prev.completedVideoIds.includes(videoId)
          ? prev.completedVideoIds
          : [...prev.completedVideoIds, videoId];
        return { ...next, completedVideoIds: ids };
      });
      showToast('Hoàn thành luyện video (+25 XP)', 'success', 2500);
    },
    [showToast],
  );

  const handleDeleteCard = useCallback(
    (cardId: string) => {
      setCards((prev) => {
        const { nextCards, deletedCard, deletedIndex } = removeCardWithUndo(prev, cardId);
        if (!deletedCard) return prev;
        if (firebaseUser && firebaseUser.emailVerified) {
          void deleteCardFromCloud(firebaseUser.uid, deletedCard.id);
        }

        showToast('Đã xóa.', 'info', 5000, 'Hoàn tác', () => {
          setCards((latest) => restoreCardFromUndo(latest, deletedCard, deletedIndex));
          if (firebaseUser && firebaseUser.emailVerified) {
            void upsertCardToCloud(firebaseUser.uid, deletedCard);
          }
        });

        return nextCards;
      });
    },
    [firebaseUser, showToast],
  );

  const handleUpdateCard = useCallback(
    (updated: VocabCard) => {
      setCards((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      if (firebaseUser && firebaseUser.emailVerified) {
        void upsertCardToCloud(firebaseUser.uid, updated);
      }
    },
    [firebaseUser],
  );

  const handleCreateWordbook = useCallback(
    (nameVi: string): Wordbook => {
      const cleanName = nameVi.trim() || 'Sổ từ mới';
      const newBook: Wordbook = {
        id: `wb-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        nameVi: cleanName,
        descriptionVi: 'Sổ từ vựng cá nhân',
        createdAt: new Date().toISOString(),
      };
      setWordbooks((prev) => [...prev, newBook]);
      if (firebaseUser && firebaseUser.emailVerified) {
        void upsertWordbookToCloud(firebaseUser.uid, newBook);
      }
      showToast(`Đã tạo sổ "${cleanName}"`, 'success', 2000);
      return newBook;
    },
    [firebaseUser, showToast],
  );

  const handleImportCards = useCallback(
    (imported: VocabCard[], skippedDuplicates: number, invalidRows: number) => {
      if (imported.length === 0) {
        showToast(
          `Không có thẻ mới (${skippedDuplicates} trùng, ${invalidRows} dòng lỗi).`,
          'info',
          2600,
        );
        return;
      }
      setCards((prev) => {
        const existingKeys = new Set(prev.map((c) => `${c.lang}:${c.word.trim().toLowerCase()}`));
        const uniqueIncoming = imported.filter(
          (c) => !existingKeys.has(`${c.lang}:${c.word.trim().toLowerCase()}`),
        );
        return [...uniqueIncoming, ...prev];
      });
      setProgress((prev) => recordActivityProgress(prev, imported.length * 5, 1));
      if (firebaseUser && firebaseUser.emailVerified) {
        for (const card of imported) {
          void upsertCardToCloud(firebaseUser.uid, card);
        }
      }
      showToast(
        `Đã nhập ${imported.length} thẻ mới${skippedDuplicates ? ` (bỏ qua ${skippedDuplicates} thẻ trùng)` : ''}`,
        'success',
        2800,
      );
    },
    [firebaseUser, showToast],
  );

  const handleRestoreBackup = useCallback(
    (
      cardsToAdd: VocabCard[],
      wordbooksToAdd: Wordbook[],
      skippedDuplicates: number,
      invalidCount: number,
    ) => {
      if (wordbooksToAdd.length > 0) {
        setWordbooks((prev) => {
          const existingIds = new Set(prev.map((w) => w.id));
          const uniqueWbs = wordbooksToAdd.filter((w) => !existingIds.has(w.id));
          return [...prev, ...uniqueWbs];
        });
        if (firebaseUser && firebaseUser.emailVerified) {
          for (const wb of wordbooksToAdd) {
            void upsertWordbookToCloud(firebaseUser.uid, wb);
          }
        }
      }
      if (cardsToAdd.length > 0) {
        setCards((prev) => [...cardsToAdd, ...prev]);
        if (firebaseUser && firebaseUser.emailVerified) {
          for (const card of cardsToAdd) {
            void upsertCardToCloud(firebaseUser.uid, card);
          }
        }
      }
      showToast(
        `Đã khôi phục ${cardsToAdd.length} thẻ và ${wordbooksToAdd.length} sổ từ${skippedDuplicates || invalidCount ? ` (bỏ qua ${skippedDuplicates} trùng)` : ''}`,
        'success',
        3000,
      );
    },
    [firebaseUser, showToast],
  );

  const handleInstallWordStorePack = useCallback(
    (pack: WordStorePack) => {
      const created = buildCardsFromWordStorePack(pack, cards);
      if (created.length === 0) {
        showToast(`Bạn đã cài đủ các từ trong bộ "${pack.titleVi}".`, 'info', 2500);
        return;
      }
      setCards((prev) => [...created, ...prev]);
      setProgress((prev) => recordActivityProgress(prev, created.length * 5, 1));
      if (firebaseUser && firebaseUser.emailVerified) {
        for (const card of created) {
          void upsertCardToCloud(firebaseUser.uid, card);
        }
      }
      playCelebrateSfx();
      showToast(`Đã thêm ${created.length} từ từ "${pack.titleVi}"`, 'success', 2800);
    },
    [cards, firebaseUser, showToast],
  );

  const handleCompleteHuntTarget = useCallback(
    (target: DexHuntTarget) => {
      playCelebrateSfx();
      setProgress((prev) => {
        const next = recordActivityProgress(prev, 25, 1);
        return { ...next, gems: (prev.gems ?? 50) + 10 };
      });
      setHuntTarget(null);
      showToast(
        `Săn trúng ${target.dexCode} (${target.word})! +25 XP & +10 Đá quý`,
        'success',
        3400,
      );
    },
    [showToast],
  );

  const handleRateCard = useCallback(
    (updatedCard: VocabCard, wasNewCard: boolean) => {
      setCards((prev) => prev.map((c) => (c.id === updatedCard.id ? updatedCard : c)));
      setReviewStats((prev) => ({
        date: getTodayDateStr(),
        reviewedTodayCount: prev.reviewedTodayCount + 1,
        newCardsReviewedToday: prev.newCardsReviewedToday + (wasNewCard ? 1 : 0),
      }));
      setProgress((prev) => recordActivityProgress(prev, 10, 1));
      if (firebaseUser && firebaseUser.emailVerified) {
        void upsertCardToCloud(firebaseUser.uid, updatedCard);
      }
    },
    [firebaseUser],
  );

  const handleCompleteGame = useCallback(() => {
    playCelebrateSfx();
    setProgress((prev) => {
      const next = recordActivityProgress(prev, 20, 1);
      return {
        ...next,
        gamesPlayedCount: prev.gamesPlayedCount + 1,
        gems: (prev.gems ?? 50) + 5,
      };
    });
    showToast('Hoàn thành trò chơi ôn từ! +20 XP & +5 Đá quý', 'success', 2600);
  }, [showToast]);

  const handleRestoreHeart = useCallback(() => {
    playGemSfx();
    setProgress((prev) => ({
      ...prev,
      hearts: Math.min(5, (prev.hearts ?? 5) + 1),
    }));
    showToast('Đã hồi +1 Tim từ phiên ôn tập FSRS!', 'success', 2400);
  }, [showToast]);

  const handleLoseHeart = useCallback(() => {
    setProgress((prev) => ({
      ...prev,
      hearts: Math.max(0, (prev.hearts ?? 5) - 1),
    }));
  }, []);

  const handleBuyHeartWithGems = useCallback(() => {
    setProgress((prev) => {
      const curHearts = prev.hearts ?? 5;
      const curGems = prev.gems ?? 50;
      if (curHearts >= 5 || curGems < 30) return prev;
      return {
        ...prev,
        hearts: Math.min(5, curHearts + 1),
        gems: curGems - 30,
      };
    });
    showToast('Đã đổi 30 Đá quý lấy +1 Tim!', 'success', 2200);
  }, [showToast]);

  const handleBuyStreakFreezeWithGems = useCallback(() => {
    setProgress((prev) => {
      const curGems = prev.gems ?? 50;
      if (curGems < 50) return prev;
      return {
        ...prev,
        streakFreezes: (prev.streakFreezes ?? 0) + 1,
        gems: curGems - 50,
      };
    });
    showToast('Đã trang bị +1 Bảo vệ chuỗi ngày!', 'success', 2200);
  }, [showToast]);

  const handleCompletePathLesson = useCallback(
    (lesson: LearningPathLesson, accuracyPct: number) => {
      playCelebrateSfx();
      setProgress((prev) => {
        const next = recordActivityProgress(prev, lesson.xpReward, 1);
        const ids = prev.completedLessonIds.includes(lesson.id)
          ? prev.completedLessonIds
          : [...prev.completedLessonIds, lesson.id];
        return {
          ...next,
          completedLessonIds: ids,
          gems: (prev.gems ?? 50) + lesson.gemReward,
        };
      });
      showToast(
        `Hoàn thành "${lesson.titleVi}" (${accuracyPct}%) · +${lesson.xpReward} XP, +${lesson.gemReward} Đá quý!`,
        'success',
        3200,
      );
    },
    [showToast],
  );

  const handleCompletePlacement = useCallback(
    (level: CefrLevel) => {
      playCelebrateSfx();
      setProgress((prev) => ({
        ...recordActivityProgress(prev, 20, 1),
        placementLevel: level,
      }));
      showToast(`Trình độ gợi ý của bạn là ${level} (+20 XP)`, 'success', 3000);
    },
    [showToast],
  );

  const handleCompleteTopicLesson = useCallback(
    (lessonId: string) => {
      playCelebrateSfx();
      setProgress((prev) => {
        const next = recordActivityProgress(prev, 25, 1);
        const ids = prev.completedLessonIds.includes(lessonId)
          ? prev.completedLessonIds
          : [...prev.completedLessonIds, lessonId];
        return { ...next, completedLessonIds: ids };
      });
      showToast('Hoàn thành bài học chủ đề (+25 XP)!', 'success', 2600);
    },
    [showToast],
  );

  const handleCompleteExam = useCallback(
    (
      result: ExamResultRecord,
      wrongItems: Array<{ question: MockExamQuestion; pickedIndex: number }>,
    ) => {
      setExamResults((prev) => [result, ...prev].slice(0, 50));
      if (firebaseUser && firebaseUser.emailVerified) {
        void upsertExamResultToCloud(firebaseUser.uid, result);
      }

      if (wrongItems.length > 0) {
        setMistakes((prev) => {
          let running = prev;
          for (const item of wrongItems) {
            const { nextMistakes, touched } = mergeMistakeIntoNotebook(
              running,
              item.question,
              item.pickedIndex,
            );
            running = nextMistakes;
            if (firebaseUser && firebaseUser.emailVerified) {
              void upsertMistakeToCloud(firebaseUser.uid, touched);
            }
          }
          return running.slice(0, 150);
        });
      }

      const bonusXp = 20 + Math.round(result.scorePercent / 5);
      setProgress((prev) => recordActivityProgress(prev, bonusXp, 1));
      showToast(
        `Hoàn thành ${result.trackTitleVi}: ${result.scorePercent}% (${result.estimatedBandOrLevel}) · +${bonusXp} XP`,
        'success',
        3200,
      );
    },
    [firebaseUser, showToast],
  );

  const handleResolveMistake = useCallback(
    (mistakeId: string) => {
      setMistakes((prev) => {
        const { nextMistakes, touched } = resolveMistakeInNotebook(prev, mistakeId);
        if (touched && firebaseUser && firebaseUser.emailVerified) {
          void upsertMistakeToCloud(firebaseUser.uid, touched);
        }
        return nextMistakes;
      });
      setProgress((prev) => recordActivityProgress(prev, 5, 1));
      showToast('Đã đánh dấu đã hiểu lỗi sai (+5 XP)!', 'success', 2000);
    },
    [firebaseUser, showToast],
  );

  const handleRecordMistakeMiss = useCallback(
    (question: MockExamQuestion, pickedIndex: number) => {
      setMistakes((prev) => {
        const { nextMistakes, touched } = mergeMistakeIntoNotebook(prev, question, pickedIndex);
        if (firebaseUser && firebaseUser.emailVerified) {
          void upsertMistakeToCloud(firebaseUser.uid, touched);
        }
        return nextMistakes.slice(0, 150);
      });
    },
    [firebaseUser],
  );

  const handleDeleteMistake = useCallback(
    (mistakeId: string) => {
      setMistakes((prev) => prev.filter((m) => m.id !== mistakeId));
      if (firebaseUser && firebaseUser.emailVerified) {
        void deleteMistakeFromCloud(firebaseUser.uid, mistakeId);
      }
      showToast('Đã xóa câu khỏi sổ lỗi sai', 'info', 2000);
    },
    [firebaseUser, showToast],
  );

  const handleRecordSkillPractice = useCallback(
    (skill: 'dictation' | 'reading' | 'speaking') => {
      setProgress((prev) => {
        const next = recordActivityProgress(prev, 10, 1);
        return {
          ...next,
          dictationCompletedCount:
            prev.dictationCompletedCount + (skill === 'dictation' ? 1 : 0),
          readingCompletedCount: prev.readingCompletedCount + (skill === 'reading' ? 1 : 0),
          speakingCompletedCount:
            prev.speakingCompletedCount + (skill === 'speaking' ? 1 : 0),
        };
      });
    },
    [],
  );

  const handleNoVoice = useCallback(() => {
    showToast('Máy này chưa có giọng đọc tiếng Anh.', 'error', 4000);
  }, [showToast]);

  const handleClearAllData = useCallback(() => {
    clearAllUserData();
    setCards([]);
    setWordbooks(buildDefaultWordbooks());
    setCustomVideos([]);
    setExamResults([]);
    setMistakes([]);
    setSettings(DEFAULT_SETTINGS);
    setProgress(DEFAULT_PROGRESS);
    setReviewStats({
      date: getTodayDateStr(),
      newCardsReviewedToday: 0,
      reviewedTodayCount: 0,
    });
    setFocusedSavedCardId(null);
    setSelectedDeckCardId(null);
    showToast('Đã xóa toàn bộ dữ liệu', 'info', 2000);
  }, [showToast]);

  const isIdentifiedSaved = identifiedCard
    ? isCardInDeck(cards, identifiedCard.word, identifiedCard.lang)
    : false;

  const todayCount = useMemo(() => getTodayActivityCount(progress), [progress]);
  const dueSummary = useMemo(
    () =>
      getTodayReviewQueue(
        cards,
        settings.newCardsPerDay,
        reviewStats.newCardsReviewedToday,
      ),
    [cards, reviewStats.newCardsReviewedToday, settings.newCardsPerDay],
  );
  const recentCameraCards = useMemo(
    () => cards.filter((c) => !c.sourceType || c.sourceType === 'camera'),
    [cards],
  );

  return (
    <div className="min-h-dvh w-full bg-optical-shell text-[#0F172A] dark:text-[#F1F5F9] flex flex-col">
      <BottomTabBar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onOpenSavedWords={() => {
          setFocusedSavedCardId(null);
          setSavedWordsOpen(true);
        }}
        onOpenPitchSlide={() => setPitchSlideOpen(true)}
        authUser={authUserSummary}
        authBusy={authBusy}
        onSignInGoogle={() => void handleSignInGoogle()}
        onSignOutGoogle={() => void handleSignOutGoogle()}
        deckCount={cards.length}
        dueCount={dueSummary.queue.length}
        todayCount={todayCount}
        dailyGoal={settings.dailyGoal}
        themeMode={settings.themeMode}
        onToggleTheme={() =>
          setSettings((prev) => ({
            ...prev,
            themeMode: prev.themeMode === 'dark' ? 'light' : 'dark',
          }))
        }
        onNotifyInfo={(msg) => showToast(msg, 'info', 2500)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <OfflineIndicator />
        <main className="flex-1 min-w-0 pb-24 md:pb-12 max-w-[1360px] mx-auto w-full">
          {activeTab === 'capture' && (
            <CaptureTab
              phase={capturePhase}
              setPhase={setCapturePhase}
              capturedImageUrl={capturedImageUrl}
              setCapturedImageUrl={setCapturedImageUrl}
              identifiedCard={identifiedCard}
              setIdentifiedCard={setIdentifiedCard}
              errorMessage={captureError}
              setErrorMessage={setCaptureError}
              cards={cards}
              isCardSaved={isIdentifiedSaved}
              wordbooks={wordbooks}
              recentCameraCards={recentCameraCards}
              defaultSpeechSpeed={settings.speechSpeed}
              huntTarget={huntTarget}
              onClearHuntTarget={() => setHuntTarget(null)}
              onCompleteHuntTarget={handleCompleteHuntTarget}
              onSaveCard={handleSaveCard}
              onSaveBatchCards={handleBatchSaveCards}
              onRecordSpeakingPractice={() => handleRecordSkillPractice('speaking')}
              onOpenRecentCard={(cardId) => {
                setSelectedDeckCardId(cardId);
                setDeckSubView('dex');
                setActiveTab('deck');
              }}
              onUsageUpdate={(used, limit) => {
                setUsageToday(used);
                setDailyLimit(limit);
              }}
              onNoVoice={handleNoVoice}
              onNotifyInfo={(msg) => showToast(msg, 'info', 2000)}
            />
          )}

          {activeTab === 'video' && (
            <VideoTab
              cards={cards}
              wordbooks={wordbooks}
              customVideos={customVideos}
              completedVideoIds={progress.completedVideoIds}
              currentStreak={progress.currentStreak}
              todayCount={todayCount}
              dailyGoal={settings.dailyGoal}
              dueCount={dueSummary.queue.length}
              defaultSpeechSpeed={settings.speechSpeed}
              initialVideoId={requestedVideoId}
              onClearInitialVideo={() => setRequestedVideoId(null)}
              initialSearchQuery={requestedVideoSearch}
              onClearInitialSearchQuery={() => setRequestedVideoSearch(null)}
              initialYoutubeUrl={requestedYoutubeUrl}
              onClearInitialYoutubeUrl={() => setRequestedYoutubeUrl(null)}
              initialReadUrl={null}
              onClearInitialReadUrl={() => undefined}
              onAddCustomVideo={handleAddCustomVideo}
              onRemoveCustomVideo={handleRemoveCustomVideo}
              onSaveVocabToDeck={handleSaveLessonVocab}
              onSaveBatchCards={handleBatchSaveCards}
              onCompleteVideo={handleCompleteVideo}
              onRecordSkillPractice={handleRecordSkillPractice}
              onGoToCapture={() => setActiveTab('capture')}
              onGoToReview={() => {
                setSelectedReviewWordbookId('all');
                setReviewInitialMode('fsrs');
                setDeckSubView('review');
                setActiveTab('deck');
              }}
              onNoVoice={handleNoVoice}
              onNotifyInfo={(msg) => showToast(msg, 'info', 2500)}
            />
          )}

          {activeTab === 'learn' && (
            <LearningPathTab
              cards={cards}
              progress={progress}
              todayCount={todayCount}
              dailyGoal={settings.dailyGoal}
              dueCount={dueSummary.queue.length}
              defaultSpeechSpeed={settings.speechSpeed}
              activeDates={Object.keys(progress.activityByDate)}
              onLoseHeart={handleLoseHeart}
              onRestoreHeartWithReview={() => {
                setSelectedReviewWordbookId('all');
                setReviewInitialMode('fsrs');
                setDeckSubView('review');
                setActiveTab('deck');
              }}
              onBuyHeartWithGems={handleBuyHeartWithGems}
              onBuyStreakFreezeWithGems={handleBuyStreakFreezeWithGems}
              onCompletePathLesson={handleCompletePathLesson}
              onSaveVocabToDeck={handleSaveLessonVocab}
              onOpenVideoLesson={(videoId) => {
                setRequestedVideoId(videoId);
                setActiveTab('video');
              }}
              onGoToCapture={() => setActiveTab('capture')}
              onGoToRoleplay={() => {
                setReviewInitialMode('roleplay');
                setDeckSubView('review');
                setActiveTab('deck');
              }}
              onGoToPlacement={() => {
                setKnowledgeInitialMode('lessons');
                setKnowledgeLessonTool('placement');
                setKnowledgeOpen(true);
              }}
              onOpenKnowledge={(mode) => {
                setKnowledgeInitialMode(mode ?? 'grammar');
                setKnowledgeLessonTool(null);
                setKnowledgeOpen(true);
              }}
              onNoVoice={handleNoVoice}
            />
          )}

          {activeTab === 'deck' && (
            <div className="space-y-3 md:space-y-4">
              <div className="px-3 pt-2.5 md:px-8 md:pt-4 flex flex-wrap items-center justify-between gap-3">
                <div
                  role="tablist"
                  aria-label="Phân mục Sổ từ và Ôn tập"
                  className="inline-flex p-1 rounded-xl bg-[#F1F5F9] dark:bg-[#111827] border border-[var(--border-hairline)]"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={deckSubView === 'dex'}
                    onClick={() => setDeckSubView('dex')}
                    className={`min-h-[40px] px-4 py-1.5 rounded-lg text-[14px] font-semibold cursor-pointer transition-colors ${
                      deckSubView === 'dex'
                        ? 'bg-white dark:bg-[#1E293B] text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
                        : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                    }`}
                  >
                    LinguaDex &amp; Sổ từ ({cards.length})
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={deckSubView === 'review'}
                    onClick={() => setDeckSubView('review')}
                    className={`min-h-[40px] px-4 py-1.5 rounded-lg text-[14px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      deckSubView === 'review'
                        ? 'bg-white dark:bg-[#1E293B] text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
                        : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                    }`}
                  >
                    <span>Ôn tập FSRS &amp; Mini-game</span>
                    {dueSummary.queue.length > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-[#E11D48] text-white text-[11px] font-bold leading-none tabular-nums">
                        {dueSummary.queue.length}
                      </span>
                    )}
                  </button>
                </div>
              </div>

              {deckSubView === 'dex' ? (
                <DeckTab
                  cards={cards}
                  wordbooks={wordbooks}
                  isLoading={false}
                  loadError={null}
                  defaultSpeechSpeed={settings.speechSpeed}
                  onRetryLoad={() => undefined}
                  onAddManualCard={handleSaveLessonVocab}
                  onUpdateCard={handleUpdateCard}
                  onDeleteCard={handleDeleteCard}
                  onCreateWordbook={handleCreateWordbook}
                  onImportCards={handleImportCards}
                  onRestoreBackup={handleRestoreBackup}
                  onInstallWordStorePack={handleInstallWordStorePack}
                  onReviewWordbook={(wordbookId) => {
                    setSelectedReviewWordbookId(wordbookId);
                    setReviewInitialMode('fsrs');
                    setDeckSubView('review');
                  }}
                  onPlayWordbookGames={(wordbookId) => {
                    setSelectedReviewWordbookId(wordbookId);
                    setReviewInitialMode('games');
                    setDeckSubView('review');
                  }}
                  onExploreVideoForWord={(word) => {
                    setRequestedVideoSearch(word);
                    setActiveTab('video');
                  }}
                  onHuntWithCamera={(target) => {
                    setHuntTarget(target);
                    setActiveTab('capture');
                  }}
                  onRecordSpeakingPractice={() => handleRecordSkillPractice('speaking')}
                  onGoToCapture={() => setActiveTab('capture')}
                  onOpenPitchSlide={() => setPitchSlideOpen(true)}
                  onNoVoice={handleNoVoice}
                  onNotifyInfo={(msg) => showToast(msg, 'info', 2500)}
                  selectedCardId={selectedDeckCardId}
                  onSelectCardId={setSelectedDeckCardId}
                />
              ) : (
                <ReviewTab
                  cards={cards}
                  wordbooks={wordbooks}
                  selectedReviewWordbookId={selectedReviewWordbookId}
                  onChangeReviewWordbookId={setSelectedReviewWordbookId}
                  initialMode={reviewInitialMode}
                  onClearInitialMode={() => setReviewInitialMode(null)}
                  newCardsPerDay={settings.newCardsPerDay}
                  newCardsReviewedToday={reviewStats.newCardsReviewedToday}
                  dailyGoal={settings.dailyGoal}
                  progress={progress}
                  reviewStats={reviewStats}
                  defaultSpeechSpeed={settings.speechSpeed}
                  examResults={examResults}
                  mistakes={mistakes}
                  onCompleteExam={handleCompleteExam}
                  onResolveMistake={handleResolveMistake}
                  onRecordMistakeMiss={handleRecordMistakeMiss}
                  onDeleteMistake={handleDeleteMistake}
                  onRateCard={handleRateCard}
                  onCompleteGame={handleCompleteGame}
                  onSaveVocabToDeck={handleSaveLessonVocab}
                  onRecordSkillPractice={handleRecordSkillPractice}
                  onRestoreHeart={handleRestoreHeart}
                  onGoToCapture={() => setActiveTab('capture')}
                  onGoToKnowledge={(mode) => {
                    setKnowledgeInitialMode(mode ?? 'grammar');
                    setKnowledgeLessonTool(null);
                    setKnowledgeOpen(true);
                  }}
                  onNoVoice={handleNoVoice}
                  onNotifyInfo={(msg) => showToast(msg, 'info', 2500)}
                />
              )}
            </div>
          )}

          {activeTab === 'settings' && (
            <SettingsTab
              settings={settings}
              usageToday={usageToday}
              dailyLimit={dailyLimit}
              authUser={authUserSummary}
              authBusy={authBusy}
              onSignInGoogle={() => void handleSignInGoogle()}
              onSignOutGoogle={() => void handleSignOutGoogle()}
              onOpenPitchSlide={() => setPitchSlideOpen(true)}
              onPreviewSplash={() => setSplashOpen(true)}
              onUpdateSettings={setSettings}
              onClearAllData={handleClearAllData}
              onNotifyInfo={(msg) => showToast(msg, 'info', 2500)}
            />
          )}
        </main>
      </div>

      {knowledgeOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Kho kiến thức và kiểm tra trình độ"
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs overflow-y-auto"
        >
          <div className="min-h-dvh bg-optical-shell text-[#0F172A] dark:text-[#F1F5F9] max-w-[1280px] mx-auto shadow-2xl">
            <div className="sticky top-0 z-20 px-4 py-3 md:px-8 bg-white/95 dark:bg-[#090D16]/95 backdrop-blur-md border-b border-[var(--border-hairline)] flex items-center justify-between gap-3">
              <span className="text-[14px] font-bold text-[#2563EB] dark:text-[#60A5FA]">
                Kho Kiến thức · Ngữ pháp · IPA · Xếp lớp CEFR
              </span>
              <button
                type="button"
                onClick={() => setKnowledgeOpen(false)}
                aria-label="Đóng kho kiến thức"
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-white dark:bg-[#111827] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
                <span>Đóng</span>
              </button>
            </div>
            <KnowledgeTab
              cards={cards}
              wordbooks={wordbooks}
              placementLevel={progress.placementLevel}
              completedLessonIds={progress.completedLessonIds}
              defaultSpeechSpeed={settings.speechSpeed}
              initialMode={knowledgeInitialMode}
              onClearInitialMode={() => setKnowledgeInitialMode(null)}
              initialLessonTool={knowledgeLessonTool}
              onClearInitialLessonTool={() => setKnowledgeLessonTool(null)}
              onSaveVocabToDeck={handleSaveLessonVocab}
              onCompletePlacement={handleCompletePlacement}
              onCompleteTopicLesson={handleCompleteTopicLesson}
              onRecordSkillPractice={handleRecordSkillPractice}
              onNoVoice={handleNoVoice}
              onNotifyInfo={(msg) => showToast(msg, 'info', 2500)}
            />
          </div>
        </div>
      )}

      <SavedWordsModal
        open={savedWordsOpen}
        cards={cards}
        focusedCardId={focusedSavedCardId}
        defaultSpeechSpeed={settings.speechSpeed}
        onClose={() => setSavedWordsOpen(false)}
        onDeleteCard={handleDeleteCard}
        onNoVoice={handleNoVoice}
      />

      <PitchSlideModal
        open={pitchSlideOpen}
        onClose={() => setPitchSlideOpen(false)}
        onNotifyInfo={(msg) => showToast(msg, 'info', 3000)}
      />

      <ToastBanner toast={toast} onDismiss={dismissToast} />
      <AppSplashScreen open={splashOpen} onFinish={() => setSplashOpen(false)} />
    </div>
  );
}
