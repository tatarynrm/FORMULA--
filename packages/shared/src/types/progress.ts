/** Числа на головному екрані студента. */
export interface ProgressSummary {
  /** Тести, які студент завершив принаймні раз. */
  testsPassed: number;
  /** Середнє з найкращих результатів по кожному тесту з оцінкою, 0-100. `null`, поки таких немає. */
  averagePercent: number | null;
  /** Неправильні відповіді в останній завершеній спробі кожного тесту з вибором: те, що ще треба опрацювати. */
  mistakes: number;
  /** Підтеми, які студент може відкрити і в яких усі тести завершено. */
  subtopicsDone: number;
  /** Підтеми, які студент може відкрити (безкоштовні та ті, до яких видано доступ). */
  subtopicsTotal: number;
}

/** Одна картка курсу на головному екрані студента. */
export interface SubjectProgress {
  subjectId: string;
  title: string;
  description: string | null;
  topicCount: number;
  /** Студенту відкрито весь предмет (охоплює й підтеми, додані пізніше). */
  hasFullAccess: boolean;
  /** Усі опубліковані підтеми предмета. */
  subtopicsTotal: number;
  /** З них ті, що студент може відкрити. */
  subtopicsAccessible: number;
  /** З них ті, де завершено всі тести. */
  subtopicsDone: number;
  /** `subtopicsDone` від `subtopicsAccessible`, 0-100. */
  percent: number;
}
