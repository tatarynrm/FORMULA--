'use client';

import Image from '@tiptap/extension-image';
import { Mark, mergeAttributes } from '@tiptap/core';
import Subscript from '@tiptap/extension-subscript';
import Superscript from '@tiptap/extension-superscript';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {
  Bold,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Quote,
  Redo2,
  Strikethrough,
  Subscript as SubscriptIcon,
  Superscript as SuperscriptIcon,
  Underline as UnderlineIcon,
  Undo2,
} from 'lucide-react';
import { type ReactNode, useEffect, useRef } from 'react';

import { uploadFile } from '@/features/files/api/upload-file';
import { fileUrl } from '@/lib/files';
import { cn } from '@/lib/utils';
import { t } from '@/locales';

interface RichTextEditorProps {
  /** Поточний html. Зміни редактор повідомляє через `onChange`. */
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  className?: string;
  /** Доступна назва області редагування. */
  label: string;
  disabled?: boolean;
}

const StyledText = Mark.create({
  name: 'styledText',
  addAttributes() {
    return {
      color: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-color'),
        renderHTML: (attributes) => (attributes.color ? { 'data-color': attributes.color } : {}),
      },
      size: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-size'),
        renderHTML: (attributes) => (attributes.size ? { 'data-size': attributes.size } : {}),
      },
    };
  },
  parseHTML() {
    return [{ tag: 'span[data-color]' }, { tag: 'span[data-size]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes(HTMLAttributes), 0];
  },
});

const RichImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      align: {
        default: 'center',
        parseHTML: (element) => element.getAttribute('data-align') ?? 'center',
        renderHTML: (attributes) => ({ 'data-align': attributes.align }),
      },
      width: {
        default: '50',
        parseHTML: (element) => element.getAttribute('data-width') ?? '50',
        renderHTML: (attributes) => ({ 'data-width': attributes.width }),
      },
    };
  },
});

/**
 * WYSIWYG-редактор опису підтем (Tiptap). Створений ним html api ще раз санітизує перед
 * збереженням, тож компоненту треба видавати гарний html, а не безпечний.
 * Картинки вантажаться в api і вставляються за url файлу.
 */
export function RichTextEditor({
  value,
  onChange,
  placeholder,
  className,
  label,
  disabled,
}: RichTextEditorProps) {
  const imageInputRef = useRef<HTMLInputElement>(null);

  const editor = useEditor({
    // Рендер на сервері не збігся б із браузером, тому редактор з'являється після гідрації.
    immediatelyRender: false,
    editable: !disabled,
    content: value,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: { openOnClick: false, autolink: true },
      }),
      Subscript,
      Superscript,
      StyledText,
      RichImage,
    ],
    editorProps: {
      attributes: {
        class: 'rich-text',
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': label,
        'data-placeholder': placeholder ?? t.richText.placeholder,
      },
    },
    onUpdate: ({ editor: current }) => onChange(current.isEmpty ? '' : current.getHTML()),
  });

  // Тримаємо редактор синхронним, коли батько підміняє значення (завантаження даних, перемикання елементів).
  useEffect(() => {
    if (!editor) return;
    const current = editor.isEmpty ? '' : editor.getHTML();
    if (value !== current) editor.commands.setContent(value, { emitUpdate: false });
  }, [editor, value]);

  useEffect(() => {
    editor?.setEditable(!disabled);
  }, [editor, disabled]);

  async function insertImage(file: File) {
    if (!editor) return;
    try {
      const uploaded = await uploadFile({ file, purpose: 'image' });
      editor
        .chain()
        .focus()
        .setImage({ src: fileUrl(uploaded.id), alt: uploaded.name })
        .run();
    } catch {
      // На панелі інструментів немає місця для помилок; невдале завантаження просто нічого не вставляє.
    }
  }

  function setLink() {
    if (!editor) return;
    const previous = editor.getAttributes('link').href as string | undefined;
    const href = window.prompt(t.richText.linkPrompt, previous ?? 'https://');
    if (href === null) return;
    if (href.trim() === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: href.trim() }).run();
  }

  if (!editor) {
    return (
      <div
        className={cn('bg-surface-raised border-input min-h-60 rounded-2xl border', className)}
        aria-hidden
      />
    );
  }

  return (
    <div
      className={cn(
        'rich-text-editor bg-surface-raised border-input focus-within:border-primary overflow-hidden rounded-2xl border transition-colors',
        disabled && 'opacity-60',
        className,
      )}
    >
      <div
        role="toolbar"
        aria-label={label}
        className="border-input bg-background flex flex-wrap gap-1 border-b p-2"
      >
        <ToolButton
          label={t.richText.bold}
          active={editor.isActive('bold')}
          onClick={() => editor.chain().focus().toggleBold().run()}
        >
          <Bold />
        </ToolButton>
        <ToolButton
          label={t.richText.italic}
          active={editor.isActive('italic')}
          onClick={() => editor.chain().focus().toggleItalic().run()}
        >
          <Italic />
        </ToolButton>
        <ToolButton
          label={t.richText.underline}
          active={editor.isActive('underline')}
          onClick={() => editor.chain().focus().toggleUnderline().run()}
        >
          <UnderlineIcon />
        </ToolButton>
        <ToolButton
          label={t.richText.strike}
          active={editor.isActive('strike')}
          onClick={() => editor.chain().focus().toggleStrike().run()}
        >
          <Strikethrough />
        </ToolButton>
        <ToolButton
          label={t.richText.subscript}
          active={editor.isActive('subscript')}
          onClick={() => editor.chain().focus().toggleSubscript().run()}
        >
          <SubscriptIcon />
        </ToolButton>
        <ToolButton
          label={t.richText.superscript}
          active={editor.isActive('superscript')}
          onClick={() => editor.chain().focus().toggleSuperscript().run()}
        >
          <SuperscriptIcon />
        </ToolButton>
        <Divider />
        <ToolButton
          label={t.richText.heading2}
          active={editor.isActive('heading', { level: 2 })}
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
        >
          <Heading2 />
        </ToolButton>
        <ToolButton
          label={t.richText.heading3}
          active={editor.isActive('heading', { level: 3 })}
          onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
        >
          <Heading3 />
        </ToolButton>
        <ToolButton
          label={t.richText.bulletList}
          active={editor.isActive('bulletList')}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
        >
          <List />
        </ToolButton>
        <ToolButton
          label={t.richText.orderedList}
          active={editor.isActive('orderedList')}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
        >
          <ListOrdered />
        </ToolButton>
        <ToolButton
          label={t.richText.quote}
          active={editor.isActive('blockquote')}
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
        >
          <Quote />
        </ToolButton>
        <Divider />
        <ToolButton label={t.richText.link} active={editor.isActive('link')} onClick={setLink}>
          <Link2 />
        </ToolButton>
        <ToolButton label={t.richText.image} onClick={() => imageInputRef.current?.click()}>
          <ImagePlus />
        </ToolButton>
        <label className="text-body-xs text-text-secondary flex items-center gap-1">
          Колір
          <select
            aria-label="Колір тексту"
            className="bg-surface-raised border-input h-8 rounded-lg border px-2"
            value={editor.getAttributes('styledText').color ?? ''}
            onChange={(event) => {
              const color = event.target.value;
              const chain = editor.chain().focus();
              if (color) chain.setMark('styledText', { color }).run();
              else chain.setMark('styledText', { color: null }).run();
            }}
          >
            <option value="">Звичайний</option>
            <option value="primary">Рожевий</option>
            <option value="blue">Блакитний</option>
            <option value="success">Зелений</option>
            <option value="ink">Темний</option>
          </select>
        </label>
        <label className="text-body-xs text-text-secondary flex items-center gap-1">
          Розмір
          <select
            aria-label="Розмір тексту"
            className="bg-surface-raised border-input h-8 rounded-lg border px-2"
            value={editor.getAttributes('styledText').size ?? ''}
            onChange={(event) => {
              const size = event.target.value;
              editor
                .chain()
                .focus()
                .setMark('styledText', { size: size || null })
                .run();
            }}
          >
            <option value="">Звичайний</option>
            <option value="small">Малий</option>
            <option value="large">Великий</option>
            <option value="xlarge">Дуже великий</option>
          </select>
        </label>
        {editor.isActive('image') ? (
          <>
            <label className="text-body-xs text-text-secondary flex items-center gap-1">
              Позиція фото
              <select
                aria-label="Позиція зображення"
                className="bg-surface-raised border-input h-8 rounded-lg border px-2"
                value={editor.getAttributes('image').align ?? 'center'}
                onChange={(event) =>
                  editor
                    .chain()
                    .focus()
                    .updateAttributes('image', { align: event.target.value })
                    .run()
                }
              >
                <option value="left">Ліворуч</option>
                <option value="center">По центру</option>
                <option value="right">Праворуч, текст обтікає</option>
              </select>
            </label>
            <label className="text-body-xs text-text-secondary flex items-center gap-1">
              Ширина фото
              <select
                aria-label="Ширина зображення"
                className="bg-surface-raised border-input h-8 rounded-lg border px-2"
                value={editor.getAttributes('image').width ?? '50'}
                onChange={(event) =>
                  editor
                    .chain()
                    .focus()
                    .updateAttributes('image', { width: event.target.value })
                    .run()
                }
              >
                <option value="30">30%</option>
                <option value="40">40%</option>
                <option value="50">50%</option>
                <option value="60">60%</option>
                <option value="70">70%</option>
                <option value="100">100%</option>
              </select>
            </label>
          </>
        ) : null}
        <Divider />
        <ToolButton
          label={t.richText.undo}
          disabled={!editor.can().undo()}
          onClick={() => editor.chain().focus().undo().run()}
        >
          <Undo2 />
        </ToolButton>
        <ToolButton
          label={t.richText.redo}
          disabled={!editor.can().redo()}
          onClick={() => editor.chain().focus().redo().run()}
        >
          <Redo2 />
        </ToolButton>
      </div>

      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void insertImage(file);
          event.target.value = '';
        }}
      />

      <EditorContent editor={editor} className="px-4 py-3" />
    </div>
  );
}

function ToolButton({
  label,
  active = false,
  disabled = false,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      disabled={disabled}
      // Тримає виділення тексту в редакторі, коли натискають кнопку панелі.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={cn(
        'text-text-secondary hover:bg-accent hover:text-foreground flex size-8 items-center justify-center rounded-lg transition-colors disabled:opacity-40 [&_svg]:size-4',
        active && 'bg-card text-primary',
      )}
    >
      {children}
    </button>
  );
}

function Divider() {
  return <span aria-hidden className="bg-divider mx-1 my-1 w-px" />;
}
