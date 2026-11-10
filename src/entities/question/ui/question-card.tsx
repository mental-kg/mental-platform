import { ChoiceCard } from '@/shared/ui';
import type { Question } from '../model/schema';
interface Props {
  question: Question;
  selected: string | undefined;
  disabled?: boolean;
  onSelect: (optionId: string) => void;
}
export function QuestionCard({
  question,
  selected,
  disabled = false,
  onSelect,
}: Props) {
  return (
    <fieldset disabled={disabled} className="question-options">
      <legend className="question-prompt">{question.prompt}</legend>
      {question.options.map((option, index) => (
        <ChoiceCard
          key={option.id}
          name={question.id}
          value={option.id}
          checked={selected === option.id}
          onChange={() => {
            onSelect(option.id);
          }}
          marker={String.fromCharCode(1040 + index)}
          label={option.text}
        />
      ))}
    </fieldset>
  );
}
