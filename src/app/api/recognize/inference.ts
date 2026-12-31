import { Client, handle_file } from '@gradio/client';

type Submission = ReturnType<Client['submit']>;

/** Upload through Gradio and wait for the queued prediction, including cold starts. */
export async function recognizeWithSpace(bytes: Buffer, mimeType: string, signal: AbortSignal) {
  const space = process.env.HF_SPACE_ID ?? 'panda1835/vietnam-species-in-law';
  const token = process.env.HF_TOKEN;
  if (token && !token.startsWith('hf_')) throw new Error('Invalid Hugging Face token');
  let client: Client | undefined;
  let submission: Submission | undefined;
  let completed = false;
  let rejectAbort: (reason: unknown) => void = () => {};
  const aborted = new Promise<never>((_, reject) => { rejectAbort = reject; });
  const cancel = () => {
    if (submission && !completed) void submission.cancel().catch(() => {});
    client?.close();
    rejectAbort(signal.reason ?? new Error('Recognition cancelled'));
  };
  signal.addEventListener('abort', cancel, { once: true });
  const run = async () => {
    signal.throwIfAborted();
    client = await Client.connect(space, {
      ...(token ? { token: token as `hf_${string}` } : {}),
      events: ['data', 'status'],
    });
    if (signal.aborted) {
      client.close();
      signal.throwIfAborted();
    }
    const extension = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[mimeType] ?? 'jpg';
    const image = new File([new Uint8Array(bytes)], `photo.${extension}`, { type: mimeType });
    submission = client.submit('/predict', { image: handle_file(image) });
    let payload: unknown;
    for await (const event of submission) {
      if (event.type === 'data') payload = event.data[0];
      if (event.type === 'status' && event.stage === 'error') {
        throw new Error(typeof event.message === 'string' ? event.message : 'Space prediction failed');
      }
    }
    completed = true;
    if (!payload || typeof payload !== 'object' || !('matches' in payload) || !Array.isArray(payload.matches)) {
      throw new Error('Invalid Space prediction');
    }
    return payload;
  };
  try {
    return await Promise.race([run(), aborted]);
  } finally {
    signal.removeEventListener('abort', cancel);
    if (submission && !completed) void submission.cancel().catch(() => {});
    client?.close();
  }
}
