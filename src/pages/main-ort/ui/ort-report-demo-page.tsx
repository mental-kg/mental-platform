import { useEffect, useState } from 'react';
import { Alert, LoadingState } from '@/shared/ui';
import { LocalExamRepository } from '../data/repositories';
import {
  demoCases,
  getDemoReportData,
  type DemoCase,
} from '../data/report-demo';
import type { ExamDefinition } from '../model/exam';
import type { AccessLevel } from '../model/report';
import { OrtReportPage } from './ort-report-page';

const examRepository = new LocalExamRepository();

export function OrtReportDemoPage() {
  const [exam, setExam] = useState<ExamDefinition | null>(null);
  const [error, setError] = useState(false);
  const [variant, setVariant] = useState<DemoCase>('ordinary');
  const [access, setAccess] = useState<AccessLevel>('free');
  useEffect(() => {
    let active = true;
    void examRepository
      .load()
      .then((data) => {
        if (active) setExam(data);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, []);
  if (error)
    return (
      <Alert
        variant="error"
        title="Не удалось загрузить демонстрационный отчёт"
      />
    );
  if (!exam) return <LoadingState text="Загружаем демонстрационный отчёт…" />;
  const data = getDemoReportData(exam, variant);
  return (
    <div className="report-demo-page">
      <div className="report-demo-controls">
        <strong>Dev: состояния отчёта</strong>
        <div role="group" aria-label="Демонстрационные попытки">
          {demoCases.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={variant === item.id}
              onClick={() => {
                setVariant(item.id);
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div role="group" aria-label="Уровень доступа">
          <button
            type="button"
            aria-pressed={access === 'free'}
            onClick={() => {
              setAccess('free');
            }}
          >
            Free
          </button>
          <button
            type="button"
            aria-pressed={access === 'premium'}
            onClick={() => {
              setAccess('premium');
            }}
          >
            Premium
          </button>
        </div>
      </div>
      <OrtReportPage
        key={`${variant}-${access}`}
        exam={exam}
        attempt={data.attempt}
        history={data.history}
        source="demo"
        initialAccess={access}
      />
    </div>
  );
}
