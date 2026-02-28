'use client'

import React, { useState, useCallback } from 'react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Card, CardContent } from '@/components/ui/card'
import { FiEdit3, FiClock, FiActivity } from 'react-icons/fi'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import BlogSetupSection from './sections/BlogSetupSection'
import BlogHistorySection from './sections/BlogHistorySection'

const BLOG_GENERATION_AGENT_ID = '69a2a2746a12526be6e07028'
const BLOG_HISTORY_AGENT_ID = '69a2a2743ce1cadc5d8c9955'

const AGENTS = [
  { id: BLOG_GENERATION_AGENT_ID, name: 'Blog Generation Agent', purpose: 'Generates structured, brand-consistent blog posts' },
  { id: BLOG_HISTORY_AGENT_ID, name: 'Blog History Agent', purpose: 'Retrieves and lists previously generated blogs' }
]

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-primary text-primary-foreground text-sm"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

export default function Page() {
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [refreshTrigger, setRefreshTrigger] = useState(0)
  const [sampleMode, setSampleMode] = useState(false)

  const handleBlogGenerated = useCallback(() => {
    setRefreshTrigger((prev) => prev + 1)
  }, [])

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background text-foreground">
        {/* Header */}
        <header className="border-b border-border bg-background sticky top-0 z-10">
          <div className="max-w-5xl mx-auto px-6 py-5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <h1 className="font-serif text-2xl font-bold tracking-tight">
                Brand Tone<span className="text-primary">.</span>
              </h1>
              <Separator orientation="vertical" className="h-5" />
              <span className="text-sm text-muted-foreground font-sans">Blog Generator</span>
            </div>
            <div className="flex items-center gap-3">
              <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground cursor-pointer">
                Sample Data
              </Label>
              <Switch
                id="sample-toggle"
                checked={sampleMode}
                onCheckedChange={setSampleMode}
              />
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="max-w-5xl mx-auto px-6 py-8">
          <Tabs defaultValue="setup" className="space-y-6">
            <TabsList className="rounded-none border border-border bg-muted/30 p-1">
              <TabsTrigger value="setup" className="rounded-none gap-2 data-[state=active]:bg-background data-[state=active]:shadow-none">
                <FiEdit3 className="h-4 w-4" />
                Setup
              </TabsTrigger>
              <TabsTrigger value="history" className="rounded-none gap-2 data-[state=active]:bg-background data-[state=active]:shadow-none">
                <FiClock className="h-4 w-4" />
                History
              </TabsTrigger>
            </TabsList>

            <TabsContent value="setup" className="mt-6">
              <BlogSetupSection
                onBlogGenerated={handleBlogGenerated}
                setActiveAgentId={setActiveAgentId}
                sampleMode={sampleMode}
              />
            </TabsContent>

            <TabsContent value="history" className="mt-6">
              <BlogHistorySection
                refreshTrigger={refreshTrigger}
                setActiveAgentId={setActiveAgentId}
                sampleMode={sampleMode}
              />
            </TabsContent>
          </Tabs>

          {/* Agent Status */}
          <div className="mt-12">
            <Card className="rounded-none shadow-none border border-border">
              <CardContent className="pt-5 pb-4">
                <div className="flex items-center gap-2 mb-3">
                  <FiActivity className="h-4 w-4 text-muted-foreground" />
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Agent Status</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {AGENTS.map((agent) => {
                    const isActive = activeAgentId === agent.id
                    return (
                      <div
                        key={agent.id}
                        className={`flex items-start gap-3 p-3 border transition-colors duration-200 ${isActive ? 'border-primary/50 bg-primary/5' : 'border-border'}`}
                      >
                        <div className={`mt-1 h-2 w-2 shrink-0 rounded-full ${isActive ? 'bg-primary animate-pulse' : 'bg-muted-foreground/30'}`} />
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{agent.name}</p>
                          <p className="text-xs text-muted-foreground leading-relaxed">{agent.purpose}</p>
                          {isActive && (
                            <Badge variant="outline" className="rounded-none text-xs mt-1.5">Processing...</Badge>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </CardContent>
            </Card>
          </div>
        </main>
      </div>
    </ErrorBoundary>
  )
}
