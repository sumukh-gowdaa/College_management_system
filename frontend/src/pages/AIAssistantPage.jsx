import React from 'react';
import { Sparkles } from 'lucide-react';
import { AIChatPanel } from '../components/AIChatPanel';
import { Card, PageHeader } from '../components/ui/PageHeader';
import { StatusBadge } from '../components/ui/StatusBadge';

export function AIAssistantPage() {
  return (
    <div className="space-y-4">
      <PageHeader
        title="AI Academic Assistant"
        description="Powered by POST /api/assistant (alias /api/ai/chat) with pre-model RBAC scoping and a rule-based FAQ fallback when GEMINI_API_KEY is not configured in backend/.env."
        badge={
          <StatusBadge
            label={
              <span className="inline-flex items-center gap-1">
                <Sparkles className="h-3 w-3" /> Gemini Ready
              </span>
            }
            variant="indigo"
          />
        }
      />
      <Card padding="p-0" className="overflow-hidden">
        <AIChatPanel />
      </Card>
    </div>
  );
}
