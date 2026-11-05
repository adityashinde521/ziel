/**
 * On-device model catalog. Files verified on Hugging Face on 5 Nov 2026: exact byte size, SHA-256 (LFS oid)
 * and a 200 on the resolve URL. All Apache-2.0. Q4_0 is the quant llama.rn's OpenCL path (Adreno 700+) supports.
 * Speeds are never claimed here: they are measured on the phone and shown from spans.
 */

export type ModelTier = 'compact' | 'balanced' | 'best';

export interface CatalogModel {
  id: string;
  tier: ModelTier;
  name: string;
  family: 'qwen3.5' | 'gemma4';
  params: string;
  quant: 'Q4_0';
  fileName: string;
  url: string;
  bytes: number;
  sha256: string;
  licence: 'Apache-2.0';
  /** Context window the app uses (not the model maximum). */
  ctx: number;
  /** What this model is good at in Ziel, from the iOS model comparison. */
  goodAt: string;
  /** Qwen3.5 thinks by default; the app turns thinking off. */
  thinkingDefault: boolean;
  stop: string[];
}

const HF = 'https://huggingface.co';

export const CATALOG: readonly CatalogModel[] = [
  {
    id: 'qwen3.5-0.8b-q4_0',
    tier: 'compact',
    name: 'Qwen3.5 0.8B',
    family: 'qwen3.5',
    params: '0.8B',
    quant: 'Q4_0',
    fileName: 'Qwen3.5-0.8B-Q4_0.gguf',
    url: `${HF}/unsloth/Qwen3.5-0.8B-GGUF/resolve/main/Qwen3.5-0.8B-Q4_0.gguf`,
    bytes: 507_154_688,
    sha256: '444406ddd926550c724ec18d5120a9d40ded44908a063b0e66e9a7e5464c652c',
    licence: 'Apache-2.0',
    ctx: 2048,
    goodAt: 'Fast short explanations on phones with little memory',
    thinkingDefault: true,
    stop: ['<|im_end|>', '<|endoftext|>'],
  },
  {
    id: 'qwen3.5-2b-q4_0',
    tier: 'balanced',
    name: 'Qwen3.5 2B',
    family: 'qwen3.5',
    params: '2B',
    quant: 'Q4_0',
    fileName: 'Qwen3.5-2B-Q4_0.gguf',
    url: `${HF}/unsloth/Qwen3.5-2B-GGUF/resolve/main/Qwen3.5-2B-Q4_0.gguf`,
    bytes: 1_214_873_856,
    sha256: 'cd70221bebaee0503e0f6717e174250cd7825aa88438b3aabec9ad55731d9bb1',
    licence: 'Apache-2.0',
    ctx: 2048,
    goodAt: 'Chat replies and reading plan changes from your words',
    thinkingDefault: true,
    stop: ['<|im_end|>', '<|endoftext|>'],
  },
  {
    id: 'gemma-4-e2b-it-q4_0',
    tier: 'best',
    name: 'Gemma 4 E2B',
    family: 'gemma4',
    params: 'E2B',
    quant: 'Q4_0',
    fileName: 'gemma-4-E2B_q4_0-it.gguf',
    url: `${HF}/google/gemma-4-E2B-it-qat-q4_0-gguf/resolve/main/gemma-4-E2B_q4_0-it.gguf`,
    bytes: 3_349_516_256,
    sha256: 'fa401b55b07ee70a54c6dae3903c783a6e65064312529ea57175cb5f8dec6634',
    licence: 'Apache-2.0',
    ctx: 2048,
    goodAt: 'Best German and the safest chat answers',
    thinkingDefault: false,
    stop: ['<end_of_turn>', '<eos>'],
  },
];

export function modelById(id: string | null | undefined): CatalogModel | undefined {
  return CATALOG.find((m) => m.id === id);
}
