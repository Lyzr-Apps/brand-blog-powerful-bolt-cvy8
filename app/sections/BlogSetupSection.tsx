'use client'

import React, { useState, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { copyToClipboard } from '@/lib/clipboard'
import { KnowledgeBaseUpload } from '@/components/KnowledgeBaseUpload'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Slider } from '@/components/ui/slider'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import { FiFileText, FiCopy, FiCheck, FiAlertCircle } from 'react-icons/fi'
import { HiOutlineSparkles } from 'react-icons/hi'

const BLOG_GENERATION_AGENT_ID = '69a2a2746a12526be6e07028'
const RAG_ID = '69a2a25500c2d274880f6f78'

interface BlogData {
  title?: string
  introduction?: string
  body?: Array<{ heading?: string; content?: string }>
  conclusion?: string
  metadata?: {
    word_count?: number
    tone?: string
    language?: string
    topic?: string
  }
}

interface BlogSetupSectionProps {
  onBlogGenerated?: () => void
  setActiveAgentId?: (id: string | null) => void
  sampleMode?: boolean
}

const SAMPLE_BLOG: BlogData = {
  title: 'The Future of Sustainable Technology in Modern Business',
  introduction: 'As we navigate an era defined by environmental consciousness and technological innovation, businesses worldwide are discovering that sustainability and profitability are not mutually exclusive. In fact, the companies leading the charge in sustainable technology are often the ones experiencing the most robust growth and customer loyalty.',
  body: [
    {
      heading: 'Why Sustainable Tech Matters Now',
      content: 'The urgency of climate change has transformed sustainable technology from a niche interest into a business imperative. According to recent studies, **73% of consumers** prefer brands that demonstrate environmental responsibility. Companies integrating green technology into their operations report an average **15% reduction in operational costs** within the first two years of implementation.'
    },
    {
      heading: 'Key Areas of Innovation',
      content: 'From renewable energy integration to AI-driven resource optimization, the landscape of sustainable technology is vast. Cloud computing providers are transitioning to carbon-neutral data centers. Supply chain management tools now incorporate carbon footprint tracking. Even marketing platforms are adopting energy-efficient algorithms that reduce computational waste while maintaining performance.'
    },
    {
      heading: 'Implementation Strategies for Your Business',
      content: 'Starting your sustainability journey does not require a complete overhaul. Begin with an **energy audit** of your digital infrastructure. Evaluate your cloud hosting providers for their environmental commitments. Consider adopting circular economy principles in your product design process. Most importantly, measure and report your progress transparently to build trust with stakeholders.'
    }
  ],
  conclusion: 'The intersection of sustainability and technology represents one of the most significant opportunities for modern businesses. By embracing sustainable practices today, companies position themselves not only as responsible corporate citizens but as forward-thinking leaders prepared for the challenges and opportunities of tomorrow.',
  metadata: { word_count: 850, tone: 'Professional', language: 'English', topic: 'Sustainable Technology in Business' }
}

function formatBlogAsMarkdown(data: BlogData): string {
  let md = ''
  if (data?.title) md += `# ${data.title}\n\n`
  if (data?.introduction) md += `${data.introduction}\n\n`
  if (Array.isArray(data?.body)) {
    data.body.forEach((section) => {
      if (section?.heading) md += `## ${section.heading}\n\n`
      if (section?.content) md += `${section.content}\n\n`
    })
  }
  if (data?.conclusion) md += `${data.conclusion}\n`
  return md
}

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

export default function BlogSetupSection({ onBlogGenerated, setActiveAgentId, sampleMode }: BlogSetupSectionProps) {
  const [topic, setTopic] = useState('')
  const [tone, setTone] = useState('Professional')
  const [language, setLanguage] = useState('English')
  const [wordCount, setWordCount] = useState(800)
  const [loading, setLoading] = useState(false)
  const [blogData, setBlogData] = useState<BlogData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const displayData = sampleMode && !blogData ? SAMPLE_BLOG : blogData

  const handleGenerate = useCallback(async () => {
    if (!topic.trim()) return
    setLoading(true)
    setError(null)
    setBlogData(null)
    setActiveAgentId?.(BLOG_GENERATION_AGENT_ID)

    try {
      const message = `Generate a blog post about "${topic}" with the following settings:\n- Tone: ${tone}\n- Language: ${language}\n- Target Word Count: ${wordCount}\nPlease generate a comprehensive, brand-consistent blog post.`
      const result = await callAIAgent(message, BLOG_GENERATION_AGENT_ID)

      if (result.success) {
        let parsed = result?.response?.result
        if (typeof parsed === 'string') {
          try { parsed = JSON.parse(parsed) } catch { /* use as-is */ }
        }
        const data = parsed as BlogData
        setBlogData(data)

        // Store to localStorage for history
        try {
          const blogEntry = {
            id: Date.now().toString(),
            title: data?.title ?? 'Untitled Blog',
            date: new Date().toISOString(),
            tone: tone,
            language: language,
            word_count: data?.metadata?.word_count ?? wordCount,
            snippet: (data?.introduction ?? '').substring(0, 150) + '...',
            full_content: formatBlogAsMarkdown(data),
            raw_data: data
          }
          const history = JSON.parse(localStorage.getItem('blog_history') || '[]')
          history.unshift(blogEntry)
          localStorage.setItem('blog_history', JSON.stringify(history))
          onBlogGenerated?.()
        } catch { /* localStorage may be unavailable */ }
      } else {
        setError(result?.error ?? 'Failed to generate blog. Please try again.')
      }
    } catch (err) {
      setError('An unexpected error occurred. Please try again.')
    } finally {
      setLoading(false)
      setActiveAgentId?.(null)
    }
  }, [topic, tone, language, wordCount, onBlogGenerated, setActiveAgentId])

  const handleCopy = useCallback(async () => {
    if (!displayData) return
    const md = formatBlogAsMarkdown(displayData)
    const success = await copyToClipboard(md)
    if (success) {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }, [displayData])

  return (
    <div className="space-y-8">
      {/* Configuration Form */}
      <Card className="rounded-none shadow-none border border-border">
        <CardHeader className="pb-4">
          <CardTitle className="font-serif text-xl tracking-tight">Blog Configuration</CardTitle>
          <CardDescription className="text-sm text-muted-foreground leading-relaxed">
            Define your topic, tone, and preferences. Upload brand reference files to match your writing style.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Topic */}
          <div className="space-y-2">
            <Label htmlFor="topic" className="text-sm font-medium">Topic</Label>
            <Input
              id="topic"
              placeholder="Enter your blog topic..."
              value={sampleMode && !topic ? 'Sustainable Technology in Business' : topic}
              onChange={(e) => setTopic(e.target.value)}
              className="rounded-none"
            />
          </div>

          {/* Tone and Language row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label className="text-sm font-medium">Tone</Label>
              <Select value={tone} onValueChange={setTone}>
                <SelectTrigger className="rounded-none">
                  <SelectValue placeholder="Select tone" />
                </SelectTrigger>
                <SelectContent className="rounded-none">
                  {['Professional', 'Casual', 'Authoritative', 'Friendly', 'Technical'].map((t) => (
                    <SelectItem key={t} value={t}>{t}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-medium">Language</Label>
              <Select value={language} onValueChange={setLanguage}>
                <SelectTrigger className="rounded-none">
                  <SelectValue placeholder="Select language" />
                </SelectTrigger>
                <SelectContent className="rounded-none">
                  {['English', 'Spanish', 'French', 'German', 'Portuguese', 'Italian', 'Dutch', 'Japanese', 'Korean', 'Chinese'].map((l) => (
                    <SelectItem key={l} value={l}>{l}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Word Count Slider */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="text-sm font-medium">Target Word Count</Label>
              <span className="text-sm font-mono text-muted-foreground">{wordCount} words</span>
            </div>
            <Slider
              value={[wordCount]}
              onValueChange={(val) => setWordCount(val[0] ?? 800)}
              min={300}
              max={2000}
              step={50}
              className="w-full"
            />
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>300</span>
              <span>2000</span>
            </div>
          </div>

          <Separator />

          {/* Knowledge Base Upload */}
          <div className="space-y-2">
            <Label className="text-sm font-medium">Brand Reference Files (optional)</Label>
            <p className="text-xs text-muted-foreground leading-relaxed">Upload past blog posts or brand guidelines to match your writing style.</p>
            <KnowledgeBaseUpload ragId={RAG_ID} />
          </div>

          <Separator />

          {/* Generate Button */}
          <Button
            onClick={handleGenerate}
            disabled={loading || (!topic.trim() && !sampleMode)}
            className="w-full rounded-none font-medium tracking-tight"
            size="lg"
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <span className="h-4 w-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                Generating...
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <HiOutlineSparkles className="h-4 w-4" />
                Generate Blog
              </span>
            )}
          </Button>

          {error && (
            <div className="flex items-start gap-2 p-3 border border-destructive/50 bg-destructive/5 text-destructive text-sm">
              <FiAlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Preview Section */}
      <Card className="rounded-none shadow-none border border-border">
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between">
            <CardTitle className="font-serif text-xl tracking-tight">Preview</CardTitle>
            {displayData && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleCopy}
                className="rounded-none gap-2"
              >
                {copied ? <FiCheck className="h-3.5 w-3.5" /> : <FiCopy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy Markdown'}
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-4">
              <Skeleton className="h-8 w-3/4 rounded-none" />
              <Skeleton className="h-4 w-full rounded-none" />
              <Skeleton className="h-4 w-full rounded-none" />
              <Skeleton className="h-4 w-5/6 rounded-none" />
              <div className="h-4" />
              <Skeleton className="h-6 w-1/2 rounded-none" />
              <Skeleton className="h-4 w-full rounded-none" />
              <Skeleton className="h-4 w-full rounded-none" />
              <Skeleton className="h-4 w-4/5 rounded-none" />
              <div className="h-4" />
              <Skeleton className="h-6 w-2/3 rounded-none" />
              <Skeleton className="h-4 w-full rounded-none" />
              <Skeleton className="h-4 w-full rounded-none" />
            </div>
          ) : displayData ? (
            <ScrollArea className="max-h-[600px]">
              <article className="space-y-6 pr-4">
                {/* Title */}
                <h1 className="font-serif text-2xl md:text-3xl font-bold tracking-tight leading-tight">
                  {displayData?.title ?? 'Untitled'}
                </h1>

                {/* Metadata badges */}
                {displayData?.metadata && (
                  <div className="flex flex-wrap gap-2">
                    {displayData.metadata.word_count != null && (
                      <Badge variant="outline" className="rounded-none text-xs font-mono">
                        {displayData.metadata.word_count} words
                      </Badge>
                    )}
                    {displayData.metadata.tone && (
                      <Badge variant="outline" className="rounded-none text-xs">
                        {displayData.metadata.tone}
                      </Badge>
                    )}
                    {displayData.metadata.language && (
                      <Badge variant="outline" className="rounded-none text-xs">
                        {displayData.metadata.language}
                      </Badge>
                    )}
                    {displayData.metadata.topic && (
                      <Badge variant="secondary" className="rounded-none text-xs">
                        {displayData.metadata.topic}
                      </Badge>
                    )}
                  </div>
                )}

                <Separator />

                {/* Introduction */}
                {displayData?.introduction && (
                  <div className="text-base leading-relaxed text-foreground/90">
                    {renderMarkdown(displayData.introduction)}
                  </div>
                )}

                {/* Body sections */}
                {Array.isArray(displayData?.body) && displayData.body.map((section, idx) => (
                  <div key={idx} className="space-y-2">
                    {section?.heading && (
                      <h2 className="font-serif text-xl font-semibold tracking-tight mt-6">
                        {section.heading}
                      </h2>
                    )}
                    {section?.content && (
                      <div className="text-sm leading-relaxed text-foreground/85">
                        {renderMarkdown(section.content)}
                      </div>
                    )}
                  </div>
                ))}

                {/* Conclusion */}
                {displayData?.conclusion && (
                  <div className="mt-6 pt-4 border-t border-border">
                    <div className="text-sm leading-relaxed text-foreground/90 italic">
                      {renderMarkdown(displayData.conclusion)}
                    </div>
                  </div>
                )}
              </article>
            </ScrollArea>
          ) : (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <FiFileText className="h-12 w-12 text-muted-foreground/30 mb-4" />
              <p className="text-sm text-muted-foreground">Your generated blog will appear here.</p>
              <p className="text-xs text-muted-foreground/60 mt-1">Configure your settings above and click Generate Blog.</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
