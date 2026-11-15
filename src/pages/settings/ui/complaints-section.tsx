import { useQuery } from '@tanstack/react-query';
import { complaintsOptions } from '@/entities/complaint';
import { Button } from '@/shared/ui';

const statuses = {
  new: 'Новое',
  in_progress: 'В работе',
  fixed: 'Исправлено',
  rejected: 'Отклонено',
};

export function ComplaintsSection() {
  const query = useQuery(complaintsOptions());
  return (
    <section id="reports" className="settings-section">
      <h2>Мои сообщения об ошибках</h2>
      {query.isPending ? (
        <p role="status">Загружаем сообщения…</p>
      ) : !query.data ? (
        <>
          <p role="alert">Не удалось загрузить сообщения.</p>
          <Button variant="outline" onClick={() => void query.refetch()}>
            Повторить
          </Button>
        </>
      ) : query.data.items.length ? (
        <ul className="settings-reports">
          {query.data.items.map((item) => (
            <li key={item.id}>
              <strong>{statuses[item.status]}</strong>
              <p>{item.text}</p>
              {item.reply && <p>Ответ команды. {item.reply}</p>}
            </li>
          ))}
        </ul>
      ) : (
        <p>Вы ещё не отправляли сообщений об ошибках.</p>
      )}
    </section>
  );
}
