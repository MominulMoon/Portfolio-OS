import { useEffect, useMemo } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { marked } from 'marked'

interface TiptapMarkdownProps {
  content: string
  className?: string
}

export function TiptapMarkdown({ content, className = '' }: TiptapMarkdownProps) {
  const html = useMemo(() => marked.parse(content, { async: false }) as string, [content])

  const editor = useEditor({
    extensions: [StarterKit],
    content: html,
    editable: false,
    immediatelyRender: false,
  })

  useEffect(() => {
    if (editor && html) {
      editor.commands.setContent(html, { emitUpdate: false })
    }
  }, [editor, html])

  return (
    <div className={`tiptap-content ${className}`}>
      <EditorContent editor={editor} />
    </div>
  )
}
