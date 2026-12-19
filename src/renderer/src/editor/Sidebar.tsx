import { useState, type DragEvent } from 'react';
import type { QuizPack } from '../../../shared/types';
import { Button } from '../components/Button';
import { formatBalls, truncate } from '../../../shared/format';
import { mediaUrl } from '../lib/media';

const QUESTION_DRAG_TYPE = 'application/x-quizmaster-question';

interface QuestionDragPayload {
  questionId: string;
  fromRoundIndex: number;
}

function hasQuestionDrag(event: DragEvent): boolean {
  return Array.from(event.dataTransfer.types).includes(QUESTION_DRAG_TYPE);
}

function readQuestionDrag(event: DragEvent): QuestionDragPayload | null {
  try {
    const raw = event.dataTransfer.getData(QUESTION_DRAG_TYPE);
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<QuestionDragPayload>;
    if (typeof data.questionId !== 'string' || typeof data.fromRoundIndex !== 'number') return null;
    return { questionId: data.questionId, fromRoundIndex: data.fromRoundIndex };
  } catch {
    return null;
  }
}

export interface RoundsPanelProps {
  pack: QuizPack;
  roundIndex: number;
  onSelectRound: (index: number) => void;
  onAddRound: () => void;
  onMoveRound: (index: number, direction: -1 | 1) => void;
  onDeleteRound: (index: number) => void;
  onMoveQuestionTo: (questionId: string, toRoundIndex: number, targetIndex: number) => void;
  onOpenSettings: () => void;
  onOpenDemos: () => void;
}

export function RoundsPanel({
  pack,
  roundIndex,
  onSelectRound,
  onAddRound,
  onMoveRound,
  onDeleteRound,
  onMoveQuestionTo,
  onOpenSettings,
  onOpenDemos
}: RoundsPanelProps) {
  const totalQuestions = pack.rounds.reduce((sum, round) => sum + round.questions.length, 0);
  const [dropRoundIndex, setDropRoundIndex] = useState<number | null>(null);

  const handleRoundDragOver = (event: DragEvent, index: number): void => {
    if (!hasQuestionDrag(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    if (dropRoundIndex !== index) setDropRoundIndex(index);
  };

  const handleRoundDragLeave = (event: DragEvent, index: number): void => {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    setDropRoundIndex((current) => (current === index ? null : current));
  };

  const handleRoundDrop = (event: DragEvent, index: number): void => {
    if (!hasQuestionDrag(event)) return;
    event.preventDefault();
    const payload = readQuestionDrag(event);
    setDropRoundIndex(null);
    if (!payload || payload.fromRoundIndex === index) return;
    onMoveQuestionTo(payload.questionId, index, pack.rounds[index].questions.length);
  };

  return (
    <aside className="rails-panel rails-panel--rounds">
      <div className="rails-panel__head">
        <div className="col">
          <span className="panel__title">Раунды</span>
          <span className="small dim">
            {pack.rounds.length} · {totalQuestions} вопр.
          </span>
        </div>
        <Button size="sm" variant="primary" onClick={onAddRound} title="Добавить раунд">
          + Раунд
        </Button>
      </div>

      <div className="rails-panel__list scroll">
        {pack.rounds.map((round, index) => (
          <div
            key={round.id}
            className={`round-item${index === roundIndex ? ' is-active' : ''}${dropRoundIndex === index ? ' is-question-drop-target' : ''}`}
            onClick={() => onSelectRound(index)}
            role="button"
            tabIndex={0}
            onDragOver={(event) => handleRoundDragOver(event, index)}
            onDragLeave={(event) => handleRoundDragLeave(event, index)}
            onDrop={(event) => handleRoundDrop(event, index)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') onSelectRound(index);
            }}
          >
            <span className="round-item__number">{index + 1}</span>
            <div className="grow">
              <div className="round-item__title truncate">{round.title || `Раунд ${index + 1}`}</div>
              <div className="small dim">
                {round.questions.length} вопросов
                {dropRoundIndex === index ? ' · отпустите, чтобы перенести' : ''}
              </div>
            </div>
            <div className="round-item__actions">
              <button
                className="mini-btn"
                title="Выше"
                disabled={index === 0}
                onClick={(event) => {
                  event.stopPropagation();
                  onMoveRound(index, -1);
                }}
              >
                ↑
              </button>
              <button
                className="mini-btn"
                title="Ниже"
                disabled={index === pack.rounds.length - 1}
                onClick={(event) => {
                  event.stopPropagation();
                  onMoveRound(index, 1);
                }}
              >
                ↓
              </button>
              <button
                className="mini-btn mini-btn--danger"
                title="Удалить раунд"
                onClick={(event) => {
                  event.stopPropagation();
                  onDeleteRound(index);
                }}
              >
                ✕
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="rails-panel__foot col gap-6">
        <Button size="sm" variant="ghost" onClick={onOpenSettings}>
          ⚙ Настройки пака
        </Button>
        <Button size="sm" variant="ghost" onClick={onOpenDemos}>
          📦 Демо-паки
        </Button>
      </div>
    </aside>
  );
}

export interface QuestionsPanelProps {
  pack: QuizPack;
  roundIndex: number;
  questionIndex: number;
  onSelectQuestion: (index: number) => void;
  onRenameRound: (title: string) => void;
  onPickRoundCover: () => void;
  onClearRoundCover: () => void;
  onAddQuestion: () => void;
  onDuplicateQuestion: () => void;
  onDeleteQuestion: () => void;
  onMoveQuestionTo: (questionId: string, toRoundIndex: number, targetIndex: number) => void;
  onCopyQuestion: () => void;
}

export function QuestionsPanel({
  pack,
  roundIndex,
  questionIndex,
  onSelectQuestion,
  onRenameRound,
  onPickRoundCover,
  onClearRoundCover,
  onAddQuestion,
  onDuplicateQuestion,
  onDeleteQuestion,
  onMoveQuestionTo,
  onCopyQuestion
}: QuestionsPanelProps) {
  const round = pack.rounds[roundIndex];
  const [draggingQuestionId, setDraggingQuestionId] = useState<string | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  if (!round) return null;
  const hasQuestion = Boolean(round.questions[questionIndex]);

  const clearDrag = (): void => {
    setDraggingQuestionId(null);
    setDropIndex(null);
  };

  const handleQuestionDragStart = (event: DragEvent, questionId: string): void => {
    const payload: QuestionDragPayload = { questionId, fromRoundIndex: roundIndex };
    event.dataTransfer.setData(QUESTION_DRAG_TYPE, JSON.stringify(payload));
    event.dataTransfer.setData('text/plain', 'Вопрос QuizMaster');
    event.dataTransfer.effectAllowed = 'move';
    setDraggingQuestionId(questionId);
    setDropIndex(null);
  };

  const handleQuestionDragOver = (event: DragEvent, index: number): void => {
    if (!hasQuestionDrag(event)) return;
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = 'move';
    const rect = event.currentTarget.getBoundingClientRect();
    const target = event.clientY < rect.top + rect.height / 2 ? index : index + 1;
    if (dropIndex !== target) setDropIndex(target);
  };

  const handleQuestionDrop = (event: DragEvent, index: number): void => {
    if (!hasQuestionDrag(event)) return;
    event.preventDefault();
    event.stopPropagation();
    const payload = readQuestionDrag(event);
    const rect = event.currentTarget.getBoundingClientRect();
    const target = event.clientY < rect.top + rect.height / 2 ? index : index + 1;
    clearDrag();
    if (payload) onMoveQuestionTo(payload.questionId, roundIndex, target);
  };

  const handleListDragOver = (event: DragEvent): void => {
    if (!hasQuestionDrag(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    if (dropIndex !== round.questions.length) setDropIndex(round.questions.length);
  };

  const handleListDrop = (event: DragEvent): void => {
    if (!hasQuestionDrag(event)) return;
    event.preventDefault();
    event.stopPropagation();
    const payload = readQuestionDrag(event);
    clearDrag();
    if (payload) onMoveQuestionTo(payload.questionId, roundIndex, round.questions.length);
  };

  const handleListDragLeave = (event: DragEvent): void => {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    setDropIndex(null);
  };

  return (
    <aside className="rails-panel rails-panel--questions">
      <div className="rails-panel__head rails-panel__head--stack">
        <input
          className="input round-title-input"
          value={round.title}
          placeholder="Название раунда"
          onChange={(event) => onRenameRound(event.target.value)}
          title="Название раунда — редактируется здесь"
        />
        {round.cover ? (
          <div className="round-cover">
            <div className="round-cover__preview">
              <img
                className="round-cover__thumb"
                src={mediaUrl(round.cover.id)}
                alt=""
                draggable={false}
              />
              <div className="grow">
                <div className="round-cover__title">Обложка раунда</div>
                <div className="round-cover__meta small dim truncate" title={round.cover.fileName}>
                  {round.cover.fileName}
                </div>
              </div>
            </div>
            <div className="round-cover__actions">
              <Button size="sm" variant="ghost" onClick={onPickRoundCover}>
                Заменить
              </Button>
              <Button size="sm" variant="danger" onClick={onClearRoundCover}>
                Удалить
              </Button>
            </div>
          </div>
        ) : (
          <Button size="sm" variant="ghost" block onClick={onPickRoundCover}>
            Добавить обложку
          </Button>
        )}
        <div className="row row--between">
          <span className="small dim">Вопросы раунда</span>
          <Button size="sm" variant="primary" onClick={onAddQuestion}>
            + Вопрос
          </Button>
        </div>
      </div>

      <div
        className="rails-panel__list scroll"
        onDragOver={handleListDragOver}
        onDrop={handleListDrop}
        onDragLeave={handleListDragLeave}
      >
        {round.questions.length === 0 ? (
          <div className="empty">
            <div className="empty__title">В раунде нет вопросов</div>
            <Button size="sm" variant="primary" onClick={onAddQuestion}>
              Добавить вопрос
            </Button>
          </div>
        ) : (
          round.questions.map((question, index) => {
            const media = [
              question.media.image,
              question.media.audio,
              question.media.video,
              question.answerMedia.image,
              question.answerMedia.audio,
              question.answerMedia.video
            ].filter(Boolean).length;
            const empty = !question.text.trim();
            return (
              <div
                key={question.id}
                className={`question-item${index === questionIndex ? ' is-active' : ''}${empty ? ' is-empty' : ''}${draggingQuestionId === question.id ? ' is-dragging' : ''}${dropIndex === index ? ' is-drop-before' : ''}${dropIndex === index + 1 ? ' is-drop-after' : ''}`}
                draggable
                onDragStart={(event) => handleQuestionDragStart(event, question.id)}
                onDragEnd={clearDrag}
                onDragOver={(event) => handleQuestionDragOver(event, index)}
                onDrop={(event) => handleQuestionDrop(event, index)}
                onClick={() => onSelectQuestion(index)}
                role="button"
                tabIndex={0}
                title="Перетащите, чтобы изменить порядок или перенести в другой раунд"
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') onSelectQuestion(index);
                }}
              >
                <span className="question-item__grip" aria-hidden="true">
                  ⋮⋮
                </span>
                <span className="question-item__number">{index + 1}</span>
                <div className="grow">
                  <div className="question-item__text">
                    {question.text.trim() ? truncate(question.text.replace(/\s+/g, ' '), 90) : 'Без текста вопроса'}
                  </div>
                  <div className="question-item__meta">
                    <span className="badge badge--ok">{formatBalls(question.points)}</span>
                    <span className="badge">{question.timeLimitSec} с</span>
                    {media > 0 ? <span className="badge">📎 {media}</span> : null}
                  </div>
                </div>
              </div>
            );
          })
        )}
        {draggingQuestionId ? (
          <div
            className={`question-drop-end${dropIndex === round.questions.length ? ' is-over' : ''}`}
            onDragOver={(event) => {
              if (!hasQuestionDrag(event)) return;
              event.preventDefault();
              event.stopPropagation();
              event.dataTransfer.dropEffect = 'move';
              setDropIndex(round.questions.length);
            }}
            onDrop={handleListDrop}
          >
            Отпустите здесь — вопрос в конец списка
          </div>
        ) : null}
      </div>

      <div className="rails-panel__foot col gap-6">
        <div className="small dim">
          Перетаскивайте карточки вопросов: порядок и перенос в другой раунд.
        </div>
        <div className="row gap-6">
          <Button size="sm" variant="ghost" onClick={onDuplicateQuestion} disabled={!hasQuestion} title="Дублировать вопрос">
            ⧉
          </Button>
          <Button size="sm" variant="ghost" onClick={onCopyQuestion} disabled={!hasQuestion} title="Скопировать в другой раунд">
            📋
          </Button>
          <div className="grow" />
          <Button size="sm" variant="danger" onClick={onDeleteQuestion} disabled={!hasQuestion} title="Удалить вопрос">
            ✕
          </Button>
        </div>
      </div>
    </aside>
  );
}
