'use client';

import type { SaveTelegramCourseInput, TelegramCourse } from '@formula/shared';
import { useEffect, useState } from 'react';

import { AdminPageHeader } from '@/features/admin/components/admin-page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

import { telegramAdminApi } from '../api/telegram-admin-api';

const EMPTY: SaveTelegramCourseInput = {
  title: '',
  summary: '',
  audience: '',
  program: '',
  format: '',
  teacher: '',
  startInfo: '',
  duration: '',
  platformUrl: null,
  chatUrl: null,
  isPublished: false,
  sortOrder: 0,
};

function toInput(course: TelegramCourse): SaveTelegramCourseInput {
  return {
    title: course.title,
    summary: course.summary,
    audience: course.audience,
    program: course.program,
    format: course.format,
    teacher: course.teacher,
    startInfo: course.startInfo,
    duration: course.duration,
    platformUrl: course.platformUrl,
    chatUrl: course.chatUrl,
    isPublished: course.isPublished,
    sortOrder: course.sortOrder,
  };
}

/** Адмін-каталог комерційних курсів, який бачать гості Telegram-бота. */
export function TelegramCoursesAdminPage() {
  const [courses, setCourses] = useState<TelegramCourse[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [form, setForm] = useState<SaveTelegramCourseInput>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function refresh() {
    try {
      const result = await telegramAdminApi.courses();
      setCourses(result);
      setError('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не вдалося завантажити каталог');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void telegramAdminApi
      .courses()
      .then(setCourses)
      .catch((cause: unknown) =>
        setError(cause instanceof Error ? cause.message : 'Не вдалося завантажити каталог'),
      )
      .finally(() => setLoading(false));
  }, []);

  function change<K extends keyof SaveTelegramCourseInput>(
    key: K,
    value: SaveTelegramCourseInput[K],
  ) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function edit(course: TelegramCourse) {
    setSelectedId(course.id);
    setForm(toInput(course));
    setError('');
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (selectedId) await telegramAdminApi.updateCourse(selectedId, form);
      else await telegramAdminApi.createCourse(form);
      setSelectedId(null);
      setForm(EMPTY);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не вдалося зберегти курс');
    } finally {
      setSaving(false);
    }
  }

  async function remove(course: TelegramCourse) {
    if (!window.confirm(`Видалити курс «${course.title}»?`)) return;
    try {
      await telegramAdminApi.deleteCourse(course.id);
      if (selectedId === course.id) {
        setSelectedId(null);
        setForm(EMPTY);
      }
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не вдалося видалити курс');
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader title="Каталог курсів Telegram" />
      <p className="text-body-sm text-text-secondary max-w-3xl">
        Курси тут відображаються гостям у Telegram-боті. Ціни не показуються. Неопубліковані записи
        залишаються доступними лише команді.
      </p>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(22rem,0.8fr)]">
        <section className="flex flex-col gap-3" aria-label="Курси">
          {loading ? <p>Завантаження…</p> : null}
          {!loading && courses.length === 0 ? (
            <p className="text-text-secondary rounded-2xl border p-5">
              Каталог ще порожній. Додайте перший курс.
            </p>
          ) : null}
          {courses.map((course) => (
            <article
              key={course.id}
              className="bg-card border-border flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4"
            >
              <button
                type="button"
                className="min-w-0 flex-1 text-left"
                onClick={() => edit(course)}
              >
                <span className="block font-semibold">{course.title}</span>
                <span className="text-body-sm text-text-secondary">
                  {course.isPublished ? 'Опубліковано для бота' : 'Чернетка'}
                  {course.format ? ` · ${course.format}` : ''}
                </span>
              </button>
              <div className="flex gap-2">
                <Button type="button" variant="secondary" onClick={() => edit(course)}>
                  Редагувати
                </Button>
                <Button type="button" variant="ghost" onClick={() => void remove(course)}>
                  Видалити
                </Button>
              </div>
            </article>
          ))}
        </section>

        <form
          className="bg-card border-border flex flex-col gap-4 rounded-2xl border p-5"
          onSubmit={(event) => void save(event)}
        >
          <h2 className="text-h3">{selectedId ? 'Редагувати курс' : 'Новий курс'}</h2>
          <Field label="Назва курсу">
            <Input
              required
              maxLength={120}
              value={form.title}
              onChange={(e) => change('title', e.target.value)}
            />
          </Field>
          <Field label="Короткий опис">
            <Textarea
              maxLength={500}
              value={form.summary}
              onChange={(e) => change('summary', e.target.value)}
            />
          </Field>
          <Field label="Для кого">
            <Input
              maxLength={300}
              value={form.audience}
              onChange={(e) => change('audience', e.target.value)}
            />
          </Field>
          <Field label="Програма / теми">
            <Textarea
              maxLength={4000}
              value={form.program}
              onChange={(e) => change('program', e.target.value)}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Формат">
              <Input
                maxLength={120}
                value={form.format}
                onChange={(e) => change('format', e.target.value)}
              />
            </Field>
            <Field label="Викладач">
              <Input
                maxLength={120}
                value={form.teacher}
                onChange={(e) => change('teacher', e.target.value)}
              />
            </Field>
            <Field label="Старт / потік">
              <Input
                maxLength={180}
                value={form.startInfo}
                onChange={(e) => change('startInfo', e.target.value)}
              />
            </Field>
            <Field label="Тривалість">
              <Input
                maxLength={100}
                value={form.duration}
                onChange={(e) => change('duration', e.target.value)}
              />
            </Field>
          </div>
          <Field label="Посилання на навчальну платформу">
            <Input
              type="url"
              placeholder="https://…"
              value={form.platformUrl ?? ''}
              onChange={(e) => change('platformUrl', e.target.value || null)}
            />
          </Field>
          <Field label="Посилання на навчальний чат">
            <Input
              type="url"
              placeholder="https://…"
              value={form.chatUrl ?? ''}
              onChange={(e) => change('chatUrl', e.target.value || null)}
            />
          </Field>
          <Field label="Порядок у каталозі">
            <Input
              type="number"
              min={0}
              max={100000}
              value={form.sortOrder}
              onChange={(e) => change('sortOrder', Number(e.target.value))}
            />
          </Field>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.isPublished}
              onChange={(e) => change('isPublished', e.target.checked)}
            />{' '}
            Показувати у Telegram-боті
          </label>
          {error ? (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={saving}>
              {saving ? 'Збереження…' : selectedId ? 'Зберегти зміни' : 'Додати курс'}
            </Button>
            {selectedId ? (
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setSelectedId(null);
                  setForm(EMPTY);
                }}
              >
                Скасувати редагування
              </Button>
            ) : null}
          </div>
        </form>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label>{label}</Label>
      {children}
    </div>
  );
}
