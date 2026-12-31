"""QLoRA cho LabMate. Một adapter, một GPU, batch 1. Chọn smoke hoặc train rõ ràng."""
from __future__ import annotations

import argparse
import json
import math
import os
import random
import shutil
import time
from datetime import datetime
from importlib.metadata import version
from pathlib import Path

from booking import DATA, DATA_V2, ROOT, SEED, SPEC, compact, digest, encode, read_split, run_dataset
from eval_booking import evaluate
from serve import MODEL_ID, REVISION, load

ACCUM = 8
LR = 1e-4
EVAL_EVERY = 50
SAVE_EVERY = 10


def save_json(path, obj):
    path.write_text(json.dumps(obj, ensure_ascii=False, indent=2), encoding="utf-8")


def learning_rate(step, total):
    warmup = max(1, math.ceil(.05 * total))
    if step <= warmup:
        return LR * step / warmup
    return LR * (total - step + 1) / (total - warmup + 1)


def sample_order(data, epochs, smoke):
    """Trộn theo epoch độc lập để tiếp tục checkpoint mà không đổi thứ tự."""
    indices = list(range(len(data)))
    if smoke:
        longest = max(indices, key=lambda i: len(data[i][1][0]))
        indices.remove(longest)
        return [longest, *random.Random(SEED).sample(indices, 79)]
    return [i for epoch in range(epochs)
            for i in random.Random(SEED + epoch).sample(indices, len(indices))]


def attach_adapter(base, rank):
    from peft import LoraConfig, TaskType, get_peft_model, prepare_model_for_kbit_training
    base.config.use_cache = False
    base = prepare_model_for_kbit_training(base, use_gradient_checkpointing=True,
                                          activation_checkpointing_kwargs={"use_reentrant": False})
    model = get_peft_model(base, LoraConfig(
        task_type=TaskType.CAUSAL_LM, r=rank, lora_alpha=2*rank, lora_dropout=.05,
        bias="none", target_modules=["q_proj", "v_proj"]))
    if any("lora_" not in name for name, p in model.named_parameters() if p.requires_grad):
        raise RuntimeError("Có tham số gốc chưa đóng băng")
    model.print_trainable_parameters()
    return model.train()


def record_dev(state, summary, step):
    """Chỉ best đủ chuẩn được xuất. Trước đó xét tiến bộ về cấu trúc để tránh dừng quá sớm."""
    key = [summary["macro"], -summary["drop_errors"], -summary["p95"]]
    eligible = summary["valid"] >= .99 * summary["n"]
    if eligible and (state["best"] is None or key > state["best"]):
        state.update(best=key, stale=0, best_step=step)
        return True
    quality = [summary["valid"], summary["macro"]]
    if state["best"] is None and quality > state.get("progress", [-1, -1]):
        state.update(progress=quality, stale=0)
    else:
        state["stale"] += 1
    return False


def train_step(model, opt, batch, params, lr):
    import torch

    opt.zero_grad(set_to_none=True)
    for group in opt.param_groups:
        group["lr"] = lr
    losses = []
    for _, (tokens, n) in batch:
        x = torch.tensor([tokens], dtype=torch.long, device="cuda")
        labels = x.clone()
        labels[:, :n] = -100  # chỉ JSON assistant + token EOS
        with torch.autocast("cuda", dtype=torch.bfloat16):
            loss = model(input_ids=x, attention_mask=torch.ones_like(x), labels=labels).loss
        losses.append(loss.detach())
        (loss / len(batch)).backward()
    mean = torch.stack(losses).mean().item()
    if not math.isfinite(mean):
        raise ArithmeticError("Loss không hữu hạn, dừng trước khi cập nhật")
    if any(p.grad is None for p in params):
        raise RuntimeError("Thiếu gradient LoRA")
    torch.nn.utils.clip_grad_norm_(params, max_norm=1.0, error_if_nonfinite=True)
    opt.step()
    opt.zero_grad(set_to_none=True)
    return mean


def save_latest(run, model, opt, progress):
    import torch
    from peft import get_peft_model_state_dict

    state = {"progress": progress, "adapter": get_peft_model_state_dict(model, save_embedding_layers=False),
             "optimizer": opt.state_dict(), "cpu_rng": torch.get_rng_state(),
             "gpu_rng": torch.cuda.get_rng_state()}
    temp = run/"latest.tmp"
    torch.save(state, temp)
    temp.replace(run/"latest.pt")


def restore(run, model, opt):
    import torch
    from peft import set_peft_model_state_dict

    state = torch.load(run/"latest.pt", map_location="cpu", weights_only=True)
    result = set_peft_model_state_dict(model, state["adapter"])
    if result.unexpected_keys or any("lora_" in k for k in result.missing_keys):
        raise RuntimeError("Tham số adapter không khớp checkpoint")
    opt.load_state_dict(state["optimizer"])
    torch.set_rng_state(state["cpu_rng"])
    torch.cuda.set_rng_state(state["gpu_rng"])
    return state["progress"]


def verify_reload(model, folder, before):
    """Kiểm tra sau smoke bằng cách thay đổi rồi khôi phục đúng tensor adapter từ đĩa."""
    import torch
    from peft import get_peft_model_state_dict, set_peft_model_state_dict
    from safetensors.torch import load_file

    saved = load_file(str(folder/"adapter_model.safetensors"))
    if not any(not torch.equal(t, before[k]) for k, t in saved.items()):
        raise RuntimeError("Trọng số LoRA chưa thay đổi")
    with torch.no_grad():
        for p in model.parameters():
            if p.requires_grad:
                p.zero_()
    set_peft_model_state_dict(model, saved)
    live = get_peft_model_state_dict(model, save_embedding_layers=False)
    if saved.keys() != live.keys() or any(not torch.equal(t, live[k].cpu()) for k, t in saved.items()):
        raise RuntimeError("Nạp lại adapter khác bản đã lưu")
    print(f"Nạp lại thành công {len(saved)} tensor LoRA.")


def init_weights(model, folder, expected_sha):
    """Nạp các tensor V1 vào chính adapter đang train. Optimizer và lịch LR được tạo mới."""
    from peft import set_peft_model_state_dict
    from safetensors.torch import load as load_tensors

    raw = (folder/"final"/"adapter_model.safetensors").read_bytes()
    if digest(raw) != expected_sha:
        raise ValueError("Adapter nguồn đã thay đổi")
    result = set_peft_model_state_dict(model, load_tensors(raw))
    if result.unexpected_keys or any("lora_" in k for k in result.missing_keys):
        raise RuntimeError("Trọng số nguồn không khớp cấu hình LoRA")
    print("Đã khởi tạo một adapter từ", folder, flush=True)


def make_config(args):
    root = DATA.parent / args.dataset
    cfg = dict(mode=args.mode, model=MODEL_ID, revision=REVISION,
                manifest=digest((root/"manifest.json").read_bytes()), seed=SEED,
                rank=args.rank, alpha=2*args.rank, limits=[288, 96] if args.compact else [352, 160],
                epochs=args.epochs, batch=1, accumulation=ACCUM, lr=LR,
                eval_every=None if args.no_eval else EVAL_EVERY, quantization="nf4-double", dtype="bfloat16",
                modules=["q_proj", "v_proj"], dropout=.05, weight_decay=.01,
                versions={lib: version(lib) for lib in (
                    "torch", "transformers", "peft", "accelerate", "bitsandbytes", "jsonschema")})
    if root != DATA:
        cfg["dataset"] = args.dataset
    if args.init_run:
        source = json.loads((args.init_run/"config.json").read_text(encoding="utf-8"))
        if run_dataset(source) != DATA or source["mode"] != "train":
            raise ValueError("Cần run train V1 có adapter final")
        for key in ("model", "revision", "rank", "alpha", "modules", "quantization"):
            if source[key] != cfg[key]:
                raise ValueError(f"Cấu hình nguồn khác {key}")
        weights = args.init_run/"final"/"adapter_model.safetensors"
        cfg.update(init_run=args.init_run.name, init_sha256=digest(weights.read_bytes()))
    return cfg


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=("smoke", "train"))
    parser.add_argument("--out", type=Path, help="Thư mục mới để ghi kết quả")
    parser.add_argument("--resume", type=Path, help="Thư mục run đã có latest.pt")
    parser.add_argument("--dataset", choices=[DATA.name, DATA_V2.name], default=DATA.name)
    parser.add_argument("--init-run", type=Path, help="Khởi tạo bằng adapter final của run V1")
    parser.add_argument("--rank", type=int, choices=[4, 8], default=8)
    parser.add_argument("--epochs", type=int, choices=[1, 2, 3], default=3)
    parser.add_argument("--compact", action="store_true", help="Giới hạn 288+96 token nếu thiếu VRAM")
    parser.add_argument("--no-eval", action="store_true",
                        help="Chỉ huấn luyện, lưu adapter để xem trước khi đánh giá")
    args = parser.parse_args()
    smoke = args.mode == "smoke"
    if args.no_eval and smoke:
        parser.error("--no-eval chỉ dùng với train")
    if args.resume and (args.out or smoke):
        parser.error("Chỉ --resume với train, không kèm --out")
    import torch
    from peft import get_peft_model_state_dict
    from transformers.utils.logging import disable_progress_bar
    disable_progress_bar()
    if not torch.cuda.is_available() or not torch.cuda.is_bf16_supported():
        parser.error("Cần GPU CUDA hỗ trợ BF16")
    torch.manual_seed(SEED)
    cfg = make_config(args)
    root = run_dataset(cfg)
    if args.resume:
        run = args.resume
        if cfg != json.loads((run/"config.json").read_text(encoding="utf-8")):
            parser.error("Cấu hình, dữ liệu hoặc thư viện đã đổi so với run gốc")
    else:
        parent = Path(os.environ.get("LABMATE_RUNS", ROOT/"runs"))
        run = args.out or parent / datetime.now().strftime(args.mode + "-%Y%m%d-%H%M%S")
        run.mkdir(parents=True, exist_ok=False)
        save_json(run/"config.json", cfg)
        for path in [root/"manifest.json", SPEC/"system.vi.txt", SPEC/"turn.schema.json"]:
            shutil.copyfile(path, run/path.name)
    print(f"Run: {run.resolve()}", flush=True)
    train_rows = read_split("train", root)
    dev_rows = [] if smoke or args.no_eval else read_split("dev", root)
    tok, base = load("4bit")
    train = [(r, encode(tok, r, cfg["limits"])) for r in train_rows]
    dev = [(r, encode(tok, r, cfg["limits"])) for r in dev_rows]
    order = sample_order(train, args.epochs, smoke)
    if len(order) % ACCUM:
        raise ValueError("Số lượt train phải chia hết cho số bước tích lũy gradient")
    total = len(order)//ACCUM
    if args.no_eval:
        print(f"Chỉ train: {len(train)} mẫu, {args.epochs} epoch, {total} bước. Không chấm model.")
    elif not smoke and not args.resume:
        evaluate(base, tok, dev, run/"dev-base.json", cfg["limits"][1])
    model = attach_adapter(base, args.rank)
    if args.init_run and not args.resume:
        init_weights(model, args.init_run, cfg["init_sha256"])
    params = [p for p in model.parameters() if p.requires_grad]
    opt = torch.optim.AdamW(params, lr=LR, weight_decay=.01, foreach=False)
    state = dict(step=0, best=None, stale=0)
    if args.resume:
        state = restore(run, model, opt)
        if state["step"] >= total or state["stale"] >= 2:
            parser.error("Run đã hoàn tất hoặc đã dừng sớm")
    if smoke:
        before = {k: v.detach().cpu().clone()
                  for k, v in get_peft_model_state_dict(model, save_embedding_layers=False).items()}
        frozen = [(p, p._version) for p in model.parameters() if not p.requires_grad]
        save_json(run/"smoke-ids.json", [train[i][0]["id"] for i in order])
    torch.cuda.reset_peak_memory_stats()
    for step in range(state["step"]+1, total+1):
        start = time.perf_counter()
        batch = [train[i] for i in order[(step-1)*ACCUM:step*ACCUM]]
        lr = learning_rate(step, total)
        loss = train_step(model, opt, batch, params, lr)
        torch.cuda.synchronize()
        metrics = dict(step=step, loss=round(loss, 5), lr=lr,
                       seconds=round(time.perf_counter()-start, 3),
                       peak_mib=torch.cuda.max_memory_allocated()//2**20)
        print(f"{step}/{total}", compact(metrics), flush=True)
        with (run/"steps.jsonl").open("a", encoding="utf-8") as out:
            out.write(compact(metrics)+"\n")
        state["step"] = step
        if args.no_eval and (step % EVAL_EVERY == 0 or step == total):
            folder = run/"final" if step == total else run/f"step-{step:03d}"
            model.save_pretrained(folder, save_embedding_layers=False)
            print(f"Đã lưu adapter ở bước {step}: {folder}", flush=True)
        elif not smoke and step % EVAL_EVERY == 0:
            summary = evaluate(model, tok, dev, run/f"dev-{step}.json", cfg["limits"][1])
            if record_dev(state, summary, step):
                model.save_pretrained(run/"best", save_embedding_layers=False)
        if step % SAVE_EVERY == 0:
            save_latest(run, model, opt, state)
        if state["stale"] >= 2:
            print("Dừng sớm sau hai lần đánh giá không cải thiện.")
            break
    if smoke:
        if any(p._version != version_before or p.grad is not None for p, version_before in frozen):
            raise RuntimeError("Trọng số gốc bị thay đổi")
        model.save_pretrained(run/"pilot", save_embedding_layers=False)
        verify_reload(model, run/"pilot", before)
        if restore(run, model, opt) != state:
            raise RuntimeError("Lỗi tiếp tục checkpoint")
        evaluate(model, tok, [train[order[0]]], run/"smoke-output.json", cfg["limits"][1])
    elif args.no_eval:
        state = dict(step=state["step"], epochs=args.epochs, train_rows=len(train),
                     evaluation="deferred", adapter="final")
    elif state["best"] is None:
        print("Chưa có bản đạt 99% cấu trúc. Xem các báo cáo dev trước khi thử lại.")
    save_json(run/"summary.json", {**state, "peak_mib": torch.cuda.max_memory_allocated()//2**20,
                                  "reserved_mib": torch.cuda.max_memory_reserved()//2**20})


if __name__ == "__main__":
    main()
