"""Sukarap Squad GPU worker, run as a Kaggle notebook on a free GPU.

GitHub Actions pushes this script to Kaggle with JOB_FILE filled in, waits, then downloads
/kaggle/working and commits the results. The script clones the public repo to read the job.

A job file (kaggle/jobs/*.json) has a list of tasks:
  {"kind": "draw", "prompts": "art/sukarap/cast-on-bikes.json"}           -> PNGs (Animagine XL 4.0)
  {"kind": "animate", "image": "public/art/sukarap/cast/bebe.png",
   "prompt": "he revs the engine and rides forward, dust flying", "name": "bebe-ride"}  -> MP4 (LTX-Video)
"""
import json
import os
import subprocess
import sys

JOB_FILE = "__JOB_FILE__"
BRANCH = "__BRANCH__"
REPO = "https://github.com/dev-raymund/toon-shorts.git"
OUT = "/kaggle/working"

subprocess.run(["git", "clone", "--depth", "1", "-b", BRANCH, REPO, "/kaggle/temp/repo"], check=True)
subprocess.run([sys.executable, "-m", "pip", "install", "-q", "diffusers==0.35.1", "transformers==4.56.1", "accelerate==1.10.1",
                "peft==0.17.1", "sentencepiece", "imageio", "imageio-ffmpeg"], check=True)

import torch  # noqa: E402

os.chdir("/kaggle/temp/repo")
job = json.load(open(JOB_FILE, encoding="utf-8"))
DEV = "cuda"


def draw(task):
    from diffusers import EulerAncestralDiscreteScheduler, StableDiffusionXLPipeline

    spec = json.load(open(task["prompts"], encoding="utf-8"))
    pipe = StableDiffusionXLPipeline.from_pretrained("cagliostrolab/animagine-xl-4.0", torch_dtype=torch.float16, use_safetensors=True)
    pipe.scheduler = EulerAncestralDiscreteScheduler.from_config(pipe.scheduler.config)
    pipe.enable_model_cpu_offload()
    pipe.enable_vae_slicing()
    out_dir = os.path.join(OUT, spec["out"])
    os.makedirs(out_dir, exist_ok=True)
    for img in spec["images"]:
        image = pipe(
            prompt=f"{img['prompt']}, {spec['style']}",
            negative_prompt=spec["negative"],
            num_inference_steps=28,
            guidance_scale=5.0,
            width=832,
            height=1216,
            generator=torch.Generator().manual_seed(img["seed"]),
        ).images[0]
        image.save(os.path.join(out_dir, f"{img['name']}.png"))
        print("drew", img["name"], flush=True)
    del pipe
    torch.cuda.empty_cache()


_ltx = None


def animate(task):
    global _ltx
    from diffusers import LTXImageToVideoPipeline
    from diffusers.utils import export_to_video, load_image

    if _ltx is None:
        _ltx = LTXImageToVideoPipeline.from_pretrained(task.get("model", "Lightricks/LTX-Video"), torch_dtype=torch.float16)
        _ltx.enable_model_cpu_offload()
        _ltx.vae.enable_tiling()
    path = task["image"]
    if os.path.exists(os.path.join(OUT, path)):  # drawn earlier in this same job
        path = os.path.join(OUT, path)
    image = load_image(path).resize((512, 768))
    frames = _ltx(
        image=image,
        prompt=f"anime style, 2D animation, {task['prompt']}",
        negative_prompt="worst quality, inconsistent motion, blurry, jittery, distorted, morphing face, extra limbs",
        width=512,
        height=768,
        num_frames=task.get("frames", 97),
        num_inference_steps=task.get("steps", 40),
        generator=torch.Generator().manual_seed(task.get("seed", 0)),
    ).frames[0]
    dest = os.path.join(OUT, task.get("out", "public/video/sukarap"), f"{task['name']}.mp4")
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    export_to_video(frames, dest, fps=24)
    print("animated", task["name"], flush=True)


for t in job["tasks"]:
    try:
        {"draw": draw, "animate": animate}[t["kind"]](t)
    except Exception as e:  # keep going so one bad task doesn't waste the GPU session
        print("FAILED", t, repr(e), flush=True)
print("done", flush=True)
