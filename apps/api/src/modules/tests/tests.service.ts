import {
  type AdminTest,
  COLLECTION_SECTIONS,
  ERROR_CODES,
  type QuestionInput,
  type StudentTestSummary,
  TESTS,
  type TestCollection,
  type TestFilterOptions,
  type TestSummary,
} from '@formula/shared';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { AccessService } from '../access/access.service.js';
import { CatalogService } from '../catalog/catalog.service.js';
import { sanitizeRichText } from '../../common/utils/sanitize-html.js';
import type { CreateTestDto, SaveQuestionsDto, UpdateTestDto } from './dto/tests.dto.js';
import { TestsRepository } from './tests.repository.js';

export interface StudentTestQuery {
  collection?: TestCollection;
  category?: string;
  year?: number;
  specialty?: string;
  topic?: string;
  examDay?: number;
  q?: string;
}

@Injectable()
export class TestsService {
  constructor(
    private readonly repository: TestsRepository,
    private readonly access: AccessService,
    private readonly catalog: CatalogService,
  ) {}

  // ---- Адмін ----

  /** Кожна колекція керується зі своєї секції адмінки, тож редактор "bases" не може чіпати AMPS. */
  private async assertCanManage(userId: string, collection: TestCollection): Promise<void> {
    const context = await this.access.getContext(userId);
    if (!this.access.canUseSection(context, COLLECTION_SECTIONS[collection])) {
      throw new ForbiddenException();
    }
  }

  async adminList(
    userId: string,
    collection: TestCollection,
    subtopicId?: string,
  ): Promise<TestSummary[]> {
    await this.assertCanManage(userId, collection);
    return this.repository.list({ collection, ...(subtopicId ? { subtopicId } : {}) });
  }

  async adminGet(userId: string, id: string): Promise<AdminTest> {
    const test = await this.requireTest(id);
    await this.assertCanManage(userId, test.collection);
    return { ...test, questions: await this.repository.findQuestions(id) };
  }

  async create(userId: string, dto: CreateTestDto): Promise<AdminTest> {
    await this.assertCanManage(userId, dto.collection);

    if ((dto.collection === 'subtopic') !== Boolean(dto.subtopicId)) {
      throw new BadRequestException(
        'A subtopic is required for subtopic tests and not allowed for other collections',
      );
    }

    const id = await this.repository
      .create({
        kind: dto.kind,
        collection: dto.collection,
        subtopicId: dto.subtopicId ?? null,
        title: dto.title,
        description: dto.description ?? null,
        category: dto.category ?? null,
        year: dto.year ?? null,
        specialty: dto.specialty ?? null,
        topic: dto.topic?.trim() || null,
        examDay: dto.examDay ?? null,
        timeLimitSeconds: dto.timeLimitSeconds ?? null,
        createdBy: userId,
      })
      .catch((error: unknown) => {
        // Порушення зовнішнього ключа означає, що підтеми не існує.
        if (
          typeof error === 'object' &&
          error !== null &&
          (error as { code?: string }).code === '23503'
        ) {
          throw new NotFoundException('Subtopic not found');
        }
        throw error;
      });
    if (!id) throw new BadRequestException('Test was not created');
    return this.adminGet(userId, id);
  }

  async update(userId: string, id: string, dto: UpdateTestDto): Promise<AdminTest> {
    const test = await this.requireTest(id);
    await this.assertCanManage(userId, test.collection);

    // Вид визначає, які питання бувають (з варіантами чи з письмовою відповіддю), тому змінювати
    // його вільно, лише поки питань немає. Потім адмін спершу видаляє питання.
    if (dto.kind && dto.kind !== test.kind && test.questionCount > 0) {
      throw new ConflictException({
        code: ERROR_CODES.CONFLICT,
        message: 'Remove the questions before changing the kind of the test',
      });
    }

    if (dto.status === 'published') {
      this.assertPublishable(dto.kind ?? test.kind, await this.repository.findQuestions(id));
    }

    await this.repository.update(id, dto);
    return this.adminGet(userId, id);
  }

  async remove(userId: string, id: string): Promise<void> {
    const test = await this.requireTest(id);
    await this.assertCanManage(userId, test.collection);
    await this.repository.delete(id);
  }

  async saveQuestions(userId: string, id: string, dto: SaveQuestionsDto): Promise<AdminTest> {
    const test = await this.requireTest(id);
    await this.assertCanManage(userId, test.collection);

    const questions: QuestionInput[] = dto.questions.map((question) => ({
      ...question,
      explanation: question.explanation ? sanitizeRichText(question.explanation) : null,
      options: (question.options ?? []).map((option) => ({
        ...option,
        explanation: option.explanation ? sanitizeRichText(option.explanation) : null,
      })),
    }));
    const isChoice = test.kind === 'choice';

    // Id мають належати цьому тесту, інакше один тест міг би загарбати питання іншого.
    const owned = await this.repository.findOwnedIds(id);
    for (const question of questions) {
      if (question.id && !owned.questions.has(question.id)) {
        throw new BadRequestException('A question id does not belong to this test');
      }
      for (const option of question.options ?? []) {
        if (option.id && !owned.options.has(option.id)) {
          throw new BadRequestException('An option id does not belong to this test');
        }
      }
    }

    // Картинки мають бути завантаженими картинками.
    const explanationImageIds = questions
      .flatMap((question) => [
        question.explanation,
        ...(question.options ?? []).map((o) => o.explanation),
      ])
      .flatMap((html) =>
        html ? [...html.matchAll(/\/api\/files\/([0-9a-f-]{36})/gi)].map((match) => match[1]) : [],
      );
    const imageIds = [
      ...questions.flatMap((question) => [
        question.imageFileId,
        ...(question.options ?? []).map((option) => option.imageFileId),
      ]),
      ...explanationImageIds,
    ].filter((value): value is string => Boolean(value));
    const knownImages = await this.repository.findImageIds([...new Set(imageIds)]);
    if (imageIds.some((imageId) => !knownImages.has(imageId))) {
      throw new BadRequestException('An image was not found (upload it with purpose "image")');
    }

    if (isChoice) {
      for (const question of questions) {
        const options = question.options ?? [];
        if (options.length > TESTS.MAX_OPTIONS) {
          throw new BadRequestException(`A question can have at most ${TESTS.MAX_OPTIONS} options`);
        }
        if (options.some((option) => !option.body.trim() && !option.imageFileId)) {
          throw new BadRequestException('Every option needs a text or an image');
        }
      }
    }

    // Опублікований тест має лишатися валідним, а перевірка йде ДО будь-якого збереження, тож відхилена
    // правка залишає питання як були (щоб зберегти чернетку, спершу зніміть тест з публікації).
    if (test.status === 'published') {
      this.assertPublishable(
        test.kind,
        questions.map((question) => ({
          body: question.body,
          options: (question.options ?? []).map((option) => ({
            isCorrect: option.isCorrect,
            body: option.body,
            imageFileId: option.imageFileId ?? null,
          })),
        })),
      );
    }

    await this.repository.replaceQuestions(id, questions, isChoice);
    return this.adminGet(userId, id);
  }

  // ---- Студент ----

  async listForStudent(userId: string, query: StudentTestQuery): Promise<StudentTestSummary[]> {
    const isAdmin = await this.isAdmin(userId);
    return this.repository.listForStudent({
      userId,
      isAdmin,
      ...(query.collection ? { collection: query.collection } : {}),
      ...(query.category ? { category: query.category } : {}),
      ...(query.year ? { year: query.year } : {}),
      ...(query.specialty ? { specialty: query.specialty } : {}),
      ...(query.topic ? { topic: query.topic } : {}),
      ...(query.examDay ? { examDay: query.examDay } : {}),
      ...(query.q ? { query: query.q } : {}),
    });
  }

  async listForSubtopic(userId: string, subtopicId: string): Promise<StudentTestSummary[]> {
    if (!(await this.catalog.canOpenSubtopic(userId, subtopicId))) {
      throw new ForbiddenException({
        code: ERROR_CODES.FORBIDDEN,
        message: 'You do not have access to this subtopic',
      });
    }
    return this.repository.listForStudent({
      userId,
      isAdmin: await this.isAdmin(userId),
      collection: 'subtopic',
      subtopicId,
    });
  }

  /** Чи може студент (ще) проходити тести підтеми; спроба перевіряє це на кожному кроці. */
  canTakeSubtopicTests(userId: string, subtopicId: string): Promise<boolean> {
    return this.catalog.canOpenSubtopic(userId, subtopicId);
  }

  async canTakeSubtopicTest(userId: string, testId: string): Promise<boolean> {
    return this.repository.canAccessTest(testId, userId, await this.isAdmin(userId));
  }

  async getForStudent(userId: string, testId: string): Promise<StudentTestSummary> {
    const [test] = await this.repository.listForStudent({
      userId,
      isAdmin: await this.isAdmin(userId),
      testId,
    });
    if (!test) throw new NotFoundException('Test not found');
    return test;
  }

  filterOptions(collection: TestCollection, category?: string): Promise<TestFilterOptions> {
    return this.repository.filterOptions(collection, category);
  }

  listFavorites(userId: string): Promise<StudentTestSummary[]> {
    return this.isAdmin(userId).then((isAdmin) =>
      this.repository.listForStudent({ userId, isAdmin, onlyFavorites: true }),
    );
  }

  async addFavorite(userId: string, testId: string): Promise<void> {
    // Зберігати можна лише тести, які студент бачить.
    await this.getForStudent(userId, testId);
    await this.repository.addFavorite(userId, testId);
  }

  removeFavorite(userId: string, testId: string): Promise<void> {
    return this.repository.removeFavorite(userId, testId);
  }

  // ---- допоміжні ----

  private async isAdmin(userId: string): Promise<boolean> {
    return (await this.access.getContext(userId))?.role === 'admin';
  }

  private async requireTest(id: string): Promise<TestSummary> {
    const test = await this.repository.findById(id);
    if (!test) throw new NotFoundException('Test not found');
    return test;
  }

  /** Що потрібно тесту, щоб студенти могли його бачити. */
  private assertPublishable(
    kind: TestSummary['kind'],
    questions: {
      body: string;
      options: { isCorrect: boolean; body: string; imageFileId: string | null }[];
    }[],
  ): void {
    const problem = (message: string) =>
      new ConflictException({ code: ERROR_CODES.CONFLICT, message });

    if (questions.length === 0) throw problem('Add at least one question before publishing');
    if (kind !== 'choice') return;

    questions.forEach((question, index) => {
      const number = index + 1;
      if (question.options.length < TESTS.MIN_OPTIONS) {
        throw problem(`Question ${number} needs at least ${TESTS.MIN_OPTIONS} answer options`);
      }
      if (!question.options.some((option) => option.isCorrect)) {
        throw problem(`Question ${number} has no correct option`);
      }
    });
  }
}
