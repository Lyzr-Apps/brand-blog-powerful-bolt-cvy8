'use client'

import React, { useState, useCallback, useEffect, useMemo } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { copyToClipboard } from '@/lib/clipboard'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { FiSearch, FiClock, FiCopy, FiCheck, FiArchive, FiRefreshCw, FiTrash2 } from 'react-icons/fi'

const BLOG_HISTORY_AGENT_ID = '69a2a2743ce1cadc5d8c9955'

interface HistoryEntry {
  id?: string
  title?: string
  date?: string
  tone?: string
  language?: string
  word_count?: number
  snippet?: string
  full_content?: string
  raw_data?: Record<string, unknown>
}

interface BlogHistorySectionProps {
  refreshTrigger?: number
  setActiveAgentId?: (id: string | null) => void
  sampleMode?: boolean
}

const SAMPLE_HISTORY: HistoryEntry[] = [
  {
    id: '1',
    title: 'The Future of Sustainable Technology in Modern Business',
    date: '2026-02-28T10:30:00.000Z',
    tone: 'Professional',
    language: 'English',
    word_count: 850,
    snippet: 'As we navigate an era defined by environmental consciousness and technological innovation, businesses worldwide are discovering that sustainability and profitability are not mutually exclusive...',
    full_content: '# The Future of Sustainable Technology in Modern Business\n\nAs we navigate an era defined by environmental consciousness and technological innovation, businesses worldwide are discovering that sustainability and profitability are not mutually exclusive.\n\n## Why Sustainable Tech Matters Now\n\nThe urgency of climate change has transformed sustainable technology from a niche interest into a business imperative.'
  },
  {
    id: '2',
    title: 'Building a Strong Brand Voice in the Digital Age',
    date: '2026-02-27T14:15:00.000Z',
    tone: 'Casual',
    language: 'English',
    word_count: 620,
    snippet: 'Your brand voice is more than just words on a page. It is the personality that shines through every tweet, every email, and every blog post you publish...',
    full_content: '# Building a Strong Brand Voice in the Digital Age\n\nYour brand voice is more than just words on a page. It is the personality that shines through every tweet, every email, and every blog post you publish.\n\n## Finding Your Unique Voice\n\nStart by asking yourself: if your brand were a person, how would they talk at a dinner party?'
  },
  {
    id: '3',
    title: 'Estrategias de Marketing Digital para 2026',
    date: '2026-02-26T09:00:00.000Z',
    tone: 'Authoritative',
    language: 'Spanish',
    word_count: 1100,
    snippet: 'El panorama del marketing digital continua evolucionando a un ritmo acelerado. Las empresas que adoptan las ultimas tendencias estan mejor posicionadas para captar la atencion de su audiencia...',
    full_content: '# Estrategias de Marketing Digital para 2026\n\nEl panorama del marketing digital continua evolucionando a un ritmo acelerado.'
  }
]

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-serif font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-serif font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-serif font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm leading-relaxed">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm leading-relaxed">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm leading-relaxed">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part
  )
}

function formatDate(dateStr?: string): string {
  if (!dateStr) return ''
  try {
    return new Date(dateStr).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  } catch {
    return dateStr
  }
}

export default function BlogHistorySection({ refreshTrigger, setActiveAgentId, sampleMode }: BlogHistorySectionProps) {
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [loading, setLoading] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [toneFilter, setToneFilter] = useState('all')
  const [selectedBlog, setSelectedBlog] = useState<HistoryEntry | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [copied, setCopied] = useState(false)

  const displayHistory = sampleMode && !loaded ? SAMPLE_HISTORY : history

  const loadHistory = useCallback(async () => {
    setLoading(true)
    setActiveAgentId?.(BLOG_HISTORY_AGENT_ID)

    try {
      // Primary source: localStorage
      const stored = JSON.parse(localStorage.getItem('blog_history') || '[]')
      if (Array.isArray(stored)) {
        setHistory(stored)
      }

      // Also try agent for any server-side history
      try {
        const result = await callAIAgent(
          'Retrieve and list all previously generated blog posts with their metadata.',
          BLOG_HISTORY_AGENT_ID
        )
        if (result.success) {
          let parsed = result?.response?.result
          if (typeof parsed === 'string') {
            try { parsed = JSON.parse(parsed) } catch { /* use as-is */ }
          }
          const agentBlogs = Array.isArray(parsed?.blogs) ? parsed.blogs : []
          if (agentBlogs.length > 0) {
            // Merge agent blogs with localStorage, avoiding duplicates by title
            const existingTitles = new Set((stored as HistoryEntry[]).map((b: HistoryEntry) => b?.title))
            const newBlogs = agentBlogs.filter((b: HistoryEntry) => b?.title && !existingTitles.has(b.title))
            if (newBlogs.length > 0) {
              const merged = [...stored, ...newBlogs]
              setHistory(merged)
              localStorage.setItem('blog_history', JSON.stringify(merged))
            }
          }
        }
      } catch { /* agent call is optional */ }
    } catch { /* localStorage may be unavailable */ }

    setLoaded(true)
    setLoading(false)
    setActiveAgentId?.(null)
  }, [setActiveAgentId])

  // Reload when refreshTrigger changes (blog generated in Setup tab)
  useEffect(() => {
    if (loaded && typeof refreshTrigger === 'number') {
      try {
        const stored = JSON.parse(localStorage.getItem('blog_history') || '[]')
        if (Array.isArray(stored)) {
          setHistory(stored)
        }
      } catch { /* ignore */ }
    }
  }, [refreshTrigger, loaded])

  const filteredHistory = useMemo(() => {
    let items = displayHistory
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      items = items.filter((b) =>
        (b?.title ?? '').toLowerCase().includes(q) ||
        (b?.snippet ?? '').toLowerCase().includes(q)
      )
    }
    if (toneFilter !== 'all') {
      items = items.filter((b) => (b?.tone ?? '').toLowerCase() === toneFilter.toLowerCase())
    }
    return items
  }, [displayHistory, searchQuery, toneFilter])

  const handleViewBlog = useCallback((blog: HistoryEntry) => {
    setSelectedBlog(blog)
    setDialogOpen(true)
  }, [])

  const handleCopy = useCallback(async () => {
    if (!selectedBlog?.full_content) return
    const success = await copyToClipboard(selectedBlog.full_content)
    if (success) {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }, [selectedBlog])

  const handleDeleteEntry = useCallback((id?: string) => {
    if (!id) return
    try {
      const updated = history.filter((b) => b?.id !== id)
      setHistory(updated)
      localStorage.setItem('blog_history', JSON.stringify(updated))
    } catch { /* ignore */ }
  }, [history])

  return (
    <div className="space-y-6">
      {/* Top Controls */}
      <Card className="rounded-none shadow-none border border-border">
        <CardContent className="pt-6">
          <div className="flex flex-col md:flex-row gap-4">
            {/* Search */}
            <div className="flex-1 relative">
              <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by topic or content..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 rounded-none"
              />
            </div>

            {/* Tone Filter */}
            <div className="w-full md:w-48">
              <Select value={toneFilter} onValueChange={setToneFilter}>
                <SelectTrigger className="rounded-none">
                  <SelectValue placeholder="Filter by tone" />
                </SelectTrigger>
                <SelectContent className="rounded-none">
                  <SelectItem value="all">All Tones</SelectItem>
                  {['Professional', 'Casual', 'Authoritative', 'Friendly', 'Technical'].map((t) => (
                    <SelectItem key={t} value={t.toLowerCase()}>{t}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Load / Refresh */}
            <Button
              variant="outline"
              onClick={loadHistory}
              disabled={loading}
              className="rounded-none gap-2"
            >
              {loading ? (
                <span className="h-4 w-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
              ) : (
                <FiRefreshCw className="h-4 w-4" />
              )}
              {loaded ? 'Refresh' : 'Load History'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* History List */}
      {loading && !loaded ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="rounded-none shadow-none border border-border">
              <CardContent className="pt-6 space-y-3">
                <Skeleton className="h-6 w-3/4 rounded-none" />
                <Skeleton className="h-4 w-full rounded-none" />
                <Skeleton className="h-4 w-2/3 rounded-none" />
                <div className="flex gap-2">
                  <Skeleton className="h-5 w-16 rounded-none" />
                  <Skeleton className="h-5 w-20 rounded-none" />
                  <Skeleton className="h-5 w-24 rounded-none" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : filteredHistory.length > 0 ? (
        <ScrollArea className="max-h-[600px]">
          <div className="space-y-4 pr-4">
            <p className="text-xs text-muted-foreground">
              {filteredHistory.length} blog{filteredHistory.length !== 1 ? 's' : ''} found
            </p>
            {filteredHistory.map((blog, idx) => (
              <Card
                key={blog?.id ?? idx}
                className="rounded-none shadow-none border border-border cursor-pointer transition-colors duration-200 hover:border-primary/50 hover:bg-muted/30"
                onClick={() => handleViewBlog(blog)}
              >
                <CardContent className="pt-6 space-y-3">
                  <div className="flex items-start justify-between gap-4">
                    <h3 className="font-serif font-semibold text-base tracking-tight leading-snug flex-1">
                      {blog?.title ?? 'Untitled'}
                    </h3>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => { e.stopPropagation(); handleDeleteEntry(blog?.id) }}
                      className="rounded-none shrink-0 h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                    >
                      <FiTrash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>

                  <p className="text-sm text-muted-foreground leading-relaxed line-clamp-2">
                    {blog?.snippet ?? ''}
                  </p>

                  <div className="flex flex-wrap items-center gap-2">
                    {blog?.date && (
                      <Badge variant="outline" className="rounded-none text-xs gap-1">
                        <FiClock className="h-3 w-3" />
                        {formatDate(blog.date)}
                      </Badge>
                    )}
                    {blog?.tone && (
                      <Badge variant="outline" className="rounded-none text-xs">
                        {blog.tone}
                      </Badge>
                    )}
                    {blog?.language && (
                      <Badge variant="outline" className="rounded-none text-xs">
                        {blog.language}
                      </Badge>
                    )}
                    {blog?.word_count != null && (
                      <Badge variant="secondary" className="rounded-none text-xs font-mono">
                        {blog.word_count} words
                      </Badge>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </ScrollArea>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <FiArchive className="h-12 w-12 text-muted-foreground/30 mb-4" />
          {loaded || sampleMode ? (
            <>
              <p className="text-sm text-muted-foreground">
                {searchQuery || toneFilter !== 'all' ? 'No blogs match your filters.' : 'No blogs generated yet.'}
              </p>
              <p className="text-xs text-muted-foreground/60 mt-1">
                {searchQuery || toneFilter !== 'all' ? 'Try adjusting your search or filter.' : 'Head to Setup to create your first blog post.'}
              </p>
            </>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">Click "Load History" to view your past blogs.</p>
              <p className="text-xs text-muted-foreground/60 mt-1">Your blog history is stored locally and retrieved from the agent.</p>
            </>
          )}
        </div>
      )}

      {/* Blog Detail Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] rounded-none">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl tracking-tight pr-8">
              {selectedBlog?.title ?? 'Blog Post'}
            </DialogTitle>
            <DialogDescription className="sr-only">
              Full blog post content
            </DialogDescription>
            <div className="flex flex-wrap items-center gap-2 pt-2">
              {selectedBlog?.date && (
                <Badge variant="outline" className="rounded-none text-xs gap-1">
                  <FiClock className="h-3 w-3" />
                  {formatDate(selectedBlog.date)}
                </Badge>
              )}
              {selectedBlog?.tone && (
                <Badge variant="outline" className="rounded-none text-xs">{selectedBlog.tone}</Badge>
              )}
              {selectedBlog?.language && (
                <Badge variant="outline" className="rounded-none text-xs">{selectedBlog.language}</Badge>
              )}
              {selectedBlog?.word_count != null && (
                <Badge variant="secondary" className="rounded-none text-xs font-mono">{selectedBlog.word_count} words</Badge>
              )}
            </div>
          </DialogHeader>

          <Separator />

          <ScrollArea className="max-h-[50vh] pr-4">
            {selectedBlog?.full_content ? (
              <div className="py-2">
                {renderMarkdown(selectedBlog.full_content)}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground py-4">No content available.</p>
            )}
          </ScrollArea>

          <Separator />

          <div className="flex justify-end">
            <Button
              variant="outline"
              size="sm"
              onClick={handleCopy}
              className="rounded-none gap-2"
            >
              {copied ? <FiCheck className="h-3.5 w-3.5" /> : <FiCopy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy Content'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
