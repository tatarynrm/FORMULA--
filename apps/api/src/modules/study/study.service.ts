import {
  type DictionaryEntry,
  type DictionaryKind,
  ERROR_CODES,
  type FolderChoice,
  type FolderGroup,
  type FolderPreset,
  type SavedOverview,
  type SavedQuestionDetail,
  TESTS,
} from '@formula/shared';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { isUniqueViolation } from '../../common/utils/pg-errors.js';
import { AccessService } from '../access/access.service.js';
import { AttemptsRepository } from '../attempts/attempts.repository.js';
import { TestsService } from '../tests/tests.service.js';
import { StudyRepository } from './study.repository.js';

/** Більше, ніж будь-кому потрібно вручну; не дає скрипту заповнити таблицю. */
const MAX_FOLDERS = 200;

@Injectable()
export class StudyService {
  constructor(
    private readonly repository: StudyRepository,
    private readonly tests: TestsService,
    private readonly attempts: AttemptsRepository,
    private readonly access: AccessService,
  ) {}

  // ---- Збережене ----

  async overview(userId: string): Promise<SavedOverview> {
    const isAdmin = (await this.access.getContext(userId))?.role === 'admin';
    const [folders, presets, testFolders, questions, topics] = await Promise.all([
      this.repository.listFolders(userId),
      this.repository.listPresets(),
      this.repository.testFolders(userId),
      this.repository.listQuestions(userId, isAdmin),
      this.repository.listTopics(userId),
    ]);
    return { folders, presets, testFolders, questions, topics };
  }

  async saveTest(userId: string, testId: string, folder: FolderChoice): Promise<void> {
    // Зберігати можна лише тести, які студент бачить.
    await this.tests.getForStudent(userId, testId);
    await this.repository.saveTest(userId, testId, await this.resolveFolder(userId, folder));
  }

  async saveQuestion(userId: string, questionId: string, folder: FolderChoice): Promise<void> {
    await this.requireVisibleQuestion(userId, questionId);
    await this.repository.saveQuestion(
      userId,
      questionId,
      await this.resolveFolder(userId, folder),
    );
  }

  removeQuestion(userId: string, questionId: string): Promise<void> {
    return this.repository.removeQuestion(userId, questionId);
  }

  async question(userId: string, questionId: string): Promise<SavedQuestionDetail> {
    const test = await this.requireVisibleQuestion(userId, questionId);
    const question = (await this.attempts.loadQuestions(test.id)).find(
      (candidate) => candidate.id === questionId,
    );
    if (!question) throw new NotFoundException('Question not found');

    const reveal = await this.repository.mayRevealAnswers(userId, test.id);
    return {
      questionId,
      body: question.body,
      imageFileId: question.imageFileId,
      testId: test.id,
      testTitle: test.title,
      options: question.options.map((option) => ({
        id: option.id,
        letter: TESTS.LETTERS[option.position - 1] ?? '?',
        body: option.body,
        imageFileId: option.imageFileId,
      })),
      answer:
        reveal && test.kind === 'choice'
          ? {
              correctOptionIds: question.options.filter((o) => o.isCorrect).map((o) => o.id),
              explanation: question.explanation,
              optionExplanations: Object.fromEntries(
                question.options
                  .filter((option) => option.explanation)
                  .map((option) => [option.id, option.explanation as string]),
              ),
            }
          : null,
    };
  }

  async saveTopic(
    userId: string,
    subject: string,
    topic: string,
    folder: FolderChoice,
  ): Promise<void> {
    if ((await this.repository.countTopicTests(subject, topic)) === 0) {
      throw new NotFoundException('Topic not found');
    }
    await this.repository.saveTopic(
      userId,
      subject,
      topic,
      await this.resolveFolder(userId, folder),
    );
  }

  removeTopic(userId: string, id: string): Promise<void> {
    return this.repository.removeTopic(userId, id);
  }

  // ---- Папки ----

  async renameFolder(userId: string, folderId: string, name: string): Promise<void> {
    const renamed = await this.unique('A folder with this name already exists', () =>
      this.repository.renameFolder(userId, folderId, name),
    );
    if (!renamed) throw new NotFoundException('Folder not found');
  }

  deleteFolder(userId: string, folderId: string): Promise<void> {
    return this.repository.deleteFolder(userId, folderId);
  }

  // ---- Списки, якими керує команда ----

  listPresets(): Promise<FolderPreset[]> {
    return this.repository.listPresets();
  }

  async createPreset(group: FolderGroup, name: string): Promise<FolderPreset[]> {
    await this.unique('This folder name is already in the list', () =>
      this.repository.createPreset(group, name),
    );
    return this.repository.listPresets();
  }

  async deletePreset(id: string): Promise<FolderPreset[]> {
    await this.repository.deletePreset(id);
    return this.repository.listPresets();
  }

  listDictionary(): Promise<DictionaryEntry[]> {
    return this.repository.listDictionary();
  }

  async createDictionaryEntry(kind: DictionaryKind, value: string): Promise<DictionaryEntry[]> {
    if (kind === 'year' && !/^(19|20|21)\d{2}$/.test(value)) {
      throw new BadRequestException('A year is four digits, for example 2026');
    }
    await this.unique('This value is already in the list', () =>
      this.repository.createDictionaryEntry(kind, value),
    );
    return this.repository.listDictionary();
  }

  async deleteDictionaryEntry(id: string): Promise<DictionaryEntry[]> {
    await this.repository.deleteDictionaryEntry(id);
    return this.repository.listDictionary();
  }

  // ---- допоміжні ----

  /** Папка, у яку класти елемент; створюється, коли студент уперше вибирає назву. */
  private async resolveFolder(userId: string, folder: FolderChoice): Promise<string | null> {
    if (!folder) return null;

    if ('id' in folder) {
      if (!(await this.repository.ownsFolder(userId, folder.id))) {
        throw new NotFoundException('Folder not found');
      }
      return folder.id;
    }

    const existing = await this.repository.findFolder(userId, folder.group, folder.name);
    if (existing) return existing;
    if ((await this.repository.countFolders(userId)) >= MAX_FOLDERS) {
      throw new BadRequestException('Too many folders');
    }
    return this.repository.createFolder(userId, folder.group, folder.name);
  }

  private async requireVisibleQuestion(userId: string, questionId: string) {
    const testId = await this.repository.testOfQuestion(questionId);
    if (!testId) throw new NotFoundException('Question not found');
    // Кидає 404 для тесту, якого студент не може бачити.
    return this.tests.getForStudent(userId, testId);
  }

  private async unique<T>(message: string, work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      throw new ConflictException({ code: ERROR_CODES.CONFLICT, message });
    }
  }
}
