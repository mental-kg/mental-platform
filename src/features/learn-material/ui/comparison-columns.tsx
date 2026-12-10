import { MathText } from '@/shared/ui';
import './learn-material.css';

// Задание на сравнение без колонок не имеет смысла: рисуем их везде, где есть условие.
export function ComparisonColumns({
  a,
  b,
}: {
  a: string | null | undefined;
  b: string | null | undefined;
}) {
  if (a == null || b == null) return null;
  return (
    <dl className="learn-comparison">
      <div>
        <dt>Колонка А</dt>
        <dd>
          <MathText text={a} />
        </dd>
      </div>
      <div>
        <dt>Колонка Б</dt>
        <dd>
          <MathText text={b} />
        </dd>
      </div>
    </dl>
  );
}
