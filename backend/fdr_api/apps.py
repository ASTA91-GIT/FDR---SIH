import os
import shutil
import subprocess
import sys
import threading
import time
from pathlib import Path

import requests
from django.apps import AppConfig


_SKIP_COMMANDS = {
    'check',
    'collectstatic',
    'createsuperuser',
    'dbshell',
    'dumpdata',
    'flush',
    'loaddata',
    'makemigrations',
    'migrate',
    'seed_fdr360',
    'shell',
    'showmigrations',
    'test',
}


def find_ollama_executable() -> str | None:
    """Locate the local Ollama CLI binary across PATH and standard Windows install locations."""
    found = shutil.which('ollama')
    if found:
        return found

    if os.name == 'nt':
        candidates = [
            Path(os.environ.get('LOCALAPPDATA', '')) / 'Programs' / 'Ollama' / 'ollama.exe',
            Path(os.environ.get('ProgramFiles', r'C:\Program Files')) / 'Ollama' / 'ollama.exe',
        ]
        for candidate in candidates:
            if candidate.is_file():
                return str(candidate)
    return None


def prewarm_ollama_model(base_url: str = 'http://127.0.0.1:11434') -> None:
    """Load the first local Ollama model into GPU/RAM so interactive chat responds immediately."""
    for _ in range(30):
        try:
            tags = requests.get(f"{base_url.rstrip('/')}/api/tags", timeout=1.5)
            if tags.status_code == 200:
                models = [m.get('name') for m in tags.json().get('models', []) if m.get('name')]
                if models:
                    requests.post(
                        f"{base_url.rstrip('/')}/api/chat",
                        json={
                            'model': models[0],
                            'messages': [],
                            'keep_alive': '30m',
                            'options': {'num_ctx': 2048},
                        },
                        timeout=120,
                    )
                    print(f"[FDR360] Local LLM ready ({models[0]} @ {base_url})", file=sys.stderr, flush=True)
                return
        except Exception:
            time.sleep(1.0)


def ensure_ollama_running(base_url: str = 'http://127.0.0.1:11434', prewarm: bool = False) -> bool:
    """Ensure local Ollama server is listening; start `ollama serve` detached if installed and stopped."""
    try:
        resp = requests.get(f"{base_url.rstrip('/')}/api/tags", timeout=0.6)
        if resp.status_code == 200:
            if prewarm:
                prewarm_ollama_model(base_url)
            return True
    except Exception:
        pass

    exe = find_ollama_executable()
    if not exe:
        return False

    kwargs: dict = {
        'stdout': subprocess.DEVNULL,
        'stderr': subprocess.DEVNULL,
        'stdin': subprocess.DEVNULL,
    }
    if os.name == 'nt':
        kwargs['creationflags'] = (
            getattr(subprocess, 'CREATE_NO_WINDOW', 0x08000000)
            | getattr(subprocess, 'DETACHED_PROCESS', 0x00000008)
            | getattr(subprocess, 'CREATE_NEW_PROCESS_GROUP', 0x00000200)
        )
    else:
        kwargs['start_new_session'] = True

    try:
        subprocess.Popen([exe, 'serve'], **kwargs)
        print(f"[FDR360] Starting local LLM (Ollama) via {exe}...", file=sys.stderr, flush=True)
        if prewarm:
            prewarm_ollama_model(base_url)
        return True
    except Exception:
        return False


class FdrApiConfig(AppConfig):
    name = 'fdr_api'

    def ready(self) -> None:
        if os.environ.get('FDR360_AUTO_START_OLLAMA', '1') == '0':
            return
        if 'runserver' in sys.argv:
            should_start = os.environ.get('RUN_MAIN') == 'true' or '--noreload' in sys.argv
        else:
            cli_cmd = sys.argv[1] if len(sys.argv) > 1 and sys.argv[0].endswith('manage.py') else ''
            should_start = cli_cmd not in _SKIP_COMMANDS

        if should_start:
            threading.Thread(
                target=ensure_ollama_running,
                kwargs={'prewarm': True},
                daemon=True,
                name='ollama-autostart',
            ).start()
