"""Apply only product operations credentials; retain and reuse the deployed image."""
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import time
import urllib.request
import uuid

KEYS = ("KARDA_OPS_CLIENT_ID", "KARDA_OPS_CLIENT_SECRET", "KARDA_OPS_PRODUCT_ID", "KARDA_OPS_ENABLED")
ROOT = Path("/srv/md0/karda")

def validate(values):
    if not isinstance(values, dict) or set(values) != set(KEYS):
        raise ValueError("invalid configuration fields")
    if any(not isinstance(v, str) or not v or len(v) > 4096 or any(ord(c) < 32 or ord(c) > 126 for c in v) for v in values.values()):
        raise ValueError("invalid configuration value")
    if values[KEYS[0]] == "karda" or values[KEYS[3]] != "on":
        raise ValueError("independent workforce client and explicit enable required")
    uuid.UUID(values[KEYS[2]])
    return values

def dotenv_value(value):
    # Compose single quotes prevent interpolation; escape quote/backslash literally.
    return "'" + value.replace(chr(92), chr(92) * 2).replace("'", chr(92) + "'") + "'"

def merge_config(original, values):
    validate(values)
    lines = original.splitlines()
    pattern = re.compile(r"^\s*(?:export\s+)?(" + "|".join(KEYS) + r")\s*=")
    result = [line for line in lines if not pattern.match(line)]
    result.extend(key + "=" + dotenv_value(values[key]) for key in KEYS)
    return "\n".join(result) + "\n"

def atomic_write(destination, data, previous):
    fd, name = tempfile.mkstemp(prefix=".operations-", dir=destination.parent)
    try:
        os.fchmod(fd, 0o600)
        os.fchown(fd, previous.st_uid, previous.st_gid)
        with os.fdopen(fd, "wb") as stream:
            stream.write(data)
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(name, destination)
    finally:
        if os.path.exists(name):
            os.unlink(name)

def run(command, env=None):
    return subprocess.run(command, env=env, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=180).stdout

def request_json(path):
    with urllib.request.urlopen("http://127.0.0.1:3240" + path, timeout=5) as response:
        return json.load(response)

def assert_version(health, expected):
    actual = health.get("gitSha", "")
    if health.get("product") != "karda" or not isinstance(actual, str) or len(actual) < 8 or not expected.startswith(actual):
        raise ValueError("running Karda version mismatch")

def apply(expected, values):
    if not re.fullmatch(r"[a-f0-9]{40}", expected):
        raise ValueError("full deployed SHA required")
    validate(values)
    assert_version(request_json("/api/health"), expected)
    destination = ROOT / "etc/.env"
    if destination.is_symlink() or not destination.is_file():
        raise ValueError("operator environment missing or symlink")
    previous = destination.stat()
    original = destination.read_bytes()
    updated = merge_config(original.decode("utf-8"), values).encode("utf-8")
    inspected = json.loads(run(["docker", "inspect", "karda-app"]))[0]
    image = inspected["Config"]["Image"]
    if not isinstance(image, str) or not image or any(c.isspace() for c in image):
        raise ValueError("invalid deployed image")
    deploy = ROOT / "deploy"
    env = {**os.environ, "PRODUCT_CODE": "karda", "PRODUCT_CODE_SNAKE": "karda", "PROJECT_NAME": "karda", "DATA_DIR": str(ROOT / "data"), "APP_ENV_FILE": str(destination), "INTEGRATION_ENV_FILE": str(deploy / "config/integration-production.env")}
    fd, override_name = tempfile.mkstemp(prefix="operations-image-", suffix=".json", dir=deploy)
    with os.fdopen(fd, "w") as stream:
        json.dump({"services": {"app": {"image": image}}}, stream)
    compose = ["docker", "compose", "--project-name", "karda", "--env-file", str(destination), "-f", str(deploy / "docker-compose.yml"), "-f", override_name]
    written = False
    try:
        atomic_write(destination, updated, previous)
        written = True
        run(compose + ["up", "-d", "--no-deps", "--pull", "never", "--force-recreate", "app"], env)
        for _ in range(30):
            try:
                assert_version(request_json("/api/health"), expected)
                if request_json("/api/ready").get("status") != "ready":
                    raise ValueError("not ready")
                live = json.loads(run(["docker", "inspect", "karda-app"]))[0]
                current = dict(item.split("=", 1) for item in live["Config"]["Env"] if "=" in item)
                if any(current.get(key) != values[key] for key in KEYS):
                    raise ValueError("runtime configuration mismatch")
                if current.get(KEYS[0]) == current.get("OIDC_CLIENT_ID"):
                    raise ValueError("tenant client collision")
                print("Karda operations configuration applied; all four runtime values match; same image healthy and ready")
                return
            except Exception:
                time.sleep(2)
        raise RuntimeError("runtime verification failed")
    except Exception:
        if written:
            atomic_write(destination, original, previous)
            try:
                run(compose + ["up", "-d", "--no-deps", "--pull", "never", "--force-recreate", "app"], env)
                print("Previous Karda environment and application restored")
            except Exception:
                print("Previous environment restored; application recovery requires attention")
        raise RuntimeError("operations configuration failed; credential details suppressed") from None
    finally:
        Path(override_name).unlink(missing_ok=True)

if __name__ == "__main__":
    try:
        apply(sys.argv[1], json.load(sys.stdin))
    except Exception:
        print("Karda operations configuration failed; no credential values logged", file=sys.stderr)
        sys.exit(1)
