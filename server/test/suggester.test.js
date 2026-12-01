import { afterEach, describe, expect, it, vi } from 'vitest';
import { config } from '../src/config.js';
import { suggestTask } from '../src/services/taskSuggester.js';

const reply = (content, ok = true) =>
  vi.fn().mockResolvedValue({
    ok,
    status: ok ? 200 : 500,
    json: async () => ({ choices: [{ message: { content } }] }),
  });

afterEach(() => {
  config.groqApiKey = '';
});

describe('suggestTask with a model configured', () => {
  it('uses and sanitizes the model output', async () => {
    config.groqApiKey = 'test-key';
    const fetchImpl = reply(
      JSON.stringify({
        title: '  Follow up with UI Designer ',
        description: 'Send a Slack message to confirm wireframe delivery status.',
        priority: 'urgent!!',
      }),
    );

    const s = await suggestTask('follow up with designer', { fetchImpl });
    expect(fetchImpl).toHaveBeenCalledOnce();
    expect(s).toEqual({
      title: 'Follow up with UI Designer',
      description: 'Send a Slack message to confirm wireframe delivery status.',
      priority: 'medium',
      source: 'ai',
    });
  });

  it('falls back to rules when the API fails or returns junk', async () => {
    config.groqApiKey = 'test-key';
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    const failed = await suggestTask('call the bank', { fetchImpl: reply('', false) });
    expect(failed.source).toBe('rules');

    const junk = await suggestTask('call the bank', { fetchImpl: reply('not json') });
    expect(junk).toMatchObject({ source: 'rules', title: 'Call the Bank' });
  });
});
