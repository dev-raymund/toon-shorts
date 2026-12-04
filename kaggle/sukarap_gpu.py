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

os.environ.setdefault("PYTORCH_CUDA_ALLOC_CONF", "expandable_segments:True")
import subprocess
import sys

JOB_FILE = "__JOB_FILE__"
BRANCH = "__BRANCH__"
REPO = "https://github.com/dev-raymund/toon-shorts.git"
OUT = "/kaggle/working"

subprocess.run(["git", "clone", "--depth", "1", "-b", BRANCH, REPO, "/kaggle/temp/repo"], check=True)
subprocess.run([sys.executable, "-m", "pip", "install", "-q", "diffusers==0.35.2", "transformers==4.56.1", "accelerate==1.10.1",
                "peft==0.17.1", "sentencepiece", "ftfy", "imageio", "imageio-ffmpeg"], check=True)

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


_wan = None


def animate_wan(task):
    """Wan 2.2 TI2V-5B image-to-video: steadier faces and bodies than LTX, slower."""
    global _wan, _ltx
    from diffusers import AutoencoderKLWan, WanImageToVideoPipeline
    from diffusers.utils import export_to_video, load_image

    if _ltx is not None:
        _ltx = None
        torch.cuda.empty_cache()
    if _wan is None:
        mid = "Wan-AI/Wan2.2-TI2V-5B-Diffusers"
        vae = AutoencoderKLWan.from_pretrained(mid, subfolder="vae", torch_dtype=torch.float32)
        _wan = WanImageToVideoPipeline.from_pretrained(mid, vae=vae, torch_dtype=torch.bfloat16)
        _wan.enable_sequential_cpu_offload()  # 5B weights + attention do not fit a 15 GB T4 together
    path = task["image"]
    if os.path.exists(os.path.join(OUT, path)):
        path = os.path.join(OUT, path)
    w, h = task.get("size", [448, 768])
    image = load_image(path).resize((w, h))
    frames = _wan(
        image=image,
        prompt=f"2D anime, cel shading, {task['prompt']}",
        negative_prompt="blurry, morphing, melting, distorted face, extra limbs, low quality, static, still image, 3D render",
        width=w,
        height=h,
        num_frames=task.get("frames", 49),
        num_inference_steps=task.get("steps", 30),
        guidance_scale=5.0,
        generator=torch.Generator().manual_seed(task.get("seed", 0)),
    ).frames[0]
    dest = os.path.join(OUT, task.get("out", "public/video/sukarap"), f"{task['name']}.mp4")
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    export_to_video(frames, dest, fps=24)
    print("animated (wan)", task["name"], flush=True)


import time  # noqa: E402

log = []
for t in job["tasks"]:
    t0 = time.time()
    try:
        {"draw": draw, "animate": animate, "wan": animate_wan}[t["kind"]](t)
        log.append(f"ok {t.get('name', t['kind'])} {time.time() - t0:.0f}s")
    except Exception as e:  # keep going so one bad task doesn't waste the GPU session
        print("FAILED", t, repr(e), flush=True)
        import traceback
        log.append(f"FAILED {t.get('name', t['kind'])} {time.time() - t0:.0f}s {e!r}"[:600] + "\n" + traceback.format_exc()[-1500:])
        torch.cuda.empty_cache()
os.makedirs(os.path.join(OUT, "public/video/sukarap"), exist_ok=True)
with open(os.path.join(OUT, "public/video/sukarap", "_last-job-log.txt"), "w") as f:
    f.write(JOB_FILE + "\n" + "\n".join(log) + "\n")
print("done", flush=True)
