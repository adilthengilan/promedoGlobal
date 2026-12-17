import React, { useEffect, useState, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { db } from '../lib/firebase';
import { updateProfile } from 'firebase/auth';
import { collection, query, where, getDocs, doc, getDoc, setDoc, onSnapshot } from 'firebase/firestore';
import { getUserStats, getUserAttempts, INITIAL_USER_STATS, UserStats, MockAttemptRecord } from '../lib/stats';
import { 
  BookOpen, 
  Award, 
  PlayCircle, 
  LogOut, 
  Search, 
  Sparkles, 
  GraduationCap, 
  CheckCircle2, 
  Clock, 
  Star, 
  Video, 
  ArrowRight, 
  ShieldCheck, 
  HelpCircle,
  FileText,
  Lock,
  BarChart3,
  BrainCircuit,
  ChevronRight,
  Calendar,
  Check,
  Plus,
  User,
  Compass,
  Phone,
  Mail,
  Camera,
  Upload,
  AlertTriangle,
  MapPin,
  Edit2,
  X,
  Image as ImageIcon,
  Home as HomeIcon,
  Bell,
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen,
  Megaphone,
  ClipboardList,
  Menu
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate, Link } from 'react-router-dom';
import CourseProgressBar from '../components/CourseProgressBar';
import QuestionBankSection from '../components/QuestionBankSection';
import ImageBankSection from '../components/ImageBankSection';
import { usePortalSections } from '../lib/portalSections';
import { EditProfileModal } from '../components/EditProfileModal';
import { UserProfileData, isProfileIncomplete, calculateProfileCompletion } from '../lib/userProfileService';
import { PremiumUpgradeScreen } from '../components/PremiumUpgradeScreen';
import { ShimmerCardGrid } from '../components/ShimmerLoader';

const STUDY_MATERIALS: any[] = [];

const INITIAL_ANNOUNCEMENTS = [
  {
    id: 'ann-1',
    title: 'Updated 2026 GCC Prometric Exam Blueprints',
    description: 'DHA, HAAD/DOH, and SMLE high-yield clinical recall banks and pharmacology guidelines have been synced.',
    date: 'Updated this week',
    category: 'Curriculum',
    linkTab: 'qbank' as const
  },
  {
    id: 'ann-2',
    title: 'Custom Practice Module Builder Available',
    description: 'Configure your own timed or untimed drills by selecting specific medical subjects and question counts.',
    date: 'Active Feature',
    category: 'Question Bank',
    linkTab: 'qbank' as const
  },
  {
    id: 'ann-3',
    title: 'Full-Length Timed CBT Simulators',
    description: 'Practice under authentic Prometric exam conditions with 150-question timed blocks and score analytics.',
    date: 'Exam Readiness',
    category: 'Simulators',
    linkTab: 'mocktests' as const
  },
  {
    id: 'ann-4',
    title: 'Dataflow & Primary Source Verification Advisory',
    description: 'Need help with exam eligibility or licensing application steps? Connect with our academic team.',
    date: 'Candidate Support',
    category: 'Advisory',
    route: '/updates'
  }
];

const Dashboard = () => {
  const { user, userName, userPhone, isAdmin, isStudent, isPaid, role, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();
  
  const [candidateName, setCandidateName] = useState<string>('');
  const [userStats, setUserStats] = useState<UserStats>(INITIAL_USER_STATS);
  const [userAttempts, setUserAttempts] = useState<MockAttemptRecord[]>([]);
  const [activeTab, setActiveTab] = useState<'profile' | 'overview' | 'qbank' | 'imagebank' | 'learning' | 'catalog' | 'mocktests' | 'analytics' | 'materials'>('overview');
  const [availableMocktests, setAvailableMocktests] = useState<any[]>([]);
  const { activeSections: activeSimulatorSections } = usePortalSections('mocktests');
  const { activeSections: activeHomeSections } = usePortalSections('home');

  const [selectedPaidTestForUpgrade, setSelectedPaidTestForUpgrade] = useState<any | null>(null);

  // New UI Redesign Layout States (Sidebar collapse, search, notifications, profile dropdown)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [dashboardSearch, setDashboardSearch] = useState('');
  const [showNotifPopover, setShowNotifPopover] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [announcements, setAnnouncements] = useState<any[]>(INITIAL_ANNOUNCEMENTS);

  const profileMenuRef = useRef<HTMLDivElement>(null);
  const notifMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setShowProfileMenu(false);
      }
      if (notifMenuRef.current && !notifMenuRef.current.contains(e.target as Node)) {
        setShowNotifPopover(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const rawMocktests = availableMocktests.length > 0
    ? availableMocktests
    : activeSimulatorSections.map(sec => ({
        id: sec.metadata?.examSlug || sec.id,
        title: sec.name,
        exam: sec.metadata?.authority || sec.name,
        questions: sec.itemCount || 150,
        timeLimit: sec.metadata?.timeLimit || 180,
        passingScore: sec.metadata?.passingScore || 60,
        passScore: sec.metadata?.passingScore || 60,
        category: sec.badgeText || (sec.metadata?.authority?.split(' ')[0] || 'Prometric'),
        difficulty: sec.metadata?.difficulty || 'Exam Grade',
        isPaid: sec.metadata?.isPaid || false,
        isListed: sec.metadata?.isListed !== false
      }));

  const displayedMocktests = rawMocktests.filter(test => {
    if (!isAdmin && test.isListed === false) return false;
    if (!dashboardSearch.trim()) return true;
    const q = dashboardSearch.toLowerCase();
    return (
      (test.title || '').toLowerCase().includes(q) ||
      (test.category || '').toLowerCase().includes(q) ||
      (test.exam || '').toLowerCase().includes(q)
    );
  });

  const [enrolledCourses, setEnrolledCourses] = useState<any[]>([]);
  const [availableCourses, setAvailableCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Profile management states
  const [profilePhoto, setProfilePhoto] = useState<string>('');
  const [profileName, setProfileName] = useState<string>('');
  const [profileEmail, setProfileEmail] = useState<string>('');
  const [profilePhone, setProfilePhone] = useState<string>(userPhone || '');
  const [isEditingPhone, setIsEditingPhone] = useState(false);
  const [phoneInput, setPhoneInput] = useState('');
  const [savingPhone, setSavingPhone] = useState(false);
  const [phoneSavedToast, setPhoneSavedToast] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSavedSuccess, setProfileSavedSuccess] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [fullProfile, setFullProfile] = useState<Partial<UserProfileData>>({});
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  useEffect(() => {
    if (userPhone && !profilePhone) {
      setProfilePhone(userPhone);
    }
  }, [userPhone, profilePhone]);

  const handleSavePhone = async (phoneToSave: string) => {
    if (!user) return;
    const cleanPhone = phoneToSave.trim();
    if (!cleanPhone) {
      setProfileError('Please enter a valid mobile number.');
      return;
    }
    setSavingPhone(true);
    setProfileError('');
    try {
      await setDoc(doc(db, 'users', user.uid), {
        phone: cleanPhone,
        updatedAt: new Date().toISOString()
      }, { merge: true });

      const safeKey = (user.email || user.uid).toLowerCase().replace(/[^a-z0-9]/g, '_');
      try {
        await setDoc(doc(db, 'userLogins', safeKey), {
          phone: cleanPhone,
          email: user.email || '',
          name: profileName || candidateName || 'Doctor',
          lastLoginAt: new Date().toISOString()
        }, { merge: true });
      } catch (logErr) {
        console.warn("Could not sync phone to userLogins:", logErr);
      }

      try {
        localStorage.setItem('promedo_user_phone', cleanPhone);
        const rawLocal = localStorage.getItem('promedo_user_logins');
        if (rawLocal && user.email) {
          const list: any[] = JSON.parse(rawLocal);
          const idx = list.findIndex(i => i.email && i.email.toLowerCase() === user.email?.toLowerCase());
          if (idx >= 0) {
            list[idx].phone = cleanPhone;
            localStorage.setItem('promedo_user_logins', JSON.stringify(list));
          }
        }
      } catch (_) {}

      setProfilePhone(cleanPhone);
      setIsEditingPhone(false);
      setPhoneSavedToast(true);
      setTimeout(() => setPhoneSavedToast(false), 4000);
    } catch (err: any) {
      console.error("Error saving phone number:", err);
      setProfileError(err?.message || "Failed to save phone number.");
    } finally {
      setSavingPhone(false);
    }
  };

  const handlePhotoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setProfileError("Photo size must be under 2MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = async (event) => {
      if (typeof event.target?.result === 'string') {
        const photoDataUrl = event.target.result;
        setProfilePhoto(photoDataUrl);
        setProfileSavedSuccess(false);
        setProfileError('');
        await handleSaveProfilePhoto(photoDataUrl);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfilePhoto = async (photoOverride?: string) => {
    if (!user) return;
    const targetPhoto = photoOverride !== undefined ? photoOverride : profilePhoto;
    setSavingProfile(true);
    setProfileError('');
    setProfileSavedSuccess(false);
    try {
      try {
        await updateProfile(user, {
          photoURL: targetPhoto || ''
        });
      } catch (authErr) {
        console.warn("Could not update auth profile photo:", authErr);
      }

      await setDoc(doc(db, 'users', user.uid), {
        photoURL: targetPhoto,
        updatedAt: new Date().toISOString()
      }, { merge: true });

      setProfilePhoto(targetPhoto);
      setProfileSavedSuccess(true);
      setTimeout(() => setProfileSavedSuccess(false), 4000);
    } catch (err: any) {
      console.error("Error saving profile photo:", err);
      setProfileError(err?.message || "Failed to update profile photo.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/');
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/login', {
        replace: true,
        state: {
          from: '/dashboard',
          message: 'Please sign in to access your Candidate Portal.'
        }
      });
      return;
    }

    if (user) {
      getUserStats(user.uid).then(stats => {
        setUserStats(stats);
      });

      getUserAttempts(user.uid).then(attempts => {
        setUserAttempts(attempts);
      });

      const handleStatsUpdated = (event: any) => {
        if (event.detail) {
          setUserStats(event.detail);
        }
      };

      const handleAttemptAdded = (event: any) => {
        if (event.detail) {
          setUserAttempts(prev => [event.detail, ...prev]);
        }
      };

      window.addEventListener('promedo:stats_updated', handleStatsUpdated);
      window.addEventListener('promedo:attempt_added', handleAttemptAdded);

      // Fetch active announcements / ads from Firestore if available
      getDocs(collection(db, 'ads'))
        .then(adsSnap => {
          if (!adsSnap.empty) {
            const dbAnnouncements = adsSnap.docs.map(d => {
              const data = d.data();
              return {
                id: d.id,
                title: data.title || 'Promedo Global Announcement',
                description: data.subtitle || data.description || 'Check out the latest exam preparation updates.',
                date: data.badge || 'Official Notice',
                category: 'Announcement',
                route: data.link || '/courses'
              };
            });
            setAnnouncements([...dbAnnouncements, ...INITIAL_ANNOUNCEMENTS].slice(0, 4));
          }
        })
        .catch(() => {});

      const fetchDashboardData = async () => {
        setLoading(true);
        try {
          const userDocSnap = await getDoc(doc(db, 'users', user.uid));
          let resolvedName = user.displayName || '';
          let resolvedPhone = userPhone || user.phoneNumber || '';
          let resolvedPhoto = user.photoURL || '';

          if (userDocSnap.exists()) {
            const uData = userDocSnap.data();
            if (uData?.name && uData.name !== 'Doctor') {
              resolvedName = uData.name;
            }
            const firestorePhone = uData?.phone || uData?.phoneNumber || uData?.mobile || uData?.whatsapp || uData?.contactNumber;
            if (firestorePhone) {
              resolvedPhone = firestorePhone;
            }
            if (uData?.photoURL) {
              resolvedPhoto = uData.photoURL;
            }
          }

          if (!resolvedPhone && user.email) {
            try {
              if (typeof window !== 'undefined') {
                const storedPhone = localStorage.getItem('promedo_user_phone') || localStorage.getItem('user_phone') || localStorage.getItem('candidate_phone');
                if (storedPhone) resolvedPhone = storedPhone;
              }
              const rawLocal = localStorage.getItem('promedo_user_logins');
              if (rawLocal && !resolvedPhone) {
                const list: any[] = JSON.parse(rawLocal);
                const match = list.find(item => item.email && item.email.toLowerCase() === user.email?.toLowerCase());
                if (match?.phone) {
                  resolvedPhone = match.phone;
                }
                if (match?.name && (!resolvedName || resolvedName === 'Doctor')) {
                  resolvedName = match.name;
                }
              }
              const safeKey = user.email.toLowerCase().replace(/[^a-z0-9]/g, '_');
              const loginDoc = await getDoc(doc(db, 'userLogins', safeKey));
              if (loginDoc.exists()) {
                const lData = loginDoc.data();
                if (lData?.phone && !resolvedPhone) resolvedPhone = lData.phone;
                if (lData?.name && (!resolvedName || resolvedName === 'Doctor')) resolvedName = lData.name;
              } else {
                const legacyDoc = await getDoc(doc(db, 'candidate_logins', safeKey));
                if (legacyDoc.exists()) {
                  const lData = legacyDoc.data();
                  if (lData?.phone && !resolvedPhone) resolvedPhone = lData.phone;
                  if (lData?.name && (!resolvedName || resolvedName === 'Doctor')) resolvedName = lData.name;
                }
              }

              if (!resolvedPhone) {
                try {
                  const apptSnap = await getDocs(query(collection(db, 'appointments'), where('email', '==', user.email.toLowerCase())));
                  if (!apptSnap.empty) {
                    const firstAppt = apptSnap.docs[0].data();
                    if (firstAppt?.whatsapp || firstAppt?.phone) {
                      resolvedPhone = firstAppt.whatsapp || firstAppt.phone;
                    }
                  }
                } catch (_) {}
              }
            } catch (lookupErr) {
              console.warn("Could not load candidate login record:", lookupErr);
            }
          }

          if (resolvedPhone) {
            try {
              await setDoc(doc(db, 'users', user.uid), { phone: resolvedPhone }, { merge: true });
              if (typeof window !== 'undefined') {
                localStorage.setItem('promedo_user_phone', resolvedPhone);
              }
            } catch (_) {}
          }

          const finalName = resolvedName || (user.email ? user.email.split('@')[0] : 'Candidate Doctor');
          setCandidateName(finalName);
          setProfileName(finalName);
          setProfilePhone(resolvedPhone);
          setProfilePhoto(resolvedPhoto);
          setProfileEmail(user.email || '');

          import('../lib/lmsService').then(({ subscribeToMockTests, subscribeToCourses, subscribeToUserEnrollments }) => {
            subscribeToMockTests((fetchedTests) => {
              setAvailableMocktests(fetchedTests);
            });

            let latestCourses: any[] = [];
            let latestEnrolls: any[] = [];

            const syncEnrolled = () => {
              if (latestEnrolls.length > 0) {
                const mapped = latestEnrolls.map((enr: any) => {
                  const matched = latestCourses.find((c: any) => c.id === enr.courseId) || { id: enr.courseId, title: enr.courseTitle || "Enrolled Track" };
                  return {
                    ...matched,
                    enrollmentId: enr.id,
                    progress: enr.progress || 35,
                    completedLessons: enr.completedLessons || 12,
                    enrolledAt: enr.enrolledAt
                  };
                });
                setEnrolledCourses(mapped);
              } else {
                setEnrolledCourses([]);
              }
            };

            subscribeToCourses((fetchedCourses) => {
              latestCourses = fetchedCourses || [];
              setAvailableCourses(latestCourses as any);
              syncEnrolled();
            });

            subscribeToUserEnrollments(user.uid, (userEnrolls) => {
              latestEnrolls = userEnrolls;
              syncEnrolled();
            });
          });
        } catch (err) {
          console.error("Error fetching dashboard data:", err);
          setAvailableMocktests([]);
          setEnrolledCourses([]);
        } finally {
          setLoading(false);
        }
      };

      fetchDashboardData();

      const unsubscribeUserDoc = onSnapshot(doc(db, 'users', user.uid), (docSnap) => {
        if (docSnap.exists()) {
          const u = docSnap.data();
          setFullProfile({ uid: user.uid, ...u });
          const p = u.phone || u.phoneNumber || u.mobile || u.whatsapp || u.contactNumber;
          if (p) {
            setProfilePhone(p);
          }
          if (u.name && u.name !== 'Doctor') {
            setProfileName(u.name);
            setCandidateName(u.name);
          }
          if (u.photoURL) {
            setProfilePhoto(u.photoURL);
          }
        }
      }, (err) => {
        console.warn("User doc real-time listener error:", err);
      });

      return () => {
        unsubscribeUserDoc();
        window.removeEventListener('promedo:stats_updated', handleStatsUpdated);
        window.removeEventListener('promedo:attempt_added', handleAttemptAdded);
      };
    }
  }, [authLoading, user, userPhone, navigate]);

  const displayFirstName = (profileName || candidateName || userName || 'Doctor').split(' ')[0];
  const displayFullName = profileName || candidateName || userName || 'Candidate Doctor';
  const candidateIdBadge = fullProfile.studentId || (user?.uid ? `PMD/${user.uid.substring(0, 6).toUpperCase()}` : 'PMD/2026/GCC');
  const todayFormatted = new Date().toLocaleDateString('en-GB', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });

  const openPortalHomeTarget = (item: any) => {
    const targetType = item.metadata?.targetType || 'qbank';
    const targetId = item.metadata?.targetId;

    if (targetType === 'mocktest') {
      const matched = rawMocktests.find((m) => m.id === targetId);
      if (matched?.isPaid && !isAdmin && !isPaid) {
        setSelectedPaidTestForUpgrade(matched);
      } else if (targetId) {
        navigate(`/mock-test/${targetId}`);
      } else {
        setActiveTab('mocktests');
      }
      return;
    }

    if (targetType === 'subject' && targetId) {
      navigate(`/student/subject/${targetId}`);
      return;
    }

    if (targetType === 'course') {
      if (targetId) navigate(`/course/${targetId}`);
      else setActiveTab('catalog');
      return;
    }

    if (targetType === 'imagebank') {
      setActiveTab('imagebank');
      return;
    }

    setActiveTab('qbank');
  };

  // Top Learning Overview cards: Enrolled courses + Admin-curated Portal Home Featured Cards only
  const overviewCards = (() => {
    const queryText = dashboardSearch.trim().toLowerCase();
    const matchFilter = (item: any) => {
      if (!queryText) return true;
      return (
        (item.title || item.name || '').toLowerCase().includes(queryText) ||
        (item.category || '').toLowerCase().includes(queryText) ||
        (item.authority || item.metadata?.authority || '').toLowerCase().includes(queryText)
      );
    };

    const enrolledItems = enrolledCourses.filter(matchFilter).map((c, idx) => ({
      id: c.id || `enr-${idx}`,
      title: c.title || 'Prometric Medical Track',
      code: `${c.authority || c.category || 'GCC'} / Enrolled • ${c.progress || 35}%`,
      image: c.image || 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&q=80&w=600',
      progress: c.progress || 35,
      status: 'In Progress',
      onClick: () => navigate(`/player/${c.id}`)
    }));

    const cardVisuals = [
      'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&q=80&w=600',
      'https://images.unsplash.com/photo-1579684385127-1ef15d508118?auto=format&fit=crop&q=80&w=600',
      'https://images.unsplash.com/photo-1584515979956-d9f6e5d09982?auto=format&fit=crop&q=80&w=600',
      'https://images.unsplash.com/photo-1532938911079-1b06ac7ceec7?auto=format&fit=crop&q=80&w=600'
    ];

    const adminHomeCardItems = activeHomeSections
      .filter((sec) => sec.metadata?.placement !== 'question_list')
      .filter(matchFilter)
      .map((sec, idx) => ({
        id: sec.id,
        title: sec.name,
        code: sec.code || `${sec.metadata?.authority || 'Prometric'} · ${sec.itemCount || 0} Questions`,
        image: sec.metadata?.imageUrl || cardVisuals[idx % cardVisuals.length],
        progress: undefined,
        status: sec.badgeText || 'Featured',
        onClick: () => openPortalHomeTarget(sec)
      }));

    return [...adminHomeCardItems, ...enrolledItems].slice(0, 4);
  })();

  // Schedule rows derived from real learning modules & mock tests
  const scheduleRows = [
    {
      id: 'sched-1',
      title: enrolledCourses[0]?.title || 'Clinical Recall Question Bank Drill',
      meta: '08:00–09:40 · Tutor Mode · High-Yield MCQs',
      slotIndex: 0,
      state: userStats.questionsAttempted > 0 || enrolledCourses.length > 0 ? 'completed' : 'active',
      onAction: () => setActiveTab('qbank')
    },
    {
      id: 'sched-2',
      title: displayedMocktests[0]?.title || 'DHA / GCC Prometric CBT Simulator',
      meta: `10:00–13:00 · Online CBT · ${displayedMocktests[0]?.timeLimit || 180}m Timed`,
      slotIndex: 2,
      state: 'join',
      actionLabel: 'Start Session',
      onAction: () => {
        const firstTest = displayedMocktests[0];
        if (firstTest?.isPaid && !isAdmin && !isPaid) {
          setSelectedPaidTestForUpgrade(firstTest);
        } else {
          navigate(firstTest?.id ? `/mock-test/${firstTest.id}` : '/mock-test-intro');
        }
      }
    },
    {
      id: 'sched-3',
      title: availableCourses[0]?.title || 'Custom Practice & Image Spotters Review',
      meta: '14:00–15:40 · Self-Paced · Clinical Spotters',
      slotIndex: 4,
      state: 'upcoming',
      onAction: () => setActiveTab('imagebank')
    }
  ];

  // Featured Question Sets & Activities: Admin-curated Portal Home items + user's completed attempts only
  const assignmentItems = [
    ...activeHomeSections
      .filter((sec) => sec.metadata?.placement !== 'featured_cards')
      .map((sec) => ({
        id: `home-q-${sec.id}`,
        courseCode: sec.code || `${(sec.metadata?.authority || 'PROMETRIC').toUpperCase()} · ${sec.itemCount || 0} QUESTIONS`,
        title: sec.name,
        statusText: sec.description || `${sec.badgeText || 'Featured'} · ${sec.itemCount || 0} Questions`,
        type: 'due_soon' as const,
        onClick: () => openPortalHomeTarget(sec)
      })),
    ...userAttempts.slice(0, 2).map((att, idx) => ({
      id: `att-${idx}`,
      courseCode: `CBT SIMULATOR · ${att.questionsAttempted}/${att.totalQuestions} QS`,
      title: att.testTitle || 'Prometric Mock Examination',
      statusText: `Completed · Score ${att.score}%`,
      type: 'submitted' as const,
      onClick: () => setActiveTab('analytics')
    }))
  ].slice(0, 4);

  // Navigation items for Sidebar
  const sidebarNavItems = [
    { id: 'overview', label: 'Home', icon: HomeIcon, locked: false },
    { id: 'catalog', label: 'Courses', icon: BookOpen, locked: !isAdmin && !isPaid },
    { id: 'mocktests', label: 'Mock Simulators', icon: ClipboardList, locked: false },
    { id: 'qbank', label: 'Question Bank', icon: HelpCircle, locked: !isAdmin && !isPaid },
    { id: 'imagebank', label: 'Image Spotters', icon: ImageIcon, locked: !isAdmin && !isPaid },
    { id: 'analytics', label: 'Performance', icon: GraduationCap, locked: false },
    { id: 'profile', label: 'My Profile', icon: User, locked: false }
  ] as const;

  const avgScoreValue = userStats.mockTestsTaken > 0 ? userStats.averageScore : 0;
  const readinessStatusLabel =
    userStats.mockTestsTaken === 0
      ? 'Ready to Start'
      : avgScoreValue >= 60
        ? 'On Track'
        : 'Practice Needed';

  return (
    <div className="min-h-screen bg-[#F3F6FC] text-[#231F20] flex flex-col lg:flex-row">
      
      {/* =====================================================================
          LEFT SIDEBAR NAVIGATION (Lighthouse-Inspired Fixed Vertical Sidebar)
         ===================================================================== */}
      <aside
        className={`hidden lg:flex flex-col justify-between bg-[#0B1C30] text-white border-r border-white/10 shrink-0 sticky top-0 h-screen z-30 transition-all duration-200 ${
          sidebarCollapsed ? 'w-20 px-3 py-6' : 'w-64 px-5 py-7'
        }`}
      >
        {/* Top Brand + Primary Navigation */}
        <div className="space-y-8">
          {/* Promedo Global Brand Header */}
          <div className={`flex items-center ${sidebarCollapsed ? 'justify-center' : 'justify-between'} px-1`}>
            <Link to="/" className="flex items-center gap-3 group">
              <div className="w-10 h-10 rounded-full bg-white border border-white/15 flex items-center justify-center shrink-0 overflow-hidden shadow-xs">
                <img
                  src="/promedo-logo.png"
                  alt="Promedo Global"
                  className="w-7 h-7 object-contain group-hover:scale-105 transition-transform"
                />
              </div>
              {!sidebarCollapsed && (
                <div className="flex flex-col">
                  <span className="font-secondary font-black text-lg tracking-tight text-white leading-none">
                    Promedo
                  </span>
                  <span className="text-[11px] font-semibold text-slate-400 mt-0.5">
                    Candidate Portal
                  </span>
                </div>
              )}
            </Link>
          </div>

          {/* Navigation Links */}
          <nav className="space-y-1.5" aria-label="Candidate Portal Navigation">
            {sidebarNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  title={sidebarCollapsed ? item.label : undefined}
                  className={`w-full flex items-center ${
                    sidebarCollapsed ? 'justify-center px-2 py-3' : 'justify-between px-4 py-3'
                  } rounded-xl text-[13px] font-bold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#3853A4] text-white shadow-sm'
                      : 'text-slate-300 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <Icon
                      size={18}
                      className={`shrink-0 ${
                        isActive ? 'text-white' : 'text-slate-400'
                      }`}
                    />
                    {!sidebarCollapsed && (
                      <span className="truncate whitespace-nowrap">{item.label}</span>
                    )}
                  </div>

                  {!sidebarCollapsed && item.locked && (
                    <Lock
                      size={13}
                      className={isActive ? 'text-white/80' : 'text-amber-400'}
                    />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Utility Links (Help Center, Upgrade/Admin, Collapse Menu) */}
        <div className="space-y-1.5 pt-4 border-t border-white/10">
          {!isAdmin && !isPaid && !sidebarCollapsed && (
            <button
              onClick={() => navigate('/checkout/pro-membership')}
              className="w-full mb-2 py-2.5 px-3.5 rounded-xl bg-[#3853A4] hover:bg-[#2F468D] text-white font-extrabold text-xs flex items-center justify-between transition-colors cursor-pointer shadow-xs"
            >
              <span className="flex items-center gap-2">
                <Sparkles size={15} />
                <span>Upgrade to Pro</span>
              </span>
              <ArrowRight size={14} />
            </button>
          )}

          {isAdmin && (
            <button
              onClick={() => navigate('/adminlandingpage')}
              title={sidebarCollapsed ? 'Admin Panel' : undefined}
              className={`w-full flex items-center ${
                sidebarCollapsed ? 'justify-center px-2 py-2.5' : 'gap-3.5 px-4 py-2.5'
              } rounded-xl text-[13px] font-bold text-blue-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer`}
            >
              <ShieldCheck size={18} className="shrink-0" />
              {!sidebarCollapsed && <span>Admin Control</span>}
            </button>
          )}

          <button
            onClick={() => navigate('/contact')}
            title={sidebarCollapsed ? 'Help Center' : undefined}
            className={`w-full flex items-center ${
              sidebarCollapsed ? 'justify-center px-2 py-2.5' : 'gap-3.5 px-4 py-2.5'
            } rounded-xl text-[13px] font-semibold text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer`}
          >
            <HelpCircle size={18} className="shrink-0 text-slate-400" />
            {!sidebarCollapsed && <span>Help Center</span>}
          </button>

          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            title={sidebarCollapsed ? 'Expand menu' : 'Collapse menu'}
            className={`w-full flex items-center ${
              sidebarCollapsed ? 'justify-center px-2 py-2.5' : 'gap-3.5 px-4 py-2.5'
            } rounded-xl text-[13px] font-semibold text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer`}
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen size={18} className="shrink-0 text-slate-400" />
            ) : (
              <>
                <PanelLeftClose size={18} className="shrink-0 text-slate-400" />
                <span>Collapse menu</span>
              </>
            )}
          </button>
        </div>
      </aside>

      {/* =====================================================================
          MOBILE SLIDE-OVER NAVIGATION DRAWER
         ===================================================================== */}
      <AnimatePresence>
        {mobileDrawerOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileDrawerOpen(false)}
              className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.2 }}
              className="relative w-72 max-w-[85vw] bg-[#0B1C30] text-white h-full flex flex-col justify-between p-5 shadow-2xl z-10 border-r border-white/10"
            >
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <Link to="/" className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-full bg-white border border-white/15 flex items-center justify-center">
                      <img src="/promedo-logo.png" alt="Promedo" className="w-6 h-6 object-contain" />
                    </div>
                    <span className="font-secondary font-black text-base text-white">Promedo</span>
                  </Link>
                  <button
                    onClick={() => setMobileDrawerOpen(false)}
                    className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10"
                  >
                    <X size={18} />
                  </button>
                </div>

                <nav className="space-y-1">
                  {sidebarNavItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => {
                          setActiveTab(item.id);
                          setMobileDrawerOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                          isActive
                            ? 'bg-[#3853A4] text-white'
                            : 'text-slate-300 hover:text-white hover:bg-white/10'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <Icon size={17} className={isActive ? 'text-white' : 'text-slate-400'} />
                          <span>{item.label}</span>
                        </div>
                        {item.locked && <Lock size={13} className="text-amber-400" />}
                      </button>
                    );
                  })}
                </nav>
              </div>

              <div className="pt-4 border-t border-white/10 space-y-2">
                {!isAdmin && !isPaid && (
                  <button
                    onClick={() => {
                      setMobileDrawerOpen(false);
                      navigate('/checkout/pro-membership');
                    }}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#3853A4] text-white font-bold text-xs flex items-center justify-center gap-2"
                  >
                    <Sparkles size={14} />
                    <span>Upgrade to Pro</span>
                  </button>
                )}
                <button
                  onClick={() => {
                    setMobileDrawerOpen(false);
                    navigate('/contact');
                  }}
                  className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-300 hover:text-white hover:bg-white/10"
                >
                  <HelpCircle size={16} className="text-slate-400" />
                  <span>Help Center</span>
                </button>
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-bold text-rose-400 hover:bg-rose-500/15"
                >
                  <LogOut size={16} />
                  <span>Sign Out</span>
                </button>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* =====================================================================
          MAIN WORKSPACE CANVAS
         ===================================================================== */}
      <div className="flex-1 min-w-0 flex flex-col justify-between min-h-screen">
        <div className="w-full max-w-[1380px] mx-auto px-4 sm:px-8 pt-5 pb-12 space-y-7">
          
          {/* TOP BAR HEADER (Search Bar Left • Action Pill, Bell & Profile Pill Right) */}
          <header className="flex items-center justify-between gap-4">
            {/* Left: Mobile Drawer Trigger + Search Bar */}
            <div className="flex items-center gap-3 flex-1 max-w-md">
              <button
                onClick={() => setMobileDrawerOpen(true)}
                className="lg:hidden p-2.5 rounded-xl bg-white border border-[#E5EEFF] text-[#0B1C30] hover:bg-[#F8FAFF] cursor-pointer"
                aria-label="Open navigation menu"
              >
                <Menu size={18} />
              </button>

              <div className="relative flex-1">
                <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
                <input
                  type="text"
                  value={dashboardSearch}
                  onChange={(e) => setDashboardSearch(e.target.value)}
                  placeholder="Search your learning space"
                  className="w-full pl-11 pr-14 py-2.5 bg-white border border-[#E5EEFF] rounded-full text-xs font-medium text-[#0B1C30] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#3853A4] shadow-2xs transition-all"
                />
                {dashboardSearch ? (
                  <button
                    onClick={() => setDashboardSearch('')}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#0B1C30] cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                ) : (
                  <span className="hidden sm:inline-block absolute right-4 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-[#94A3B8] pointer-events-none">
                    ⌘K
                  </span>
                )}
              </div>
            </div>

            {/* Right: Primary Practice CTA + Notification Bell + Profile Dropdown Pill */}
            <div className="flex items-center gap-3 shrink-0">
              <button
                onClick={() => setActiveTab('qbank')}
                className="hidden sm:inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#3853A4] hover:bg-[#2F4487] text-white text-xs font-bold shadow-xs transition-all cursor-pointer whitespace-nowrap"
              >
                <Sparkles size={14} />
                <span>Practice Q-Bank</span>
              </button>

              {/* Notification Bell */}
              <div className="relative" ref={notifMenuRef}>
                <button
                  onClick={() => setShowNotifPopover(!showNotifPopover)}
                  className="w-10 h-10 rounded-full bg-white border border-[#E5EEFF] hover:border-[#3853A4]/40 text-[#0B1C30] flex items-center justify-center transition-all cursor-pointer relative"
                  aria-label="Notifications"
                >
                  <Bell size={17} />
                  <span className="absolute top-2 right-2.5 w-2 h-2 rounded-full bg-[#3853A4]" />
                </button>

                <AnimatePresence>
                  {showNotifPopover && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 8 }}
                      transition={{ duration: 0.15 }}
                      className="absolute right-0 mt-2 w-80 bg-white rounded-2xl border border-[#E5EEFF] shadow-xl p-4 z-50 space-y-3"
                    >
                      <div className="flex items-center justify-between pb-2 border-b border-[#E5EEFF]">
                        <span className="text-xs font-extrabold text-[#0B1C30]">Announcements & Alerts</span>
                        <button
                          onClick={() => {
                            setShowNotifPopover(false);
                            navigate('/updates');
                          }}
                          className="text-[11px] font-bold text-[#3853A4] hover:underline cursor-pointer"
                        >
                          View all
                        </button>
                      </div>
                      <div className="space-y-2.5 max-h-64 overflow-y-auto">
                        {announcements.map((ann) => (
                          <div
                            key={ann.id}
                            onClick={() => {
                              setShowNotifPopover(false);
                              if (ann.route) navigate(ann.route);
                              else if (ann.linkTab) setActiveTab(ann.linkTab);
                            }}
                            className="p-2.5 rounded-xl hover:bg-[#F8FAFF] transition-colors cursor-pointer space-y-1"
                          >
                            <p className="text-xs font-bold text-[#0B1C30] leading-snug">{ann.title}</p>
                            <p className="text-[11px] text-[#64748B] line-clamp-2">{ann.description}</p>
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* User Profile Pill & Dropdown */}
              <div className="relative" ref={profileMenuRef}>
                <button
                  onClick={() => setShowProfileMenu(!showProfileMenu)}
                  className="flex items-center gap-3 pl-1.5 pr-3 py-1.5 bg-white border border-[#E5EEFF] hover:border-[#3853A4]/40 rounded-full transition-all cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-full bg-[#EFF4FF] border border-[#E5EEFF] overflow-hidden flex items-center justify-center text-[#3853A4] font-black text-xs shrink-0">
                    {profilePhoto ? (
                      <img src={profilePhoto} alt={displayFullName} className="w-full h-full object-cover" />
                    ) : (
                      <span>{displayFullName.charAt(0).toUpperCase()}</span>
                    )}
                  </div>
                  <div className="hidden md:flex flex-col text-left pr-1">
                    <span className="text-xs font-extrabold text-[#0B1C30] leading-none truncate max-w-[130px]">
                      {displayFullName}
                    </span>
                    <span className="text-[10px] font-medium text-[#64748B] mt-0.5 font-mono tabular-nums">
                      {candidateIdBadge}
                    </span>
                  </div>
                  <div className="w-6 h-6 rounded-full bg-[#F8FAFF] flex items-center justify-center text-[#64748B]">
                    <ChevronDown size={13} />
                  </div>
                </button>

                <AnimatePresence>
                  {showProfileMenu && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 8 }}
                      transition={{ duration: 0.15 }}
                      className="absolute right-0 mt-2 w-60 bg-white rounded-2xl border border-[#E5EEFF] shadow-xl p-2 z-50"
                    >
                      <div className="px-3 py-2.5 border-b border-[#E5EEFF] mb-1">
                        <p className="text-xs font-extrabold text-[#0B1C30] truncate">{displayFullName}</p>
                        <p className="text-[11px] text-[#64748B] truncate">{profileEmail || user?.email}</p>
                      </div>

                      <button
                        onClick={() => {
                          setActiveTab('profile');
                          setShowProfileMenu(false);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-[#0B1C30] hover:bg-[#F8FAFF] transition-colors cursor-pointer"
                      >
                        <User size={15} className="text-[#3853A4]" />
                        <span>Student Profile</span>
                      </button>

                      <button
                        onClick={() => {
                          setIsEditModalOpen(true);
                          setShowProfileMenu(false);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-[#0B1C30] hover:bg-[#F8FAFF] transition-colors cursor-pointer"
                      >
                        <Edit2 size={15} className="text-[#3853A4]" />
                        <span>Edit Profile Details</span>
                      </button>

                      <button
                        onClick={() => {
                          setShowProfileMenu(false);
                          navigate('/');
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-[#0B1C30] hover:bg-[#F8FAFF] transition-colors cursor-pointer"
                      >
                        <Compass size={15} className="text-[#3853A4]" />
                        <span>Main Website</span>
                      </button>

                      {isAdmin && (
                        <button
                          onClick={() => {
                            setShowProfileMenu(false);
                            navigate('/adminlandingpage');
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-[#3853A4] hover:bg-[#EFF4FF] transition-colors cursor-pointer"
                        >
                          <ShieldCheck size={15} />
                          <span>Admin Panel</span>
                        </button>
                      )}

                      <div className="my-1 border-t border-[#E5EEFF]" />

                      <button
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      >
                        <LogOut size={15} />
                        <span>Sign Out</span>
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </header>

          {/* Mobile Quick Horizontal Tab Bar */}
          <div className="lg:hidden flex items-center gap-2 overflow-x-auto pb-2 no-scrollbar">
            {sidebarNavItems.map((tab) => {
              const IconComp = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3.5 py-2 rounded-xl font-bold text-xs flex items-center gap-2 shrink-0 cursor-pointer transition-all ${
                    isActive
                      ? 'bg-[#3853A4] text-white shadow-xs'
                      : 'bg-white text-[#64748B] border border-[#E5EEFF]'
                  }`}
                >
                  <IconComp size={14} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* =================================================================
              TAB 0: HOME / DASHBOARD OVERVIEW (Lighthouse Reference Layout)
             ================================================================= */}
          {activeTab === 'overview' && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              {/* Welcome Banner Header + Browse Mocktest Action */}
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-1">
                <div>
                  <h1 className="text-2xl sm:text-3xl font-black font-display text-[#0B1C30] tracking-tight">
                    Welcome Back, {displayFirstName}!
                  </h1>
                  <p className="text-xs sm:text-sm text-[#64748B] font-medium mt-1">
                    A little progress, every day. Your next medical licensing chapter starts here.
                  </p>
                </div>

                <button
                  onClick={() => setActiveTab('mocktests')}
                  className="text-xs sm:text-sm font-extrabold text-[#3853A4] hover:text-[#2F4487] hover:underline transition-colors self-start sm:self-end cursor-pointer whitespace-nowrap"
                >
                  Browse Mocktest
                </button>
              </div>

              {/* ROW 1: Admin-Featured Cards & Enrolled Courses (Shown only when added/enrolled) */}
              {loading ? (
                <ShimmerCardGrid count={4} columns={3} variant="course" />
              ) : overviewCards.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                  {overviewCards.map((card) => (
                    <div
                      key={card.id}
                      onClick={card.onClick}
                      className="bg-white rounded-2xl border border-[#E5EEFF] p-3 shadow-2xs hover:shadow-md hover:border-[#3853A4]/30 transition-all cursor-pointer flex flex-col justify-between group"
                    >
                      <div>
                        <div className="relative h-28 w-full rounded-xl overflow-hidden bg-[#EFF4FF] mb-3">
                          <img
                            src={card.image}
                            alt={card.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-[#0B1C30]/50 via-transparent to-transparent" />
                          {card.progress !== undefined && card.progress > 0 && (
                            <div className="absolute bottom-2 left-2 right-2 h-1.5 bg-white/30 rounded-full overflow-hidden backdrop-blur-xs">
                              <div
                                className="h-full bg-emerald-400 rounded-full"
                                style={{ width: `${card.progress}%` }}
                              />
                            </div>
                          )}
                        </div>

                        <div className="px-1 space-y-1">
                          <h3 className="font-extrabold text-sm text-[#0B1C30] leading-snug line-clamp-2 group-hover:text-[#3853A4] transition-colors">
                            {card.title}
                          </h3>
                        </div>
                      </div>

                      <div className="px-1 pt-3 flex items-center justify-between text-[11px] text-[#64748B] font-medium">
                        <span className="truncate">{card.code}</span>
                        <span className="text-[#3853A4] font-bold opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                          Open →
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}

              {/* ROW 2: My Schedule (7 cols) + Announcements (5 cols) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                
                {/* LEFT PANEL: My Schedule Timeline */}
                <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E5EEFF] p-6 shadow-2xs flex flex-col justify-between">
                  <div>
                    {/* Header */}
                    <div className="flex items-center justify-between gap-4 mb-5">
                      <h2 className="text-lg font-extrabold text-[#0B1C30]">My Schedule</h2>
                      <button
                        onClick={() => setActiveTab('learning')}
                        className="inline-flex items-center gap-2 text-xs font-bold text-[#0B1C30] bg-[#F8FAFF] hover:bg-[#EFF4FF] px-3 py-1.5 rounded-xl border border-[#E5EEFF] transition-colors cursor-pointer"
                      >
                        <Calendar size={14} className="text-[#3853A4]" />
                        <span className="tabular-nums">{todayFormatted}</span>
                        <ChevronDown size={13} className="text-[#64748B]" />
                      </button>
                    </div>

                    {/* Timeline Column Headers */}
                    <div className="grid grid-cols-12 items-center text-[11px] font-bold text-[#94A3B8] pb-3 border-b border-[#F1F5F9]">
                      <div className="col-span-5 uppercase tracking-wider text-[10px]">Today&apos;s Sessions</div>
                      <div className="col-span-7 grid grid-cols-6 text-center tabular-nums">
                        <span>07:00</span>
                        <span>09:00</span>
                        <span>11:00</span>
                        <span>13:00</span>
                        <span>15:00</span>
                        <span>17:00</span>
                      </div>
                    </div>

                    {/* Schedule Rows */}
                    <div className="divide-y divide-[#F1F5F9]">
                      {scheduleRows.map((row) => (
                        <div key={row.id} className="py-3.5 grid grid-cols-12 items-center gap-3">
                          <div className="col-span-12 sm:col-span-5 pr-2">
                            <p className="text-xs font-extrabold text-[#0B1C30] line-clamp-1">
                              {row.title}
                            </p>
                            <p className="text-[11px] text-[#64748B] font-medium mt-0.5 truncate">
                              {row.meta}
                            </p>
                          </div>

                          {/* Visual Timeline Bar */}
                          <div className="col-span-12 sm:col-span-7">
                            <div className="h-11 rounded-xl bg-[#F3F6FC] grid grid-cols-6 items-center px-1.5 relative overflow-hidden border border-[#E5EEFF]/60">
                              {/* Vertical subtle grid dividers */}
                              <div className="absolute inset-0 grid grid-cols-6 pointer-events-none">
                                {Array.from({ length: 6 }).map((_, idx) => (
                                  <div key={idx} className="border-r border-[#E5EEFF]/70 last:border-r-0" />
                                ))}
                              </div>

                              {/* Current time marker line */}
                              <div
                                className="absolute top-0 bottom-0 w-[1.5px] bg-[#3853A4]/60 pointer-events-none z-10"
                                style={{ left: '42%' }}
                              />

                              {row.state === 'completed' && (
                                <div className="col-start-2 col-span-2 z-10">
                                  <button
                                    onClick={row.onAction}
                                    className="w-full h-8 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white flex items-center justify-center shadow-2xs transition-colors cursor-pointer"
                                    title="Completed - Click to review"
                                  >
                                    <Check size={15} strokeWidth={3} />
                                  </button>
                                </div>
                              )}

                              {row.state === 'active' && (
                                <div className="col-start-1 col-span-2 z-10">
                                  <button
                                    onClick={row.onAction}
                                    className="w-full h-8 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white flex items-center justify-center shadow-2xs transition-colors cursor-pointer"
                                  >
                                    <Check size={15} strokeWidth={3} />
                                  </button>
                                </div>
                              )}

                              {row.state === 'join' && (
                                <div className="col-start-3 col-span-3 z-10 pl-1">
                                  <button
                                    onClick={row.onAction}
                                    className="px-3.5 h-8 rounded-lg bg-[#3853A4] hover:bg-[#2F4487] text-white text-[11px] font-bold flex items-center justify-center gap-1.5 shadow-xs transition-all cursor-pointer whitespace-nowrap"
                                  >
                                    <Video size={13} />
                                    <span>{row.actionLabel || 'Join Class'}</span>
                                  </button>
                                </div>
                              )}

                              {row.state === 'upcoming' && (
                                <div className="col-start-5 col-span-2 z-10 pr-1">
                                  <button
                                    onClick={row.onAction}
                                    className="w-full h-8 rounded-lg bg-[#E2E8F0]/80 hover:bg-[#CBD5E1] text-[#475569] flex items-center justify-center transition-colors cursor-pointer"
                                    title="Open Module"
                                  >
                                    <BookOpen size={14} />
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* RIGHT PANEL: Announcements */}
                <div className="lg:col-span-5 bg-white rounded-2xl border border-[#E5EEFF] p-6 shadow-2xs flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <h2 className="text-lg font-extrabold text-[#0B1C30]">Announcements</h2>
                      <button
                        onClick={() => navigate('/updates')}
                        className="text-xs font-extrabold text-[#3853A4] hover:underline cursor-pointer"
                      >
                        Read more
                      </button>
                    </div>

                    <div className="space-y-3.5">
                      {announcements.map((item, idx) => {
                        const icons = [Megaphone, FileText, Award, Sparkles];
                        const IconComp = icons[idx % icons.length];
                        return (
                          <div
                            key={item.id}
                            onClick={() => {
                              if (item.route) navigate(item.route);
                              else if (item.linkTab) setActiveTab(item.linkTab);
                            }}
                            className="flex items-start gap-3 group cursor-pointer"
                          >
                            <div className="w-7 h-7 rounded-lg bg-[#EFF4FF] text-[#3853A4] flex items-center justify-center shrink-0 mt-0.5 group-hover:bg-[#3853A4] group-hover:text-white transition-colors">
                              <IconComp size={14} />
                            </div>
                            <div className="min-w-0 flex-1">
                              <h3 className="text-xs font-extrabold text-[#3853A4] group-hover:underline truncate">
                                {item.title}
                              </h3>
                              <p className="text-[11px] text-[#64748B] leading-snug line-clamp-2 mt-0.5">
                                {item.description}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

              </div>

              {/* ROW 3: Upcoming Assignment / Activities (8 cols) + Learning Performance (4 cols) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                
                {/* LEFT PANEL: Featured Question Sets & Recent Activity */}
                <div className="lg:col-span-8 bg-white rounded-2xl border border-[#E5EEFF] p-6 shadow-2xs flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-5">
                      <h2 className="text-lg font-extrabold text-[#0B1C30]">Featured Practice</h2>
                      <button
                        onClick={() => setActiveTab('mocktests')}
                        className="text-xs font-extrabold text-[#3853A4] hover:underline cursor-pointer"
                      >
                        Browse Mocktest
                      </button>
                    </div>

                    {assignmentItems.length === 0 ? (
                      <div className="py-8 px-4 rounded-xl bg-[#F8FAFF] border border-dashed border-[#E5EEFF] text-center space-y-2">
                        <p className="text-xs font-bold text-[#0B1C30]">
                          No question sets listed here yet
                        </p>
                        <p className="text-[11px] text-[#64748B] max-w-md mx-auto">
                          Open Mock Simulators or Question Bank to start practicing, or check back when your instructor pins featured sets here.
                        </p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5">
                        {assignmentItems.map((item) => (
                          <div
                            key={item.id}
                            onClick={item.onClick}
                            className="flex items-start gap-3.5 group cursor-pointer"
                          >
                            <div
                              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-1 border ${
                                item.type === 'submitted'
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-600'
                                  : 'bg-[#EFF4FF] border-[#E5EEFF] text-[#3853A4]'
                              }`}
                            >
                              {item.type === 'submitted' ? (
                                <CheckCircle2 size={16} />
                              ) : (
                                <FileText size={16} />
                              )}
                            </div>

                            <div className="min-w-0 flex-1">
                              <span className="text-[10px] font-semibold text-[#94A3B8] block truncate">
                                {item.courseCode}
                              </span>
                              <h3 className="text-xs sm:text-sm font-extrabold text-[#0B1C30] group-hover:text-[#3853A4] transition-colors truncate mt-0.5">
                                {item.title}
                              </h3>
                              <p className="text-[11px] text-[#64748B] font-medium mt-0.5">
                                {item.statusText}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* RIGHT PANEL: Learning Performance / Readiness Card */}
                <div className="lg:col-span-4 bg-white rounded-2xl border border-[#E5EEFF] p-6 shadow-2xs flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-extrabold text-[#0B1C30]">Exam Readiness</h2>
                    <button
                      onClick={() => setActiveTab('analytics')}
                      className="text-xs font-extrabold text-[#3853A4] hover:underline cursor-pointer"
                    >
                      View Scores
                    </button>
                  </div>

                  <div className="my-4">
                    <div className="text-4xl sm:text-5xl font-black font-display text-[#3853A4] tracking-tight tabular-nums">
                      {avgScoreValue}%
                    </div>
                    <p className="text-[11px] text-[#64748B] font-medium mt-1 tabular-nums">
                      {userStats.mockTestsTaken} Mock Tests · {userStats.questionsAttempted.toLocaleString()} MCQs Solved
                    </p>
                  </div>

                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-flex items-center px-3.5 py-1 rounded-full text-xs font-extrabold ${
                        avgScoreValue >= 60
                          ? 'bg-emerald-100 text-emerald-700'
                          : userStats.mockTestsTaken > 0
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-[#EFF4FF] text-[#3853A4]'
                      }`}
                    >
                      {readinessStatusLabel}
                    </span>

                    <span className="text-[11px] font-bold text-[#64748B] tabular-nums">
                      Best: {userStats.bestScore || 0}%
                    </span>
                  </div>
                </div>

              </div>

              {/* ROW 4: Completed Simulator Attempts History (Preserved Existing Feature) */}
              {userAttempts.length > 0 && (
                <div className="bg-white border border-[#E5EEFF] rounded-2xl p-6 shadow-2xs overflow-hidden">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
                    <div>
                      <h3 className="font-extrabold text-base text-[#0B1C30]">Recent Mock Simulator Attempts</h3>
                      <p className="text-[#64748B] text-xs font-medium">
                        Completed Prometric CBT simulator sessions and score breakdowns.
                      </p>
                    </div>
                    <button
                      onClick={() => navigate('/mock-test-intro')}
                      className="px-4 py-2 bg-[#3853A4] hover:bg-[#2F4487] text-white font-bold text-xs rounded-xl transition-all flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
                    >
                      <PlayCircle size={15} />
                      <span>Take Mock Test</span>
                    </button>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#F8FAFF] border-b border-[#E5EEFF] text-[11px] font-extrabold text-[#64748B] uppercase tracking-wider">
                          <th className="px-5 py-3">Mock Test</th>
                          <th className="px-5 py-3">Date Taken</th>
                          <th className="px-5 py-3 text-center">Questions</th>
                          <th className="px-5 py-3 text-center">Score</th>
                          <th className="px-5 py-3 text-center">Status</th>
                          <th className="px-5 py-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5EEFF] text-xs font-bold tabular-nums">
                        {userAttempts.slice(0, 5).map((res, idx) => {
                          const isPass = (res.score || 0) >= 60;
                          const formattedDate = res.completedAt
                            ? new Date(res.completedAt).toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric'
                              })
                            : 'Recent';

                          return (
                            <tr key={res.id || idx} className="hover:bg-[#F8FAFF] transition-colors">
                              <td className="px-5 py-3.5">
                                <p className="font-extrabold text-[#0B1C30]">{res.testTitle || 'Prometric CBT Mock Test'}</p>
                              </td>
                              <td className="px-5 py-3.5 text-[#64748B] whitespace-nowrap">{formattedDate}</td>
                              <td className="px-5 py-3.5 text-center text-[#0B1C30]">
                                {res.questionsAttempted} / {res.totalQuestions}
                              </td>
                              <td className="px-5 py-3.5 text-center font-black text-[#0B1C30]">{res.score}%</td>
                              <td className="px-5 py-3.5 text-center">
                                <span
                                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                                    isPass ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                                  }`}
                                >
                                  {isPass ? 'PASS' : 'PRACTICE NEEDED'}
                                </span>
                              </td>
                              <td className="px-5 py-3.5 text-right">
                                <button
                                  onClick={() => navigate('/mock-test-intro')}
                                  className="text-[#3853A4] hover:underline font-extrabold cursor-pointer"
                                >
                                  Retake
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {/* =================================================================
              TAB: PROFILE (Complete Student Registration Details & Editable Profile)
             ================================================================= */}
          {activeTab === 'profile' && (() => {
            const mergedProfileData: Partial<UserProfileData> = {
              name: profileName || candidateName || 'Doctor',
              email: profileEmail || user?.email || '',
              phone: profilePhone,
              photoURL: profilePhoto,
              ...fullProfile
            };
            const completionPercent = calculateProfileCompletion(mergedProfileData);
            const incomplete = isProfileIncomplete(mergedProfileData);

            return (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6 max-w-4xl">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-2xl font-black font-display text-[#0B1C30]">Student Profile</h2>
                    <p className="text-[#64748B] text-xs font-medium">
                      Official Promedo candidate registration details, academic background, and location.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsEditModalOpen(true)}
                    className="px-5 py-2.5 bg-[#3853A4] hover:bg-[#2F4487] text-white font-bold text-xs rounded-xl shadow-xs transition-all flex items-center gap-2 shrink-0 cursor-pointer"
                  >
                    <Edit2 size={15} />
                    <span>Edit Profile</span>
                  </button>
                </div>

                {incomplete && (
                  <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0 mt-0.5">
                        <AlertTriangle size={20} />
                      </div>
                      <div>
                        <h4 className="font-extrabold text-amber-900 text-sm">
                          Incomplete Student Profile ({completionPercent}% Complete)
                        </h4>
                        <p className="text-xs text-amber-800 mt-0.5 leading-relaxed">
                          Some required academic or location fields are incomplete. Complete your profile details to finalize your GCC licensing transcript.
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => setIsEditModalOpen(true)}
                      className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl transition-all shrink-0 cursor-pointer"
                    >
                      Complete Profile Now
                    </button>
                  </div>
                )}

                <div className="bg-white rounded-2xl p-6 border border-[#E5EEFF] shadow-2xs space-y-3">
                  <div className="flex items-center justify-between text-xs font-bold text-[#0B1C30]">
                    <span className="flex items-center gap-2">
                      <Sparkles size={16} className="text-[#3853A4]" />
                      Profile Completeness Status
                    </span>
                    <span className="text-[#3853A4] font-black tabular-nums">{completionPercent}% Complete</span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#3853A4] transition-all duration-500 rounded-full"
                      style={{ width: `${completionPercent}%` }}
                    />
                  </div>
                </div>

                <div className="bg-white rounded-2xl p-6 sm:p-8 border border-[#E5EEFF] shadow-2xs space-y-8">
                  {profileSavedSuccess && (
                    <div className="bg-emerald-50 text-emerald-800 p-4 rounded-xl text-xs font-bold flex items-center gap-3 border border-emerald-200">
                      <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
                      <span>Profile photo updated successfully! Changes saved to your account.</span>
                    </div>
                  )}

                  {profileError && (
                    <div className="bg-rose-50 text-rose-800 p-4 rounded-xl text-xs font-bold flex items-center gap-3 border border-rose-200">
                      <AlertTriangle size={18} className="text-rose-600 shrink-0" />
                      <span>{profileError}</span>
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 pb-8 border-b border-[#E5EEFF]">
                    <div className="relative group shrink-0">
                      <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden bg-[#EFF4FF] border border-[#E5EEFF] flex items-center justify-center">
                        {profilePhoto ? (
                          <img src={profilePhoto} alt="Profile" className="w-full h-full object-cover" />
                        ) : (
                          <div className="flex flex-col items-center justify-center text-[#3853A4]">
                            <User size={36} />
                            <span className="text-[10px] font-black uppercase mt-1">No Photo</span>
                          </div>
                        )}
                      </div>
                      <label
                        htmlFor="profile-photo-upload"
                        className="absolute -bottom-2 -right-2 p-2 bg-[#3853A4] hover:bg-[#2F4487] text-white rounded-xl shadow-sm cursor-pointer transition-all"
                        title="Change profile picture"
                      >
                        <Camera size={14} />
                        <input
                          id="profile-photo-upload"
                          type="file"
                          accept="image/*"
                          onChange={handlePhotoFileChange}
                          className="hidden"
                        />
                      </label>
                    </div>

                    <div className="space-y-3 flex-1 text-center sm:text-left">
                      <div>
                        <div className="flex items-center gap-2 justify-center sm:justify-start flex-wrap">
                          <h3 className="font-black text-xl text-[#0B1C30]">{mergedProfileData.name}</h3>
                          <span className="px-3 py-0.5 rounded-full text-[10px] font-black uppercase bg-[#EFF4FF] text-[#3853A4] border border-[#E5EEFF]">
                            {mergedProfileData.examPreparingFor || 'DHA Dubai'} Candidate
                          </span>
                        </div>
                        <p className="text-xs text-[#64748B] mt-1 font-medium">{mergedProfileData.email}</p>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap justify-center sm:justify-start">
                        <label
                          htmlFor="profile-photo-upload"
                          className="px-3.5 py-2 bg-[#3853A4] hover:bg-[#2F4487] text-white rounded-xl text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5"
                        >
                          <Upload size={13} />
                          <span>{savingProfile ? 'Saving...' : 'Change Photo'}</span>
                        </label>

                        <button
                          type="button"
                          onClick={() => setIsEditModalOpen(true)}
                          className="px-3.5 py-2 bg-[#F8FAFF] hover:bg-[#EFF4FF] text-[#0B1C30] border border-[#E5EEFF] rounded-xl text-xs font-bold transition-all inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Edit2 size={13} />
                          <span>Edit All Details</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Personal Information */}
                  <div className="space-y-4">
                    <h3 className="font-extrabold text-[#0B1C30] text-sm flex items-center gap-2">
                      <User size={16} className="text-[#3853A4]" />
                      Personal Information
                    </h3>

                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      <div className="bg-[#F8FAFF] border border-[#E5EEFF] rounded-xl p-4 space-y-1">
                        <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider">Full Name</span>
                        <p className="text-sm font-extrabold text-[#0B1C30] truncate">{mergedProfileData.name}</p>
                      </div>

                      <div className="bg-[#F8FAFF] border border-[#E5EEFF] rounded-xl p-4 space-y-1">
                        <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider">Email Address</span>
                        <p className="text-sm font-extrabold text-[#0B1C30] truncate">{mergedProfileData.email}</p>
                      </div>

                      <div className="bg-[#F8FAFF] border border-[#E5EEFF] rounded-xl p-4 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider">Phone Number</span>
                          {!isEditingPhone && (
                            <button
                              type="button"
                              onClick={() => {
                                setPhoneInput(mergedProfileData.phone || '');
                                setIsEditingPhone(true);
                              }}
                              className="text-[10px] font-bold text-[#3853A4] hover:underline cursor-pointer"
                            >
                              Edit
                            </button>
                          )}
                        </div>
                        {isEditingPhone ? (
                          <div className="flex items-center gap-1.5 pt-1">
                            <input
                              type="tel"
                              value={phoneInput}
                              onChange={(e) => setPhoneInput(e.target.value)}
                              className="w-full px-2.5 py-1 bg-white border border-[#3853A4] rounded-lg text-xs font-bold"
                              placeholder="+971 50 123 4567"
                            />
                            <button
                              type="button"
                              disabled={savingPhone}
                              onClick={() => handleSavePhone(phoneInput)}
                              className="px-2.5 py-1 bg-[#3853A4] text-white rounded-lg text-[10px] font-bold cursor-pointer"
                            >
                              Save
                            </button>
                          </div>
                        ) : (
                          <p className="text-sm font-extrabold text-[#0B1C30] truncate">
                            {mergedProfileData.phone || 'Not Provided'}
                          </p>
                        )}
                        {phoneSavedToast && (
                          <span className="text-[10px] font-bold text-emerald-600 block">Phone updated!</span>
                        )}
                      </div>

                      <div className="bg-[#F8FAFF] border border-[#E5EEFF] rounded-xl p-4 space-y-1">
                        <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider">Date of Birth</span>
                        <p className="text-sm font-extrabold text-[#0B1C30]">{mergedProfileData.dateOfBirth || 'Not Provided'}</p>
                      </div>

                      <div className="bg-[#F8FAFF] border border-[#E5EEFF] rounded-xl p-4 space-y-1">
                        <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider">Gender</span>
                        <p className="text-sm font-extrabold text-[#0B1C30]">{mergedProfileData.gender || 'Not Provided'}</p>
                      </div>
                    </div>
                  </div>

                  {/* Academic Information */}
                  <div className="space-y-4 pt-4 border-t border-[#E5EEFF]">
                    <h3 className="font-extrabold text-[#0B1C30] text-sm flex items-center gap-2">
                      <GraduationCap size={16} className="text-[#3853A4]" />
                      Academic Background
                    </h3>

                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      <div className="sm:col-span-2 bg-[#F8FAFF] border border-[#E5EEFF] rounded-xl p-4 space-y-1">
                        <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider">Institution / Medical College</span>
                        <p className="text-sm font-extrabold text-[#0B1C30]">{mergedProfileData.institution || 'Not Provided'}</p>
                      </div>

                      <div className="bg-[#F8FAFF] border border-[#E5EEFF] rounded-xl p-4 space-y-1">
                        <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider">Student ID</span>
                        <p className="text-sm font-extrabold text-[#0B1C30]">{mergedProfileData.studentId || candidateIdBadge}</p>
                      </div>

                      <div className="bg-[#F8FAFF] border border-[#E5EEFF] rounded-xl p-4 space-y-1">
                        <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider">Qualification Level</span>
                        <p className="text-sm font-extrabold text-[#0B1C30]">{mergedProfileData.qualification || 'Not Provided'}</p>
                      </div>

                      <div className="bg-[#F8FAFF] border border-[#E5EEFF] rounded-xl p-4 space-y-1">
                        <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider">Course / Program</span>
                        <p className="text-sm font-extrabold text-[#0B1C30]">{mergedProfileData.course || 'Not Provided'}</p>
                      </div>

                      <div className="bg-[#F8FAFF] border border-[#E5EEFF] rounded-xl p-4 space-y-1">
                        <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider">Current Year / Semester</span>
                        <p className="text-sm font-extrabold text-[#0B1C30]">{mergedProfileData.currentYear || 'Not Provided'}</p>
                      </div>
                    </div>
                  </div>

                  {/* Location Information */}
                  <div className="space-y-4 pt-4 border-t border-[#E5EEFF]">
                    <h3 className="font-extrabold text-[#0B1C30] text-sm flex items-center gap-2">
                      <MapPin size={16} className="text-[#3853A4]" />
                      Location & Residency
                    </h3>

                    <div className="grid sm:grid-cols-3 gap-4">
                      <div className="bg-[#F8FAFF] border border-[#E5EEFF] rounded-xl p-4 space-y-1">
                        <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider">Country</span>
                        <p className="text-sm font-extrabold text-[#0B1C30]">{mergedProfileData.country || 'Not Provided'}</p>
                      </div>

                      <div className="bg-[#F8FAFF] border border-[#E5EEFF] rounded-xl p-4 space-y-1">
                        <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider">State / Emirate</span>
                        <p className="text-sm font-extrabold text-[#0B1C30]">{mergedProfileData.state || 'Not Provided'}</p>
                      </div>

                      <div className="bg-[#F8FAFF] border border-[#E5EEFF] rounded-xl p-4 space-y-1">
                        <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider">City</span>
                        <p className="text-sm font-extrabold text-[#0B1C30]">{mergedProfileData.city || 'Not Provided'}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })()}

          {/* =================================================================
              TAB 1: MY ENROLLED COURSES (MY LEARNING)
             ================================================================= */}
          {activeTab === 'learning' && (
            !isAdmin && !isPaid ? (
              <PremiumUpgradeScreen moduleName="Complete Courses" inline />
            ) : (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-2xl font-black font-display text-[#0B1C30]">My Enrolled Courses</h2>
                    <p className="text-[#64748B] text-xs font-medium">
                      Continue watching your video lectures, review clinical notes, and track your syllabus progress.
                    </p>
                  </div>
                  <button
                    onClick={() => setActiveTab('catalog')}
                    className="px-4 py-2.5 bg-[#3853A4] text-white rounded-xl text-xs font-bold hover:bg-[#2F4487] transition-all self-start sm:self-auto cursor-pointer"
                  >
                    Browse More Courses
                  </button>
                </div>

                {loading ? (
                  <ShimmerCardGrid count={3} variant="course" />
                ) : enrolledCourses.length === 0 ? (
                  <div className="bg-white p-12 rounded-2xl border border-[#E5EEFF] text-center space-y-4">
                    <BookOpen size={44} className="mx-auto text-[#94A3B8]" />
                    <h3 className="text-lg font-black text-[#0B1C30]">No courses enrolled yet</h3>
                    <p className="text-xs text-[#64748B] max-w-md mx-auto">
                      Explore our high-yield Gulf Prometric courses to start your video lectures and clinical blueprints.
                    </p>
                    <button
                      onClick={() => setActiveTab('catalog')}
                      className="px-6 py-3 bg-[#3853A4] text-white text-xs font-bold rounded-xl cursor-pointer"
                    >
                      Explore Course Catalog
                    </button>
                  </div>
                ) : (
                  <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {enrolledCourses.map((course, idx) => (
                      <div
                        key={idx}
                        className="bg-white rounded-2xl border border-[#E5EEFF] overflow-hidden shadow-2xs hover:shadow-md transition-all flex flex-col justify-between"
                      >
                        <div>
                          <div className="relative h-44 w-full bg-[#EFF4FF]">
                            <img
                              src={course.image || 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&q=80&w=600'}
                              alt={course.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute top-3 left-3 bg-[#0B1C30]/85 backdrop-blur-xs px-3 py-1 rounded-lg text-[10px] font-black text-white uppercase tracking-wider">
                              {course.authority || 'Prometric'}
                            </div>
                          </div>

                          <div className="p-5">
                            <h3 className="font-extrabold text-base text-[#0B1C30] line-clamp-2 mb-3">
                              {course.title}
                            </h3>

                            <CourseProgressBar
                              progress={course.progress || 35}
                              totalLessons={course.lessonsCount || 48}
                              completedLessons={course.completedLessons || 16}
                              compact
                              className="bg-[#F8FAFF] p-3 rounded-xl border border-[#E5EEFF] mb-4"
                            />
                          </div>
                        </div>

                        <div className="p-5 pt-0 space-y-2">
                          <button
                            onClick={() => navigate(`/player/${course.id}`)}
                            className="w-full py-3 bg-[#3853A4] hover:bg-[#2F4487] text-white font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer"
                          >
                            <PlayCircle size={16} />
                            <span>Open Video Classroom</span>
                          </button>

                          <button
                            onClick={() => navigate(`/course/${course.id}`)}
                            className="w-full py-2 text-center text-[#3853A4] font-bold text-xs hover:underline cursor-pointer"
                          >
                            View Syllabus & Details
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </motion.div>
            )
          )}

          {/* =================================================================
              TAB 2: COURSE CATALOG
             ================================================================= */}
          {activeTab === 'catalog' && (
            !isAdmin && !isPaid ? (
              <PremiumUpgradeScreen moduleName="Courses" inline />
            ) : (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-2xl font-black font-display text-[#0B1C30]">Prometric LMS Course Catalog</h2>
                    <p className="text-[#64748B] text-xs font-medium">
                      Comprehensive video lecture programs, recall breakdowns, and clinical exam strategy tracks.
                    </p>
                  </div>
                  <button
                    onClick={() => navigate('/courses')}
                    className="text-[#3853A4] text-xs font-black hover:underline cursor-pointer"
                  >
                    Open Full Catalog Page →
                  </button>
                </div>

                {loading ? (
                  <ShimmerCardGrid count={3} variant="course" />
                ) : (
                  <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {availableCourses.map((course, idx) => (
                      <div
                        key={idx}
                        className="bg-white rounded-2xl border border-[#E5EEFF] overflow-hidden shadow-2xs hover:shadow-md transition-all flex flex-col justify-between"
                      >
                        <div>
                          <div className="relative h-44 w-full bg-[#EFF4FF]">
                            <img
                              src={course.image || 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&q=80&w=600'}
                              alt={course.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute top-3 left-3 bg-[#0B1C30]/85 backdrop-blur-xs px-3 py-1 rounded-lg text-[10px] font-black text-white uppercase tracking-wider">
                              {course.authority || 'Prometric'}
                            </div>
                            <div className="absolute bottom-3 right-3 bg-white/95 px-2.5 py-1 rounded-lg text-xs font-black text-[#0B1C30] shadow-2xs tabular-nums">
                              ${course.price || 299}
                            </div>
                          </div>

                          <div className="p-5 space-y-2.5">
                            <div className="flex items-center gap-1.5 text-xs text-amber-500 font-bold tabular-nums">
                              <Star size={14} className="fill-amber-400 text-amber-400" />
                              <span>{course.rating || 4.9}</span>
                              <span className="text-[#64748B] font-normal">({course.reviewsCount || 340} reviews)</span>
                            </div>

                            <h3 className="font-extrabold text-base text-[#0B1C30] line-clamp-2">
                              {course.title}
                            </h3>

                            <p className="text-xs text-[#64748B] line-clamp-2 font-normal">
                              {course.description}
                            </p>

                            <div className="flex items-center gap-4 pt-2 text-[11px] font-bold text-[#64748B]">
                              <span className="flex items-center gap-1.5">
                                <Video size={13} className="text-[#3853A4]" />
                                {course.durationHours || 40}+ Hours
                              </span>
                              <span className="flex items-center gap-1.5">
                                <BookOpen size={13} className="text-[#3853A4]" />
                                {course.lessonsCount || 48} Lessons
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="p-5 pt-0 space-y-2">
                          <button
                            onClick={() => navigate(`/checkout/${course.id}`)}
                            className="w-full py-3 bg-[#3853A4] hover:bg-[#2F4487] text-white font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer"
                          >
                            <Sparkles size={14} />
                            <span>Enroll Now • ${course.price || 299}</span>
                          </button>

                          <button
                            onClick={() => navigate(`/course/${course.id}`)}
                            className="w-full py-2 text-center text-[#64748B] font-bold text-xs hover:text-[#0B1C30] cursor-pointer"
                          >
                            View Syllabus Curriculum
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </motion.div>
            )
          )}

          {/* =================================================================
              TAB 3: PROMETRIC EXAM SIMULATORS
             ================================================================= */}
          {activeTab === 'mocktests' && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
              <div>
                <h2 className="text-2xl font-black font-display text-[#0B1C30]">Prometric Exam Simulators</h2>
                <p className="text-[#64748B] text-xs font-medium">
                  Full-length timed exam simulators strictly matched to DHA, HAAD, and SMLE blueprints.
                </p>
              </div>

              {loading ? (
                <ShimmerCardGrid count={3} variant="mocktest" />
              ) : (
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {displayedMocktests.map((test, idx) => {
                    const isTestPaid = Boolean(test.isPaid);
                    const isLockedForStudent = isTestPaid && !isAdmin && !isPaid;

                    return (
                      <div
                        key={idx}
                        className="bg-white p-6 rounded-2xl border border-[#E5EEFF] shadow-2xs hover:shadow-md transition-all flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center justify-between mb-3">
                            <span className="text-[10px] font-extrabold text-[#3853A4] uppercase tracking-wider">
                              {test.category || 'Prometric'}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {isAdmin && test.isListed === false && (
                                <span className="px-2 py-0.5 bg-gray-100 text-gray-700 text-[9px] font-black uppercase rounded-md">
                                  Unlisted
                                </span>
                              )}
                              <span
                                className={`text-[10px] font-extrabold uppercase ${
                                  isTestPaid ? 'text-amber-700' : 'text-emerald-700'
                                }`}
                              >
                                {isTestPaid ? 'Pro / Paid' : 'Free Access'}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-3.5 mb-4">
                            <div className="w-11 h-11 rounded-xl bg-[#EFF4FF] text-[#3853A4] flex items-center justify-center font-bold shrink-0">
                              <Award size={22} />
                            </div>
                            <h3 className="font-extrabold text-[#0B1C30] text-sm leading-snug">{test.title}</h3>
                          </div>

                          <div className="grid grid-cols-3 gap-2 p-3 bg-[#F8FAFF] rounded-xl mb-5 text-center border border-[#E5EEFF] tabular-nums">
                            <div>
                              <span className="text-[10px] font-semibold text-[#64748B] block">Questions</span>
                              <span className="text-xs font-black text-[#0B1C30]">
                                {Array.isArray(test.questions) ? test.questions.length : (typeof test.questions === 'number' ? test.questions : 150)} Qs
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] font-semibold text-[#64748B] block">Time Limit</span>
                              <span className="text-xs font-black text-[#0B1C30]">{test.timeLimit || 180}m</span>
                            </div>
                            <div>
                              <span className="text-[10px] font-semibold text-[#64748B] block">Pass Score</span>
                              <span className="text-xs font-black text-emerald-700">
                                {test.passingScore !== undefined ? test.passingScore : (test.passScore !== undefined ? test.passScore : 60)}%
                              </span>
                            </div>
                          </div>
                        </div>

                        {isLockedForStudent ? (
                          <button
                            onClick={() => setSelectedPaidTestForUpgrade(test)}
                            className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer"
                          >
                            <Lock size={14} />
                            <span>Unlock with Pro</span>
                          </button>
                        ) : (
                          <button
                            onClick={() => navigate(test.id ? `/mock-test/${test.id}` : `/mock-test-intro`)}
                            className="w-full py-3 rounded-xl bg-[#3853A4] hover:bg-[#2F4487] text-white font-extrabold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer"
                          >
                            <span>{isTestPaid ? 'Launch Pro Simulator' : 'Launch Free Simulator'}</span>
                            <PlayCircle size={15} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </motion.div>
          )}

          {/* =================================================================
              TAB 4: QUESTION BANK (Includes Bookmarked MCQs & Custom Module)
             ================================================================= */}
          {activeTab === 'qbank' && (
            !isAdmin && !isPaid ? (
              <PremiumUpgradeScreen moduleName="Question Bank" inline />
            ) : (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
                <QuestionBankSection isStudent={isStudent} isAdmin={isAdmin} />
              </motion.div>
            )
          )}

          {/* =================================================================
              TAB 5: IMAGE BANK (Clinical Visual Spotters)
             ================================================================= */}
          {activeTab === 'imagebank' && (
            !isAdmin && !isPaid ? (
              <PremiumUpgradeScreen moduleName="Question Bank & Image Spotters" inline />
            ) : (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
                <ImageBankSection isStudent={isStudent} isAdmin={isAdmin} />
              </motion.div>
            )
          )}

          {/* =================================================================
              TAB 6: ANALYTICS & PERFORMANCE
             ================================================================= */}
          {activeTab === 'analytics' && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
              <div>
                <h2 className="text-2xl font-black font-display text-[#0B1C30]">Student Performance & Analytics</h2>
                <p className="text-[#64748B] text-xs font-medium">
                  Track your study accuracy, subject strengths, and licensing exam readiness index.
                </p>
              </div>

              {userAttempts.length === 0 ? (
                <div className="bg-white p-12 rounded-2xl border border-[#E5EEFF] text-center max-w-2xl mx-auto shadow-2xs">
                  <div className="w-14 h-14 rounded-2xl bg-[#EFF4FF] border border-[#E5EEFF] text-[#3853A4] flex items-center justify-center mx-auto mb-4">
                    <BarChart3 size={28} />
                  </div>
                  <h3 className="text-xl font-bold font-display text-[#0B1C30] mb-2">No Performance Records Yet</h3>
                  <p className="text-xs text-[#64748B] max-w-md mx-auto mb-6">
                    Complete mock test simulators or practice drills to generate your personalized performance breakdown and exam readiness score.
                  </p>
                  <button
                    onClick={() => setActiveTab('mocktests')}
                    className="px-6 py-2.5 bg-[#3853A4] hover:bg-[#2F4487] text-white text-xs font-bold rounded-xl cursor-pointer transition-all"
                  >
                    Start Practice Simulator
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-[#E5EEFF] shadow-2xs space-y-4">
                    <h3 className="text-base font-extrabold text-[#0B1C30] flex items-center gap-2">
                      <BarChart3 size={18} className="text-[#3853A4]" />
                      Recent Simulator Attempts
                    </h3>
                    <div className="divide-y divide-[#E5EEFF] tabular-nums">
                      {userAttempts.map((attempt, idx) => (
                        <div key={idx} className="py-3 flex items-center justify-between text-xs">
                          <div>
                            <span className="font-bold text-[#0B1C30] block">
                              {attempt.examTitle || attempt.mocktestTitle || attempt.testTitle || `Attempt #${idx + 1}`}
                            </span>
                            <span className="text-[11px] text-[#64748B]">
                              {attempt.completedAt ? new Date(attempt.completedAt).toLocaleDateString() : 'Completed'}
                            </span>
                          </div>
                          <div className="text-right">
                            <span
                              className={`font-black ${
                                (attempt.percentage ?? attempt.score ?? 0) >= 60 ? 'text-emerald-600' : 'text-amber-600'
                              }`}
                            >
                              {Math.round(attempt.percentage ?? attempt.score ?? 0)}%
                            </span>
                            <span className="block text-[10px] text-[#94A3B8]">
                              {(attempt.percentage ?? attempt.score ?? 0) >= 60 ? 'PASS' : 'RETRY'}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-white p-6 rounded-2xl border border-[#E5EEFF] shadow-2xs flex flex-col justify-between">
                    <div>
                      <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4 border border-emerald-100">
                        <BrainCircuit size={26} />
                      </div>
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-600 block mb-1">
                        Overall Simulator Average
                      </span>
                      <h3 className="text-3xl font-black text-[#0B1C30] mb-2 tabular-nums">
                        {Math.round(
                          userAttempts.reduce((acc, a) => acc + (a.percentage ?? a.score ?? 0), 0) / userAttempts.length
                        )}%
                      </h3>
                      <p className="text-[#64748B] text-xs font-medium leading-relaxed">
                        Calculated across your {userAttempts.length} completed simulator session{userAttempts.length > 1 ? 's' : ''}.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {/* =================================================================
              TAB 7: HANDOUTS & RECALL MATERIALS (RESOURCES)
             ================================================================= */}
          {activeTab === 'materials' && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
              <div>
                <h2 className="text-2xl font-black font-display text-[#0B1C30]">Study Handouts & Recall PDFs</h2>
                <p className="text-[#64748B] text-xs font-medium">
                  Download high-yield recall books, clinical summaries, and official exam syllabus guides.
                </p>
              </div>

              {STUDY_MATERIALS.length === 0 ? (
                <div className="bg-white p-12 rounded-2xl border border-[#E5EEFF] text-center max-w-2xl mx-auto shadow-2xs">
                  <div className="w-14 h-14 rounded-2xl bg-[#EFF4FF] border border-[#E5EEFF] text-[#3853A4] flex items-center justify-center mx-auto mb-4">
                    <FileText size={28} />
                  </div>
                  <h3 className="text-xl font-bold font-display text-[#0B1C30] mb-2">No Study Handouts Uploaded</h3>
                  <p className="text-xs text-[#64748B] max-w-md mx-auto">
                    There are currently no study recall booklets or PDF handouts uploaded. Check back soon or contact your course coordinator.
                  </p>
                </div>
              ) : (
                <div className="grid md:grid-cols-2 gap-6">
                  {STUDY_MATERIALS.map((mat, i) => (
                    <div
                      key={i}
                      className="bg-white p-6 rounded-2xl border border-[#E5EEFF] shadow-2xs flex items-center justify-between gap-4 hover:shadow-md transition-all"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-red-50 text-red-500 flex items-center justify-center font-black text-xs shrink-0 border border-red-100">
                          <FileText size={22} />
                        </div>
                        <div>
                          <span className="text-[10px] font-extrabold text-[#3853A4] uppercase tracking-wider block mb-0.5">
                            {mat.category}
                          </span>
                          <h4 className="font-extrabold text-[#0B1C30] text-sm mb-1">{mat.title}</h4>
                          <div className="flex items-center gap-2 text-xs text-[#64748B] font-medium">
                            <span>{mat.pages}</span>
                            <span>·</span>
                            <span>{mat.size}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          )}

        </div>

        {/* Minimal Workspace Footer Bar matching Lighthouse reference */}
        <footer className="w-full max-w-[1380px] mx-auto px-4 sm:px-8 py-4 border-t border-[#E5EEFF]/80 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] font-medium text-[#94A3B8]">
          <span>Promedo Global · Medical Licensing Preparation</span>
          <span className="tabular-nums">Academic Cycle 2025–2026</span>
        </footer>
      </div>

      {/* Edit Profile Modal Dialog */}
      <EditProfileModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        initialProfile={{
          uid: user?.uid,
          name: profileName || candidateName || 'Doctor',
          email: profileEmail || user?.email || '',
          phone: profilePhone,
          photoURL: profilePhoto,
          ...fullProfile
        }}
        onProfileUpdated={(updatedData) => {
          setFullProfile(prev => ({ ...prev, ...updatedData }));
          if (updatedData.name) {
            setProfileName(updatedData.name);
            setCandidateName(updatedData.name);
          }
          if (updatedData.phone) setProfilePhone(updatedData.phone);
          if (updatedData.photoURL !== undefined) setProfilePhoto(updatedData.photoURL);
        }}
      />

      {/* Upgrade Modal for Paid Mock Tests */}
      {selectedPaidTestForUpgrade && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="relative w-full max-w-2xl my-8"
          >
            <button
              onClick={() => setSelectedPaidTestForUpgrade(null)}
              className="absolute top-4 right-4 z-20 w-10 h-10 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X size={20} />
            </button>
            <PremiumUpgradeScreen
              moduleName={`Mock Test: ${selectedPaidTestForUpgrade?.title || 'Premium Simulator'}`}
              onBack={() => setSelectedPaidTestForUpgrade(null)}
              inline
            />
          </motion.div>
        </div>
      )}

    </div>
  );
};

export default Dashboard;
