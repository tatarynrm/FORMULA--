import type {
  DictionaryEntry,
  DictionaryKind,
  FolderGroup,
  FolderPreset,
  SavedQuestionItem,
  SavedTopicItem,
  TestCollection,
  UserFolder,
} from '@formula/shared';
import { Injectable } from '@nestjs/common';

import { DatabaseService } from '../database/database.service.js';

/**
 * Тест `t` можна показати користувачу `$1` (`$2`: чи він адмін): він опублікований, а для тесту
 * підтеми ще й опублікований увесь ланцюжок, а підтема безкоштовна або надана.
 */
const VISIBLE_TEST = `
  t.status = 'published' AND (t.collection <> 'subtopic' OR $2::boolean OR EXISTS (
    SELECT 1 FROM subtopics s
    JOIN topics tp ON tp.id = s.topic_id AND tp.status = 'published'
    JOIN subjects sj ON sj.id = tp.subject_id AND sj.status = 'published'
    WHERE s.id = t.subtopic_id AND s.status = 'published'
      AND (s.is_free OR t.is_free OR has_subtopic_access($1, s.id))
  ))`;

const TOPIC_TESTS = `
  SELECT count(*) FROM tests t
  WHERE t.collection = 'base' AND t.status = 'published'`;

interface FolderRow {
  id: string;
  group_key: FolderGroup;
  name: string;
}

const toFolder = (row: FolderRow): UserFolder => ({
  id: row.id,
  group: row.group_key,
  name: row.name,
});

/** Папки, збережені елементи та списки, якими керує команда. */
@Injectable()
export class StudyRepository {
  constructor(private readonly database: DatabaseService) {}

  // ---- Папки ----

  async listFolders(userId: string): Promise<UserFolder[]> {
    const rows = await this.database.query<FolderRow>(
      'SELECT id, group_key, name FROM user_folders WHERE user_id = $1 ORDER BY group_key, name',
      [userId],
    );
    return rows.map(toFolder);
  }

  async countFolders(userId: string): Promise<number> {
    const row = await this.database.queryOne<{ count: string }>(
      'SELECT count(*) AS count FROM user_folders WHERE user_id = $1',
      [userId],
    );
    return Number(row?.count ?? 0);
  }

  async ownsFolder(userId: string, folderId: string): Promise<boolean> {
    return (
      (await this.database.queryOne(
        'SELECT 1 AS ok FROM user_folders WHERE id = $1 AND user_id = $2',
        [folderId, userId],
      )) !== null
    );
  }

  async findFolder(userId: string, group: FolderGroup, name: string): Promise<string | null> {
    const row = await this.database.queryOne<{ id: string }>(
      `SELECT id FROM user_folders
       WHERE user_id = $1 AND group_key = $2 AND lower(name) = lower($3)`,
      [userId, group, name],
    );
    return row?.id ?? null;
  }

  async createFolder(userId: string, group: FolderGroup, name: string): Promise<string> {
    // Два швидкі кліки можуть змагатися: другий отримає папку першого.
    const row = await this.database.queryOne<{ id: string }>(
      `INSERT INTO user_folders (user_id, group_key, name) VALUES ($1, $2, $3)
       ON CONFLICT (user_id, group_key, name) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
      [userId, group, name],
    );
    if (!row) throw new Error('INSERT INTO user_folders returned no row');
    return row.id;
  }

  async renameFolder(userId: string, folderId: string, name: string): Promise<boolean> {
    const rows = await this.database.query(
      'UPDATE user_folders SET name = $3 WHERE id = $1 AND user_id = $2 RETURNING id',
      [folderId, userId, name],
    );
    return rows.length > 0;
  }

  /** Елементи всередині лишаються збереженими, просто без папки. */
  async deleteFolder(userId: string, folderId: string): Promise<void> {
    await this.database.query('DELETE FROM user_folders WHERE id = $1 AND user_id = $2', [
      folderId,
      userId,
    ]);
  }

  // ---- Збережені елементи ----

  async saveTest(userId: string, testId: string, folderId: string | null): Promise<void> {
    await this.database.query(
      `INSERT INTO favorites (user_id, test_id, folder_id) VALUES ($1, $2, $3)
       ON CONFLICT (user_id, test_id) DO UPDATE SET folder_id = EXCLUDED.folder_id`,
      [userId, testId, folderId],
    );
  }

  async testFolders(userId: string): Promise<Record<string, string | null>> {
    const rows = await this.database.query<{ test_id: string; folder_id: string | null }>(
      'SELECT test_id, folder_id FROM favorites WHERE user_id = $1',
      [userId],
    );
    return Object.fromEntries(rows.map((row) => [row.test_id, row.folder_id]));
  }

  /** Тест, до якого належить питання. */
  async testOfQuestion(questionId: string): Promise<string | null> {
    const row = await this.database.queryOne<{ test_id: string }>(
      'SELECT test_id FROM questions WHERE id = $1',
      [questionId],
    );
    return row?.test_id ?? null;
  }

  async saveQuestion(userId: string, questionId: string, folderId: string | null): Promise<void> {
    await this.database.query(
      `INSERT INTO saved_questions (user_id, question_id, folder_id) VALUES ($1, $2, $3)
       ON CONFLICT (user_id, question_id) DO UPDATE SET folder_id = EXCLUDED.folder_id`,
      [userId, questionId, folderId],
    );
  }

  async removeQuestion(userId: string, questionId: string): Promise<void> {
    await this.database.query(
      'DELETE FROM saved_questions WHERE user_id = $1 AND question_id = $2',
      [userId, questionId],
    );
  }

  async listQuestions(userId: string, isAdmin: boolean): Promise<SavedQuestionItem[]> {
    const rows = await this.database.query<{
      question_id: string;
      folder_id: string | null;
      body: string;
      position: number;
      test_id: string;
      title: string;
      collection: TestCollection;
    }>(
      `SELECT sq.question_id, sq.folder_id, q.body, q.position, t.id AS test_id, t.title,
              t.collection
       FROM saved_questions sq
       JOIN questions q ON q.id = sq.question_id
       JOIN tests t ON t.id = q.test_id
       WHERE sq.user_id = $1 AND ${VISIBLE_TEST}
       ORDER BY sq.created_at DESC`,
      [userId, isAdmin],
    );
    return rows.map((row) => ({
      questionId: row.question_id,
      folderId: row.folder_id,
      body: row.body,
      position: row.position,
      testId: row.test_id,
      testTitle: row.title,
      collection: row.collection,
    }));
  }

  /** Чи бачив студент відповіді цього тесту й чи немає зараз запущеного іспиту з нього. */
  async mayRevealAnswers(userId: string, testId: string): Promise<boolean> {
    const row = await this.database.queryOne<{ ok: boolean }>(
      `SELECT EXISTS (SELECT 1 FROM attempts WHERE user_id = $1 AND test_id = $2
                        AND status IN ('completed', 'reviewed'))
          AND NOT EXISTS (SELECT 1 FROM attempts WHERE user_id = $1 AND test_id = $2
                        AND status = 'in_progress' AND mode = 'exam') AS ok`,
      [userId, testId],
    );
    return row?.ok ?? false;
  }

  async countTopicTests(subject: string, topic: string): Promise<number> {
    const row = await this.database.queryOne<{ count: string }>(
      `SELECT (${TOPIC_TESTS} AND t.category = $1 AND t.topic = $2) AS count`,
      [subject, topic],
    );
    return Number(row?.count ?? 0);
  }

  async saveTopic(
    userId: string,
    subject: string,
    topic: string,
    folderId: string | null,
  ): Promise<void> {
    await this.database.query(
      `INSERT INTO saved_topics (user_id, subject, topic, folder_id) VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id, subject, topic) DO UPDATE SET folder_id = EXCLUDED.folder_id`,
      [userId, subject, topic, folderId],
    );
  }

  async removeTopic(userId: string, id: string): Promise<void> {
    await this.database.query('DELETE FROM saved_topics WHERE id = $1 AND user_id = $2', [
      id,
      userId,
    ]);
  }

  async listTopics(userId: string): Promise<SavedTopicItem[]> {
    const rows = await this.database.query<{
      id: string;
      folder_id: string | null;
      subject: string;
      topic: string;
      test_count: string;
    }>(
      `SELECT st.id, st.folder_id, st.subject, st.topic,
              (${TOPIC_TESTS} AND t.category = st.subject AND t.topic = st.topic) AS test_count
       FROM saved_topics st WHERE st.user_id = $1 ORDER BY st.created_at DESC`,
      [userId],
    );
    return rows.map((row) => ({
      id: row.id,
      folderId: row.folder_id,
      subject: row.subject,
      topic: row.topic,
      testCount: Number(row.test_count),
    }));
  }

  // ---- Назви папок, які пропонує команда ----

  async listPresets(): Promise<FolderPreset[]> {
    const rows = await this.database.query<FolderRow>(
      'SELECT id, group_key, name FROM folder_presets ORDER BY group_key, sort_order, name',
    );
    return rows.map(toFolder);
  }

  async createPreset(group: FolderGroup, name: string): Promise<void> {
    await this.database.query(
      `INSERT INTO folder_presets (group_key, name, sort_order)
       VALUES ($1, $2,
         COALESCE((SELECT max(sort_order) FROM folder_presets WHERE group_key = $1), 0) + 1)`,
      [group, name],
    );
  }

  async deletePreset(id: string): Promise<void> {
    await this.database.query('DELETE FROM folder_presets WHERE id = $1', [id]);
  }

  // ---- Словник форм тестів ----

  /** Роки від найновішого, решта в порядку додавання. */
  async listDictionary(): Promise<DictionaryEntry[]> {
    return this.database.query<{ id: string; kind: DictionaryKind; value: string }>(
      `SELECT id, kind, value FROM test_dictionary
       ORDER BY kind, CASE WHEN kind = 'year' THEN value END DESC, sort_order, value`,
    );
  }

  async createDictionaryEntry(kind: DictionaryKind, value: string): Promise<void> {
    await this.database.query(
      `INSERT INTO test_dictionary (kind, value, sort_order)
       VALUES ($1, $2,
         COALESCE((SELECT max(sort_order) FROM test_dictionary WHERE kind = $1), 0) + 1)`,
      [kind, value],
    );
  }

  /** Тести зберігають текст, який їм дали; зникає лише вибір у формах. */
  async deleteDictionaryEntry(id: string): Promise<void> {
    await this.database.query('DELETE FROM test_dictionary WHERE id = $1', [id]);
  }
}
