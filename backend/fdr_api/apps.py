import os
import shutil
import subprocess
import sys
import threading
import time
from pathlib import Path

import requests
from django.apps import AppConfig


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
    for _ in range(15):
        try:
            tags = requests.get(f"{base_url.rstrip('/')}/api/tags", timeout=1.5)
            if tags.status_code == 200:
                models = [m.get('name') for m in tags.json().get('models', []) if m.get('name')]
                if models:
                    requests.post(
                        f"{base_url.rstrip('/')}/api/chat",
                        json={'model': models[0], 'messages': [], 'keep_alive': '30m'},
                        timeout=120,
                    )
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
        kwargs['creationflags'] = getattr(subprocess, 'CREATE_NO_WINDOW', 0x08000000) | getattr(
            subprocess, 'DETACHED_PROCESS', 0x00000008
        )
    else:
        kwargs['start_new_session'] = True

    try:
        subprocess.Popen([exe, 'serve'], **kwargs)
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
        is_dev_server = 'runserver' in sys.argv and (
            os.environ.get('RUN_MAIN') == 'true' or '--noreload' in sys.argv
        )
        if is_dev_server:
            threading.Thread(
                target=ensure_ollama_running,
                kwargs={'prewarm': True},
                daemon=True,
                name='ollama-autostart',
            ).start()
