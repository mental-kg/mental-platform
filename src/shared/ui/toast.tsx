import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import './toast.css';
type Message = { text: string; action?: ReactNode };
const Toast = createContext<(message: Message) => void>(() => {});
export function useToast() {
  return useContext(Toast);
}
export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<Message>();
  useEffect(() => {
    if (!message) return;
    const expires = window.setTimeout(() => {
      setMessage(undefined);
    }, 6500);
    return () => {
      window.clearTimeout(expires);
    };
  }, [message]);
  return (
    <Toast.Provider value={setMessage}>
      {children}
      {message && (
        <div className="ui-toast" role="status">
          <span>{message.text}</span>
          {message.action}
        </div>
      )}
    </Toast.Provider>
  );
}
