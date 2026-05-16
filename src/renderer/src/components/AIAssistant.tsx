import { useState, useRef, useEffect } from 'react'
import { Send, Sparkles, Loader2, User, Bot, Lightbulb, BookMarked, ClipboardList } from 'lucide-react'
import type { Lecture } from '../types'

interface Message {
  role: 'user' | 'assistant'
  content: string
}

interface AIAssistantProps {
  courseTitle: string
  currentLecture: Lecture
}

const QUICK_PROMPTS = [
  { icon: Lightbulb, label: 'Explain key concepts', text: 'What are the key concepts covered in this lecture?' },
  { icon: BookMarked, label: 'Summarize this lecture', text: 'Give me a concise summary of what I just watched.' },
  { icon: ClipboardList, label: 'Study tips', text: 'What should I focus on to master this topic?' },
  { icon: Sparkles, label: 'Real-world examples', text: 'Give me real-world examples of these concepts.' },
]

export function AIAssistant({ courseTitle, currentLecture }: AIAssistantProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: `Hi! I'm your AI learning assistant for **${courseTitle}**. I can help you understand concepts from "${currentLecture.title}" and beyond. What would you like to know?`
    }
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const sendMessage = async (text: string) => {
    if (!text.trim() || loading) return
    const userMsg = text.trim()
    setInput('')
    setMessages((prev) => [...prev, { role: 'user', content: userMsg }])
    setLoading(true)

    try {
      const response = await window.api.ai.answer(userMsg, courseTitle, currentLecture.title)
      setMessages((prev) => [...prev, { role: 'assistant', content: response }])
    } catch {
      setMessages((prev) => [...prev, { role: 'assistant', content: 'Sorry, I encountered an error. Please check your xAI API key in Settings.' }])
    } finally {
      setLoading(false)
    }
  }

  function renderMarkdown(text: string) {
    return text
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/`(.*?)`/g, '<code>$1</code>')
      .replace(/\n/g, '<br/>')
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', animation: 'fadeIn 0.2s ease' }}>
      {/* Quick prompts */}
      <div style={{ padding: '12px 16px 8px', borderBottom: '1px solid var(--border)' }}>
        <p style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 8 }}>Quick actions:</p>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {QUICK_PROMPTS.map(({ icon: Icon, label, text }) => (
            <button
              key={label}
              className="btn-ghost"
              style={{ fontSize: 11, padding: '4px 10px', gap: 4, border: '1px solid var(--border)', borderRadius: 'var(--radius-full)' }}
              onClick={() => sendMessage(text)}
            >
              <Icon size={11} color="var(--accent)" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Messages */}
      <div className="scroll-area" style={{ flex: 1, padding: '16px' }}>
        {messages.map((msg, i) => (
          <div
            key={i}
            style={{
              display: 'flex', gap: 10, marginBottom: 16,
              flexDirection: msg.role === 'user' ? 'row-reverse' : 'row',
              animation: 'fadeIn 0.2s ease'
            }}
          >
            <div style={{
              width: 28, height: 28, borderRadius: '50%', flexShrink: 0,
              background: msg.role === 'user' ? 'var(--accent-muted)' : 'rgba(34,197,94,0.15)',
              display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}>
              {msg.role === 'user'
                ? <User size={14} color="var(--accent)" />
                : <Bot size={14} color="var(--green)" />
              }
            </div>
            <div style={{
              maxWidth: '80%',
              background: msg.role === 'user' ? 'var(--accent-muted)' : 'var(--bg-card)',
              border: '1px solid',
              borderColor: msg.role === 'user' ? 'var(--border-accent)' : 'var(--border)',
              borderRadius: msg.role === 'user' ? '12px 12px 4px 12px' : '4px 12px 12px 12px',
              padding: '10px 14px',
              fontSize: 13,
              lineHeight: 1.6,
              color: 'var(--text-primary)',
            }}
              dangerouslySetInnerHTML={{ __html: renderMarkdown(msg.content) }}
            />
          </div>
        ))}

        {loading && (
          <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
            <div style={{
              width: 28, height: 28, borderRadius: '50%',
              background: 'rgba(34,197,94,0.15)',
              display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}>
              <Bot size={14} color="var(--green)" />
            </div>
            <div style={{
              background: 'var(--bg-card)', border: '1px solid var(--border)',
              borderRadius: '4px 12px 12px 12px', padding: '10px 14px',
              display: 'flex', alignItems: 'center', gap: 6
            }}>
              <Loader2 size={14} color="var(--accent)" className="animate-spin" />
              <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>Thinking...</span>
            </div>
          </div>
        )}

        <div ref={endRef} />
      </div>

      {/* Input */}
      <div style={{ padding: '12px 16px', borderTop: '1px solid var(--border)', flexShrink: 0 }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
          <input
            ref={inputRef}
            type="text"
            placeholder="Ask anything about this lecture..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') sendMessage(input) }}
            style={{ flex: 1 }}
          />
          <button
            className="btn btn-primary"
            style={{ padding: '8px 14px', flexShrink: 0 }}
            onClick={() => sendMessage(input)}
            disabled={loading || !input.trim()}
          >
            {loading ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
          </button>
        </div>
        <p style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 6, textAlign: 'center' }}>
          Powered by xAI Grok · Responses are AI-generated
        </p>
      </div>
    </div>
  )
}
