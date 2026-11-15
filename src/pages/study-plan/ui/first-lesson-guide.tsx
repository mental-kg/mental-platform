import { X } from 'lucide-react';
import { MikiSays } from '@/shared/ui/miki-onboarding';
import { firstLessonCopy } from '../model/copy.ru';

export function FirstLessonGuide({
  name,
  onDismiss,
}: {
  name: string | null | undefined;
  onDismiss: () => void;
}) {
  return (
    <MikiSays
      text={firstLessonCopy.greeting(name)}
      layout="side"
      intro="hello"
      size={90}
      className="plan-first-lesson-guide"
    >
      <button
        className="plan-first-lesson-guide__dismiss"
        type="button"
        onClick={onDismiss}
        aria-label={firstLessonCopy.dismiss}
      >
        <X size={17} aria-hidden="true" />
      </button>
    </MikiSays>
  );
}
