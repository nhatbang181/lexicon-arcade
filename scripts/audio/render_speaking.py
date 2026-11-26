"""
render_speaking.py - Offline audio renderer for Lexicon Arcade Speaking module (M5).

Specs: docs/06-AUDIO-PIPELINE.md, docs/04-DATA-SPEC.md §7
- Reads public/data/speaking/{part1,part2,part3,phrases}.json
- Uses edge-tts neural voices:
  * Examiner: en-GB-RyanNeural / en-GB-LibbyNeural
  * Sample answers (areSample, band8Sample): en-AU-NatashaNeural
  * Phrases: alternating natural voices
- Normalization: -16 LUFS, true peak <= -1.0 dBTP, mono 48 kbps, 24 kHz MP3
- Modes:
  * --priority (default): 3 Part 1 topics (questions + areSample),
                          3 Part 2 cue cards (prompts + band8Sample),
                          3 corresponding Part 3 sets (questions + followUps),
                          20 Speaking Phrases,
                          Examiner transitions
  * --all: Renders all 841+ files for the complete speaking bank
"""

import os
import sys
import json
import asyncio
import argparse
import time
from pathlib import Path

# Ensure repo root is on sys.path
REPO_ROOT = Path(__file__).resolve().parent.parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from scripts.audio.common import (
    REPO_ROOT,
    load_cache,
    save_cache,
    synthesize_and_process
)

SPEAKING_DATA_DIR = REPO_ROOT / "public" / "data" / "speaking"
PART1_JSON = SPEAKING_DATA_DIR / "part1.json"
PART2_JSON = SPEAKING_DATA_DIR / "part2.json"
PART3_JSON = SPEAKING_DATA_DIR / "part3.json"
PHRASES_JSON = SPEAKING_DATA_DIR / "phrases.json"

SPEAKING_AUDIO_DIR = REPO_ROOT / "public" / "audio" / "speaking"
TRANSITIONS_DIR = SPEAKING_AUDIO_DIR / "transitions"

DEFAULT_EXAMINER_VOICE = "en-GB-RyanNeural"
DEFAULT_EXAMINER_FEMALE = "en-GB-LibbyNeural"
DEFAULT_SAMPLE_VOICE = "en-AU-NatashaNeural"

TRANSITION_SCRIPTS = [
    {
        "id": "p1_intro",
        "file": "audio/speaking/transitions/p1_intro.mp3",
        "text": "Good afternoon. My name is Ryan. Could you tell me your full name, please? Thank you. In this first part, I would like to ask you some questions about yourself.",
        "voice": DEFAULT_EXAMINER_VOICE
    },
    {
        "id": "p2_intro",
        "file": "audio/speaking/transitions/p2_intro.mp3",
        "text": "Now, I am going to give you a topic, and I would like you to talk about it for one to two minutes. Before you talk, you will have one minute to think about what you are going to say. You can make some notes if you wish. Here is your topic.",
        "voice": DEFAULT_EXAMINER_VOICE
    },
    {
        "id": "p2_start",
        "file": "audio/speaking/transitions/p2_start.mp3",
        "text": "All right? Remember, you have one to two minutes for this, so do not worry if I stop you. I will tell you when the time is up. Can you start speaking now, please?",
        "voice": DEFAULT_EXAMINER_VOICE
    },
    {
        "id": "p3_intro",
        "file": "audio/speaking/transitions/p3_intro.mp3",
        "text": "We have been talking about a topic, and now I would like to discuss with you one or two more general questions related to this.",
        "voice": DEFAULT_EXAMINER_VOICE
    },
    {
        "id": "conclusion",
        "file": "audio/speaking/transitions/conclusion.mp3",
        "text": "Thank you very much. That is the end of the speaking test.",
        "voice": DEFAULT_EXAMINER_VOICE
    }
]

def build_cue_card_spoken_text(card: dict) -> str:
    """Format full cue card spoken instructions for Part 2."""
    bullets_text = ", ".join(card.get("bullets", []))
    final_bullet = card.get("finalBullet", "")
    prompt = card.get("prompt", "")
    return f"{prompt} You should say: {bullets_text}, {final_bullet}"

def build_are_sample_text(are: dict) -> str:
    """Combine Answer, Reason, and Example for natural sample answer audio."""
    parts = []
    if are.get("answer"):
        parts.append(are["answer"].strip())
    if are.get("reason"):
        parts.append(are["reason"].strip())
    if are.get("example"):
        parts.append(are["example"].strip())
    return " ".join(parts)

def collect_audio_tasks(priority_only: bool = True, examiner_voice: str = DEFAULT_EXAMINER_VOICE, sample_voice: str = DEFAULT_SAMPLE_VOICE) -> list[dict]:
    tasks = []

    # 1. Part 1
    with open(PART1_JSON, "r", encoding="utf-8") as f:
        p1_topics = json.load(f)

    target_topics = p1_topics[:3] if priority_only else p1_topics
    for t_idx, topic in enumerate(target_topics):
        # Alternate examiner voice slightly across topics for variety
        v_exam = examiner_voice if t_idx % 2 == 0 else DEFAULT_EXAMINER_FEMALE
        for q in topic.get("questions", []):
            # Question audio (exact JSON path)
            rel_audio = q["audio"]
            tasks.append({
                "type": "p1_question",
                "id": q["qid"],
                "text": q["text"],
                "voice": v_exam,
                "out_path": REPO_ROOT / "public" / rel_audio,
                "rel_path": rel_audio,
            })

            # areSample audio (sample answer)
            are = q.get("areSample")
            if are:
                sample_text = build_are_sample_text(are)
                stem = Path(rel_audio).stem
                sample_rel = f"audio/speaking/{stem}_sample.mp3"
                tasks.append({
                    "type": "p1_sample",
                    "id": f"{q['qid']}_sample",
                    "text": sample_text,
                    "voice": sample_voice,
                    "out_path": REPO_ROOT / "public" / sample_rel,
                    "rel_path": sample_rel,
                })

    # 2. Part 2 Cue Cards
    with open(PART2_JSON, "r", encoding="utf-8") as f:
        p2_cards = json.load(f)

    target_cards = p2_cards[:3] if priority_only else p2_cards
    linked_p3_ids = set()
    for c_idx, card in enumerate(target_cards):
        v_exam = examiner_voice if c_idx % 2 == 0 else DEFAULT_EXAMINER_FEMALE
        linked_p3_ids.add(card.get("linkedPart3Id"))

        # Cue card audio (exact JSON path)
        rel_audio = card["audio"]
        spoken_text = build_cue_card_spoken_text(card)
        tasks.append({
            "type": "p2_cue_card",
            "id": card["id"],
            "text": spoken_text,
            "voice": v_exam,
            "out_path": REPO_ROOT / "public" / rel_audio,
            "rel_path": rel_audio,
        })

        # Band 8 Sample answer audio
        b8 = card.get("band8Sample")
        if b8 and b8.get("text"):
            stem = Path(rel_audio).stem
            sample_rel = f"audio/speaking/{stem}_sample.mp3"
            tasks.append({
                "type": "p2_sample",
                "id": f"{card['id']}_sample",
                "text": b8["text"],
                "voice": sample_voice,
                "out_path": REPO_ROOT / "public" / sample_rel,
                "rel_path": sample_rel,
            })

    # 3. Part 3 Sets
    with open(PART3_JSON, "r", encoding="utf-8") as f:
        p3_sets = json.load(f)

    if priority_only:
        target_sets = [s for s in p3_sets if s.get("id") in linked_p3_ids]
        if not target_sets:
            target_sets = p3_sets[:3]
    else:
        target_sets = p3_sets

    for s_idx, p3 in enumerate(target_sets):
        v_exam = examiner_voice if s_idx % 2 == 0 else DEFAULT_EXAMINER_FEMALE
        for q in p3.get("questions", []):
            rel_audio = q["audio"]
            tasks.append({
                "type": "p3_question",
                "id": q["qid"],
                "text": q["text"],
                "voice": v_exam,
                "out_path": REPO_ROOT / "public" / rel_audio,
                "rel_path": rel_audio,
            })
            for f_idx, fu in enumerate(q.get("followUps", [])):
                fu_audio = fu["audio"]
                tasks.append({
                    "type": "p3_followup",
                    "id": f"{q['qid']}_f{f_idx+1}",
                    "text": fu["text"],
                    "voice": v_exam,
                    "out_path": REPO_ROOT / "public" / fu_audio,
                    "rel_path": fu_audio,
                })

    # 4. Speaking Phrases
    with open(PHRASES_JSON, "r", encoding="utf-8") as f:
        phrases = json.load(f)

    target_phrases = phrases[:20] if priority_only else phrases
    for p_idx, p in enumerate(target_phrases):
        # Alternate naturally across phrases
        voice = sample_voice if p_idx % 2 == 0 else DEFAULT_EXAMINER_VOICE
        rel_audio = p["audio"]
        tasks.append({
            "type": "phrase",
            "id": p["id"],
            "text": p["phrase"],
            "voice": voice,
            "out_path": REPO_ROOT / "public" / rel_audio,
            "rel_path": rel_audio,
        })

    # 5. Examiner transitions
    for tr in TRANSITION_SCRIPTS:
        tasks.append({
            "type": "transition",
            "id": tr["id"],
            "text": tr["text"],
            "voice": tr["voice"],
            "out_path": REPO_ROOT / "public" / tr["file"],
            "rel_path": tr["file"],
        })

    return tasks

async def render_task(task: dict, sem: asyncio.Semaphore, cache: dict, lock: asyncio.Lock, force: bool = False) -> tuple[bool, str]:
    async with sem:
        out_p = task["out_path"]
        rel = task["rel_path"]
        if not force and out_p.exists() and out_p.stat().st_size > 1000:
            return False, f"CACHED {rel}"

        try:
            await synthesize_and_process(
                text=task["text"],
                output_path=out_p,
                voice=task["voice"],
                speed=1.0,
                engine="edge-tts",
                cache=cache,
                lock=lock,
                force=force
            )
            return True, f"OK {rel} ({task['type']}, voice: {task['voice']})"
        except Exception as e:
            return False, f"ERR {rel}: {e}"

async def main_async(args):
    print("=" * 65)
    mode_label = "ALL (841+ files)" if args.all else "PRIORITY (Fast M5 App Batch)"
    print(f"  Lexicon Arcade · Speaking Audio Renderer ({mode_label})")
    print("=" * 65)

    SPEAKING_AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    TRANSITIONS_DIR.mkdir(parents=True, exist_ok=True)

    priority_only = not args.all
    tasks = collect_audio_tasks(
        priority_only=priority_only,
        examiner_voice=args.examiner_voice,
        sample_voice=args.sample_voice
    )

    print(f"Collected {len(tasks)} audio tasks:")
    types_count = {}
    for t in tasks:
        types_count[t["type"]] = types_count.get(t["type"], 0) + 1
    for t_name, count in sorted(types_count.items()):
        print(f"  - {t_name:<16}: {count} files")

    cache = load_cache()
    lock = asyncio.Lock()
    sem = asyncio.Semaphore(args.concurrency)

    start_time = time.time()
    rendered_count = 0
    cached_count = 0
    error_count = 0

    batch_tasks = [render_task(task, sem, cache, lock, force=args.force) for task in tasks]
    for fut in asyncio.as_completed(batch_tasks):
        rendered, msg = await fut
        if msg.startswith("ERR"):
            print(f"  [ERROR] {msg}")
            error_count += 1
        elif msg.startswith("CACHED"):
            cached_count += 1
        else:
            rendered_count += 1
            if rendered_count % 10 == 0 or rendered_count == len(tasks):
                print(f"  [RENDERED {rendered_count}/{len(tasks)}] {msg}")

    save_cache(cache)
    elapsed = time.time() - start_time

    print("\n" + "=" * 65)
    print(f"Speaking Audio Render Summary:")
    print(f"  Rendered : {rendered_count} files")
    print(f"  Cached   : {cached_count} files")
    print(f"  Errors   : {error_count} files")
    print(f"  Elapsed  : {elapsed:.2f}s")

    # Check directory size
    all_sp_files = list(SPEAKING_AUDIO_DIR.rglob("*.mp3"))
    total_bytes = sum(f.stat().st_size for f in all_sp_files)
    total_mb = total_bytes / (1024 * 1024)
    print(f"  Total Speaking Audio Files : {len(all_sp_files)}")
    print(f"  Total Speaking Audio Size  : {total_mb:.2f} MB")
    print("=" * 65)

    if error_count > 0:
        sys.exit(1)

def main():
    parser = argparse.ArgumentParser(description="Render Speaking audio using Edge-TTS")
    parser.add_argument("--all", action="store_true", help="Render all 841+ speaking audio files")
    parser.add_argument("--priority", action="store_true", default=True, help="Render priority batch (default)")
    parser.add_argument("--concurrency", type=int, default=5, help="Number of concurrent TTS synthesis jobs")
    parser.add_argument("--examiner-voice", default=DEFAULT_EXAMINER_VOICE, help="Examiner Edge-TTS voice")
    parser.add_argument("--sample-voice", default=DEFAULT_SAMPLE_VOICE, help="Candidate sample Edge-TTS voice")
    parser.add_argument("--force", action="store_true", help="Force re-rendering of existing files")
    args = parser.parse_args()

    asyncio.run(main_async(args))

if __name__ == "__main__":
    main()
