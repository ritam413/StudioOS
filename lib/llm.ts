// lib/llm.ts
// LLM Rotator and API Client supporting Groq and Gemini with automatic failover, round-robin key rotation, and fallback mock support.

export interface LLMRequestOptions {
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
}

class LLMRotator {
  private currentIndex: number = 0;

  private getKeys() {
    const groqKey =
      process.env.GROQ_API_KEY ||
      process.env.GROQ_KEY ||
      process.env.GROQ_API_SECRET ||
      process.env.NEXT_PUBLIC_GROQ_API_KEY ||
      '';

    const geminiKey =
      process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_API_KEY ||
      process.env.GEMINI_KEY ||
      process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
      process.env.NEXT_PUBLIC_GEMINI_API_KEY ||
      process.env.NEXT_PUBLIC_GOOGLE_API_KEY ||
      '';

    return { groqKey, geminiKey };
  }

  private async callGroq(options: LLMRequestOptions, apiKey: string): Promise<string> {
    const url = 'https://api.groq.com/openai/v1/chat/completions';
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        messages: [
          { role: 'system', content: options.systemPrompt },
          { role: 'user', content: options.userPrompt },
        ],
        temperature: options.temperature ?? 0.1,
        response_format: { type: 'json_object' },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Groq API Error (${response.status}): ${errorText}`);
    }

    const data = await response.json();
    return data.choices?.[0]?.message?.content || '';
  }

  private async callGemini(options: LLMRequestOptions, apiKey: string): Promise<string> {
    // Use Gemini OpenAI-compatible endpoint
    const url = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions';
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gemini-2.5-flash',
        messages: [
          { role: 'system', content: options.systemPrompt },
          { role: 'user', content: options.userPrompt },
        ],
        temperature: options.temperature ?? 0.1,
        response_format: { type: 'json_object' },
      }),
    });

    if (!response.ok) {
      // Fallback model gemini-2.0-flash
      const fallbackResponse = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'gemini-2.0-flash',
          messages: [
            { role: 'system', content: options.systemPrompt },
            { role: 'user', content: options.userPrompt },
          ],
          temperature: options.temperature ?? 0.1,
          response_format: { type: 'json_object' },
        }),
      });

      if (!fallbackResponse.ok) {
        const errorText = await fallbackResponse.text();
        throw new Error(`Gemini API Error (${fallbackResponse.status}): ${errorText}`);
      }

      const fallbackData = await fallbackResponse.json();
      return fallbackData.choices?.[0]?.message?.content || '';
    }

    const data = await response.json();
    return data.choices?.[0]?.message?.content || '';
  }

  private generateMockFallback<T>(userPrompt: string): T {
    console.warn(
      '[LLM Rotator] No GROQ_API_KEY or GEMINI_API_KEY set in process.env. Generating structured mock output for testing.'
    );

    let classification = 'equipment_failure';
    let agents_to_run = ['scheduling', 'budget', 'risk'];
    let severity = 'high';
    let routing_notes = 'Equipment failure creates schedule delays, overtime costs, and next-day turnaround risks.';

    if (userPrompt.includes('actor_unavailable')) {
      classification = 'actor_unavailable';
      agents_to_run = ['scheduling', 'risk'];
      severity = 'medium';
      routing_notes = 'Actor unavailability requires scene reorder and availability chain check.';
    } else if (userPrompt.includes('weather')) {
      classification = 'weather';
      agents_to_run = ['scheduling', 'risk'];
      severity = 'medium';
      routing_notes = 'Weather event requires interior scene reorder and safety check.';
    } else if (userPrompt.includes('location_issue')) {
      classification = 'location_issue';
      agents_to_run = ['scheduling', 'budget'];
      severity = 'medium';
      routing_notes = 'Location issue requires scene reorder and budget recalculation.';
    }

    return {
      classification,
      severity,
      agents_to_run,
      routing_notes,
    } as unknown as T;
  }

  public async generateJSON<T>(options: LLMRequestOptions): Promise<{ data: T; providerUsed: string }> {
    const { groqKey, geminiKey } = this.getKeys();

    const availableProviders: Array<{ name: string; fn: () => Promise<string> }> = [];

    if (groqKey) {
      availableProviders.push({ name: 'groq', fn: () => this.callGroq(options, groqKey) });
    }
    if (geminiKey) {
      availableProviders.push({ name: 'gemini', fn: () => this.callGemini(options, geminiKey) });
    }

    if (availableProviders.length === 0) {
      const mockData = this.generateMockFallback<T>(options.userPrompt);
      return { data: mockData, providerUsed: 'mock_fallback' };
    }

    // Rotator index selection
    const startIndex = this.currentIndex % availableProviders.length;
    this.currentIndex = (this.currentIndex + 1) % availableProviders.length;

    let lastError: any = null;

    for (let i = 0; i < availableProviders.length; i++) {
      const providerIndex = (startIndex + i) % availableProviders.length;
      const provider = availableProviders[providerIndex];

      try {
        console.log(`[LLM Rotator] Calling provider: ${provider.name}`);
        const rawContent = await provider.fn();
        const cleanedText = this.cleanJSONResponse(rawContent);
        const data = JSON.parse(cleanedText) as T;
        return { data, providerUsed: provider.name };
      } catch (err: any) {
        console.warn(`[LLM Rotator] Provider ${provider.name} failed: ${err.message || err}. Trying next provider...`);
        lastError = err;
      }
    }

    // Fallback to mock if all API calls fail
    console.warn('[LLM Rotator] All live LLM calls failed. Using mock fallback.');
    const fallbackData = this.generateMockFallback<T>(options.userPrompt);
    return { data: fallbackData, providerUsed: 'mock_fallback' };
  }

  private cleanJSONResponse(raw: string): string {
    let text = raw.trim();
    if (text.startsWith('```json')) {
      text = text.replace(/^```json\s*/, '').replace(/\s*```$/, '');
    } else if (text.startsWith('```')) {
      text = text.replace(/^```\s*/, '').replace(/\s*```$/, '');
    }
    return text.trim();
  }
}

export const llmRotator = new LLMRotator();

export async function callLLMJSON<T>(systemPrompt: string, userPrompt: string): Promise<{ data: T; providerUsed: string }> {
  return llmRotator.generateJSON<T>({ systemPrompt, userPrompt });
}
