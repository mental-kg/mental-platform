import { Component, type ReactNode } from 'react';
import { ErrorState } from './states';
export class ErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    window.dispatchEvent(new Event('mental:unexpected-error'));
  }
  render() {
    return this.state.failed ? (
      <ErrorState
        error="Ошибка интерфейса. Обновите страницу; ранее сохранённые ответы останутся на устройстве."
        onRetry={() => {
          window.location.reload();
        }}
      />
    ) : (
      this.props.children
    );
  }
}
