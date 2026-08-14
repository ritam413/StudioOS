// tests/llm.test.ts
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { llmRotator, callLLMJSON } from '../lib/llm';

describe('LLM Rotator Suite', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.resetModules();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('should generate mock fallback response when no API keys are set', async () => {
    delete process.env.GROQ_API_KEY;
    delete process.env.GROQ_KEY;
    delete process.env.GEMINI_API_KEY;
    delete process.env.GOOGLE_API_KEY;
    delete process.env.NEXT_PUBLIC_GROQ_API_KEY;
    delete process.env.NEXT_PUBLIC_GEMINI_API_KEY;

    const result = await callLLMJSON<{ classification: string }>(
      'System prompt',
      'User context: equipment_failure generator breakdown'
    );

    expect(result.providerUsed).toBe('mock_fallback');
    expect(result.data).toBeDefined();
    expect(result.data.classification).toBe('equipment_failure');
  });

  it('should correctly classify actor unavailability in mock fallback mode', async () => {
    delete process.env.GROQ_API_KEY;
    delete process.env.GEMINI_API_KEY;
    delete process.env.GOOGLE_API_KEY;

    const result = await callLLMJSON<{ classification: string; severity: string; agents_to_run: string[] }>(
      'System prompt',
      'User context: actor_unavailable stuck in traffic'
    );

    expect(result.providerUsed).toBe('mock_fallback');
    expect(result.data.classification).toBe('actor_unavailable');
    expect(result.data.agents_to_run).toContain('scheduling');
    expect(result.data.agents_to_run).toContain('risk');
  });

  it('should clean JSON code blocks correctly', async () => {
    const rawJson = '```json\n{\n  "status": "ok"\n}\n```';
    const cleaned = (llmRotator as any).cleanJSONResponse(rawJson);
    expect(cleaned).toBe('{\n  "status": "ok"\n}');
    expect(JSON.parse(cleaned)).toEqual({ status: 'ok' });
  });
});
