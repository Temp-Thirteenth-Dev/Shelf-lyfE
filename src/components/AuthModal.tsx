import { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { Loader2, Mail, Sparkles, X } from 'lucide-react';
import { auth, googleProvider, isFirebaseConfigured } from '../services/firebase';

interface AuthModalProps {
  onClose: () => void;
}

export function AuthModal({ onClose }: AuthModalProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    if (!auth || !googleProvider) return;
    setLoading(true);
    setError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth) return;
    setLoading(true);
    setError(null);
    try {
      if (mode === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        if (name.trim()) {
          await updateProfile(cred.user, { displayName: name.trim() });
        }
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
      <div className="relative w-full max-w-md rounded-2xl border border-[#d6c4ae] bg-[#fbf7f0] p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-1.5 text-[#6b5748] hover:bg-[#efe6d8] transition cursor-pointer"
          aria-label="Close auth modal"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="space-y-1.5 mb-5">
          <h2 className="font-spine-serif text-xl font-bold text-[#2d221b]">
            {isFirebaseConfigured ? 'Sign in to Shelf-Lyfe' : 'Local Demo Mode Active'}
          </h2>
          <p className="text-xs text-[#6b5748]">
            {isFirebaseConfigured
              ? 'Sync your cozy bookshelf and browse friends’ shelves across devices.'
              : 'Firebase keys are not set yet, so Shelf-Lyfe is running in instant Local Demo Mode with localStorage persistence.'}
          </p>
        </div>

        {!isFirebaseConfigured ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950 space-y-2">
              <div className="flex items-center gap-2 font-semibold">
                <Sparkles className="h-4 w-4 text-amber-700" />
                <span>Ready for Firebase Spark (100% Free)</span>
              </div>
              <p className="leading-relaxed">
                To enable real Google & Email/Password accounts and live friend shelves, add your{' '}
                <code className="rounded bg-amber-100 px-1 py-0.5">VITE_FIREBASE_*</code>{' '}
                keys to <code className="rounded bg-amber-100 px-1 py-0.5">.env.local</code> as shown in{' '}
                <code className="rounded bg-amber-100 px-1 py-0.5">README.md</code>.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-xl bg-[#7a4b2a] py-2.5 text-xs font-semibold text-amber-50 hover:bg-[#653c20] transition cursor-pointer"
            >
              Continue in Demo Mode
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#d6c4ae] bg-white py-2.5 text-xs font-semibold text-[#2d221b] shadow-sm hover:bg-[#f4ece0] transition cursor-pointer"
            >
              <span className="font-bold text-amber-800">G</span>
              Continue with Google
            </button>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-[#e5d9c7]" />
              <span className="mx-3 text-[11px] uppercase tracking-wider text-[#8c7765]">
                or email
              </span>
              <div className="flex-grow border-t border-[#e5d9c7]" />
            </div>

            <form onSubmit={handleEmailAuth} className="space-y-3">
              {mode === 'signup' && (
                <div>
                  <label className="block text-xs font-medium text-[#4a392d] mb-1">
                    Display Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Maya Lin"
                    className="w-full rounded-xl border border-[#dccdb9] bg-white px-3 py-2 text-sm text-[#2d221b] focus:border-amber-700 focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#4a392d] mb-1">
                  Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="reader@example.com"
                  className="w-full rounded-xl border border-[#dccdb9] bg-white px-3 py-2 text-sm text-[#2d221b] focus:border-amber-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4a392d] mb-1">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full rounded-xl border border-[#dccdb9] bg-white px-3 py-2 text-sm text-[#2d221b] focus:border-amber-700 focus:outline-none"
                />
              </div>

              {error && (
                <p className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#7a4b2a] py-2.5 text-xs font-semibold text-amber-50 shadow hover:bg-[#653c20] disabled:opacity-60 transition cursor-pointer"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Mail className="h-4 w-4" />
                )}
                {mode === 'signin' ? 'Sign In' : 'Create Account'}
              </button>
            </form>

            <p className="text-center text-xs text-[#6b5748]">
              {mode === 'signin' ? "Don't have a shelf yet? " : 'Already have a shelf? '}
              <button
                type="button"
                onClick={() => {
                  setMode(mode === 'signin' ? 'signup' : 'signin');
                  setError(null);
                }}
                className="font-semibold text-[#7a4b2a] hover:underline cursor-pointer"
              >
                {mode === 'signin' ? 'Sign Up' : 'Sign In'}
              </button>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
