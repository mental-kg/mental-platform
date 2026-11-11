import { Link } from '@tanstack/react-router';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Clock3,
  MapPin,
  Pencil,
  Sparkles,
} from 'lucide-react';
import { type AccountPreview } from '@/entities/account-preview';
import { Avatar, Button } from '@/shared/ui';
import './preview-profile.css';

const number = new Intl.NumberFormat('ru-RU');

export function PreviewProfilePage({ data }: { data: AccountPreview }) {
  const { profile, stats, skills, achievements } = data;
  const unlocked = achievements.filter((achievement) => achievement.unlocked);

  return (
    <section className="ap-profile">
      <header className="ap-profile__heading">
        <div>
          <span className="ap-profile__eyebrow">Личный кабинет</span>
          <h1>Профиль</h1>
          <p>Ваш учебный путь и достижения</p>
        </div>
        <Button variant="outline" asChild>
          <Link to="/settings">
            <Pencil size={16} aria-hidden="true" /> Изменить профиль
          </Link>
        </Button>
      </header>

      <section className="ap-profile__identity" aria-label="Данные профиля">
        <div className="ap-profile__cover" aria-hidden="true" />
        <div className="ap-profile__identity-body">
          <div className="ap-profile__avatar">
            <Avatar name={profile.name} size={84} />
          </div>
          <div className="ap-profile__identity-main">
            <div className="ap-profile__identity-title">
              <div>
                <h2>{profile.name}</h2>
                <span className="ap-profile__username">
                  @{profile.username}
                </span>
              </div>
              <span className="ap-profile__grade">{profile.grade} класс</span>
            </div>
            <p className="ap-profile__bio">
              {profile.bio || 'Расскажите о себе в настройках профиля.'}
            </p>
            <div className="ap-profile__meta">
              {profile.city && (
                <span>
                  <MapPin size={16} aria-hidden="true" />
                  {profile.city}
                </span>
              )}
              {profile.goal && (
                <span>
                  <Sparkles size={16} aria-hidden="true" />
                  {profile.goal}
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="ap-profile__grid">
        <div className="ap-profile__main">
          <section
            className="ap-profile__card"
            aria-labelledby="ap-profile-skills-title"
          >
            <div className="ap-profile__section-head">
              <div>
                <span className="ap-profile__eyebrow">НАВЫКИ</span>
                <h2 id="ap-profile-skills-title">Что уже получается</h2>
              </div>
            </div>
            <div className="ap-profile__skills">
              {skills.length ? (
                skills.map((skill) => (
                  <div className="ap-profile__skill" key={skill.id}>
                    <div className="ap-profile__skill-label">
                      <span>{skill.name}</span>
                      <strong>{skill.value}%</strong>
                    </div>
                    <div
                      className="ap-profile__skill-track"
                      role="meter"
                      aria-label={skill.name}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={skill.value}
                    >
                      <span style={{ width: `${String(skill.value)}%` }} />
                    </div>
                  </div>
                ))
              ) : (
                <p className="ap-profile__empty">
                  Навыки появятся после занятий.
                </p>
              )}
            </div>
          </section>

          <section
            className="ap-profile__card"
            aria-labelledby="ap-profile-achievements-title"
          >
            <div className="ap-profile__section-head">
              <div>
                <span className="ap-profile__eyebrow">ДОСТИЖЕНИЯ</span>
                <h2 id="ap-profile-achievements-title">Ваши награды</h2>
              </div>
              <span className="ap-profile__section-note">
                {unlocked.length} из {achievements.length}
              </span>
            </div>
            {achievements.length ? (
              <div className="ap-profile__achievements">
                {achievements.map((achievement) => (
                  <article
                    className={`ap-profile__achievement${achievement.unlocked ? '' : ' ap-profile__achievement--locked'}`}
                    key={achievement.id}
                  >
                    <span className="ap-profile__achievement-icon">
                      <Award size={24} aria-hidden="true" />
                    </span>
                    <div>
                      <h3>{achievement.title}</h3>
                      <p>{achievement.description}</p>
                      <span>
                        {achievement.unlocked ? 'Получено' : 'Пока не получено'}
                      </span>
                    </div>
                    {achievement.unlocked && (
                      <CheckCircle2
                        className="ap-profile__achievement-check"
                        size={18}
                        aria-label="Получено"
                      />
                    )}
                  </article>
                ))}
              </div>
            ) : (
              <p className="ap-profile__empty">
                Награды появятся после первых занятий.
              </p>
            )}
          </section>
        </div>

        <aside className="ap-profile__aside" aria-label="Итоги обучения">
          <section className="ap-profile__card ap-profile__score">
            <span className="ap-profile__eyebrow">МОЙ РЕЗУЛЬТАТ</span>
            <div>
              <strong>{number.format(stats.score)}</strong>
              <span>баллов</span>
            </div>
            <p>Продолжайте учиться, чтобы увидеть свой рост.</p>
          </section>
          <section className="ap-profile__card ap-profile__facts">
            <h2>Учёба в цифрах</h2>
            <div>
              <span>
                <BookOpen size={19} aria-hidden="true" /> Уроков
              </span>
              <strong>{number.format(stats.lessons)}</strong>
            </div>
            <div>
              <span>
                <CheckCircle2 size={19} aria-hidden="true" /> Курсов
              </span>
              <strong>{number.format(stats.courses)}</strong>
            </div>
            <div>
              <span>
                <Clock3 size={19} aria-hidden="true" /> Минут
              </span>
              <strong>{number.format(stats.minutes)}</strong>
            </div>
          </section>
        </aside>
      </div>
    </section>
  );
}
