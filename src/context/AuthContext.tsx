import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  User,
  signOut,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  setPersistence,
  inMemoryPersistence
} from 'firebase/auth';
import {
  auth,
  db,
  createGoogleAuthProvider,
  popupRedirectResolver,
  ensureAuthPersistence
} from '../lib/firebase';
import { doc, getDoc, setDoc, onSnapshot } from 'firebase/firestore';
import { recordCandidateLogin } from '../lib/userLogins';

export type UserRole = 'admin' | 'user' | 'student';
export type PaymentStatus = 'PAID' | 'UNPAID';
export type AccessStatus = 'ACTIVE' | 'LOCKED';

export interface GoogleSignInOptions {
  defaultRole?: 'user' | 'student';
  examPreparingFor?: string;
  phone?: string;
  source?: string;
}

export interface EmailSignUpPayload {
  name: string;
  email: string;
  password: string;
  phone: string;
  examPreparingFor: string;
}

interface AuthContextType {
  user: User | null;
  userName: string;
  userPhone: string;
  role: UserRole;
  isStudent: boolean;
  loading: boolean;
  isAdmin: boolean;
  isPaid: boolean;
  paymentStatus: PaymentStatus;
  accessStatus: AccessStatus;
  paymentActivatedAt?: string;
  signInWithEmail: (email: string, password: string, rememberMe?: boolean) => Promise<User>;
  signUpWithEmail: (payload: EmailSignUpPayload) => Promise<User>;
  signInWithGoogle: (options?: GoogleSignInOptions) => Promise<User>;
  signInWithGoogleRedirect: (options?: GoogleSignInOptions) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  userName: '',
  userPhone: '',
  role: 'user',
  isStudent: false,
  loading: true,
  isAdmin: false,
  isPaid: false,
  paymentStatus: 'UNPAID',
  accessStatus: 'LOCKED',
  paymentActivatedAt: undefined,
  signInWithEmail: async () => {
    throw new Error('AuthProvider not initialized');
  },
  signUpWithEmail: async () => {
    throw new Error('AuthProvider not initialized');
  },
  signInWithGoogle: async () => {
    throw new Error('AuthProvider not initialized');
  },
  signInWithGoogleRedirect: async () => {
    throw new Error('AuthProvider not initialized');
  },
  sendPasswordReset: async () => {
    throw new Error('AuthProvider not initialized');
  },
  logout: async () => {}
});

const STORAGE_ERR_MARKERS = ['disk', 'indexeddb', 'internal-error', 'file_error_no_space', 'quota'];

function isStorageQuotaError(err: any): boolean {
  const msg = (err?.message || String(err || '')).toLowerCase();
  return STORAGE_ERR_MARKERS.some(marker => msg.includes(marker));
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [userName, setUserName] = useState<string>('');
  const [userPhone, setUserPhone] = useState<string>('');
  const [role, setRole] = useState<UserRole>('user');
  const [isStudent, setIsStudent] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isPaid, setIsPaid] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('UNPAID');
  const [accessStatus, setAccessStatus] = useState<AccessStatus>('LOCKED');
  const [paymentActivatedAt, setPaymentActivatedAt] = useState<string | undefined>(undefined);

  // Prevents onAuthStateChanged from racing to create a skeleton users/{uid} doc
  // while signUpWithEmail, signInWithEmail, or signInWithGoogle is writing the complete profile.
  const authOperationInProgressRef = useRef(false);

  const syncUserProfileDocument = async (
    firebaseUser: User,
    options?: {
      defaultRole?: 'user' | 'student';
      name?: string;
      phone?: string;
      examPreparingFor?: string;
      authProvider?: 'google' | 'email_password';
      source?: string;
    }
  ) => {
    const userDocRef = doc(db, 'users', firebaseUser.uid);
    const isBootstrapAdmin = firebaseUser.email?.toLowerCase() === 'live.rafick@gmail.com';
    const localPhone = typeof window !== 'undefined' ? (localStorage.getItem('promedo_user_phone') || '') : '';
    const localExam = typeof window !== 'undefined' ? (localStorage.getItem('promedo_user_exam') || '') : '';
    const emailPrefix = firebaseUser.email ? firebaseUser.email.split('@')[0] : '';

    let resolvedPhone = (options?.phone || firebaseUser.phoneNumber || localPhone || '').trim();
    let resolvedName = (options?.name || firebaseUser.displayName || emailPrefix || 'Candidate').trim() || 'Candidate';
    let resolvedExam = (options?.examPreparingFor || localExam || 'DHA (Dubai Health Authority)').trim();
    const now = new Date().toISOString();

    try {
      const userSnap = await getDoc(userDocRef);
      if (!userSnap.exists()) {
        const resolvedRole: UserRole = isBootstrapAdmin ? 'admin' : (options?.defaultRole || 'user');
        const initialPaid = isBootstrapAdmin;
        const provider =
          options?.authProvider ||
          (firebaseUser.providerData?.[0]?.providerId === 'google.com' ? 'google' : 'email_password');

        await setDoc(userDocRef, {
          uid: firebaseUser.uid,
          name: resolvedName,
          email: firebaseUser.email || '',
          role: resolvedRole,
          authProvider: provider,
          paymentStatus: initialPaid ? 'PAID' : 'UNPAID',
          accessStatus: initialPaid ? 'ACTIVE' : 'LOCKED',
          createdAt: now,
          updatedAt: now,
          photoURL: firebaseUser.photoURL || '',
          mockTestsTaken: 0,
          questionsAttempted: 0,
          averageScore: 0,
          bestScore: 0,
          ...(resolvedPhone ? { phone: resolvedPhone } : {}),
          ...(resolvedExam ? { examPreparingFor: resolvedExam } : {})
        });

        setRole(resolvedRole);
        setIsAdmin(resolvedRole === 'admin');
        setIsStudent(resolvedRole === 'student' || resolvedRole === 'admin');
        setIsPaid(initialPaid);
        setPaymentStatus(initialPaid ? 'PAID' : 'UNPAID');
        setAccessStatus(initialPaid ? 'ACTIVE' : 'LOCKED');
      } else {
        const uData = userSnap.data();
        if (uData?.phone) resolvedPhone = uData.phone;
        if (uData?.name && uData.name !== 'Doctor') resolvedName = uData.name;
        if (uData?.examPreparingFor) resolvedExam = uData.examPreparingFor;

        const existingRole: UserRole = isBootstrapAdmin || uData?.role === 'admin'
          ? 'admin'
          : uData?.role === 'student'
            ? 'student'
            : 'user';

        // Safely backfill missing non-privileged profile fields while respecting firestore.rules
        const needsBackfill =
          (!uData?.photoURL && !!firebaseUser.photoURL) ||
          (!uData?.phone && !!resolvedPhone) ||
          (!uData?.name && !!resolvedName) ||
          (!uData?.email && !!firebaseUser.email) ||
          (!uData?.role);

        if (needsBackfill) {
          await setDoc(
            userDocRef,
            {
              name: (uData?.name && String(uData.name).trim()) || resolvedName,
              email: uData?.email || firebaseUser.email || '',
              role: uData?.role || existingRole,
              ...(firebaseUser.photoURL && !uData?.photoURL ? { photoURL: firebaseUser.photoURL } : {}),
              ...(resolvedPhone && !uData?.phone ? { phone: resolvedPhone } : {}),
              updatedAt: now
            },
            { merge: true }
          ).catch((err) => {
            console.warn('[Auth] Optional profile backfill skipped:', err);
          });
        }
      }
    } catch (firestoreErr) {
      console.warn('[Auth] Firestore profile sync warning:', firestoreErr);
    }

    setUserName(resolvedName);
    if (resolvedPhone) {
      setUserPhone(resolvedPhone);
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('promedo_user_phone', resolvedPhone);
        } catch (_) {}
      }
    }

    try {
      await recordCandidateLogin({
        name: resolvedName,
        phone: resolvedPhone,
        email: firebaseUser.email || '',
        examPreparingFor: resolvedExam,
        source: options?.source || 'Portal Account Login'
      });
    } catch (logErr) {
      console.warn('[Auth] Could not record candidate login:', logErr);
    }
  };

  useEffect(() => {
    let unsubscribeDoc: (() => void) | null = null;

    // Complete any pending Google redirect login (if triggered as fallback)
    getRedirectResult(auth, popupRedirectResolver)
      .then(async (redirectResult) => {
        if (redirectResult?.user) {
          authOperationInProgressRef.current = true;
          try {
            let redirectMeta: GoogleSignInOptions | undefined;
            try {
              const rawMeta = sessionStorage.getItem('promedo_google_redirect_meta');
              if (rawMeta) {
                redirectMeta = JSON.parse(rawMeta);
                sessionStorage.removeItem('promedo_google_redirect_meta');
              }
            } catch (_) {}

            await syncUserProfileDocument(redirectResult.user, {
              defaultRole: redirectMeta?.defaultRole || 'user',
              phone: redirectMeta?.phone,
              examPreparingFor: redirectMeta?.examPreparingFor,
              authProvider: 'google',
              source: redirectMeta?.source || 'Google Auth Redirect'
            });
          } finally {
            authOperationInProgressRef.current = false;
          }
        }
      })
      .catch((err) => {
        if (err?.code && err.code !== 'auth/no-auth-event') {
          console.warn('[Auth] Google redirect completion warning:', err);
        }
      });

    const unsubscribeAuth = onAuthStateChanged(auth, async (currentUser) => {
      if (unsubscribeDoc) {
        unsubscribeDoc();
        unsubscribeDoc = null;
      }

      setUser(currentUser);

      if (!currentUser) {
        setIsAdmin(false);
        setIsStudent(false);
        setRole('user');
        setUserName('');
        setUserPhone('');
        setIsPaid(false);
        setPaymentStatus('UNPAID');
        setAccessStatus('LOCKED');
        setPaymentActivatedAt(undefined);
        setLoading(false);
        return;
      }

      const isBootstrapAdmin = currentUser.email?.toLowerCase() === 'live.rafick@gmail.com';
      const userDocRef = doc(db, 'users', currentUser.uid);

      // Real-time snapshot listener on the user's Firestore document
      unsubscribeDoc = onSnapshot(
        userDocRef,
        async (docSnap) => {
          try {
            if (docSnap.exists()) {
              const userData = docSnap.data();
              const resolvedRole: UserRole =
                isBootstrapAdmin || userData?.role === 'admin'
                  ? 'admin'
                  : userData?.role === 'student'
                    ? 'student'
                    : 'user';

              setRole(resolvedRole);
              setIsAdmin(resolvedRole === 'admin');
              setIsStudent(resolvedRole === 'student' || resolvedRole === 'admin');

              // Resolve Payment & Access Status
              const isUserAdmin = isBootstrapAdmin || resolvedRole === 'admin';
              const isStudentPaid = isUserAdmin || userData?.paymentStatus === 'PAID';
              setIsPaid(isStudentPaid);
              setPaymentStatus(isStudentPaid ? 'PAID' : 'UNPAID');
              setAccessStatus(isStudentPaid ? 'ACTIVE' : 'LOCKED');
              setPaymentActivatedAt(userData?.paymentActivatedAt || undefined);

              // Resolve candidate display name
              const storedName = userData?.name;
              const authName = currentUser.displayName;
              const emailPrefix = currentUser.email ? currentUser.email.split('@')[0] : '';
              const resolvedName =
                storedName && storedName !== 'Doctor'
                  ? storedName
                  : authName || storedName || emailPrefix || 'Candidate';
              setUserName(resolvedName);

              // Resolve phone number
              const resolvedPhone =
                userData?.phone ||
                userData?.phoneNumber ||
                userData?.mobile ||
                userData?.whatsapp ||
                userData?.contactNumber ||
                currentUser.phoneNumber ||
                '';
              if (resolvedPhone) {
                setUserPhone(resolvedPhone);
                if (typeof window !== 'undefined') {
                  try {
                    localStorage.setItem('promedo_user_phone', resolvedPhone);
                  } catch (_) {}
                }
              } else if (typeof window !== 'undefined') {
                const localPhone = localStorage.getItem('promedo_user_phone') || '';
                if (localPhone) {
                  setUserPhone(localPhone);
                  setDoc(userDocRef, { phone: localPhone }, { merge: true }).catch(() => {});
                }
              }
            } else if (!authOperationInProgressRef.current) {
              // Existing Firebase Auth session without a Firestore profile yet
              const initialRole: UserRole = isBootstrapAdmin ? 'admin' : 'user';
              setRole(initialRole);
              setIsAdmin(initialRole === 'admin');
              setIsStudent(initialRole === 'admin');
              const initialPaid = isBootstrapAdmin;
              setIsPaid(initialPaid);
              setPaymentStatus(initialPaid ? 'PAID' : 'UNPAID');
              setAccessStatus(initialPaid ? 'ACTIVE' : 'LOCKED');

              const defaultName =
                currentUser.displayName ||
                (currentUser.email ? currentUser.email.split('@')[0] : 'Candidate') ||
                'Candidate';
              setUserName(defaultName);

              try {
                const localPhone = typeof window !== 'undefined' ? (localStorage.getItem('promedo_user_phone') || '') : '';
                const localExam = typeof window !== 'undefined' ? (localStorage.getItem('promedo_user_exam') || '') : '';
                if (localPhone) setUserPhone(localPhone);
                const providerId =
                  currentUser.providerData?.[0]?.providerId === 'google.com' ? 'google' : 'email_password';
                await setDoc(
                  userDocRef,
                  {
                    uid: currentUser.uid,
                    name: defaultName,
                    email: currentUser.email || '',
                    role: initialRole,
                    authProvider: providerId,
                    paymentStatus: initialPaid ? 'PAID' : 'UNPAID',
                    accessStatus: initialPaid ? 'ACTIVE' : 'LOCKED',
                    createdAt: new Date().toISOString(),
                    photoURL: currentUser.photoURL || '',
                    mockTestsTaken: 0,
                    questionsAttempted: 0,
                    averageScore: 0,
                    bestScore: 0,
                    ...(localPhone ? { phone: localPhone } : {}),
                    ...(localExam ? { examPreparingFor: localExam } : {})
                  },
                  { merge: true }
                );
              } catch (err) {
                console.warn('Could not create initial user record in Firestore:', err);
              }
            }
          } catch (error) {
            console.error('Auth snapshot processing error:', error);
          } finally {
            setLoading(false);
          }
        },
        (snapshotErr) => {
          console.warn('User doc listener error:', snapshotErr);
          const fallbackRole: UserRole = isBootstrapAdmin ? 'admin' : 'user';
          setRole(fallbackRole);
          setIsAdmin(fallbackRole === 'admin');
          setIsStudent(fallbackRole === 'admin');
          setIsPaid(isBootstrapAdmin);
          setPaymentStatus(isBootstrapAdmin ? 'PAID' : 'UNPAID');
          setAccessStatus(isBootstrapAdmin ? 'ACTIVE' : 'LOCKED');
          setLoading(false);
        }
      );
    });

    return () => {
      if (unsubscribeDoc) unsubscribeDoc();
      unsubscribeAuth();
    };
  }, []);

  const signInWithEmail = async (email: string, password: string, rememberMe = true): Promise<User> => {
    const normalizedEmail = email.trim();
    authOperationInProgressRef.current = true;
    try {
      await ensureAuthPersistence(rememberMe);
      let userCred;
      try {
        userCred = await signInWithEmailAndPassword(auth, normalizedEmail, password);
      } catch (authErr: any) {
        if (isStorageQuotaError(authErr)) {
          console.warn('[Auth] Storage quota issue encountered, retrying with inMemoryPersistence...');
          await setPersistence(auth, inMemoryPersistence);
          userCred = await signInWithEmailAndPassword(auth, normalizedEmail, password);
        } else {
          throw authErr;
        }
      }

      if (userCred.user) {
        await syncUserProfileDocument(userCred.user, {
          defaultRole: 'user',
          authProvider: 'email_password',
          source: 'Portal Account Login'
        });
      }

      return userCred.user;
    } finally {
      authOperationInProgressRef.current = false;
    }
  };

  const signUpWithEmail = async (payload: EmailSignUpPayload): Promise<User> => {
    const trimmedName = payload.name.trim();
    const normalizedEmail = payload.email.trim().toLowerCase();
    const fullPhone = payload.phone.trim();
    const examPreparingFor = payload.examPreparingFor.trim() || 'DHA (Dubai Health Authority)';

    try {
      if (fullPhone) localStorage.setItem('promedo_user_phone', fullPhone);
      if (trimmedName) localStorage.setItem('promedo_user_name', trimmedName);
      if (examPreparingFor) localStorage.setItem('promedo_user_exam', examPreparingFor);
    } catch (_) {}

    authOperationInProgressRef.current = true;
    try {
      await ensureAuthPersistence(true);
      let userCredential;
      try {
        userCredential = await createUserWithEmailAndPassword(auth, normalizedEmail, payload.password);
      } catch (authErr: any) {
        if (isStorageQuotaError(authErr)) {
          console.warn('[Auth] Registration storage quota issue caught, retrying with inMemoryPersistence...');
          await setPersistence(auth, inMemoryPersistence);
          userCredential = await createUserWithEmailAndPassword(auth, normalizedEmail, payload.password);
        } else {
          throw authErr;
        }
      }

      try {
        await updateProfile(userCredential.user, {
          displayName: trimmedName
        });
      } catch (profileErr) {
        console.warn('Could not set displayName on auth user:', profileErr);
      }

      await syncUserProfileDocument(userCredential.user, {
        defaultRole: 'student',
        name: trimmedName,
        phone: fullPhone,
        examPreparingFor,
        authProvider: 'email_password',
        source: 'Candidate Student Portal Registration'
      });

      return userCredential.user;
    } finally {
      authOperationInProgressRef.current = false;
    }
  };

  const signInWithGoogle = async (options?: GoogleSignInOptions): Promise<User> => {
    const provider = createGoogleAuthProvider();
    authOperationInProgressRef.current = true;
    try {
      await ensureAuthPersistence(true);
      let result;
      try {
        result = await signInWithPopup(auth, provider, popupRedirectResolver);
      } catch (gErr: any) {
        if (isStorageQuotaError(gErr)) {
          console.warn('[Auth] Google sign-in storage quota issue caught, retrying with inMemoryPersistence...');
          await setPersistence(auth, inMemoryPersistence);
          result = await signInWithPopup(auth, provider, popupRedirectResolver);
        } else {
          throw gErr;
        }
      }

      const signedInUser = result.user;
      if (signedInUser) {
        await syncUserProfileDocument(signedInUser, {
          defaultRole: options?.defaultRole || 'user',
          phone: options?.phone,
          examPreparingFor: options?.examPreparingFor,
          authProvider: 'google',
          source: options?.source || 'Google Auth Login'
        });
      }

      return signedInUser;
    } finally {
      authOperationInProgressRef.current = false;
    }
  };

  const signInWithGoogleRedirect = async (options?: GoogleSignInOptions): Promise<void> => {
    const provider = createGoogleAuthProvider();
    try {
      sessionStorage.setItem('promedo_google_redirect_meta', JSON.stringify(options || {}));
    } catch (_) {}
    await ensureAuthPersistence(true);
    await signInWithRedirect(auth, provider, popupRedirectResolver);
  };

  const sendPasswordReset = async (email: string): Promise<void> => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const logout = async () => {
    await signOut(auth);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        userName,
        userPhone,
        role,
        isStudent,
        loading,
        isAdmin,
        isPaid,
        paymentStatus,
        accessStatus,
        paymentActivatedAt,
        signInWithEmail,
        signUpWithEmail,
        signInWithGoogle,
        signInWithGoogleRedirect,
        sendPasswordReset,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
