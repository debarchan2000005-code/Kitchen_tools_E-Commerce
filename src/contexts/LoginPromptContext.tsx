import { createContext, useContext, useState, ReactNode } from 'react';
import { UserCircle } from 'lucide-react';

interface LoginPromptContextType {
  showLoginPrompt: (message: string) => void;
  hideLoginPrompt: () => void;
}

const LoginPromptContext = createContext<LoginPromptContextType | undefined>(
  undefined
);

export function LoginPromptProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [message, setMessage] = useState('');

  const showLoginPrompt = (text: string) => {
    setMessage(text);
    setIsOpen(true);
  };

  const hideLoginPrompt = () => setIsOpen(false);

  return (
    <LoginPromptContext.Provider value={{ showLoginPrompt, hideLoginPrompt }}>
      {children}

      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-primary-50">
                <UserCircle className="h-7 w-7 text-primary-600" />
              </div>

              <h2 className="text-xl font-bold text-gray-900">
                Login to Your Account
              </h2>

              <p className="mt-2 text-sm text-gray-600">
                {message} You can log in or continue browsing as a guest.
              </p>
            </div>

            <div className="mt-6 flex flex-col gap-3">
              <button
                onClick={() => {
                  setIsOpen(false);
                  window.location.href = '/login';
                }}
                className="w-full rounded-lg bg-primary-600 px-4 py-3 font-semibold text-white hover:bg-primary-700"
              >
                Login
              </button>

              <button
                onClick={hideLoginPrompt}
                className="w-full rounded-lg border border-gray-300 px-4 py-3 font-semibold text-gray-700 hover:bg-gray-50"
              >
                Continue Without Login
              </button>
            </div>
          </div>
        </div>
      )}
    </LoginPromptContext.Provider>
  );
}

export function useLoginPrompt() {
  const context = useContext(LoginPromptContext);

  if (!context) {
    throw new Error('useLoginPrompt must be used within LoginPromptProvider');
  }

  return context;
}