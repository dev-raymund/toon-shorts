"""Draw Sukarap Squad anime art with an open-source model, on CPU (GitHub Actions), for free.

    python scripts/sukarap_art.py art/sukarap/test-prompts.json public/art/sukarap/test

Model: Animagine XL 4.0 (open weights, outputs usable commercially under its license),
sped up with the LCM LoRA so each image takes a few minutes on CPU instead of half an hour.
"""
import json
import os
import sys
import time

import torch
from diffusers import LCMScheduler, StableDiffusionXLPipeline

MODEL = os.environ.get("ART_MODEL", "cagliostrolab/animagine-xl-4.0")
STEPS = int(os.environ.get("ART_STEPS", "8"))
W, H = int(os.environ.get("ART_W", "768")), int(os.environ.get("ART_H", "1152"))

spec_path, out_dir = sys.argv[1], sys.argv[2]
spec = json.load(open(spec_path, encoding="utf-8"))
os.makedirs(out_dir, exist_ok=True)
torch.set_num_threads(os.cpu_count() or 4)

pipe = StableDiffusionXLPipeline.from_pretrained(MODEL, torch_dtype=torch.float32, use_safetensors=True)
pipe.load_lora_weights("latent-consistency/lcm-lora-sdxl")
pipe.fuse_lora()
pipe.scheduler = LCMScheduler.from_config(pipe.scheduler.config)

only = set(os.environ.get("ART_ONLY", "").split(",")) - {""}
for img in spec["images"]:
    if only and img["name"] not in only:
        continue
    t = time.time()
    out = pipe(
        prompt=f"{img['prompt']}, {spec['style']}",
        negative_prompt=spec["negative"],
        num_inference_steps=STEPS,
        guidance_scale=1.5,
        width=W,
        height=H,
        generator=torch.Generator().manual_seed(img["seed"]),
    ).images[0]
    out.save(os.path.join(out_dir, f"{img['name']}.png"))
    print(f"{img['name']}: {time.time() - t:.0f}s", flush=True)
