"""Draw Sukarap Squad anime art with an open-source model, on CPU (GitHub Actions), for free.

    python scripts/sukarap_art.py art/sukarap/test-prompts.json [out_dir]
    ART_ONLY=name1,name2 draws only those images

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
# DMD2 4-step distillation LoRA: sharper than LCM and twice as fast. ART_SPEEDUP=lcm switches back.
SPEEDUP = os.environ.get("ART_SPEEDUP", "dmd2")
STEPS = int(os.environ.get("ART_STEPS", "4" if SPEEDUP == "dmd2" else "8"))
W, H = int(os.environ.get("ART_W", "768")), int(os.environ.get("ART_H", "1152"))

spec_path = sys.argv[1]
spec = json.load(open(spec_path, encoding="utf-8"))
out_dir = sys.argv[2] if len(sys.argv) > 2 else spec["out"]
os.makedirs(out_dir, exist_ok=True)
torch.set_num_threads(os.cpu_count() or 4)

pipe = StableDiffusionXLPipeline.from_pretrained(MODEL, torch_dtype=torch.float32, use_safetensors=True)
if SPEEDUP == "dmd2":
    pipe.load_lora_weights("tianweiy/DMD2", weight_name="dmd2_sdxl_4step_lora_fp16.safetensors")
else:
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
        **({"timesteps": [999, 749, 499, 249]} if SPEEDUP == "dmd2" and STEPS == 4 else {}),
        guidance_scale=0.0 if SPEEDUP == "dmd2" else 1.5,
        width=W,
        height=H,
        generator=torch.Generator().manual_seed(img["seed"]),
    ).images[0]
    out.save(os.path.join(out_dir, f"{img['name']}.png"))
    print(f"{img['name']}: {time.time() - t:.0f}s", flush=True)
