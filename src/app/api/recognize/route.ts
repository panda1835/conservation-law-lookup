import { recognitionDetails } from './catalog';
import { recognizeWithSpace } from './inference';

export const runtime = 'nodejs';
export const maxDuration = 180;
const MAX_BYTES = 10 * 1024 * 1024;

function reply(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: Request) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(request.headers.get('content-type') ?? '')) {
    return reply({ error: 'unsupported_image' }, 415);
  }
  if (Number(request.headers.get('content-length')) > MAX_BYTES) return reply({ error: 'image_too_large' }, 413);
  const reader = request.body?.getReader();
  if (!reader) return reply({ error: 'invalid_image' }, 400);
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) {
        await reader.cancel();
        return reply({ error: 'image_too_large' }, 413);
      }
      chunks.push(value);
    }
    if (!size) return reply({ error: 'invalid_image' }, 400);
    const bytes = Buffer.concat(chunks);
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(170000)]);
    let payload;
    const serviceUrl = process.env.RECOGNITION_SERVICE_URL ||
      (process.env.HF_SPACE_ID ? null : 'https://species-recognition-law.lehoangphuc.com');
    if (serviceUrl) {
      const response = await fetch(`${serviceUrl.replace(/\/$/, '')}/recognize`, {
        method: 'POST',
        headers: {
          'Content-Type': request.headers.get('content-type')!,
          ...(process.env.RECOGNITION_SERVICE_TOKEN ? {
            Authorization: `Bearer ${process.env.RECOGNITION_SERVICE_TOKEN}`,
          } : {}),
        },
        body: bytes,
        signal,
        cache: 'no-store',
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        const allowed = [400, 413, 415, 429, 504];
        return reply({ error: allowed.includes(response.status) ? error.error ?? 'unavailable' : 'unavailable' },
          allowed.includes(response.status) ? response.status : 503);
      }
      payload = await response.json();
    } else {
      payload = await recognizeWithSpace(bytes, request.headers.get('content-type')!, signal);
    }
    if (!Array.isArray(payload.matches)) throw new Error('Invalid inference response');
    const matches = payload.matches.slice(0, 5).flatMap((match: { scientificName: string; similarity: number }) => {
      if (typeof match.scientificName !== 'string' || !Number.isFinite(match.similarity)) return [];
      const detail = recognitionDetails(match.scientificName, match.similarity);
      return detail ? [detail] : [];
    });
    return reply({ matches });
  } catch (failure) {
    const message = failure instanceof Error ? failure.message : '';
    if (/quota|runs limit/i.test(message)) {
      return reply({ error: 'quota_exceeded' }, 429);
    }
    if (failure instanceof Error && failure.name === 'TimeoutError') {
      return reply({ error: 'queue_timeout' }, 504);
    }
    return reply({ error: 'unavailable' }, 503);
  } finally {
    reader.releaseLock();
  }
}
